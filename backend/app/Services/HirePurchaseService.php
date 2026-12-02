<?php

namespace App\Services;

use App\Models\HirePurchase;
use App\Models\HirePurchaseInstallment;
use App\Models\Product;
use App\Enums\HirePurchaseStatus;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class HirePurchaseService
{
    public function create(int $userId, array $data): HirePurchase
    {
        $user = \App\Models\User::find($userId);
        $isStudentApproved  = $user && $user->student_verification_status === 'approved';
        $isIdentityApproved = $user && $user->identity_verification_status === 'approved';

        if (!$user || (!$isStudentApproved && !$isIdentityApproved)) {
            throw ValidationException::withMessages([
                'verification' => ['Your Hire Purchase identity application must be approved by Admin before you can configure a plan and start payments.'],
            ]);
        }

        return DB::transaction(function () use ($userId, $user, $data) {
            $product = Product::where('id', $data['product_id'])->orWhere('uuid', $data['product_id'])->firstOrFail();

            // Prevent duplicate plans (double-clicks / re-submits) for the same product
            $existing = HirePurchase::where('user_id', $userId)
                ->where('product_id', $product->id)
                ->whereIn('status', [HirePurchaseStatus::Pending->value, HirePurchaseStatus::Active->value])
                ->lockForUpdate()
                ->first();
            if ($existing) {
                throw ValidationException::withMessages([
                    'product_id' => ["You already have an open hire purchase plan for this product (Ref: {$existing->deposit_reference}). Check My Hire Purchase Plans."],
                ]);
            }

            if (!$product->available_for_hire_purchase) {
                throw ValidationException::withMessages([
                    'product_id' => ['This product is not available for hire purchase.'],
                ]);
            }

            $deposit          = $data['deposit_amount'];
            $durationMonths   = $data['duration_months'];
            $interestRate     = 5; // 5% per month on actual product price
            $maxDuration      = $product->hp_max_duration_months ?? 12;

            if ($durationMonths > $maxDuration) {
                throw ValidationException::withMessages([
                    'duration_months' => ["Maximum allowed duration for this product is {$maxDuration} months."],
                ]);
            }

            if ($deposit < 0 || $deposit > $product->price) {
                throw ValidationException::withMessages([
                    'deposit_amount' => ['Deposit must be between GHS 0.00 and the product price.'],
                ]);
            }

            $totalInterest       = $product->price * ($interestRate / 100) * $durationMonths;
            $totalAmount         = $product->price + $totalInterest;
            $balanceAfterDeposit = max(0, $totalAmount - $deposit);
            $monthlyInstallment  = $balanceAfterDeposit / $durationMonths;

            $schedule = in_array($data['payment_schedule'] ?? 'monthly', ['monthly', 'weekly', 'daily'], true)
                ? ($data['payment_schedule'] ?? 'monthly')
                : 'monthly';

            $installmentCount = match ($schedule) {
                'weekly' => $durationMonths * 4,
                'daily'  => $durationMonths * 30,
                default  => $durationMonths,
            };
            $installmentAmount = $installmentCount > 0 ? ($balanceAfterDeposit / $installmentCount) : 0;
            $nextDueDate = match ($schedule) {
                'weekly' => now()->addWeek(),
                'daily'  => now()->addDay(),
                default  => now()->addMonth(),
            };

            $applicantType = $data['applicant_type'] ?? ($user->applicant_type ?? ($isStudentApproved ? 'student' : 'general'));

            $createData = [
                'user_id'             => $userId,
                'product_id'          => $product->id,
                'status'              => HirePurchaseStatus::Pending->value,
                'applicant_type'      => $applicantType,
                'ghana_card_number'   => $data['ghana_card_number'] ?? $user->ghana_card_number,
                'digital_address'     => $data['digital_address'] ?? $user->digital_address,
                'payment_method'      => $data['payment_method'] ?? 'momo',
                'deposit_reference'   => $data['deposit_reference'] ?? ('HIR-' . date('Ymd') . '-' . strtoupper(\Illuminate\Support\Str::random(5))),
                'product_price'       => $product->price,
                'deposit_amount'      => $deposit,
                'total_amount'        => $totalAmount,
                'balance_remaining'   => $balanceAfterDeposit,
                'monthly_installment' => $monthlyInstallment,
                'duration_months'     => $durationMonths,
                'interest_rate'       => $interestRate,
                'late_fee'            => $data['late_fee'] ?? 0,
                'next_due_date'       => $nextDueDate,
                'notes'               => $data['notes'] ?? null,
            ];

            if (\Illuminate\Support\Facades\Schema::hasColumn('hire_purchases', 'payment_schedule')) {
                $createData['payment_schedule'] = $schedule;
            }

            $hirePurchase = HirePurchase::create($createData);

            // Generate installment schedule matching chosen frequency (monthly / weekly / daily)
            $installmentRows = [];
            $now = now();
            for ($i = 1; $i <= $installmentCount; $i++) {
                $dueDate = match ($schedule) {
                    'weekly' => $now->copy()->addWeeks($i),
                    'daily'  => $now->copy()->addDays($i),
                    default  => $now->copy()->addMonths($i),
                };

                $installmentRows[] = [
                    'hire_purchase_id'   => $hirePurchase->id,
                    'installment_number' => $i,
                    'amount_due'         => round($installmentAmount, 2),
                    'due_date'           => $dueDate->toDateString(),
                    'status'             => 'pending',
                    'created_at'         => $now,
                    'updated_at'         => $now,
                ];
            }

            if (!empty($installmentRows)) {
                HirePurchaseInstallment::insert($installmentRows);
            }

            return $hirePurchase->load('installments');
        });
    }

    public function payInstallment(HirePurchase $hirePurchase, int $installmentId, string $paymentRef): HirePurchaseInstallment
    {
        return DB::transaction(function () use ($hirePurchase, $installmentId, $paymentRef) {
            $installment = $hirePurchase->installments()->findOrFail($installmentId);

            if ($installment->status === 'paid') {
                throw ValidationException::withMessages(['installment' => ['This installment has already been paid.']]);
            }

            $lateFee = $installment->isOverdue() ? $hirePurchase->late_fee : 0;
            $totalPaid = $installment->amount_due + $lateFee;

            $installment->update([
                'amount_paid'       => $totalPaid,
                'late_fee'          => $lateFee,
                'paid_at'           => now(),
                'status'            => 'paid',
                'payment_reference' => $paymentRef,
            ]);

            $newBalance = $hirePurchase->balance_remaining - $installment->amount_due;
            $nextInstallment = $hirePurchase->installments()->where('status', 'pending')->orderBy('due_date')->first();

            $hirePurchase->update([
                'balance_remaining' => max(0, $newBalance),
                'next_due_date'     => $nextInstallment?->due_date,
            ]);

            // Check if all installments paid
            if ($newBalance <= 0) {
                $hirePurchase->update([
                    'status'       => HirePurchaseStatus::Completed->value,
                    'completed_at' => now(),
                ]);
            }

            return $installment->fresh();
        });
    }
}

<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\AddressController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\BrandController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\CheckoutController;
use App\Http\Controllers\Api\V1\OrderController;
use App\Http\Controllers\Api\V1\PaymentController;
use App\Http\Controllers\Api\V1\UserReviewController;
use App\Http\Controllers\Api\V1\WishlistController;
use App\Http\Controllers\Api\V1\SellRequestController;
use App\Http\Controllers\Api\V1\TradeRequestController;
use App\Http\Controllers\Api\V1\HirePurchaseController;
use App\Http\Controllers\Api\V1\RaffleController;
use App\Http\Controllers\Api\V1\MessageController;
use App\Http\Controllers\Api\V1\AiChatController;
use App\Http\Controllers\Api\V1\MarketingController;
use App\Http\Controllers\Api\V1\LayawayController;
use App\Http\Controllers\Api\V1\StoreController;
use App\Http\Controllers\Api\V1\BannerController;
use App\Http\Controllers\Api\V1\PickupLocationController;
use App\Http\Controllers\Api\V1\Vendor\VendorProductController;
use App\Http\Controllers\Api\V1\Vendor\VendorDashboardController;
use App\Http\Controllers\Api\V1\Vendor\VendorOrderController;

// Admin Controllers
use App\Http\Controllers\Api\V1\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Api\V1\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Api\V1\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Api\V1\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\V1\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Api\V1\Admin\SellRequestController as AdminSellRequestController;
use App\Http\Controllers\Api\V1\Admin\TradeRequestController as AdminTradeRequestController;
use App\Http\Controllers\Api\V1\Admin\AdminCampaignController;
use App\Http\Controllers\Api\V1\Admin\AdminFlashSaleController;
use App\Http\Controllers\Api\V1\Admin\AdminCollectionController;
use App\Http\Controllers\Api\V1\Admin\AdminHirePurchaseController;
use App\Http\Controllers\Api\V1\Admin\LayawayController as AdminLayawayController;
use App\Http\Controllers\Api\V1\Admin\LayawayPlanCardController;
use App\Http\Controllers\Api\V1\Admin\LayawayTransferController;
use App\Http\Controllers\Api\V1\Admin\AdminStoreController;
use App\Http\Controllers\Api\V1\Admin\SettingController as AdminSettingController;
use App\Http\Controllers\Api\V1\Admin\BannerController as AdminBannerController;
use App\Http\Controllers\Api\V1\Admin\BannerCampaignController as AdminBannerCampaignController;
use App\Http\Controllers\Api\V1\Admin\PromoPopupController as AdminPromoPopupController;
use App\Http\Controllers\Api\V1\PromoPopupController;

Route::prefix('v1')->group(function () {
    
    // ─── PUBLIC ROUTES ────────────────────────────────────────────────────────
    
    Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:5,1');
    Route::post('/auth/register/verify', [AuthController::class, 'verifyRegistration'])->middleware('throttle:10,1');
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::post('/auth/verify-2fa', [AuthController::class, 'verify2Fa'])->middleware('throttle:5,1');
    Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
    Route::post('/auth/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1');
    
    // Google Authentication
    Route::get('/auth/google', [AuthController::class, 'redirectToGoogle']);
    Route::get('/auth/google/callback', [AuthController::class, 'handleGoogleCallback']);
    Route::post('/auth/google/exchange', [AuthController::class, 'exchangeGoogleCode'])->middleware('throttle:10,1');

    // Catalog
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/categories/{slug}', [CategoryController::class, 'show']);
    
    Route::get('/brands', [BrandController::class, 'index']);
    Route::get('/brands/{slug}', [BrandController::class, 'show']);
    
    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/products/search', [ProductController::class, 'search']);
    Route::get('/products/featured', [ProductController::class, 'featured']);
    Route::get('/products/{uuid}/related', [ProductController::class, 'related']);
    Route::get('/products/{uuid}', [ProductController::class, 'show']);
    Route::get('/products/{uuid}/reviews', [\App\Http\Controllers\Api\V1\ReviewController::class, 'index']);

    // Public Stores
    Route::get('/stores', [StoreController::class, 'index']);
    // Register my-store BEFORE {slug} so it's matched first (not intercepted by slug pattern)
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/stores/my-store', [StoreController::class, 'myStore']);
        Route::post('/stores/my-store/update', [StoreController::class, 'update']);
        Route::post('/stores/apply', [StoreController::class, 'apply'])->middleware('throttle:5,1');
        
        // Service Profiles (Buy ATU) — supports multiple profiles per user
        Route::get('/services/my-profiles', [\App\Http\Controllers\Api\V1\ServiceProfileController::class, 'myProfiles']);
        Route::get('/services/my-profile', [\App\Http\Controllers\Api\V1\ServiceProfileController::class, 'myProfile']); // legacy
        Route::post('/services', [\App\Http\Controllers\Api\V1\ServiceProfileController::class, 'store']);
        Route::post('/services/my-profile', [\App\Http\Controllers\Api\V1\ServiceProfileController::class, 'update']); // legacy
        Route::post('/services/{uuid}', [\App\Http\Controllers\Api\V1\ServiceProfileController::class, 'update']);
        Route::delete('/services/{uuid}', [\App\Http\Controllers\Api\V1\ServiceProfileController::class, 'destroy']);
    });
    Route::get('/stores/{slug}', [StoreController::class, 'show']);

    Route::get('/services/categories', [\App\Http\Controllers\Api\V1\ServiceProfileController::class, 'categories']);
    Route::get('/services', [\App\Http\Controllers\Api\V1\ServiceProfileController::class, 'index']);
    Route::get('/services/{slug}', [\App\Http\Controllers\Api\V1\ServiceProfileController::class, 'show']);

    Route::get('/banners', [BannerController::class, 'index']);
    Route::get('/promo-popups/active', [PromoPopupController::class, 'active']);
    Route::get('/pickup-locations', [PickupLocationController::class, 'index']);

    // Raffles PAUSED (pending NLA licence) — all raffle endpoints disabled.
    // Route::get('/raffles', [RaffleController::class, 'index']);
    // Route::get('/raffles/winners', [RaffleController::class, 'winners']);
    // Route::get('/raffles/{uuid}', [RaffleController::class, 'show'])->whereUuid('uuid');

    // Webhooks
    Route::post('/payments/webhook/{gateway}', [PaymentController::class, 'webhook']);

    // AI Chat — public (no auth required so guests can also use it)
    Route::post('/ai/chat', [AiChatController::class, 'chat'])->middleware(['throttle:30,1']);

    // Marketing (Public)
    Route::get('/marketing/campaigns/active', [MarketingController::class, 'activeCampaigns']);
    Route::get('/marketing/flash-sales/active', [MarketingController::class, 'activeFlashSales']);
    Route::get('/marketing/collections', [MarketingController::class, 'collections']);

    // Analytics — public (no auth so guest installs are tracked too)
    Route::post('/analytics/app-installs', [\App\Http\Controllers\Api\V1\AnalyticsController::class, 'recordInstall'])->middleware('throttle:60,1');

    // ─── AUTHENTICATED ROUTES ─────────────────────────────────────────────────
    
    Route::middleware('auth:sanctum')->group(function () {
        
        // Auth / User Profile
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::post('/auth/refresh', [AuthController::class, 'refreshToken'])->middleware('throttle:10,1');
        Route::post('/auth/change-password', [AuthController::class, 'changePassword'])->middleware('throttle:5,1');
        Route::post('/auth/submit-student-verification', [AuthController::class, 'submitStudentVerification']);
        Route::post('/auth/submit-identity-verification', [AuthController::class, 'submitIdentityVerification']);

        // Address Book
        Route::apiResource('addresses', AddressController::class)->except(['show']);

        // Checkout & Orders
        Route::post('/checkout', [CheckoutController::class, 'process'])->middleware('throttle:10,1');
        Route::get('/orders', [OrderController::class, 'index']);
        Route::get('/orders/{uuid}', [OrderController::class, 'show']);
        Route::post('/orders/{uuid}/cancel', [OrderController::class, 'cancel']);

        // Payments
        Route::get('/payments', [PaymentController::class, 'index']);
        Route::get('/payments/{uuid}', [PaymentController::class, 'show']);
        Route::get('/payments/verify/{reference}', [PaymentController::class, 'verify'])->middleware('throttle:30,1');

        // Reviews & Wishlist
        Route::post('/products/{uuid}/reviews', [\App\Http\Controllers\Api\V1\ReviewController::class, 'store']);
        Route::post('/reviews', [UserReviewController::class, 'store']);
        Route::get('/wishlist', [WishlistController::class, 'index']);
        Route::post('/wishlist/toggle/{productId}', [WishlistController::class, 'toggle']);

        // Marketplace Services
        Route::apiResource('sell-requests', SellRequestController::class)->parameters(['sell-requests' => 'uuid']);
        Route::post('/sell-requests/{uuid}', [SellRequestController::class, 'update']); // for FormData update
        Route::post('/sell-requests/{uuid}/accept-offer', [SellRequestController::class, 'acceptOffer']);
        Route::post('/sell-requests/{uuid}/reject-offer', [SellRequestController::class, 'rejectOffer']);
        
        Route::apiResource('trade-requests', TradeRequestController::class)->only(['index', 'store', 'show']);
        Route::post('/trade-requests/{uuid}/accept', [TradeRequestController::class, 'acceptValuation']);

        Route::apiResource('hire-purchases', HirePurchaseController::class)->only(['index', 'store', 'show']);
        // DISABLED: customers no longer pay installments online. Installments are paid
        // directly by Mobile Money and confirmed by admin (admin confirm-payment route).
        // Route::post('/hire-purchases/{uuid}/installments/{id}/pay', [HirePurchaseController::class, 'payInstallment']);

        // Raffles PAUSED (pending NLA licence)
        // Route::get('/raffles/my-tickets', [RaffleController::class, 'myTickets']);
        // Route::post('/raffles/{uuid}/purchase-ticket', [RaffleController::class, 'purchaseTicket'])->middleware('throttle:20,1');

        // Customer Support Chat
        Route::apiResource('messages', MessageController::class)->only(['index', 'store', 'show']);

        // Layaway (Susu-style)
        Route::get('/layaways', [LayawayController::class, 'index']);
        Route::post('/layaways', [LayawayController::class, 'store']);
        Route::get('/layaways/{uuid}', [LayawayController::class, 'show']);
        Route::post('/layaways/{uuid}/pay', [LayawayController::class, 'pay'])->middleware('throttle:20,1');
        Route::get('/layaways/settings/terms', [LayawayController::class, 'terms']);
        Route::get('/layaway-cards', [LayawayController::class, 'cards']);

        Route::get('/settings/public', function () {
            return response()->json([
                'tax_rate' => (float) \App\Models\Setting::getValue('tax_rate', 0),
                'default_shipping_fee' => (float) \App\Models\Setting::getValue('default_shipping_fee', 30),
            ]);
        });

        // Pre-Orders
        Route::get('/pre-orders', [\App\Http\Controllers\Api\V1\PreOrderController::class, 'index']);
        Route::post('/pre-orders', [\App\Http\Controllers\Api\V1\PreOrderController::class, 'store']);

        // Raffles PAUSED (pending NLA licence)
        // Route::get('/raffles/my-tickets', [RaffleController::class, 'myTickets']);

        // NOTE: /stores/apply, /stores/my-store, /stores/my-store/update
        // are now registered ABOVE the {slug} route with auth:sanctum middleware.

        // Vendor Routes (requires active store and vendor role)
        Route::prefix('vendor')->middleware('role:vendor,admin,super_admin')->group(function () {
            Route::get('/dashboard', [VendorDashboardController::class, 'index']);
            Route::get('/products', [VendorProductController::class, 'index']);
            Route::post('/products', [VendorProductController::class, 'store']);
            Route::post('/products/{uuid}', [VendorProductController::class, 'update']);
            Route::delete('/products/{uuid}', [VendorProductController::class, 'destroy']);
            Route::get('/orders', [VendorOrderController::class, 'index']);
            Route::get('/orders/{uuid}', [VendorOrderController::class, 'show']);
            Route::post('/orders/{uuid}/status', [VendorOrderController::class, 'updateStatus']);
            Route::post('/orders/{uuid}/confirm-payment', [VendorOrderController::class, 'confirmPayment']);
            
            // Wallet & Payouts DISABLED — vendors are paid directly by customers to
            // their own Mobile Money number. Shop Viotor holds no vendor balances.
            // Route::get('/wallet', [\App\Http\Controllers\Api\V1\Vendor\VendorWalletController::class, 'index']);
            // Route::get('/wallet/transactions', [\App\Http\Controllers\Api\V1\Vendor\VendorWalletController::class, 'transactions']);
            // Route::get('/payouts', [\App\Http\Controllers\Api\V1\Vendor\VendorWalletController::class, 'payouts']);
            // Route::post('/payouts', [\App\Http\Controllers\Api\V1\Vendor\VendorWalletController::class, 'requestPayout'])->middleware('throttle:5,1');
            // Route::get('/payouts/banks', [\App\Http\Controllers\Api\V1\Vendor\VendorWalletController::class, 'banks']);
            // Route::get('/payouts/resolve-account', [\App\Http\Controllers\Api\V1\Vendor\VendorWalletController::class, 'resolveAccount']);
        });

        // ─── ADMIN ROUTES ─────────────────────────────────────────────────────────
        
        Route::prefix('admin')->middleware(['role:admin,super_admin', 'admin_2fa'])->group(function () {
            // Dashboard Stats
            Route::get('/dashboard/comprehensive-stats', [AdminDashboardController::class, 'comprehensiveStats']);
            // Disabled in production to prevent accidental wiping of live revenue:
            // Route::post('/dashboard/clear-test-revenue', [AdminDashboardController::class, 'clearTestRevenue']);
            Route::get('/orders/stats', [AdminOrderController::class, 'stats']);
            Route::get('/analytics/app-installs', [\App\Http\Controllers\Api\V1\AnalyticsController::class, 'installStats']);
            // Audit Logs
            Route::delete('/audit-logs/clear', [\App\Http\Controllers\Api\V1\Admin\AuditLogController::class, 'clearAll']);
            Route::get('/audit-logs', [\App\Http\Controllers\Api\V1\Admin\AuditLogController::class, 'index']);
            // Users
            Route::get('/users/student-verifications/pending', [AdminUserController::class, 'pendingStudentVerifications']);
            Route::post('/users/{uuid}/approve-student-verification', [AdminUserController::class, 'approveStudentVerification']);
            Route::post('/users/{uuid}/approve-identity-verification', [AdminUserController::class, 'approveIdentityVerification']);
            Route::apiResource('users', AdminUserController::class)->only(['index', 'show', 'destroy']);
            Route::post('/users/{uuid}/toggle-status', [AdminUserController::class, 'toggleStatus']);
            Route::post('/users/{uuid}/role', [AdminUserController::class, 'updateRole']);

            // Admin OTP 2FA Verification
            Route::post('/otp/send', [AdminUserController::class, 'sendAdminOtp'])->middleware('throttle:3,1');
            Route::post('/otp/verify', [AdminUserController::class, 'verifyAdminOtp'])->middleware('throttle:10,1');

            // Service Categories
            Route::apiResource('service-categories', \App\Http\Controllers\Api\V1\Admin\ServiceCategoryController::class)->except(['show']);

            // Service Profiles / Buy ATU (Admin)
            Route::get('/service-profiles', [\App\Http\Controllers\Api\V1\Admin\AdminServiceProfileController::class, 'index']);
            Route::delete('/service-profiles/{uuid}', [\App\Http\Controllers\Api\V1\Admin\AdminServiceProfileController::class, 'destroy']);
            Route::post('/service-profiles/{uuid}/restore', [\App\Http\Controllers\Api\V1\Admin\AdminServiceProfileController::class, 'restore']);
            Route::post('/service-profiles/{uuid}/toggle-status', [\App\Http\Controllers\Api\V1\Admin\AdminServiceProfileController::class, 'toggleStatus']);

            // Categories
            Route::apiResource('categories', AdminCategoryController::class);

            // Banners & Popups
            Route::apiResource('banner-campaigns', AdminBannerCampaignController::class)->except(['show']);
            Route::apiResource('banners', AdminBannerController::class)->except(['show']);
            Route::get('/promo-popups', [AdminPromoPopupController::class, 'index']);
            Route::post('/promo-popups', [AdminPromoPopupController::class, 'store']);
            Route::post('/promo-popups/{uuid}', [AdminPromoPopupController::class, 'update']);
            Route::delete('/promo-popups/{uuid}', [AdminPromoPopupController::class, 'destroy']);

            // Brands
            Route::apiResource('brands', \App\Http\Controllers\Api\V1\Admin\BrandController::class);

            // Products
            Route::apiResource('products', AdminProductController::class);

            // Orders
            Route::get('/orders', [AdminOrderController::class, 'index']);
            Route::get('/orders/{uuid}', [AdminOrderController::class, 'show']);
            Route::put('/orders/{uuid}/status', [AdminOrderController::class, 'updateStatus']);
            Route::post('/orders/{uuid}/confirm-payment', [AdminOrderController::class, 'confirmPayment']);
            Route::delete('/orders/{uuid}', [AdminOrderController::class, 'destroy']);
            Route::post('/orders/{uuid}/restore', [AdminOrderController::class, 'restore']);

            // Raffles (Admin) PAUSED (pending NLA licence)
            // Route::get('/raffles/winners', [\App\Http\Controllers\Api\V1\Admin\RaffleController::class, 'winners']);
            // Route::delete('/raffles/winners/{id}', [\App\Http\Controllers\Api\V1\Admin\RaffleController::class, 'deleteWinner']);
            // Route::get('/raffles/{uuid}/tickets', [\App\Http\Controllers\Api\V1\Admin\RaffleController::class, 'tickets']);
            // Route::post('/raffles/{uuid}/draw', [\App\Http\Controllers\Api\V1\Admin\RaffleController::class, 'draw']);
            // Route::post('/raffles/{uuid}/issue-ticket', [\App\Http\Controllers\Api\V1\Admin\RaffleController::class, 'issueTicketManual']);
            // Route::apiResource('raffles', \App\Http\Controllers\Api\V1\Admin\RaffleController::class)->except(['show']);

            // Sell Requests
            Route::get('/sell-requests', [AdminSellRequestController::class, 'index']);
            Route::get('/sell-requests/{uuid}', [AdminSellRequestController::class, 'show']);
            Route::post('/sell-requests/{uuid}/approve', [AdminSellRequestController::class, 'approve']);
            Route::post('/sell-requests/{uuid}/reject', [AdminSellRequestController::class, 'reject']);

            // Trade Requests
            Route::get('/trade-requests', [AdminTradeRequestController::class, 'index']);
            Route::get('/trade-requests/{uuid}', [AdminTradeRequestController::class, 'show']);
            Route::post('/trade-requests/{uuid}/value', [AdminTradeRequestController::class, 'valueItems']);
            Route::post('/trade-requests/{uuid}/reject', [AdminTradeRequestController::class, 'reject']);

            // Hire Purchase (register /applications before /{uuid} wildcard)
            Route::get('/hire-purchases/applications', [AdminHirePurchaseController::class, 'applications']);
            Route::post('/hire-purchases/applications/{userUuid}/approve', [AdminHirePurchaseController::class, 'approveApplication']);
            Route::post('/hire-purchases/applications/{userUuid}/reject', [AdminHirePurchaseController::class, 'rejectApplication']);
            Route::delete('/hire-purchases/applications/{userUuid}', [AdminHirePurchaseController::class, 'deleteApplication']);
            Route::get('/hire-purchases', [AdminHirePurchaseController::class, 'index']);
            Route::get('/hire-purchases/{uuid}', [AdminHirePurchaseController::class, 'show']);
            Route::post('/hire-purchases/{uuid}/status', [AdminHirePurchaseController::class, 'updateStatus']);
        Route::delete('/hire-purchases/{uuid}', [AdminHirePurchaseController::class, 'destroy']);
            Route::post('/hire-purchases/{uuid}/confirm-deposit', [AdminHirePurchaseController::class, 'confirmDeposit']);
        Route::post('/hire-purchases/{uuid}/change-schedule', [AdminHirePurchaseController::class, 'changeSchedule']);
            Route::post('/hire-purchases/{uuid}/installments/{installmentId}/confirm-payment', [AdminHirePurchaseController::class, 'confirmInstallment']);

            // Layaway (Admin)
            Route::get('/layaways/dashboard/stats', [AdminLayawayController::class, 'dashboard']);
            Route::get('/layaways/sales/history', [AdminLayawayController::class, 'sales']);
            Route::get('/layaways/inventory/products', [AdminLayawayController::class, 'inventory']);
            Route::post('/layaways/inventory/products/{uuid}/toggle', [AdminLayawayController::class, 'toggleInventory']);
            Route::get('/layaways', [AdminLayawayController::class, 'index']);
            Route::post('/layaways', [AdminLayawayController::class, 'store']);
            Route::get('/layaways/{uuid}', [AdminLayawayController::class, 'show']);
            Route::delete('/layaways/{uuid}', [AdminLayawayController::class, 'destroy']);
            Route::post('/layaways/{uuid}/restore', [AdminLayawayController::class, 'restore']);
            Route::post('/layaways/{uuid}/payments', [AdminLayawayController::class, 'storePayment']);
            Route::post('/layaways/{uuid}/payments/{payment}/reverse', [AdminLayawayController::class, 'reversePayment']);
            Route::post('/layaways/{uuid}/add-boxes', [AdminLayawayController::class, 'addBoxes']);

            // Pickup Locations (Admin)
            Route::apiResource('pickup-locations', PickupLocationController::class)->except(['create', 'edit', 'show']);

            // Layaway Plan Cards (Admin)
            Route::get('/layaway-cards', [LayawayPlanCardController::class, 'index']);
            Route::post('/layaway-cards', [LayawayPlanCardController::class, 'store']);
            Route::post('/layaway-cards/{uuid}', [LayawayPlanCardController::class, 'update']); // using POST to handle form-data with images
            Route::delete('/layaway-cards/{uuid}', [LayawayPlanCardController::class, 'destroy']);

            // Layaway Transfers (Admin)
            Route::post('/layaway-cards/transfer-from-product/{uuid}', [LayawayTransferController::class, 'productToCard']);
            Route::post('/products/transfer-from-card/{uuid}', [LayawayTransferController::class, 'cardToProduct']);

            // Pre-Orders (Admin)
            Route::get('/pre-orders', [\App\Http\Controllers\Api\V1\Admin\PreOrderController::class, 'index']);
            Route::post('/pre-orders/{uuid}/status', [\App\Http\Controllers\Api\V1\Admin\PreOrderController::class, 'updateStatus']);
            Route::post('/pre-orders/{uuid}/confirm-deposit', [\App\Http\Controllers\Api\V1\Admin\PreOrderController::class, 'confirmDeposit']);

            // Vendor Stores (Admin)
            Route::get('/stores', [AdminStoreController::class, 'index']);
            Route::post('/stores/{uuid}/approve', [AdminStoreController::class, 'approve']);
            Route::post('/stores/{uuid}/suspend', [AdminStoreController::class, 'suspend']);
            Route::post('/stores/{uuid}/restore', [AdminStoreController::class, 'restore']);
            Route::post('/stores/{uuid}/verify', [AdminStoreController::class, 'verify']);
            Route::post('/stores/{uuid}/commission', [AdminStoreController::class, 'updateCommission']);
            Route::post('/stores/{uuid}/subaccount', [AdminStoreController::class, 'updateSubaccount']);
            Route::post('/stores/{uuid}/permissions', [AdminStoreController::class, 'updatePermissions']);

            // Payouts (Admin) DISABLED — no Paystack transfers/disbursements to vendors.
            // Route::get('/payouts', [\App\Http\Controllers\Api\V1\Admin\AdminPayoutController::class, 'index']);
            // Route::post('/payouts/{uuid}/process', [\App\Http\Controllers\Api\V1\Admin\AdminPayoutController::class, 'process']);

            // Settings (Admin)
            Route::get('/settings', [\App\Http\Controllers\Api\V1\Admin\SettingController::class, 'getSettings']);
            Route::post('/settings', [\App\Http\Controllers\Api\V1\Admin\SettingController::class, 'updateSettings']);


            // Payments (Admin)
            Route::get('/payments', [\App\Http\Controllers\Api\V1\PaymentController::class, 'adminIndex']);
            Route::post('/payments/{uuid}/confirm', [\App\Http\Controllers\Api\V1\PaymentController::class, 'adminConfirm']);
            Route::post('/payments/{uuid}/verify', [\App\Http\Controllers\Api\V1\PaymentController::class, 'adminVerify']);
            // Disabled in production to prevent accidental wiping of live payment audits:
            // Route::delete('/payments/clear-history', [\App\Http\Controllers\Api\V1\PaymentController::class, 'clearTestPayments']);

            // Admin Marketing
        Route::apiResource('marketing/campaigns', AdminCampaignController::class)->parameters(['campaigns' => 'uuid']);
        Route::post('marketing/campaigns/{uuid}', [AdminCampaignController::class, 'update']); // Use POST for FormData with _method=PUT later if needed, or stick to POST for file uploads
        Route::apiResource('marketing/flash-sales', AdminFlashSaleController::class)->parameters(['flash-sales' => 'uuid']);
        Route::apiResource('marketing/collections', AdminCollectionController::class)->parameters(['collections' => 'uuid']);

        // Settings
        Route::get('/settings/layaway-terms', [AdminSettingController::class, 'getLayawayTerms']);
        Route::post('/settings/layaway-terms', [AdminSettingController::class, 'updateLayawayTerms']);
    });
    });
});
// Debug route removed for security. Do not re-add in production.
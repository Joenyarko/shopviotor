import Swal from 'sweetalert2';
import React, { useEffect, useState, useRef } from 'react';
import hpService from '../../services/hpService';
import productService from '../../services/productService';
import { Briefcase, X, RefreshCw, Eye, Plus, Image as ImageIcon, Upload, Trash2, CheckCircle, Edit, Search } from 'lucide-react';
import DotPagination from '../../components/DotPagination';
import CategorySelector from '../../components/CategorySelector';

const flattenCategories = (cats, level = 0) => {
  let result = [];
  (cats || []).forEach(c => {
    result.push({ ...c, level });
    if (c.children && c.children.length > 0) {
      result = result.concat(flattenCategories(c.children, level + 1));
    }
  });
  return result;
};

const findCategoryInTree = (catId, cats) => {
  for (const c of (cats || [])) {
    if (String(c.id) === String(catId) || String(c.uuid) === String(catId)) return c;
    if (c.children?.length) {
      const found = findCategoryInTree(catId, c.children);
      if (found) return found;
    }
  }
  return null;
};

const getAllCategoryIds = (cat) => {
  if (!cat) return [];
  let ids = [String(cat.id), String(cat.uuid)].filter(Boolean);
  if (cat.children && cat.children.length > 0) {
    cat.children.forEach(child => {
      ids = ids.concat(getAllCategoryIds(child));
    });
  }
  return ids;
};

const AdminHirePurchase = () => {
  const [activeTab, setActiveTab] = useState('kyc_applications'); // 'kyc_applications' | 'applications' | 'products'
  
  // KYC Applications State
  const [kycApps, setKycApps] = useState([]);
  const [loadingKyc, setLoadingKyc] = useState(true);
  const [selectedKyc, setSelectedKyc] = useState(null);
  const [kycStatusFilter, setKycStatusFilter] = useState('all');
  const [previewDoc, setPreviewDoc] = useState(null); // { label, url }

  // Order Plans State
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState(null);
  const [processing, setProcessing] = useState(false);

  // Products State
  const [hpProducts, setHpProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState('all');
  const [prodSearch, setProdSearch] = useState('');
  const [selectedProdCategory, setSelectedProdCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [prodPage, setProdPage] = useState(1);
  const itemsPerPage = 8;
  
  const filteredApps = applications.filter(a => {
    const s = searchTerm.toLowerCase();
    const matchesSearch = 
      (a.user?.name?.toLowerCase() || '').includes(s) ||
      (a.user?.phone?.toLowerCase() || '').includes(s) ||
      (a.user?.email?.toLowerCase() || '').includes(s) ||
      (a.product?.name?.toLowerCase() || '').includes(s) ||
      (a.deposit_reference?.toLowerCase() || '').includes(s);
    if (!matchesSearch) return false;

    if (appStatusFilter === 'all') return true;
    if (appStatusFilter === 'pending_deposit') {
      return !a.deposit_paid_at && a.status !== 'rejected';
    }
    return a.status === appStatusFilter;
  });
  
  const filteredHpProducts = hpProducts.filter(p => {
    const matchesSearch = (p.name?.toLowerCase() || '').includes(prodSearch.toLowerCase());
    if (!matchesSearch) return false;
    if (!selectedProdCategory || selectedProdCategory === 'all') return true;

    const catNode = findCategoryInTree(selectedProdCategory, categories);
    const validIds = catNode ? getAllCategoryIds(catNode) : [String(selectedProdCategory)];
    const pCatId = String(p.category_id || p.category?.id || p.category?.uuid || '');
    return validIds.includes(pCatId);
  });

  const totalPages = Math.ceil(filteredApps.length / itemsPerPage);
  const paginatedApps = filteredApps.slice((page - 1) * itemsPerPage, page * itemsPerPage);
  const totalProdPages = Math.ceil(filteredHpProducts.length / itemsPerPage);
  const paginatedHpProducts = filteredHpProducts.slice((prodPage - 1) * itemsPerPage, prodPage * itemsPerPage);

  useEffect(() => {
    setPage(1);
  }, [searchTerm]);

  useEffect(() => {
    setProdPage(1);
  }, [prodSearch, selectedProdCategory]);
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  
  // Product Form State
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [hpInterestRate, setHpInterestRate] = useState('');
  const [hpMinDepositPercent, setHpMinDepositPercent] = useState('');
  const [hpMaxDurationMonths, setHpMaxDurationMonths] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const fileInputRef = useRef(null);

  const loadApplications = async () => {
    setLoading(true);
    try {
      const response = await hpService.adminGetAgreements();
      setApplications(response.data?.data || response.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadHpProducts = async () => {
    setLoadingProducts(true);
    try {
      const res = await productService.adminGetProducts({ available_for_hire_purchase: true });
      const items = Array.isArray(res) 
        ? res 
        : (Array.isArray(res?.data) 
            ? res.data 
            : (Array.isArray(res?.data?.data) 
                ? res.data.data 
                : (Array.isArray(res?.data?.data?.data) ? res.data.data.data : [])));
      setHpProducts(items);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingProducts(false);
    }
  };

  const loadKycApplications = async () => {
    setLoadingKyc(true);
    try {
      const response = await hpService.adminGetKycApplications();
      const list = response.data?.data || response.data || [];
      setKycApps(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error('Failed to load KYC applications:', e);
    } finally {
      setLoadingKyc(false);
    }
  };

  const handleApproveKyc = async (applicant) => {
    const confirm = await Swal.fire({
      title: 'Approve Application?',
      text: `Approve ${applicant.name}'s identity verification so they can configure a Hire Purchase plan and start payments?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      confirmButtonText: 'Yes, Approve',
    });
    if (!confirm.isConfirmed) return;
    setProcessing(true);
    try {
      await hpService.adminApproveKycApplication(applicant.uuid);
      Swal.fire({ icon: 'success', title: 'Approved!', text: `${applicant.name} is now approved for Hire Purchase.`, timer: 2000, showConfirmButton: false });
      setSelectedKyc(prev => prev && prev.uuid === applicant.uuid ? { ...prev, status: 'approved', verification_rejection_reason: null } : prev);
      loadKycApplications();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err?.message || 'Failed to approve application.' });
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectKyc = async (applicant) => {
    const { value: reason } = await Swal.fire({
      title: `Reject ${applicant.name}'s Application`,
      input: 'textarea',
      inputLabel: 'Reason for rejection (shown to customer so they can fix & reapply)',
      inputPlaceholder: 'e.g. Ghana Card photo is blurry, please upload a clearer front image and matching selfie.',
      inputAttributes: { rows: 3 },
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: 'Reject Application',
      inputValidator: (value) => {
        if (!value || value.trim().length < 5) {
          return 'Please enter a clear reason (at least 5 characters).';
        }
      },
    });
    if (!reason) return;
    setProcessing(true);
    try {
      const res = await hpService.adminRejectKycApplication(applicant.uuid, reason.trim());
      const attempts = res?.verification_attempts ?? res?.data?.verification_attempts ?? ((applicant.verification_attempts || 0) + 1);
      Swal.fire({
        icon: 'info',
        title: 'Application Rejected',
        text: `Rejection recorded (${attempts}/3 attempts used). Customer can reapply if attempts remain.`,
        timer: 2500,
        showConfirmButton: false,
      });
      setSelectedKyc(prev => prev && prev.uuid === applicant.uuid ? { ...prev, status: 'rejected', verification_attempts: attempts, verification_rejection_reason: reason.trim() } : prev);
      loadKycApplications();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err?.message || 'Failed to reject application.' });
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteKyc = async (applicant) => {
    const confirm = await Swal.fire({
      title: 'Delete Application?',
      text: `Remove ${applicant.name}'s Hire Purchase verification application? Their user account and orders will remain intact, and they can apply again fresh.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: 'Yes, Delete Application',
    });
    if (!confirm.isConfirmed) return;
    setProcessing(true);
    try {
      await hpService.adminDeleteKycApplication(applicant.uuid);
      Swal.fire({ icon: 'success', title: 'Deleted!', text: 'Application removed.', timer: 1800, showConfirmButton: false });
      if (selectedKyc?.uuid === applicant.uuid) setSelectedKyc(null);
      loadKycApplications();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err?.message || 'Failed to delete application.' });
    } finally {
      setProcessing(false);
    }
  };

  useEffect(() => {
    loadKycApplications();
    loadApplications();
    loadHpProducts();
    productService.getCategories().then(r => setCategories(r.data?.data || r.data || [])).catch(console.error);
  }, []);

  const handleUpdateStatus = async (uuid, status) => {
    const __confirmResult = await Swal.fire({ title: 'Are you sure?', text: `Are you sure you want to mark this application as ${status}?`, icon: 'warning', showCancelButton: true });
    if (!__confirmResult.isConfirmed) return;
    setProcessing(true);
    try {
      await hpService.adminUpdateStatus(uuid, status);
      Swal.fire({ text: String('Status updated successfully.') });
      setSelectedApp(null);
      loadApplications();
    } catch (err) {
      Swal.fire({ text: String(err?.message || err?.response?.data?.message || 'Failed to update status.'), icon: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  const handleDeletePlan = async (app) => {
    const res = await Swal.fire({
      title: 'Delete this plan?',
      html: `<div style="font-size:13px;">${app.user?.name || 'Customer'} — ${app.product?.name || 'HP plan'}<br/>Ref: <strong>${app.deposit_reference || ''}</strong><br/><br/>This removes the plan and its unpaid installments. It cannot be undone.</div>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Delete Plan',
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
    });
    if (!res.isConfirmed) return;
    setProcessing(true);
    try {
      await hpService.adminDeletePlan(app.uuid);
      Swal.fire({ text: 'Plan deleted.', icon: 'success' });
      setSelectedApp(null);
      loadApplications();
    } catch (err) {
      Swal.fire({ text: String(err?.message || err?.response?.data?.message || 'Failed to delete plan.'), icon: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  const handleSelectApp = async (app) => {
    setSelectedApp(app);
    try {
      const res = await hpService.adminGetAgreement(app.uuid);
      const detail = res?.data?.data || res?.data || res;
      if (detail && (detail.uuid || detail.installments)) {
        setSelectedApp(detail);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleConfirmDeposit = async (app) => {
    const defaultRef = app.deposit_reference || ('HIR-' + app.uuid.slice(0, 8).toUpperCase());
    const { value: txId } = await Swal.fire({
      title: 'Confirm MoMo Deposit',
      html: `
        <div style="text-align: left; font-size: 13px; margin-bottom: 12px; line-height: 1.6;">
          <p><strong>Customer:</strong> ${app.user?.name || 'Customer'}</p>
          <p><strong>Product:</strong> ${app.product?.name}</p>
          <p><strong>Deposit Required:</strong> GHS ${parseFloat(app.deposit_amount || 0).toLocaleString()}</p>
          <p><strong>Payment Ref:</strong> <code style="color: #10b981;">${defaultRef}</code></p>
        </div>
      `,
      input: 'text',
      inputLabel: 'MoMo Transaction ID (from SMS alert to Merchant ID 715041)',
      inputValue: defaultRef,
      showCancelButton: true,
      confirmButtonText: 'Confirm & Activate Agreement',
      confirmButtonColor: '#10b981',
      cancelButtonColor: '#64748b',
    });

    if (txId === undefined) return;

    setProcessing(true);
    try {
      await hpService.adminConfirmDeposit(app.uuid, { transaction_id: txId.trim() || defaultRef });
      Swal.fire({
        title: 'Deposit Confirmed!',
        text: `Deposit payment of GHS ${parseFloat(app.deposit_amount || 0).toLocaleString()} confirmed. Agreement is now ACTIVE and reflected in Dashboard.`,
        icon: 'success',
      });
      loadApplications();
      handleSelectApp(app);
    } catch (err) {
      console.error(err);
      Swal.fire({ text: err?.message || err?.response?.data?.message || 'Failed to confirm deposit.', icon: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmInstallment = async (app, installment) => {
    const defaultRef = 'HIR-INST-' + (app.deposit_reference || app.uuid.slice(0, 6).toUpperCase()) + '-' + installment.installment_number;
    const { value: txId } = await Swal.fire({
      title: `Confirm Installment #${installment.installment_number}`,
      html: `
        <div style="text-align: left; font-size: 13px; margin-bottom: 12px; line-height: 1.6;">
          <p><strong>Amount Due:</strong> GHS ${parseFloat(installment.amount_due || 0).toFixed(2)}</p>
          <p><strong>Due Date:</strong> ${installment.due_date || 'N/A'}</p>
        </div>
      `,
      input: 'text',
      inputLabel: 'MoMo Transaction ID / Reference (Optional)',
      inputValue: defaultRef,
      showCancelButton: true,
      confirmButtonText: 'Mark Installment as Paid',
      confirmButtonColor: '#10b981',
      cancelButtonColor: '#64748b',
    });

    if (txId === undefined) return;

    setProcessing(true);
    try {
      await hpService.adminConfirmInstallment(app.uuid, installment.id, { transaction_id: txId.trim() || defaultRef });
      Swal.fire({
        title: 'Installment Confirmed!',
        text: `Installment #${installment.installment_number} marked as PAID. Revenue added to Dashboard.`,
        icon: 'success',
      });
      loadApplications();
      handleSelectApp(app);
    } catch (err) {
      console.error(err);
      Swal.fire({ text: err.response?.data?.message || 'Failed to confirm installment.', icon: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  const handleChangeSchedule = async (app) => {
    const current = app.payment_schedule || 'monthly';
    const unpaid = (app.installments || []).filter(i => i.status !== 'paid');
    const paidCount = (app.installments || []).length - unpaid.length;
    const balance = parseFloat(app.balance_remaining || 0);
    const lastDue = (app.installments || []).reduce((max, i) => (i.due_date && i.due_date > max ? i.due_date : max), '');
    const endDate = lastDue ? new Date(lastDue) : null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const daysLeft = endDate ? Math.round((endDate - today) / 86400000) : 0;
    const countFor = (s) => s === 'daily' ? Math.max(1, daysLeft) : s === 'weekly' ? Math.max(1, Math.ceil(daysLeft / 7)) : Math.max(1, Math.ceil(daysLeft / 30));
    const preview = (s) => `${countFor(s)} × ~GHS ${(Math.floor((balance / countFor(s)) * 100) / 100).toFixed(2)}`;

    const options = ['monthly', 'weekly', 'daily'].filter(s => s !== current);

    const { value: formValues } = await Swal.fire({
      title: 'Change Payment Plan',
      html: `
        <div style="text-align:left;font-size:13px;line-height:1.6;margin-bottom:10px;">
          <p><strong>Current plan:</strong> ${current.toUpperCase()}</p>
          <p><strong>Paid installments (kept as-is):</strong> ${paidCount}</p>
          <p><strong>Outstanding balance to reschedule:</strong> GHS ${balance.toFixed(2)}</p>
          <p><strong>Plan end date (unchanged):</strong> ${lastDue || 'N/A'}</p>
        </div>
        <select id="hp-new-schedule" class="swal2-select" style="width:100%;margin:0 0 10px 0;">
          ${options.map(s => `<option value="${s}">${s.charAt(0).toUpperCase() + s.slice(1)} — ${preview(s)}</option>`).join('')}
        </select>
        <input id="hp-change-reason" class="swal2-input" style="width:100%;margin:0;" placeholder="Reason (optional, e.g. customer request)" />
        <p style="font-size:11px;color:#64748b;margin-top:8px;text-align:left;">Only unpaid installments will be replaced. The total amount and money already paid are not affected.</p>
      `,
      showCancelButton: true,
      confirmButtonText: 'Apply New Plan',
      confirmButtonColor: '#f59e0b',
      cancelButtonColor: '#64748b',
      preConfirm: () => ({
        payment_schedule: document.getElementById('hp-new-schedule').value,
        reason: document.getElementById('hp-change-reason').value.trim(),
      }),
    });

    if (!formValues) return;

    setProcessing(true);
    try {
      await hpService.adminChangeSchedule(app.uuid, formValues);
      Swal.fire({
        title: 'Plan Updated',
        text: `Payment plan changed to ${formValues.payment_schedule.toUpperCase()}. Paid installments were kept.`,
        icon: 'success',
      });
      loadApplications();
      handleSelectApp(app);
    } catch (err) {
      console.error(err);
      const firstError = err?.errors ? Object.values(err.errors).flat()[0] : null;
      Swal.fire({ text: firstError || err?.message || err?.response?.data?.message || 'Failed to change payment plan.', icon: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  // --- Product Form Handlers ---
  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const resetForm = () => {
    setName(''); setPrice(''); setCategoryId(''); setDescription('');
    setHpInterestRate(''); setHpMinDepositPercent(''); setHpMaxDurationMonths('');
    setImageFile(null); setImagePreview(null);
    setEditingProductId(null);
  };

  const handleEditProduct = (p) => {
    setEditingProductId(p.id || p.uuid);
    setName(p.name || '');
    setPrice(p.price || '');
    setCategoryId(p.category_id || (p.category ? (p.category.id || p.category.uuid) : '') || '');
    setDescription(p.description || '');
    setHpInterestRate(p.hp_interest_rate || '');
    setHpMinDepositPercent(p.hp_min_deposit_percent || '');
    setHpMaxDurationMonths(p.hp_max_duration_months || '');
    setImagePreview(p.primary_image || null);
    setImageFile(null);
    setShowAddProductModal(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setProcessing(true);
    
    const formData = new FormData();
    formData.append('name', name);
    formData.append('price', price);
    formData.append('stock_quantity', '5'); // Default to 5 for HP items
    formData.append('category_id', categoryId);
    formData.append('condition', 'new');
    formData.append('status', 'active');
    formData.append('description', description);
    formData.append('available_for_hire_purchase', '1');
    if (hpInterestRate) formData.append('hp_interest_rate', hpInterestRate);
    if (hpMinDepositPercent) formData.append('hp_min_deposit_percent', hpMinDepositPercent);
    if (hpMaxDurationMonths) formData.append('hp_max_duration_months', hpMaxDurationMonths);
    if (imageFile) formData.append('images[0]', imageFile);

    try {
      if (editingProductId) {
        await productService.adminUpdateProduct(editingProductId, formData);
        Swal.fire({ text: 'HP product updated successfully.' });
      } else {
        await productService.adminCreateProduct(formData);
        Swal.fire({ text: 'HP product created successfully.' });
      }
      setShowAddProductModal(false);
      resetForm();
      loadHpProducts();
    } catch (err) {
      Swal.fire({ text: String(err.response?.data?.message || 'Failed to save product.') });
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteProduct = async (uuid) => {
    const __confirmResult = await Swal.fire({ title: 'Are you sure?', text: 'Delete this HP product?', icon: 'warning', showCancelButton: true });
    if (!__confirmResult.isConfirmed) return;
    try {
      await productService.adminDeleteProduct(uuid);
      loadHpProducts();
    } catch (e) { Swal.fire({ text: String(e.message || 'Failed to delete.') }); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-secondary-900 dark:text-white flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-primary-500" /> Hire Purchase Management
          </h2>
          <p className="text-sm text-secondary-500 mt-1">Review customer configured order plans, confirm MoMo deposits, track monthly installments, and manage eligible products.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto items-stretch sm:items-center">
          {activeTab === 'applications' ? (
            <div className="relative w-full sm:w-72">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-secondary-400" />
              </div>
              <input
                type="text"
                className="block w-full pl-9 pr-3 py-2 border border-secondary-200 dark:border-secondary-700 rounded-lg text-sm bg-white dark:bg-secondary-900 text-secondary-900 dark:text-white placeholder-secondary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm"
                placeholder="Search plans by customer, phone, HIR ref..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          ) : (
            <>
              <select
                value={selectedProdCategory}
                onChange={(e) => setSelectedProdCategory(e.target.value)}
                className="border border-secondary-200 dark:border-secondary-700 rounded-lg text-sm bg-white dark:bg-secondary-900 text-secondary-900 dark:text-white px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm"
              >
                <option value="all">All Categories</option>
                {flattenCategories(categories).map(c => (
                  <option key={c.id || c.uuid} value={c.id || c.uuid}>
                    {c.level > 0 ? '\u00A0\u00A0'.repeat(c.level) + '↳ ' : ''}{c.name}
                  </option>
                ))}
              </select>
              <div className="relative w-full sm:w-60">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Search className="h-4 w-4 text-secondary-400" />
                </div>
                <input
                  type="text"
                  className="block w-full pl-9 pr-3 py-2 border border-secondary-200 dark:border-secondary-700 rounded-lg text-sm bg-white dark:bg-secondary-900 text-secondary-900 dark:text-white placeholder-secondary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm"
                  placeholder="Search HP products..."
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                />
              </div>
            </>
          )}
          <button onClick={() => {
            setEditingProductId(null);
            setName(''); setPrice(''); setCategoryId(''); setDescription('');
            setHpInterestRate(''); setHpMinDepositPercent(''); setHpMaxDurationMonths('');
            setImageFile(null); setImagePreview(null);
            setShowAddProductModal(true);
          }} className="premium-button-primary px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 shadow-sm whitespace-nowrap">
            <Plus className="w-4 h-4" /> Add HP Product
          </button>
        </div>
      </div>

      <div className="flex border-b border-secondary-200 dark:border-secondary-800 overflow-x-auto">
        <button
          onClick={() => setActiveTab('kyc_applications')}
          className={`px-5 py-3 font-semibold text-sm border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${activeTab === 'kyc_applications' ? 'border-primary-500 text-primary-600 dark:text-primary-400' : 'border-transparent text-secondary-500 hover:text-secondary-700 dark:text-secondary-400 dark:hover:text-secondary-200'}`}
        >
          <span>Applications</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold">
            {kycApps.filter(k => k.status === 'pending').length} pending
          </span>
        </button>
        <button
          onClick={() => { setActiveTab('applications'); setPage(1); }}
          className={`px-5 py-3 font-semibold text-sm border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${activeTab === 'applications' ? 'border-primary-500 text-primary-600 dark:text-primary-400' : 'border-transparent text-secondary-500 hover:text-secondary-700 dark:text-secondary-400 dark:hover:text-secondary-200'}`}
        >
          <span>Order Plans</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-primary-100 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 font-bold">
            {applications.length}
          </span>
        </button>
        <button
          onClick={() => { setActiveTab('products'); setProdPage(1); }}
          className={`px-5 py-3 font-semibold text-sm border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${activeTab === 'products' ? 'border-primary-500 text-primary-600 dark:text-primary-400' : 'border-transparent text-secondary-500 hover:text-secondary-700 dark:text-secondary-400 dark:hover:text-secondary-200'}`}
        >
          <span>HP Products</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-secondary-100 dark:bg-secondary-800 text-secondary-600 dark:text-secondary-400 font-bold">
            {hpProducts.length}
          </span>
        </button>
      </div>

      {activeTab === 'kyc_applications' && (() => {
        const filteredKyc = kycApps.filter(k => {
          const q = searchTerm.toLowerCase();
          const matchQ = !q || (k.name || '').toLowerCase().includes(q) || (k.email || '').toLowerCase().includes(q) || (k.phone || '').toLowerCase().includes(q) || (k.ghana_card_number || '').toLowerCase().includes(q);
          if (!matchQ) return false;
          if (kycStatusFilter === 'all') return true;
          return k.status === kycStatusFilter;
        });

        return (
          <div className="space-y-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
              {[
                { id: 'all', label: 'All Applications', count: kycApps.length },
                { id: 'pending', label: 'Pending Review', count: kycApps.filter(k => k.status === 'pending').length },
                { id: 'approved', label: 'Approved', count: kycApps.filter(k => k.status === 'approved').length },
                { id: 'rejected', label: 'Rejected', count: kycApps.filter(k => k.status === 'rejected').length },
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => setKycStatusFilter(t.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                    kycStatusFilter === t.id
                      ? 'bg-primary-500 text-white shadow-sm'
                      : 'bg-white dark:bg-secondary-900 border border-secondary-200 dark:border-secondary-800 text-secondary-600 dark:text-secondary-400 hover:bg-secondary-50'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className={`text-[10px] px-1.5 rounded-full ${kycStatusFilter === t.id ? 'bg-black/20 text-white' : 'bg-secondary-100 dark:bg-secondary-800'}`}>{t.count}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                {loadingKyc ? (
                  <div className="flex justify-center py-12"><RefreshCw className="w-8 h-8 text-primary-500 animate-spin" /></div>
                ) : filteredKyc.length === 0 ? (
                  <div className="p-8 border border-secondary-200 dark:border-secondary-800 rounded-2xl text-center bg-white dark:bg-secondary-900 text-secondary-500 font-semibold">
                    No customer verification applications found.
                  </div>
                ) : (
                  <div className="bg-white dark:bg-secondary-900 border border-secondary-200 dark:border-secondary-800 rounded-2xl overflow-x-auto shadow-sm">
                    <table className="w-full min-w-[640px] text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-secondary-50 dark:bg-secondary-850 border-b border-secondary-200 dark:border-secondary-800 text-secondary-500 font-bold uppercase tracking-wider text-xxs">
                          <th className="p-4">Applicant</th>
                          <th className="p-4">ID Type / PIN</th>
                          <th className="p-4">Status</th>
                          <th className="p-4">Rejections</th>
                          <th className="p-4 text-right">Review</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-secondary-100 dark:divide-secondary-800">
                        {filteredKyc.map(k => (
                          <tr key={k.uuid} className={`hover:bg-secondary-50/50 dark:hover:bg-secondary-800/30 ${selectedKyc?.uuid === k.uuid ? 'bg-primary-50/40 dark:bg-primary-950/20' : ''}`}>
                            <td className="p-4">
                              <div className="font-bold text-secondary-900 dark:text-white">{k.name || 'Customer'}</div>
                              <div className="text-xs text-secondary-500">{k.phone || k.email}</div>
                            </td>
                            <td className="p-4">
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-secondary-100 dark:bg-secondary-800 text-secondary-700 dark:text-secondary-300">
                                {k.applicant_type === 'student' ? 'Student ID' : 'Ghana Card'}
                              </span>
                              <div className="text-xs font-mono text-secondary-600 dark:text-secondary-400 mt-1">
                                {k.applicant_type === 'student' ? (k.student_id || '—') : (k.ghana_card_number || '—')}
                              </div>
                            </td>
                            <td className="p-4">
                              <span className={`text-xxs px-2.5 py-1 rounded-full font-bold uppercase ${
                                k.status === 'approved' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400'
                                : k.status === 'rejected' ? 'bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/30 dark:text-amber-400'
                              }`}>
                                {k.status}
                              </span>
                            </td>
                            <td className="p-4 text-xs font-bold text-secondary-600 dark:text-secondary-400">
                              {k.verification_attempts || 0} / 3
                            </td>
                            <td className="p-4 text-right">
                              <div className="inline-flex items-center gap-1.5 justify-end">
                                <button
                                  onClick={() => setSelectedKyc(k)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary-500 hover:bg-primary-600 text-secondary-950 inline-flex items-center gap-1 shadow-sm"
                                >
                                  <Eye className="w-3.5 h-3.5" /> Inspect
                                </button>
                                <button
                                  onClick={() => handleDeleteKyc(k)}
                                  disabled={processing}
                                  title="Delete application"
                                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 border border-red-200 dark:border-red-900/50 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Applicant Details & Document Viewer */}
              <div>
                {selectedKyc ? (
                  <div className="bg-white dark:bg-secondary-900 border border-secondary-200 dark:border-secondary-800 rounded-2xl p-5 shadow-sm space-y-4">
                    <div className="flex items-start justify-between border-b border-secondary-100 dark:border-secondary-800 pb-3">
                      <div>
                        <h3 className="font-extrabold text-secondary-900 dark:text-white">{selectedKyc.name}</h3>
                        <p className="text-xs text-secondary-500">{selectedKyc.email} &bull; {selectedKyc.phone || 'No phone'}</p>
                      </div>
                      <button onClick={() => setSelectedKyc(null)} className="text-secondary-400 hover:text-secondary-700"><X className="w-4 h-4" /></button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      {selectedKyc.applicant_type === 'student' ? (
                        <>
                          <div><span className="text-secondary-400 block">Student ID</span><span className="font-mono font-bold">{selectedKyc.student_id || '—'}</span></div>
                          <div><span className="text-secondary-400 block">Course</span><span className="font-bold">{selectedKyc.student_course || '—'}</span></div>
                          <div><span className="text-secondary-400 block">Level</span><span className="font-bold">{selectedKyc.student_level || '—'}</span></div>
                        </>
                      ) : (
                        <>
                          <div><span className="text-secondary-400 block">Ghana Card PIN</span><span className="font-mono font-bold">{selectedKyc.ghana_card_number || '—'}</span></div>
                          <div><span className="text-secondary-400 block">Digital Address</span><span className="font-bold">{selectedKyc.digital_address || '—'}</span></div>
                          <div><span className="text-secondary-400 block">Occupation</span><span className="font-bold">{selectedKyc.occupation || '—'}</span></div>
                          <div><span className="text-secondary-400 block">Monthly Income</span><span className="font-bold">{selectedKyc.monthly_income ? `GHS ${Number(selectedKyc.monthly_income).toLocaleString()}` : '—'}</span></div>
                          <div className="col-span-2"><span className="text-secondary-400 block">Next of Kin</span><span className="font-bold">{selectedKyc.next_of_kin_name || '—'} ({selectedKyc.next_of_kin_relation || '—'}) &bull; {selectedKyc.next_of_kin_phone || '—'}</span></div>
                        </>
                      )}
                    </div>

                    {/* Uploaded KYC Documents */}
                    <div className="space-y-2 pt-2 border-t border-secondary-100 dark:border-secondary-800">
                      <span className="text-[11px] font-extrabold uppercase text-secondary-500">Submitted Documents</span>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { label: 'Ghana Card Front', url: selectedKyc.ghana_card_front_url },
                          { label: 'Ghana Card Back', url: selectedKyc.ghana_card_back_url },
                          { label: 'Live Selfie', url: selectedKyc.selfie_url },
                          { label: 'Student ID Card', url: selectedKyc.student_id_picture_url },
                        ].filter(d => d.url).map(doc => (
                          <button
                            key={doc.label}
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="group block w-full text-left rounded-xl overflow-hidden border border-secondary-200 dark:border-secondary-700 bg-secondary-50 dark:bg-secondary-800 hover:border-primary-500 transition-colors"
                          >
                            <img src={doc.url} alt={doc.label} className="w-full h-24 object-cover group-hover:scale-105 transition-transform" />
                            <div className="px-2 py-1 text-[10px] font-bold text-center text-primary-600 dark:text-primary-400 truncate">
                              {doc.label}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {selectedKyc.verification_rejection_reason && (
                      <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                        <strong>Last Rejection Reason ({selectedKyc.verification_attempts || 0}/3):</strong> {selectedKyc.verification_rejection_reason}
                      </div>
                    )}

                    <div className="flex gap-2 pt-2">
                      {selectedKyc.status !== 'approved' && (
                        <button
                          onClick={() => handleApproveKyc(selectedKyc)}
                          disabled={processing}
                          className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <CheckCircle className="w-4 h-4" /> Approve
                        </button>
                      )}
                      {selectedKyc.status !== 'rejected' && (
                        <button
                          onClick={() => handleRejectKyc(selectedKyc)}
                          disabled={processing}
                          className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <X className="w-4 h-4" /> Reject
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-8 border border-dashed border-secondary-300 dark:border-secondary-700 rounded-2xl text-center text-xs text-secondary-500">
                    Click <strong>Inspect</strong> on an applicant to view their Ghana Card, Selfie, and approve or reject their application.
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {activeTab === 'applications' && (
        <div className="space-y-4">
          {/* Order Plans Status Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            {[
              { id: 'all', label: 'All Plans', count: applications.length },
              { id: 'pending_deposit', label: 'Pending MoMo Deposit', count: applications.filter(a => !a.deposit_paid_at && a.status !== 'rejected').length },
              { id: 'active', label: 'Active Running', count: applications.filter(a => a.status === 'active').length },
              { id: 'completed', label: 'Completed', count: applications.filter(a => a.status === 'completed').length },
              { id: 'rejected', label: 'Rejected', count: applications.filter(a => a.status === 'rejected').length },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => { setAppStatusFilter(tab.id); setPage(1); }}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  appStatusFilter === tab.id
                    ? 'bg-primary-500 text-white shadow-sm'
                    : 'bg-white dark:bg-secondary-900 border border-secondary-200 dark:border-secondary-800 text-secondary-600 dark:text-secondary-400 hover:bg-secondary-50'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${appStatusFilter === tab.id ? 'bg-black/20 text-white' : 'bg-secondary-100 dark:bg-secondary-800 text-secondary-600 dark:text-secondary-400'}`}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              {loading ? (
                <div className="flex justify-center py-12"><RefreshCw className="w-8 h-8 text-primary-500 animate-spin" /></div>
              ) : applications.length === 0 ? (
                <div className="p-8 border border-secondary-200 dark:border-secondary-800 rounded-xl text-center bg-white dark:bg-secondary-900 text-secondary-500 dark:text-secondary-400 font-semibold">
                  No hire purchase order plans configured yet.
                </div>
              ) : filteredApps.length === 0 ? (
                <div className="p-8 border border-secondary-200 dark:border-secondary-800 rounded-xl text-center bg-white dark:bg-secondary-900 text-secondary-500 dark:text-secondary-400 font-semibold">
                  No order plans found matching "{searchTerm || appStatusFilter}".
                </div>
              ) : (
                <div className="bg-white dark:bg-secondary-900 border border-secondary-200 dark:border-secondary-800 rounded-2xl overflow-x-auto shadow-sm">
                  <table className="w-full min-w-[700px] text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-secondary-50 dark:bg-secondary-850 border-b border-secondary-200 dark:border-secondary-800 text-secondary-500 font-bold uppercase tracking-wider text-xxs">
                        <th className="p-4">Customer</th>
                        <th className="p-4">Configured Product</th>
                        <th className="p-4">Plan Terms</th>
                        <th className="p-4">MoMo Deposit & Ref</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-100 dark:divide-secondary-800">
                      {paginatedApps.map((app) => (
                        <tr key={app.uuid} className="hover:bg-secondary-50/50 dark:hover:bg-secondary-800/30 transition-colors">
                          <td className="p-4">
                            <div className="font-bold text-secondary-900 dark:text-white">{app.user?.name || 'Customer'}</div>
                            <div className="text-xs text-secondary-500">{app.user?.phone || app.user?.email || 'N/A'}</div>
                            <span className="inline-block mt-1 text-[10px] px-2 py-0.5 rounded font-bold uppercase bg-secondary-100 dark:bg-secondary-800 text-secondary-600 dark:text-secondary-400">
                              {app.applicant_type === 'student' ? 'Student' : 'Ghana Card'}
                            </span>
                          </td>
                          <td className="p-4">
                            <div className="font-semibold text-secondary-900 dark:text-white line-clamp-1" title={app.product?.name}>
                              {app.product?.name}
                            </div>
                            <div className="text-xs text-secondary-500">
                              Price: GHS {parseFloat(app.product_price || app.product?.price || 0).toLocaleString()}
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="font-extrabold text-secondary-900 dark:text-white">
                              GHS {parseFloat(app.total_amount || 0).toLocaleString()}
                            </div>
                            <div className="text-xs text-secondary-500">
                              {app.duration_months} Mos @ GHS {parseFloat(app.monthly_installment || 0).toLocaleString()}/mo
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">
                              {app.deposit_reference || ('HIR-' + app.uuid.slice(0, 8).toUpperCase())}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-xs font-semibold text-secondary-700 dark:text-secondary-300">
                                GHS {parseFloat(app.deposit_amount || 0).toLocaleString()}
                              </span>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold uppercase ${
                                app.deposit_paid_at
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400'
                              }`}>
                                {app.deposit_paid_at ? 'Paid' : 'Unpaid'}
                              </span>
                            </div>
                          </td>
                          <td className="p-4">
                            <span className={`text-xxs px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${
                              app.status === 'active'
                                ? 'bg-emerald-100 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-400'
                                : app.status === 'completed'
                                  ? 'bg-blue-100 dark:bg-blue-950/20 text-blue-800 dark:text-blue-400'
                                  : 'bg-amber-100 dark:bg-amber-950/20 text-amber-800 dark:text-amber-400'
                            }`}>
                              {app.status}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {!app.deposit_paid_at && app.status === 'pending' && (
                                <button
                                  onClick={() => handleConfirmDeposit(app)}
                                  disabled={processing}
                                  title="Confirm MoMo Deposit payment"
                                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 shadow-sm active:scale-95 transition-all whitespace-nowrap"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  <span>Confirm MoMo</span>
                                </button>
                              )}
                              <button
                                onClick={() => handleSelectApp(app)}
                                title="View Plan Details & Installment Schedule"
                                className="p-1.5 text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-950/20 rounded-lg transition-colors"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <DotPagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
                </div>
              )}
            </div>

          <div>
            {selectedApp ? (
              <aside className="bg-white dark:bg-secondary-900 border border-secondary-200 dark:border-secondary-800 rounded-2xl p-6 transition-colors shadow-sm">
                <h3 className="font-bold text-secondary-900 dark:text-white mb-4">Application Details</h3>
                <div className="space-y-4">
                  <div>
                    <span className="block text-xxs text-secondary-500 uppercase font-bold tracking-wider">Customer</span>
                    <span className="text-sm font-semibold text-secondary-900 dark:text-white">{selectedApp.user?.name}</span>
                    <span className="block text-xs text-secondary-500">{selectedApp.user?.email} • {selectedApp.user?.phone || 'No phone'}</span>
                  </div>

                  {/* Verification & KYC Snapshot */}
                  <div className="p-3 rounded-xl bg-secondary-50 dark:bg-secondary-800/60 border border-secondary-200/60 dark:border-secondary-700/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xxs font-bold uppercase tracking-wider text-secondary-400">KYC Profile</span>
                      <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                        selectedApp.applicant_type === 'general' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                      }`}>
                        {selectedApp.applicant_type === 'general' ? 'Ghana Card' : 'Student'}
                      </span>
                    </div>

                    {selectedApp.applicant_type === 'general' ? (
                      <div className="space-y-1.5 text-xs text-secondary-700 dark:text-secondary-300">
                        <div><strong>Card PIN:</strong> <span className="font-mono">{selectedApp.ghana_card_number || selectedApp.user?.ghana_card_number || 'N/A'}</span></div>
                        <div><strong>GPS Address:</strong> {selectedApp.digital_address || selectedApp.user?.digital_address || 'N/A'}</div>
                        <div><strong>Occupation:</strong> {selectedApp.user?.occupation || 'N/A'} {selectedApp.user?.employer_name ? `(${selectedApp.user.employer_name})` : ''}</div>
                        {selectedApp.user?.monthly_income && <div><strong>Monthly Income:</strong> GHS {parseFloat(selectedApp.user.monthly_income).toLocaleString()}</div>}
                        <div><strong>Next of Kin:</strong> {selectedApp.user?.next_of_kin_name || 'N/A'} ({selectedApp.user?.next_of_kin_phone || 'N/A'})</div>

                        <div className="flex flex-wrap gap-2 pt-1 border-t border-secondary-200/50 dark:border-secondary-700/50">
                          {selectedApp.user?.ghana_card_front_url && (
                            <button type="button" onClick={() => setPreviewDoc({ label: 'Ghana Card Front', url: selectedApp.user.ghana_card_front_url })} className="text-[11px] font-bold text-primary-600 hover:underline">View Ghana Card Front</button>
                          )}
                          {selectedApp.user?.ghana_card_back_url && (
                            <button type="button" onClick={() => setPreviewDoc({ label: 'Ghana Card Back', url: selectedApp.user.ghana_card_back_url })} className="text-[11px] font-bold text-primary-600 hover:underline">View Back</button>
                          )}
                          {selectedApp.user?.selfie_url && (
                            <button type="button" onClick={() => setPreviewDoc({ label: 'Live Selfie', url: selectedApp.user.selfie_url })} className="text-[11px] font-bold text-emerald-600 hover:underline">View Live Selfie</button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5 text-xs text-secondary-700 dark:text-secondary-300">
                        <div><strong>Student ID:</strong> <span className="font-mono">{selectedApp.user?.student_id || 'N/A'}</span></div>
                        <div><strong>Course & Level:</strong> {selectedApp.user?.student_course || 'N/A'} ({selectedApp.user?.student_level || 'N/A'})</div>
                        {selectedApp.user?.student_id_picture_url && (
                          <div className="pt-1">
                            <button type="button" onClick={() => setPreviewDoc({ label: 'Student ID Card', url: selectedApp.user.student_id_picture_url })} className="text-[11px] font-bold text-primary-600 hover:underline">View Student ID Card</button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <span className="block text-xxs text-secondary-500 uppercase font-bold tracking-wider">Product Name</span>
                    <span className="text-sm font-semibold text-secondary-900 dark:text-white">{selectedApp.product?.name}</span>
                  </div>
                  <div>
                    <span className="block text-xxs text-secondary-500 uppercase font-bold tracking-wider">Total Amount</span>
                    <span className="text-sm font-semibold text-secondary-900 dark:text-white">GHS {parseFloat(selectedApp.total_amount || 0).toLocaleString()}</span>
                  </div>
                  <div className="p-3 bg-secondary-50 dark:bg-secondary-800/40 rounded-xl space-y-1.5 border border-secondary-100 dark:border-secondary-800">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-secondary-500 font-semibold uppercase text-xxs">Deposit Required:</span>
                      <span className="font-extrabold text-secondary-900 dark:text-white">
                        GHS {parseFloat(selectedApp.deposit_amount || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-secondary-500 font-semibold uppercase text-xxs">Deposit Status:</span>
                      <span className={`px-2 py-0.5 rounded-full text-xxs font-bold uppercase ${selectedApp.deposit_paid_at ? 'bg-emerald-100 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400' : 'bg-amber-100 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400'}`}>
                        {selectedApp.deposit_paid_at ? 'Paid' : 'Unpaid'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs pt-1 border-t border-secondary-200 dark:border-secondary-700">
                      <span className="text-secondary-500 font-semibold uppercase text-xxs">Payment Reference:</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xxs">
                        {selectedApp.deposit_reference || ('HIR-' + selectedApp.uuid.slice(0, 8).toUpperCase())}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="block text-xxs text-secondary-500 uppercase font-bold tracking-wider">Monthly Installment ({selectedApp.duration_months} Months)</span>
                    <span className="text-sm font-semibold text-secondary-900 dark:text-white">GHS {parseFloat(selectedApp.monthly_installment || 0).toLocaleString()}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/10">
                    <div>
                      <span className="block text-xxs text-secondary-500 uppercase font-bold tracking-wider">Payment Plan</span>
                      <span className="text-sm font-bold text-amber-700 dark:text-amber-400 uppercase">{selectedApp.payment_schedule || 'monthly'}</span>
                      <span className="block text-[10px] text-secondary-500">Balance: GHS {parseFloat(selectedApp.balance_remaining || 0).toLocaleString()}</span>
                    </div>
                    {['pending', 'active'].includes(selectedApp.status?.value || selectedApp.status) && parseFloat(selectedApp.balance_remaining || 0) > 0 && selectedApp.installments?.some(i => i.status !== 'paid') && (
                      <button
                        type="button"
                        onClick={() => handleChangeSchedule(selectedApp)}
                        disabled={processing}
                        className="px-3 py-1.5 text-[11px] font-bold rounded-lg bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-transform active:scale-95 disabled:opacity-60"
                      >
                        Change Plan
                      </button>
                    )}
                  </div>

                  <div>
                    <span className="block text-xxs text-secondary-500 uppercase font-bold tracking-wider">Customer Notes</span>
                    <p className="text-sm text-secondary-700 dark:text-secondary-300">{selectedApp.notes || 'None'}</p>
                  </div>

                  {/* Installments Breakdown if loaded */}
                  {selectedApp.installments && selectedApp.installments.length > 0 && (
                    <div className="pt-2 border-t border-secondary-100 dark:border-secondary-800 space-y-2">
                      <span className="block text-xxs text-secondary-500 uppercase font-bold tracking-wider">
                        Installments Schedule ({selectedApp.installments.filter(i => i.status === 'paid').length}/{selectedApp.installments.length} Paid)
                      </span>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {selectedApp.installments.map((inst) => (
                          <div key={inst.id} className="p-2 bg-secondary-50 dark:bg-secondary-800/40 rounded-lg flex items-center justify-between text-xs border border-secondary-100 dark:border-secondary-800">
                            <div>
                              <div className="font-bold text-secondary-900 dark:text-white">
                                #{inst.installment_number}: GHS {parseFloat(inst.amount_due || 0).toFixed(2)}
                              </div>
                              <div className="text-[10px] text-secondary-500">
                                Due: {inst.due_date || 'N/A'}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {inst.status === 'paid' ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400">
                                  PAID
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleConfirmInstallment(selectedApp, inst)}
                                  disabled={processing}
                                  className="px-2 py-1 text-[10px] font-bold rounded bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm transition-transform active:scale-95"
                                >
                                  Confirm MoMo
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <div className="pt-4 border-t border-secondary-100 dark:border-secondary-800 space-y-2">
                    {/* Confirm Deposit Button if unpaid */}
                    {!selectedApp.deposit_paid_at && selectedApp.status === 'pending' && (
                      <button 
                        onClick={() => handleConfirmDeposit(selectedApp)}
                        disabled={processing} 
                        className="w-full py-2.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                      >
                        <CheckCircle className="w-4 h-4" /> Confirm MoMo Deposit & Activate
                      </button>
                    )}

                    {selectedApp.status !== 'active' && (
                      <button 
                        onClick={() => handleUpdateStatus(selectedApp.uuid, 'active')}
                        disabled={processing} 
                        className="w-full premium-button-primary py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle className="w-4 h-4" /> Approve Agreement
                      </button>
                    )}

                    {(selectedApp.status?.value || selectedApp.status) === 'pending' && (
                      <button 
                        onClick={() => handleUpdateStatus(selectedApp.uuid, 'rejected')}
                        disabled={processing} 
                        className="w-full bg-accent-50 dark:bg-accent-950/20 text-accent-600 hover:bg-accent-100 py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <X className="w-4 h-4" /> Reject Application
                      </button>
                    )}

                    {!(selectedApp.deposit_paid_at && parseFloat(selectedApp.deposit_amount || 0) > 0)
                      && !(selectedApp.installments || []).some(i => i.status === 'paid') && (
                      <button
                        onClick={() => handleDeletePlan(selectedApp)}
                        disabled={processing}
                        className="w-full border border-red-200 dark:border-red-900/50 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-4 h-4" /> Delete Plan
                      </button>
                    )}
                  </div>
                </div>
              </aside>
            ) : (
              <div className="bg-white dark:bg-secondary-900 border border-dashed border-secondary-200 dark:border-secondary-800 p-8 rounded-2xl text-center text-xs text-secondary-500 dark:text-secondary-400">
                Select an application to review details and take action.
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {activeTab === 'products' && (
        <div className="space-y-4">
          {loadingProducts ? (
            <div className="flex justify-center py-12"><RefreshCw className="w-8 h-8 text-primary-500 animate-spin" /></div>
          ) : hpProducts.length === 0 ? (
            <div className="p-12 border border-secondary-200 dark:border-secondary-800 rounded-xl text-center bg-white dark:bg-secondary-900 text-secondary-500 dark:text-secondary-400 font-semibold flex flex-col items-center">
              <Briefcase className="w-12 h-12 mb-3 text-secondary-300" />
              <p>No products are currently available for Hire Purchase.</p>
              <button onClick={() => setShowAddProductModal(true)} className="mt-4 text-primary-600 font-bold hover:underline">Post the first one</button>
            </div>
          ) : filteredHpProducts.length === 0 ? (
            <div className="p-12 border border-secondary-200 dark:border-secondary-800 rounded-xl text-center bg-white dark:bg-secondary-900 text-secondary-500 dark:text-secondary-400 font-semibold">
              No hire purchase products match your filter criteria.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {paginatedHpProducts.map(p => (
                <div key={p.id || p.uuid} className="bg-white dark:bg-secondary-900 border border-secondary-200 dark:border-secondary-800 rounded-xl overflow-hidden shadow-sm flex flex-col">
                  <div className="h-48 bg-secondary-100 dark:bg-secondary-800 relative">
                    {p.primary_image ? (
                      <img src={p.primary_image} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-8 h-8 text-secondary-300 absolute inset-0 m-auto" />
                    )}
                    <div className="absolute top-2 right-2 bg-blue-500 text-white text-xxs font-bold px-2 py-1 rounded shadow-sm">HP AVAILABLE</div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <h3 className="font-bold text-secondary-900 dark:text-white line-clamp-1">{p.name}</h3>
                    <p className="text-primary-600 dark:text-primary-400 font-bold mt-1">GHS {parseFloat(p.price || 0).toLocaleString()}</p>
                    <div className="mt-auto pt-4 flex justify-end gap-1">
                      <button onClick={() => handleEditProduct(p)} className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg" title="Edit HP Product">
                        <Edit className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDeleteProduct(p.id || p.uuid)} className="p-2 text-accent-600 hover:bg-accent-50 dark:hover:bg-accent-950/30 rounded-lg" title="Delete HP Product">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
                ))}
              </div>
              <DotPagination currentPage={prodPage} totalPages={totalProdPages} onPageChange={setProdPage} />
            </div>
          )}
        </div>
      )}

      {/* Post Product Modal */}
      {showAddProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-secondary-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-secondary-900 border border-secondary-200 dark:border-secondary-800 rounded-2xl w-full max-w-lg shadow-2xl relative mt-20">
            <button onClick={() => { setShowAddProductModal(false); resetForm(); }} className="absolute top-4 right-4 p-1 rounded-md hover:bg-secondary-100 dark:hover:bg-secondary-800 text-secondary-500"><X className="w-5 h-5" /></button>
            <div className="p-6">
              <h3 className="font-bold text-xl text-secondary-900 dark:text-white mb-1">{editingProductId ? 'Edit Hire Purchase Product' : 'Post Hire Purchase Product'}</h3>
              <p className="text-xs text-secondary-500 mb-6">{editingProductId ? 'Update product installment terms and details.' : 'Create a product listing that customers can apply to pay for in installments.'}</p>
              
              <form onSubmit={handleSaveProduct} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-secondary-500 uppercase mb-1.5">Product Name</label>
                  <input type="text" required value={name} onChange={e => setName(e.target.value)} className="w-full p-2.5 border border-secondary-300 dark:border-secondary-700 rounded-lg bg-secondary-50 dark:bg-secondary-800 text-sm focus:ring-2 focus:ring-primary-500" placeholder="e.g. Samsung Galaxy S23" />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-secondary-500 uppercase mb-1.5">Full Price (GHS)</label>
                    <input type="number" required min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} className="w-full p-2.5 border border-secondary-300 dark:border-secondary-700 rounded-lg bg-secondary-50 dark:bg-secondary-800 text-sm focus:ring-2 focus:ring-primary-500" placeholder="0.00" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-secondary-500 uppercase mb-1.5">Category</label>
                    <CategorySelector 
                      categories={categories}
                      value={categoryId}
                      onChange={setCategoryId}
                      required={true}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-secondary-500 uppercase mb-1.5" title="e.g. 5 for 5%">Interest Rate (%)</label>
                      <input type="number" min="0" step="0.01" value={hpInterestRate} onChange={e => setHpInterestRate(e.target.value)} className="w-full p-2.5 border border-secondary-300 dark:border-secondary-700 rounded-lg bg-secondary-50 dark:bg-secondary-800 text-sm focus:ring-2 focus:ring-primary-500" placeholder="e.g. 5.0" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-secondary-500 uppercase mb-1.5" title="Minimum deposit percentage">Min Deposit (%)</label>
                      <input type="number" min="0" step="0.01" value={hpMinDepositPercent} onChange={e => setHpMinDepositPercent(e.target.value)} className="w-full p-2.5 border border-secondary-300 dark:border-secondary-700 rounded-lg bg-secondary-50 dark:bg-secondary-800 text-sm focus:ring-2 focus:ring-primary-500" placeholder="e.g. 20.0" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-secondary-500 uppercase mb-1.5" title="Maximum duration allowed">Max Duration (Mos)</label>
                      <input type="number" min="1" step="1" value={hpMaxDurationMonths} onChange={e => setHpMaxDurationMonths(e.target.value)} className="w-full p-2.5 border border-secondary-300 dark:border-secondary-700 rounded-lg bg-secondary-50 dark:bg-secondary-800 text-sm focus:ring-2 focus:ring-primary-500" placeholder="e.g. 12" />
                    </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-secondary-500 uppercase mb-1.5">Product Description</label>
                  <textarea rows={3} required value={description} onChange={e => setDescription(e.target.value)} className="w-full p-2.5 border border-secondary-300 dark:border-secondary-700 rounded-lg bg-secondary-50 dark:bg-secondary-800 text-sm focus:ring-2 focus:ring-primary-500" placeholder="Describe the item features..." />
                </div>

                <div>
                  <label className="block text-xs font-bold text-secondary-500 uppercase mb-1.5">Product Image</label>
                  <div className="flex items-center gap-4">
                    {imagePreview ? (
                      <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-secondary-200">
                        <img src={imagePreview} alt="preview" className="w-full h-full object-cover" />
                        <button type="button" onClick={() => { setImageFile(null); setImagePreview(null); }} className="absolute top-1 right-1 bg-accent-500 text-white rounded-full p-0.5"><X className="w-3 h-3" /></button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => fileInputRef.current?.click()} className="w-20 h-20 rounded-lg border-2 border-dashed border-secondary-300 dark:border-secondary-700 flex flex-col items-center justify-center text-secondary-400 hover:border-primary-500 hover:text-primary-500">
                        <Upload className="w-5 h-5" />
                        <span className="text-xxs mt-1">Upload</span>
                      </button>
                    )}
                    <p className="text-xs text-secondary-500 max-w-[200px]">Upload a clear photo of the product.</p>
                  </div>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
                </div>

                <button type="submit" disabled={processing} className="w-full premium-button-primary py-3 rounded-xl font-bold flex items-center justify-center gap-2 mt-4">
                  {processing ? <RefreshCw className="w-5 h-5 animate-spin" /> : (editingProductId ? 'Save Changes' : 'Publish HP Product')}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Full-size Document Lightbox Modal (shared across Applications & Order Plans tabs) */}
      {previewDoc && (
        <div
          onClick={() => setPreviewDoc(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-secondary-900 rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl border border-secondary-200 dark:border-secondary-800"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-secondary-200 dark:border-secondary-800">
              <h4 className="font-extrabold text-sm text-secondary-900 dark:text-white">{previewDoc.label}</h4>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-lg hover:bg-secondary-100 dark:hover:bg-secondary-800 text-secondary-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-secondary-950 flex items-center justify-center max-h-[80vh] overflow-auto">
              <img
                src={previewDoc.url}
                alt={previewDoc.label}
                className="max-w-full max-h-[72vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminHirePurchase;

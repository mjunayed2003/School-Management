'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { CanteenMenuTab } from './_components/CanteenMenuTab';
import { CanteenPosTab } from './_components/CanteenPosTab';
import { CanteenRegisterTab } from './_components/CanteenRegisterTab';
import { CanteenSummaryCards } from './_components/CanteenSummaryCards';
import { CanteenWalletsTab } from './_components/CanteenWalletsTab';
import {
  extractArray,
  extractPaginated,
  type CanteenCategoryValue,
  type CanteenSale,
  type CanteenTab,
  type DailyRegister,
  type MenuItem,
  type StudentOption,
  type WalletSummary,
} from './_components/types';

export default function CanteenDashboardPage() {
  const { bi } = useDashboardI18n();
  const { hasAnyPermission } = useAuth();
  const canViewCanteen = hasAnyPermission([
    'canteen.read',
    'canteen.manage',
    'canteen.pos',
    'canteen.sell',
  ]);
  const [activeTab, setActiveTab] = useState<CanteenTab>('menu');

  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [totalMenuItems, setTotalMenuItems] = useState(0);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [sales, setSales] = useState<CanteenSale[]>([]);
  const [totalSalesCount, setTotalSalesCount] = useState(0);
  const [todayRegister, setTodayRegister] = useState<DailyRegister | null>(null);

  const [walletStudentId, setWalletStudentId] = useState('');
  const [studentWallet, setStudentWallet] = useState<WalletSummary | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyMenuId, setBusyMenuId] = useState<string | null>(null);
  const [busySaleId, setBusySaleId] = useState<string | null>(null);

  // Filters
  const [menuSearchInput, setMenuSearchInput] = useState('');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState('');
  const [appliedMenuQuery, setAppliedMenuQuery] = useState('');

  const [salesSearchInput, setSalesSearchInput] = useState('');
  const [salesStatusFilter, setSalesStatusFilter] = useState('');
  const [appliedSalesQuery, setAppliedSalesQuery] = useState('');

  const showMessage = useCallback((type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  }, []);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError ? err.userMessage : fallback,
    [],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    const menuParams = new URLSearchParams({ limit: '50' });
    if (appliedMenuQuery.trim()) menuParams.set('q', appliedMenuQuery.trim());
    if (menuCategoryFilter) menuParams.set('category', menuCategoryFilter);

    const salesParams = new URLSearchParams({ limit: '50' });
    if (appliedSalesQuery.trim()) salesParams.set('q', appliedSalesQuery.trim());
    if (salesStatusFilter) salesParams.set('status', salesStatusFilter);

    try {
      const [mRes, sRes, rRes, slRes] = await Promise.allSettled([
        apiClient.get<unknown>(`/api/v1/canteen/menu?${menuParams.toString()}`),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
        apiClient.get<DailyRegister | null>('/api/v1/canteen/register/today'),
        apiClient.get<unknown>(`/api/v1/canteen/sales?${salesParams.toString()}`),
      ]);

      if (mRes.status === 'fulfilled') {
        const parsed = extractPaginated<MenuItem>(mRes.value);
        setMenu(parsed.items);
        setTotalMenuItems(parsed.total);
      }
      if (sRes.status === 'fulfilled') {
        const list = extractArray<StudentOption>(sRes.value);
        setStudents(list);
        if (list.length > 0 && !walletStudentId) setWalletStudentId(list[0]!.id);
      }
      if (rRes.status === 'fulfilled') {
        setTodayRegister(rRes.value ?? null);
      } else {
        setTodayRegister(null);
      }
      if (slRes.status === 'fulfilled') {
        const parsed = extractPaginated<CanteenSale>(slRes.value);
        setSales(parsed.items);
        setTotalSalesCount(parsed.total);
      }
    } finally {
      setLoading(false);
    }
  }, [appliedMenuQuery, appliedSalesQuery, menuCategoryFilter, salesStatusFilter, walletStudentId]);

  const loadStudentWallet = useCallback(async (studentId: string) => {
    if (!studentId) {
      setStudentWallet(null);
      return;
    }
    setLoadingWallet(true);
    try {
      const res = await apiClient.get<WalletSummary>(
        `/api/v1/canteen/wallets/student/${studentId}`,
      );
      setStudentWallet(res ?? null);
    } catch {
      setStudentWallet(null);
    } finally {
      setLoadingWallet(false);
    }
  }, []);

  useEffect(() => {
    if (!canViewCanteen) {
      setLoading(false);
      return;
    }
    void loadData();
  }, [canViewCanteen, loadData]);

  useEffect(() => {
    if (!canViewCanteen) return;
    if (activeTab === 'wallets' && walletStudentId) {
      void loadStudentWallet(walletStudentId);
    }
  }, [canViewCanteen, activeTab, walletStudentId, loadStudentWallet]);

  const handleCreateMenuItem = async (payload: {
    code: string;
    name: string;
    nameBn?: string;
    category: CanteenCategoryValue;
    priceMinorUnits: number;
    costMinorUnits?: number;
    isAvailable: boolean;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/canteen/menu', payload);
      showMessage('success', bi('Menu item added successfully.', 'খাবারের আইটেম যোগ হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to add menu item.', 'আইটেম যোগ করতে ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    setBusyMenuId(item.id);
    try {
      const next = item.isAvailable === false;
      await apiClient.put(`/api/v1/canteen/menu/${item.id}`, { isAvailable: next });
      showMessage(
        'success',
        next
          ? bi('Menu item marked as available.', 'আইটেম উপলব্ধ করা হয়েছে।')
          : bi('Menu item marked out of stock.', 'আইটেম স্টক শেষ হিসেবে চিহ্নিত হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to update menu item.', 'মেনু আপডেট ব্যর্থ হয়েছে।')));
    } finally {
      setBusyMenuId(null);
    }
  };

  const handleCreateWallet = async (studentId: string) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/canteen/wallets', { studentId });
      showMessage('success', bi('Student wallet created.', 'শিক্ষার্থীর ওয়ালেট তৈরি হয়েছে।'));
      await loadStudentWallet(studentId);
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create wallet.', 'ওয়ালেট তৈরি ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleTopupWallet = async (walletId: string, amountMinorUnits: number, reason: string) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/canteen/wallets/topup', {
        walletId,
        amountMinorUnits,
        idempotencyKey: `topup-${walletId}-${Date.now()}`,
        reason,
      });
      showMessage('success', bi('Wallet recharged successfully.', 'ওয়ালেট সফলভাবে রিচার্জ হয়েছে।'));
      await loadStudentWallet(walletStudentId);
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to top up wallet.', 'ওয়ালেট রিচার্জ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateLimit = async (walletId: string, dailySpendingLimitMinorUnits: number) => {
    setSubmitting(true);
    try {
      await apiClient.put(`/api/v1/canteen/wallets/${walletId}/limits`, {
        dailySpendingLimitMinorUnits,
      });
      showMessage('success', bi('Daily spending limit updated.', 'দৈনিক খরচের সীমা আপডেট হয়েছে।'));
      await loadStudentWallet(walletStudentId);
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to update limit.', 'সীমা আপডেট ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleProcessSale = async (payload: {
    paymentMethod: 'CASH' | 'WALLET_QR' | 'WALLET_RFID';
    studentId?: string;
    items: Array<{ menuItemId: string; quantity: number }>;
    dailyRegisterId?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/canteen/sales', payload);
      showMessage('success', bi('POS sale completed successfully.', 'বিক্রয় সফলভাবে সম্পন্ন হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to complete sale.', 'বিক্রয় সম্পন্ন ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefundSale = async (saleId: string, reason: string) => {
    setBusySaleId(saleId);
    try {
      await apiClient.post('/api/v1/canteen/sales/refund', { saleId, reason });
      showMessage('success', bi('Sale refunded successfully.', 'বিক্রয় রিফান্ড সম্পন্ন হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to refund sale.', 'রিফান্ড ব্যর্থ হয়েছে।')));
    } finally {
      setBusySaleId(null);
    }
  };

  const handleOpenRegister = async (openingCashMinorUnits: number, notes?: string) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/canteen/register/open', {
        openingCashMinorUnits,
        ...(notes ? { notes } : {}),
      });
      showMessage('success', bi('Daily cash register opened.', 'দৈনিক ক্যাশ রেজিস্টার খোলা হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to open register.', 'রেজিস্টার খুলতে ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseRegister = async (
    registerId: string,
    closingCashActualMinorUnits: number,
    notes?: string,
  ) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/canteen/register/${registerId}/close`, {
        closingCashActualMinorUnits,
        ...(notes ? { notes } : {}),
      });
      showMessage(
        'success',
        bi('Daily cash register closed.', 'দৈনিক ক্যাশ রেজিস্টার বন্ধ করা হয়েছে।'),
      );
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to close register.', 'রেজিস্টার বন্ধ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['canteen.read', 'canteen.manage', 'canteen.pos', 'canteen.sell']}
      fallback={
        <div className="p-6 bg-white rounded-none border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Canteen.', 'ক্যান্টিন দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="bg-white rounded-none border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Canteen POS & Cashless Wallets', 'ক্যান্টিন পিওএস ও ক্যাশলেস ওয়ালেট')}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Manage cafeteria menu items, prepaid student wallets, spending limits, POS sales, refunds, and daily registers.',
                'ক্যান্টিনের মেনু, শিক্ষার্থীদের প্রিপেইড ওয়ালেট, দৈনিক সীমা, পিওএস বিক্রয়, রিফান্ড ও ক্যাশ রেজিস্টার পরিচালনা করুন।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-4 py-2 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer self-start sm:self-auto"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {/* Summary KPI Cards */}
        <CanteenSummaryCards
          loading={loading}
          totalMenuItems={totalMenuItems}
          menu={menu}
          todayRegister={todayRegister}
          totalSalesCount={totalSalesCount}
          bi={bi}
        />

        {/* Notifications */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-rose-800">
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-700 hover:text-rose-900 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {success && (
          <div className="bg-[#EDF7EE] border border-[#2E7D32]/30 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-[#2E7D32]">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              {success}
            </span>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              className="text-[#2E7D32] hover:opacity-80 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* PeopleDesk Tab Switcher */}
        <div className="bg-white rounded-none border border-slate-200 px-3 flex overflow-x-auto gap-1">
          {(
            [
              { id: 'menu', label: bi('Menu Items', 'খাবারের মেনু') },
              { id: 'wallets', label: bi('Student Wallets', 'শিক্ষার্থী ওয়ালেট') },
              { id: 'pos', label: bi('POS Counter & Receipts', 'পিওএস বিক্রয় ও রসিদ') },
              { id: 'register', label: bi('Daily Cash Register', 'দৈনিক ক্যাশ রেজিস্টার') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 rounded-none transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'menu' && (
          <CanteenMenuTab
            menu={menu}
            loading={loading}
            submitting={submitting}
            busyMenuId={busyMenuId}
            searchQuery={menuSearchInput}
            categoryFilter={menuCategoryFilter}
            onSearchQueryChange={setMenuSearchInput}
            onCategoryFilterChange={(val) => setMenuCategoryFilter(val)}
            onApplyFilters={() => setAppliedMenuQuery(menuSearchInput)}
            onCreateMenuItem={handleCreateMenuItem}
            onToggleAvailability={handleToggleAvailability}
            bi={bi}
          />
        )}

        {activeTab === 'wallets' && (
          <CanteenWalletsTab
            students={students}
            selectedStudentId={walletStudentId}
            onSelectStudentId={setWalletStudentId}
            studentWallet={studentWallet}
            loadingWallet={loadingWallet}
            submitting={submitting}
            onCreateWallet={handleCreateWallet}
            onTopupWallet={handleTopupWallet}
            onUpdateLimit={handleUpdateLimit}
            bi={bi}
          />
        )}

        {activeTab === 'pos' && (
          <CanteenPosTab
            menu={menu}
            students={students}
            sales={sales}
            todayRegister={todayRegister}
            loading={loading}
            submitting={submitting}
            busySaleId={busySaleId}
            searchQuery={salesSearchInput}
            statusFilter={salesStatusFilter}
            onSearchQueryChange={setSalesSearchInput}
            onStatusFilterChange={(val) => setSalesStatusFilter(val)}
            onApplyFilters={() => setAppliedSalesQuery(salesSearchInput)}
            onProcessSale={handleProcessSale}
            onRefundSale={handleRefundSale}
            bi={bi}
          />
        )}

        {activeTab === 'register' && (
          <CanteenRegisterTab
            todayRegister={todayRegister}
            submitting={submitting}
            onOpenRegister={handleOpenRegister}
            onCloseRegister={handleCloseRegister}
            bi={bi}
          />
        )}
      </div>
    </Can>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type CanteenTab = 'menu' | 'wallets' | 'pos' | 'register';

interface MenuItem {
  id: string;
  code: string;
  name: string;
  category?: string;
  priceMinorUnits?: number;
  costMinorUnits?: number;
  isAvailable?: boolean;
  isVegetarian?: boolean;
}

interface StudentOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  studentCode?: string;
}

interface WalletSummary {
  id: string;
  studentId: string;
  balanceMinorUnits?: number;
  dailySpendingLimitMinorUnits?: number | null;
  status?: string;
}

interface DailyRegister {
  id: string;
  status: string;
  openingCashMinorUnits?: number;
  expectedCashMinorUnits?: number;
  closingCashActualMinorUnits?: number | null;
  totalCashSalesMinorUnits?: number;
  totalWalletSalesMinorUnits?: number;
  openedAt?: string;
  closedAt?: string | null;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

function formatBdt(poisha: number | undefined | null): string {
  const safe = typeof poisha === 'number' && Number.isFinite(poisha) ? poisha : 0;
  return `৳ ${(safe / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function CanteenDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<CanteenTab>('menu');

  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [todayRegister, setTodayRegister] = useState<DailyRegister | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Tab 1: Menu Item Form (CreateMenuItemDto)
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState<
    'SNACK' | 'MEAL' | 'BEVERAGE' | 'BAKERY' | 'FRUIT' | 'DESSERT' | 'OTHER'
  >('SNACK');
  const [itemPriceBdt, setItemPriceBdt] = useState('');
  const [itemCostBdt, setItemCostBdt] = useState('');

  // Tab 2: Student Wallet Form
  const [walletStudentId, setWalletStudentId] = useState('');
  const [studentWallet, setStudentWallet] = useState<WalletSummary | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [topupBdt, setTopupBdt] = useState('500');
  const [topupReason, setTopupReason] = useState('Cash counter recharge');
  const [dailyLimitBdt, setDailyLimitBdt] = useState('200');

  // Tab 3: POS Counter
  const [posItemId, setPosItemId] = useState('');
  const [posQty, setPosQty] = useState('1');
  const [posPaymentMethod, setPosPaymentMethod] = useState<'CASH' | 'WALLET_QR' | 'WALLET_RFID'>(
    'CASH',
  );
  const [posStudentId, setPosStudentId] = useState('');

  // Tab 4: Register
  const [openingCashBdt, setOpeningCashBdt] = useState('1000');
  const [closingCashBdt, setClosingCashBdt] = useState('');
  const [registerNotes, setRegisterNotes] = useState('');

  const showMessage = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [mRes, sRes, rRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/canteen/menu'),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
        apiClient.get<DailyRegister | null>('/api/v1/canteen/register/today'),
      ]);

      if (mRes.status === 'fulfilled') {
        const list = extractArray<MenuItem>(mRes.value);
        setMenu(list);
        if (list.length > 0 && !posItemId) setPosItemId(list[0]!.id);
      }
      if (sRes.status === 'fulfilled') {
        const list = extractArray<StudentOption>(sRes.value);
        setStudents(list);
        if (list.length > 0 && !walletStudentId) setWalletStudentId(list[0]!.id);
        if (list.length > 0 && !posStudentId) setPosStudentId(list[0]!.id);
      }
      if (rRes.status === 'fulfilled') {
        setTodayRegister(rRes.value ?? null);
      } else {
        setTodayRegister(null);
      }
    } finally {
      setLoading(false);
    }
  }, [posItemId, walletStudentId, posStudentId]);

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
      if (res?.dailySpendingLimitMinorUnits) {
        setDailyLimitBdt(String(res.dailySpendingLimitMinorUnits / 100));
      }
    } catch {
      setStudentWallet(null);
    } finally {
      setLoadingWallet(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (activeTab === 'wallets' && walletStudentId) {
      void loadStudentWallet(walletStudentId);
    }
  }, [activeTab, walletStudentId, loadStudentWallet]);

  // 1. Add Menu Item
  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemCode.trim() || !itemName.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/canteen/menu', {
        code: itemCode.trim().toUpperCase(),
        name: itemName.trim(),
        category: itemCategory,
        priceMinorUnits: Math.round((Number(itemPriceBdt) || 0) * 100),
        ...(itemCostBdt ? { costMinorUnits: Math.round(Number(itemCostBdt) * 100) } : {}),
        isAvailable: true,
      });
      setItemCode('');
      setItemName('');
      setItemPriceBdt('');
      setItemCostBdt('');
      showMessage('success', bi('Menu item added successfully.', 'খাবারের আইটেম যোগ হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add menu item.', 'আইটেম যোগ করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Create Student Wallet
  const handleCreateWallet = async () => {
    if (!walletStudentId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/canteen/wallets', { studentId: walletStudentId });
      showMessage('success', bi('Student wallet created.', 'শিক্ষার্থীর ওয়ালেট তৈরি হয়েছে।'));
      await loadStudentWallet(walletStudentId);
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create wallet.', 'ওয়ালেট তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Top-up Wallet
  const handleTopupWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentWallet) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/canteen/wallets/topup', {
        walletId: studentWallet.id,
        amountMinorUnits: Math.round((Number(topupBdt) || 0) * 100),
        idempotencyKey: `topup-${studentWallet.id}-${Date.now()}`,
        reason: topupReason.trim() || 'Counter recharge',
      });
      showMessage('success', bi('Wallet recharged successfully.', 'ওয়ালেট সফলভাবে রিচার্জ হয়েছে।'));
      await loadStudentWallet(walletStudentId);
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to top up wallet.', 'ওয়ালেট রিচার্জ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Update Daily Spending Limit
  const handleUpdateLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentWallet) return;
    setSubmitting(true);
    try {
      await apiClient.put(`/api/v1/canteen/wallets/${studentWallet.id}/limits`, {
        dailySpendingLimitMinorUnits: Math.round((Number(dailyLimitBdt) || 0) * 100),
      });
      showMessage('success', bi('Daily spending limit updated.', 'দৈনিক খরচের সীমা আপডেট হয়েছে।'));
      await loadStudentWallet(walletStudentId);
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to update limit.', 'সীমা আপডেট ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Process POS Sale
  const handlePosSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!posItemId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/canteen/sales', {
        paymentMethod: posPaymentMethod,
        ...(posPaymentMethod !== 'CASH' && posStudentId ? { studentId: posStudentId } : {}),
        items: [{ menuItemId: posItemId, quantity: Math.max(1, Number(posQty) || 1) }],
        ...(todayRegister?.id ? { dailyRegisterId: todayRegister.id } : {}),
      });
      setPosQty('1');
      showMessage('success', bi('POS sale completed!', 'বিক্রয় সম্পন্ন হয়েছে!'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to complete sale.', 'বিক্রয় সম্পন্ন ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Open / Close Daily Cash Register
  const handleOpenRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/canteen/register/open', {
        openingCashMinorUnits: Math.round((Number(openingCashBdt) || 0) * 100),
        ...(registerNotes.trim() ? { notes: registerNotes.trim() } : {}),
      });
      setRegisterNotes('');
      showMessage('success', bi('Daily cash register opened.', 'দৈনিক ক্যাশ রেজিস্টার খোলা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to open register.', 'রেজিস্টার খুলতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!todayRegister?.id) return;
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/canteen/register/${todayRegister.id}/close`, {
        closingCashActualMinorUnits: Math.round((Number(closingCashBdt) || 0) * 100),
        ...(registerNotes.trim() ? { notes: registerNotes.trim() } : {}),
      });
      setClosingCashBdt('');
      setRegisterNotes('');
      showMessage(
        'success',
        bi('Daily cash register closed.', 'দৈনিক ক্যাশ রেজিস্টার বন্ধ করা হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to close register.', 'রেজিস্টার বন্ধ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['canteen.read', 'canteen.manage', 'canteen.pos']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Canteen.', 'ক্যান্টিন দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header & Tabs */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {bi('Canteen POS & Cashless Wallets', 'ক্যান্টিন পিওএস ও ক্যাশলেস ওয়ালেট')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {bi(
                  'Manage cafeteria menu items, student prepaid wallets, daily spending limits, POS sales, and cash registers.',
                  'ক্যান্টিনের মেনু, শিক্ষার্থীদের ক্যাশলেস ওয়ালেট, দৈনিক সীমা, বিক্রয় এবং ক্যাশ রেজিস্টার পরিচালনা করুন।',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
          </div>

          <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pt-2">
            {(
              [
                { id: 'menu', label: bi('1. Menu Items', '১. খাবারের মেনু') },
                { id: 'wallets', label: bi('2. Student Wallets', '২. শিক্ষার্থী ওয়ালেট') },
                { id: 'pos', label: bi('3. POS Counter', '৩. পিওএস বিক্রয়') },
                { id: 'register', label: bi('4. Daily Cash Register', '৪. দৈনিক ক্যাশ রেজিস্টার') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-emerald-600 text-emerald-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {success}
          </div>
        )}

        {/* TAB 1: MENU ITEMS */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddMenuItem}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Canteen Menu Item', 'নতুন খাবারের আইটেম যোগ করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Item Code *', 'আইটেম কোড *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={itemCode}
                    onChange={(e) => setItemCode(e.target.value)}
                    placeholder="SNK-01"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Item Name *', 'খাবারের নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder={bi('e.g. Singara, Khichuri', 'যেমন: সিঙ্গারা, খিচুড়ি')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Category *', 'ক্যাটাগরি *')}
                  </label>
                  <select
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value as typeof itemCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="SNACK">Snack</option>
                    <option value="MEAL">Meal</option>
                    <option value="BEVERAGE">Beverage</option>
                    <option value="BAKERY">Bakery</option>
                    <option value="FRUIT">Fruit</option>
                    <option value="DESSERT">Dessert</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Selling Price (BDT) *', 'বিক্রয় মূল্য (টাকা) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={itemPriceBdt}
                    onChange={(e) => setItemPriceBdt(e.target.value)}
                    placeholder="20"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Cost Price (BDT, Optional)', 'ক্রয়/তৈরি খরচ (টাকা, ঐচ্ছিক)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={itemCostBdt}
                    onChange={(e) => setItemCostBdt(e.target.value)}
                    placeholder="12"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('+ Add Item', '+ আইটেম যোগ করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi(`Canteen Menu (${menu.length})`, `ক্যান্টিন মেনু (${menu.length})`)}
              </h2>
              {loading ? (
                <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
              ) : menu.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No canteen menu items configured yet.', 'এখনও কোনো মেনু আইটেম যোগ হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Code', 'কোড')}</th>
                        <th className="py-2.5 px-3">{bi('Item', 'খাবার')}</th>
                        <th className="py-2.5 px-3">{bi('Category', 'ধরন')}</th>
                        <th className="py-2.5 px-3">{bi('Price', 'দাম')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {menu.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold">{item.code}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{item.name}</td>
                          <td className="py-2.5 px-3">{item.category}</td>
                          <td className="py-2.5 px-3 font-semibold text-emerald-700">
                            {formatBdt(item.priceMinorUnits)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: STUDENT WALLETS */}
        {activeTab === 'wallets' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <div className="max-w-md">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Select Student', 'শিক্ষার্থী নির্বাচন করুন')}
                </label>
                <select
                  value={walletStudentId}
                  onChange={(e) => setWalletStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {students.length === 0 ? (
                    <option value="">{bi('No students found', 'কোনো শিক্ষার্থী নেই')}</option>
                  ) : (
                    students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nameEn || s.nameBn} {s.studentCode ? `(${s.studentCode})` : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {loadingWallet ? (
                <p className="text-xs text-slate-400">
                  {bi('Checking wallet...', 'ওয়ালেট চেক হচ্ছে...')}
                </p>
              ) : !studentWallet ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <p className="text-xs text-slate-600">
                    {bi(
                      'This student does not have a canteen wallet yet.',
                      'এই শিক্ষার্থীর এখনও কোনো ক্যান্টিন ওয়ালেট নেই।',
                    )}
                  </p>
                  <button
                    type="button"
                    disabled={submitting || !walletStudentId}
                    onClick={() => void handleCreateWallet()}
                    className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                  >
                    {bi('+ Create Wallet', '+ ওয়ালেট তৈরি করুন')}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-xs text-emerald-700 font-semibold">
                        {bi('Current Balance', 'বর্তমান ব্যালেন্স')}
                      </span>
                      <p className="text-2xl font-bold text-emerald-900 mt-1">
                        {formatBdt(studentWallet.balanceMinorUnits)}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-xs text-slate-500 font-semibold">
                        {bi('Daily Spending Limit', 'দৈনিক খরচের সীমা')}
                      </span>
                      <p className="text-2xl font-bold text-slate-900 mt-1">
                        {studentWallet.dailySpendingLimitMinorUnits
                          ? formatBdt(studentWallet.dailySpendingLimitMinorUnits)
                          : bi('Unlimited', 'সীমাহীন')}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <form
                      onSubmit={handleTopupWallet}
                      className="p-4 rounded-xl border border-slate-200 space-y-3"
                    >
                      <h3 className="text-xs font-bold text-slate-900">
                        {bi('Recharge / Top-up Wallet', 'ওয়ালেট রিচার্জ করুন')}
                      </h3>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {bi('Amount (BDT) *', 'টাকার পরিমাণ (BDT) *')}
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={topupBdt}
                          onChange={(e) => setTopupBdt(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {bi('Note / Reference', 'নোট / রেফারেন্স')}
                        </label>
                        <input
                          type="text"
                          value={topupReason}
                          onChange={(e) => setTopupReason(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                      >
                        {bi('Recharge Wallet', 'রিচার্জ করুন')}
                      </button>
                    </form>

                    <form
                      onSubmit={handleUpdateLimit}
                      className="p-4 rounded-xl border border-slate-200 space-y-3"
                    >
                      <h3 className="text-xs font-bold text-slate-900">
                        {bi('Set Daily Spending Limit', 'দৈনিক খরচের সীমা সেট করুন')}
                      </h3>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {bi('Daily Limit (BDT)', 'দৈনিক সীমা (টাকা)')}
                        </label>
                        <input
                          type="number"
                          min="0"
                          required
                          value={dailyLimitBdt}
                          onChange={(e) => setDailyLimitBdt(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:opacity-90"
                      >
                        {bi('Update Limit', 'সীমা আপডেট করুন')}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: POS COUNTER */}
        {activeTab === 'pos' && (
          <form
            onSubmit={handlePosSale}
            className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Quick POS Sale', 'দ্রুত পিওএস বিক্রয়')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Select Menu Item *', 'খাবার নির্বাচন করুন *')}
                </label>
                <select
                  required
                  value={posItemId}
                  onChange={(e) => setPosItemId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {menu.length === 0 ? (
                    <option value="">
                      {bi('Add menu items in Tab 1 first', 'আগে ট্যাব ১-এ খাবার যোগ করুন')}
                    </option>
                  ) : (
                    menu.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({formatBdt(m.priceMinorUnits)})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Quantity *', 'পরিমাণ *')}
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={posQty}
                  onChange={(e) => setPosQty(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Payment Method *', 'পেমেন্ট মাধ্যম *')}
                </label>
                <select
                  value={posPaymentMethod}
                  onChange={(e) => setPosPaymentMethod(e.target.value as typeof posPaymentMethod)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="CASH">{bi('Cash', 'নগদ (Cash)')}</option>
                  <option value="WALLET_QR">
                    {bi('Student Wallet (QR)', 'শিক্ষার্থী ওয়ালেট (QR)')}
                  </option>
                  <option value="WALLET_RFID">
                    {bi('Student Wallet (RFID)', 'শিক্ষার্থী ওয়ালেট (RFID)')}
                  </option>
                </select>
              </div>
              {posPaymentMethod !== 'CASH' && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
                  </label>
                  <select
                    required
                    value={posStudentId}
                    onChange={(e) => setPosStudentId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nameEn || s.nameBn} {s.studentCode ? `(${s.studentCode})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting || !posItemId}
              className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {bi('Complete Sale', 'বিক্রয় সম্পন্ন করুন')}
            </button>
          </form>
        )}

        {/* TAB 4: DAILY CASH REGISTER */}
        {activeTab === 'register' && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              {bi("Today's Cash Register", 'আজকের ক্যাশ রেজিস্টার')}
            </h2>

            {!todayRegister ? (
              <form onSubmit={handleOpenRegister} className="space-y-3 max-w-md">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Opening Cash Balance (BDT) *', 'শুরুর নগদ টাকা (BDT) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={openingCashBdt}
                    onChange={(e) => setOpeningCashBdt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Notes (Optional)', 'নোট (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={registerNotes}
                    onChange={(e) => setRegisterNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  {bi('Open Today Register', 'আজকের রেজিস্টার খুলুন')}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Status', 'স্ট্যাটাস')}
                    </span>
                    <p className="text-lg font-bold text-slate-900 mt-1">{todayRegister.status}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-xs text-slate-500 font-semibold">
                      {bi('Opening Cash', 'শুরুর নগদ')}
                    </span>
                    <p className="text-lg font-bold text-slate-900 mt-1">
                      {formatBdt(todayRegister.openingCashMinorUnits)}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                    <span className="text-xs text-emerald-700 font-semibold">
                      {bi('Total Cash Sales', 'মোট নগদ বিক্রয়')}
                    </span>
                    <p className="text-lg font-bold text-emerald-900 mt-1">
                      {formatBdt(todayRegister.totalCashSalesMinorUnits)}
                    </p>
                  </div>
                </div>

                {todayRegister.status === 'OPEN' && (
                  <form onSubmit={handleCloseRegister} className="space-y-3 max-w-md pt-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {bi(
                          'Actual Closing Cash Counted (BDT) *',
                          'দিন শেষে হাতে থাকা নগদ টাকা (BDT) *',
                        )}
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={closingCashBdt}
                        onChange={(e) => setClosingCashBdt(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {bi('Closing Notes (Optional)', 'ক্লোজিং নোট (ঐচ্ছিক)')}
                      </label>
                      <input
                        type="text"
                        value={registerNotes}
                        onChange={(e) => setRegisterNotes(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                    >
                      {bi('Close Daily Register', 'রেজিস্টার বন্ধ করুন')}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Can>
  );
}

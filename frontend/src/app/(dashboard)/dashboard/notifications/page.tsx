'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { Button, Input, Select, Textarea } from '@/components/ui/index';
import { Modal } from '@/components/ui/modal';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type NotificationTab = 'wallet' | 'templates' | 'logs';

interface WalletSummary {
  walletId: string;
  balancePoisha: number;
  currency: string;
  lowBalanceThresholdPoisha: number;
}

interface WalletLedgerEntry {
  id: string;
  type: 'CREDIT' | 'DEBIT' | 'REFUND' | 'ADJUSTMENT';
  amountPoisha: number;
  balanceAfterPoisha?: number;
  description: string;
  referenceId?: string | null;
  createdAt: string;
}

interface SmsTemplateItem {
  id: string;
  code: string;
  title?: string | null;
  language: string;
  channel: string;
  version: number;
  body: string;
  allowedVariables: string[];
}

interface NotificationLogItem {
  id: string;
  channel: string;
  recipientMasked: string;
  segmentCount: number;
  encoding?: string;
  costPoisha?: number;
  provider?: string;
  status: string;
  errorMessage?: string | null;
  createdAt: string;
}

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

export default function NotificationsPage() {
  const { locale, bi } = useDashboardI18n();
  const numberLocale = locale === 'bn' ? 'bn-BD' : 'en-US';
  const [activeTab, setActiveTab] = useState<NotificationTab>('wallet');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 1. SMS Wallet State
  const [walletBalancePoisha, setWalletBalancePoisha] = useState<number>(0);
  const [topupAmountBDT, setTopupAmountBDT] = useState('1000');
  const [topupMethod, setTopupMethod] = useState<'BKASH' | 'NAGAD' | 'BANK'>('BKASH');
  const [topupRef, setTopupRef] = useState('');
  const [isTopupLoading, setIsTopupLoading] = useState(false);
  const [ledgerHistory, setLedgerHistory] = useState<WalletLedgerEntry[]>([]);

  // 2. Templates & Segment Calculator State
  const [templates, setTemplates] = useState<SmsTemplateItem[]>([]);
  const [isCreateTemplateOpen, setIsCreateTemplateOpen] = useState(false);
  const [tplCode, setTplCode] = useState('');
  const [tplTitle, setTplTitle] = useState('');
  const [tplLang, setTplLang] = useState<'bn' | 'en'>('bn');
  const [tplBody, setTplBody] = useState('');
  const [tplVars, setTplVars] = useState('student_name, date');
  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);

  const [calculatorText, setCalculatorText] = useState('');

  // Bangla / Unicode SMS Calculation:
  // If contains Unicode (Bangla): single = 70 chars, multipart = 67 chars per segment.
  // Standard GSM-7: single = 160 chars, multipart = 153 chars per segment.
  const isUnicode = Array.from(calculatorText).some((ch) => ch.charCodeAt(0) > 127);
  const charLimitSingle = isUnicode ? 70 : 160;
  const charLimitMulti = isUnicode ? 67 : 153;
  const charCount = calculatorText.length;
  const segmentsCount =
    charCount === 0 ? 0 : charCount <= charLimitSingle ? 1 : Math.ceil(charCount / charLimitMulti);

  // 3. Send Logs State
  const [sendLogs, setSendLogs] = useState<NotificationLogItem[]>([]);

  const loadNotificationData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      const [walletRes, ledgerRes, templatesRes, logsRes] = await Promise.allSettled([
        apiClient.get<WalletSummary>('/api/v1/notifications/wallet'),
        apiClient.get<WalletLedgerEntry[] | { items: WalletLedgerEntry[] }>(
          '/api/v1/notifications/wallet/ledger?limit=20',
        ),
        apiClient.get<SmsTemplateItem[]>('/api/v1/notifications/templates'),
        apiClient.get<NotificationLogItem[]>('/api/v1/notifications/logs?limit=50'),
      ]);

      if (walletRes.status === 'fulfilled') {
        setWalletBalancePoisha(walletRes.value.balancePoisha ?? 0);
      }
      if (ledgerRes.status === 'fulfilled') {
        setLedgerHistory(extractList<WalletLedgerEntry>(ledgerRes.value));
      } else {
        setLedgerHistory([]);
      }
      if (templatesRes.status === 'fulfilled') {
        setTemplates(extractList<SmsTemplateItem>(templatesRes.value));
      } else {
        setTemplates([]);
      }
      if (logsRes.status === 'fulfilled') {
        setSendLogs(extractList<NotificationLogItem>(logsRes.value));
      } else {
        setSendLogs([]);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
        setErrorRequestId(err.requestId ?? null);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : bi('Failed to load notifications data.', 'নোটিফিকেশন ডাটা লোড করতে ব্যর্থ হয়েছে।'),
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadNotificationData();
  }, [loadNotificationData]);

  const handleTopup = async () => {
    const amountNum = Number.parseFloat(topupAmountBDT);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setErrorMessage(
        bi('Please enter a valid positive BDT amount.', 'সঠিক ধনাত্মক টাকার পরিমাণ লিখুন।'),
      );
      return;
    }

    const addedPoisha = Math.round(amountNum * 100);
    setIsTopupLoading(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    setSuccessMessage(null);
    try {
      const idempotencyKey = `topup-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      await apiClient.post('/api/v1/notifications/wallet/topup', {
        amountPoisha: addedPoisha,
        idempotencyKey,
        description: `SMS Wallet Top-up via ${topupMethod}`,
        ...(topupRef.trim() ? { referenceId: topupRef.trim() } : {}),
      });
      setTopupRef('');
      await loadNotificationData();
      setSuccessMessage(
        bi(
          `SMS wallet top-up of ৳ ${amountNum.toLocaleString(numberLocale)} recorded successfully.`,
          `৳ ${amountNum.toLocaleString(numberLocale)} এসএমএস ওয়ালেট রিচার্জ সফল হয়েছে।`,
        ),
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
        setErrorRequestId(err.requestId ?? null);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : bi('Wallet top-up failed.', 'ওয়ালেট রিচার্জ ব্যর্থ হয়েছে।'),
        );
      }
    } finally {
      setIsTopupLoading(false);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplCode.trim() || !tplBody.trim()) return;

    const allowedVariables = tplVars
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);

    setIsCreatingTemplate(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/notifications/templates', {
        code: tplCode.trim().toUpperCase(),
        language: tplLang,
        channel: 'SMS',
        ...(tplTitle.trim() ? { title: tplTitle.trim() } : {}),
        body: tplBody.trim(),
        allowedVariables,
      });
      setIsCreateTemplateOpen(false);
      setTplCode('');
      setTplTitle('');
      setTplBody('');
      setSuccessMessage(
        bi('Notification template created successfully.', 'নোটিফিকেশন টেমপ্লেট সফলভাবে তৈরি হয়েছে।'),
      );
      await loadNotificationData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to create notification template.', 'টেমপ্লেট তৈরি করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsCreatingTemplate(false);
    }
  };

  return (
    <Can
      permission="notification.read"
      fallback={
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
          <p className="text-rose-600 font-bold text-base">
            {bi('Access Restricted', 'প্রবেশাধিকার সংরক্ষিত')}
          </p>
          <p className="text-slate-500 text-xs mt-1">
            {bi(
              'You do not have permission to view SMS and notifications.',
              'এসএমএস ও নোটিফিকেশন দেখার অনুমতি নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        <LiveApiSyncBadge
          endpoint="/api/v1/notifications/wallet"
          label="SMS Wallet & Notifications API"
        />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {bi('Notifications & SMS Gateway', 'নোটিফিকেশন ও এসএমএস গেটওয়ে')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Prepaid SMS wallet, Unicode segment calculator, templates, and delivery logs',
                'প্রিপেইড এসএমএস ওয়ালেট, ইউনিকোড সেগমেন্ট হিসাবক, টেমপ্লেট ও ডেলিভারি লগ',
              )}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadNotificationData()}
            disabled={isLoading}
            className="text-xs h-9 border-slate-300"
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </Button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm space-y-1"
          >
            <p className="font-semibold">{errorMessage}</p>
            {errorRequestId && (
              <p className="text-[11px] font-mono text-rose-600">
                {bi('Request ID:', 'অনুরোধ আইডি (Request ID):')} {errorRequestId}
              </p>
            )}
          </div>
        )}

        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium flex items-center justify-between">
            <span>{successMessage}</span>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              className="text-emerald-600 hover:text-emerald-900 ml-3"
            >
              ✕
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'wallet'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('SMS Wallet', 'এসএমএস ওয়ালেট (SMS Wallet)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'templates'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('Templates & Segment Calculator', 'টেমপ্লেট ও সেগমেন্ট হিসাবক (Templates)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'logs'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('SMS Delivery Logs', 'এসএমএস ডেলিভারি লগ (Send Logs)')}
          </button>
        </div>

        {/* Tab 1: SMS Wallet */}
        {activeTab === 'wallet' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Wallet Balance Card */}
            <div className="p-6 bg-slate-900 text-white rounded-2xl shadow-sm space-y-4">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block">
                {bi('Institution Prepaid Balance', 'প্রতিষ্ঠান প্রিপেইড ব্যালেন্স')}
              </span>
              <p className="text-3xl font-mono font-bold text-white">
                ৳{' '}
                {(walletBalancePoisha / 100).toLocaleString(numberLocale, {
                  minimumFractionDigits: 2,
                })}
              </p>
              <div className="pt-2 border-t border-slate-800 text-xs text-slate-400 space-y-1">
                <p>
                  {bi('Estimated SMS capacity:', 'আনুমানিক এসএমএস পাঠানো সম্ভব:')}{' '}
                  <span className="font-bold text-emerald-400 font-mono">
                    ~{Math.floor(walletBalancePoisha / 35)} {bi('msgs', 'টি')}
                  </span>{' '}
                  {bi('(0.35 BDT/msg)', '(৩৫ পয়সা/বার্তা)')}
                </p>
                <p className="text-[10px] text-slate-500">
                  {bi(
                    'Wallet transactions are protected by an immutable ledger',
                    'ওয়ালেট লেনদেন অপরিবর্তনীয় লেজার দ্বারা সুরক্ষিত',
                  )}
                </p>
              </div>
            </div>

            {/* Topup Form */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Wallet Top-up (Recharge)', 'ওয়ালেট টপ-আপ (Recharge)')}
              </h2>
              <Can
                permission="wallet.manage"
                fallback={
                  <p className="text-xs text-slate-500">
                    {bi('You do not have permission to top up.', 'টপ-আপ করার অনুমতি নেই।')}
                  </p>
                }
              >
                <div className="space-y-3">
                  <Input
                    label={bi('Recharge Amount (BDT)', 'রিচার্জের পরিমাণ (BDT)')}
                    type="number"
                    min="1"
                    value={topupAmountBDT}
                    onChange={(e) => setTopupAmountBDT(e.target.value)}
                  />
                  <Select
                    label={bi('Payment Method', 'পেমেন্ট মাধ্যম')}
                    value={topupMethod}
                    onChange={(e) => setTopupMethod(e.target.value as typeof topupMethod)}
                    options={[
                      {
                        value: 'BKASH',
                        label: bi('bKash Online Payment', 'বিকাশ অনলাইন (bKash Payment)'),
                      },
                      {
                        value: 'NAGAD',
                        label: bi('Nagad Payment', 'নগদ পেমেন্ট (Nagad Payment)'),
                      },
                      {
                        value: 'BANK',
                        label: bi('Bank Fund Transfer', 'ব্যাংক ফান্ড ট্রান্সফার'),
                      },
                    ]}
                  />
                  <Input
                    label={bi('Reference / TrxID (Optional)', 'রেফারেন্স / ট্রানজেকশন আইডি (ঐচ্ছিক)')}
                    value={topupRef}
                    onChange={(e) => setTopupRef(e.target.value)}
                    placeholder="e.g. TRX-2026-001"
                  />
                  <Button
                    type="button"
                    variant="primary"
                    className="w-full"
                    isLoading={isTopupLoading}
                    onClick={() => void handleTopup()}
                  >
                    {bi('Complete Recharge', 'রিচার্জ সম্পন্ন করুন')}
                  </Button>
                </div>
              </Can>
            </div>

            {/* Wallet Ledger History */}
            <div className="lg:col-span-3 bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Recent Wallet Ledger Entries', 'সাম্প্রতিক ওয়ালেট লেজার রেকর্ডসমূহ')}
              </h2>
              <div className="overflow-x-auto">
                {ledgerHistory.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    {bi(
                      'No wallet transactions recorded yet.',
                      'এখনো কোনো ওয়ালেট লেনদেন রেকর্ড নেই।',
                    )}
                  </p>
                ) : (
                  <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">{bi('Date', 'তারিখ')}</th>
                        <th className="py-2.5 px-4 font-semibold">{bi('Type', 'ধরন')}</th>
                        <th className="py-2.5 px-4 font-semibold">{bi('Amount', 'পরিমাণ')}</th>
                        <th className="py-2.5 px-4 font-semibold">{bi('Description', 'বিবরণ')}</th>
                        <th className="py-2.5 px-4 font-semibold">{bi('Reference', 'রেফারেন্স')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ledgerHistory.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-4 font-mono text-slate-600">
                            {new Date(t.createdAt).toLocaleString(numberLocale, {
                              timeZone: 'Asia/Dhaka',
                            })}
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                                t.type === 'CREDIT' || t.type === 'REFUND'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {t.type}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                            ৳{' '}
                            {(t.amountPoisha / 100).toLocaleString(numberLocale, {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-2.5 px-4 text-slate-700">{t.description}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-500">
                            {t.referenceId || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Templates & Calculator */}
        {activeTab === 'templates' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Template List */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  {bi('Approved Notification Templates', 'অনুমোদিত নোটিফিকেশন টেমপ্লেট')}
                </h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsCreateTemplateOpen(true)}
                >
                  {bi('+ New Template', '+ নতুন টেমপ্লেট')}
                </Button>
              </div>

              {templates.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  {bi(
                    'No notification templates created yet. Click "+ New Template" to add one.',
                    'এখনো কোনো নোটিফিকেশন টেমপ্লেট তৈরি করা হয়নি। নতুন তৈরি করতে "+ নতুন টেমপ্লেট" ক্লিক করুন।',
                  )}
                </p>
              ) : (
                <div className="space-y-3">
                  {templates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-900">
                          {tpl.title || tpl.code}{' '}
                          <span className="text-[10px] font-mono text-slate-400">
                            v{tpl.version}
                          </span>
                        </span>
                        <span className="text-[10px] font-mono bg-brand-primary/10 text-brand-primary px-2 py-0.5 rounded">
                          {tpl.language.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 font-mono leading-relaxed bg-white p-2.5 rounded-lg border border-slate-200">
                        {tpl.body}
                      </p>
                      {(tpl.allowedVariables ?? []).length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                          <span>{bi('Variables:', 'ভেরিয়েবল:')}</span>
                          {tpl.allowedVariables.map((v, i) => (
                            <span
                              key={i}
                              className="font-mono bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded"
                            >
                              {`{{${v}}}`}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Unicode Segment Calculator */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi(
                    'Bangla Unicode Segment Calculator',
                    'বাংলা ইউনিকোড সেগমেন্ট হিসাবক (Segment Calculator)',
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    'Bangla messages use UCS-2 encoding (70 chars for 1st segment, 67 chars per subsequent segment)',
                    'বাংলা বার্তা UCS-2 এনকোডিংয়ে গণিত হয় (১ম মেসেজ ৭০ অক্ষর, পরবর্তী প্রতি মেসেজ ৬৭ অক্ষর)',
                  )}
                </p>
              </div>

              <Textarea
                label={bi('Enter Sample Message', 'পরীক্ষামূলক বার্তা লিখুন')}
                value={calculatorText}
                onChange={(e) => setCalculatorText(e.target.value)}
                placeholder={bi(
                  'Type a Bangla or English SMS here to count segments...',
                  'সেগমেন্ট হিসাব করতে এখানে বাংলা বা ইংরেজি এসএমএস লিখুন...',
                )}
                rows={4}
              />

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-3 gap-3 text-center">
                <div>
                  <span className="text-xs text-slate-500 block">
                    {bi('Total Characters', 'মোট অক্ষর')}
                  </span>
                  <span className="text-lg font-mono font-bold text-slate-900">{charCount}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    {bi('Message Mode', 'বার্তা মোড')}
                  </span>
                  <span
                    className={`text-sm font-bold ${isUnicode ? 'text-amber-700' : 'text-blue-700'}`}
                  >
                    {isUnicode
                      ? bi('Unicode (Bangla)', 'ইউনিকোড (বাংলা)')
                      : bi('GSM-7 (English)', 'GSM-7 (ইংরেজি)')}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    {bi('SMS Segments', 'এসএমএস সেগমেন্ট')}
                  </span>
                  <span className="text-lg font-mono font-bold text-brand-primary">
                    {bi(`${segmentsCount} seg`, `${segmentsCount} টি`)}
                  </span>
                </div>
              </div>

              <div className="text-[11px] bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-amber-900">
                {bi(
                  '⚠️ Sending a message longer than one segment will deduct credits for multiple SMS.',
                  '⚠️ একটি সেগমেন্টের অতিরিক্ত দীর্ঘ বার্তা পাঠালে একাধিক এসএমএসের ক্রেডিট কাটা হবে।',
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Send Logs */}
        {activeTab === 'logs' && (
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              {bi('SMS Dispatch & Delivery Logs', 'এসএমএস প্রেরণ ও ডেলিভারি লগ')}
            </h2>
            <div className="overflow-x-auto">
              {sendLogs.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  {bi(
                    'No SMS or email dispatch logs recorded yet.',
                    'এখনো কোনো এসএমএস বা ইমেইল প্রেরণ লগ নেই।',
                  )}
                </p>
              ) : (
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">{bi('Time', 'সময়')}</th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Recipient (Masked)', 'প্রাপক (Masked)')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">{bi('Channel', 'চ্যানেল')}</th>
                      <th className="py-2.5 px-4 font-semibold text-center">
                        {bi('Segments', 'সেগমেন্ট')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Delivery Status', 'ডেলিভারি স্ট্যাটাস')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sendLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-mono text-slate-500">
                          {new Date(log.createdAt).toLocaleString(numberLocale, {
                            timeZone: 'Asia/Dhaka',
                          })}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                          {log.recipientMasked}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 font-mono">{log.channel}</td>
                        <td className="py-2.5 px-4 text-center font-mono font-semibold">
                          {log.segmentCount}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                              log.status === 'DELIVERED'
                                ? 'bg-emerald-50 text-emerald-800'
                                : log.status === 'FAILED'
                                  ? 'bg-rose-50 text-rose-800'
                                  : 'bg-blue-50 text-blue-800'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* Create Template Modal */}
        <Modal
          isOpen={isCreateTemplateOpen}
          onClose={() => setIsCreateTemplateOpen(false)}
          title={bi('Create Notification Template', 'নতুন নোটিফিকেশন টেমপ্লেট তৈরি করুন')}
          size="md"
        >
          <form onSubmit={(e) => void handleCreateTemplate(e)} className="space-y-4 text-xs">
            <Input
              label={bi('Template Code', 'টেমপ্লেট কোড')}
              required
              value={tplCode}
              onChange={(e) => setTplCode(e.target.value)}
              placeholder="e.g. ABSENCE_ALERT"
            />
            <Input
              label={bi('Template Title (Optional)', 'টেমপ্লেটের শিরোনাম (ঐচ্ছিক)')}
              value={tplTitle}
              onChange={(e) => setTplTitle(e.target.value)}
              placeholder={bi('e.g. Daily Absence Notice', 'যেমন: দৈনিক অনুপস্থিতি নোটিশ')}
            />
            <Select
              label={bi('Language', 'ভাষা')}
              value={tplLang}
              onChange={(e) => setTplLang(e.target.value as 'bn' | 'en')}
              options={[
                { value: 'bn', label: 'বাংলা (BN)' },
                { value: 'en', label: 'English (EN)' },
              ]}
            />
            <Textarea
              label={bi(
                'Message Body (use {{variable}} syntax)',
                'বার্তার মূল অংশ ({{variable}} ব্যবহার করুন)',
              )}
              required
              rows={4}
              value={tplBody}
              onChange={(e) => setTplBody(e.target.value)}
              placeholder="Dear Guardian, {{student_name}} was absent on {{date}}."
            />
            <Input
              label={bi('Allowed Variables (comma-separated)', 'অনুমোদিত ভেরিয়েবল (কমা দিয়ে)')}
              value={tplVars}
              onChange={(e) => setTplVars(e.target.value)}
              placeholder="student_name, date"
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateTemplateOpen(false)}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isCreatingTemplate}>
                {bi('Save Template', 'টেমপ্লেট সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </Can>
  );
}

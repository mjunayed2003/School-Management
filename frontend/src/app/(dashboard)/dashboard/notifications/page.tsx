'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Textarea } from '@/components/ui/index';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type NotificationTab = 'wallet' | 'templates' | 'logs';

interface SmsTemplateItem {
  id: string;
  name: string;
  language: 'bn' | 'en';
  content: string;
  variables: string[];
}

interface NotificationLogItem {
  id: string;
  recipientMasked: string;
  messageSnippet: string;
  segments: number;
  status: 'DELIVERED' | 'SENT' | 'FAILED';
  createdAt: string;
}

export default function NotificationsPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<NotificationTab>('wallet');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successBalanceBDT, setSuccessBalanceBDT] = useState<number | null>(null);

  // 1. SMS Wallet State
  const [walletBalancePoisha, setWalletBalancePoisha] = useState(250000); // ৳ 2,500.00
  const [topupAmountBDT, setTopupAmountBDT] = useState('1000');
  const [topupMethod, setTopupMethod] = useState<'BKASH' | 'NAGAD' | 'BANK'>('BKASH');
  const [isTopupLoading, setIsTopupLoading] = useState(false);
  const [topupHistory] = useState([
    {
      id: 'tu-1',
      date: '2026-11-10',
      amountPoisha: 500000,
      method: 'BKASH',
      ref: 'BKASH-88123',
      status: 'SUCCESS',
    },
    {
      id: 'tu-2',
      date: '2026-10-15',
      amountPoisha: 300000,
      method: 'BANK',
      ref: 'DEP-10293',
      status: 'SUCCESS',
    },
  ]);

  // 2. Templates & Character/Segment Calculator State
  const templates = useMemo<SmsTemplateItem[]>(
    () => [
      {
        id: 'tpl-1',
        name: bi('Daily Absence Notice', 'দৈনিক অনুপস্থিতি নোটিশ (Absent Notice)'),
        language: locale === 'bn' ? 'bn' : 'en',
        content: bi(
          'Dear Guardian, your child {student_name} is absent from school today ({date}).',
          'সম্মানিত অভিভাবক, আপনার সন্তান {student_name} আজ {date} বিদ্যালয়ে অনুপস্থিত।',
        ),
        variables: ['student_name', 'date'],
      },
      {
        id: 'tpl-2',
        name: bi('Monthly Fee Due Notice', 'মাসিক ফি বকেয়া নোটিশ (Fee Due Notice)'),
        language: locale === 'bn' ? 'bn' : 'en',
        content: bi(
          'Dear Guardian, please pay the current month due of BDT {due_amount} for {student_name}.',
          'প্রিয় অভিভাবক, {student_name}-এর চলতি মাসের বকেয়া ৳ {due_amount} পরিশোধের অনুরোধ করা হচ্ছে।',
        ),
        variables: ['student_name', 'due_amount'],
      },
    ],
    [bi, locale],
  );

  // Dynamic Segment Calculator Preview
  const [customCalculatorText, setCustomCalculatorText] = useState<string | null>(null);
  const calculatorText =
    customCalculatorText ??
    bi(
      'Dear Guardian, your child {student_name} is absent from school today.',
      'সম্মানিত অভিভাবক, আপনার সন্তান {student_name} আজ বিদ্যালয়ে অনুপস্থিত।',
    );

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
  const sendLogs = useMemo<NotificationLogItem[]>(
    () => [
      {
        id: 'log-1',
        recipientMasked: '017****5678',
        messageSnippet: bi(
          'Dear Guardian, your child Abdur Rahman is...',
          'সম্মানিত অভিভাবক, আপনার সন্তান আব্দুর রহমান আজ...',
        ),
        segments: 1,
        status: 'DELIVERED',
        createdAt: '2026-11-17 09:30',
      },
      {
        id: 'log-2',
        recipientMasked: '018****9012',
        messageSnippet: bi(
          'Dear Guardian, current month due for Fatima Akter...',
          'প্রিয় অভিভাবক, ফাতিমা আক্তার-এর চলতি মাসের বকেয়া...',
        ),
        segments: 2,
        status: 'DELIVERED',
        createdAt: '2026-11-17 09:32',
      },
      {
        id: 'log-3',
        recipientMasked: '019****3456',
        messageSnippet: bi(
          'Dear Guardian, your child Tanvir Hasan is...',
          'সম্মানিত অভিভাবক, আপনার সন্তান তানভীর হাসান আজ...',
        ),
        segments: 1,
        status: 'SENT',
        createdAt: '2026-11-17 09:35',
      },
    ],
    [bi],
  );

  const numberLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

  const handleTopup = async () => {
    setIsTopupLoading(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    const addedPoisha = Math.round(parseFloat(topupAmountBDT) * 100);
    setTimeout(() => {
      const nextPoisha = walletBalancePoisha + addedPoisha;
      setWalletBalancePoisha(nextPoisha);
      setIsTopupLoading(false);
      setSuccessBalanceBDT(nextPoisha / 100);
    }, 700);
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

        {successBalanceBDT !== null && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
            {bi(
              `SMS wallet recharge successful! Current balance: ৳ ${successBalanceBDT.toLocaleString(numberLocale)}`,
              `এসএমএস ওয়ালেট রিচার্জ সফল হয়েছে! বর্তমান ব্যালেন্স: ৳ ${successBalanceBDT.toLocaleString(numberLocale)}`,
            )}
          </div>
        )}

        {/* Navigation Tabs - Mobile Scrollable */}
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
                ৳ {(walletBalancePoisha / 100).toLocaleString(numberLocale)}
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
                    'ওয়ালেট কালেকশন অপরিবর্তনীয় লেজার দ্বারা সুরক্ষিত',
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
                  <Button
                    type="button"
                    variant="primary"
                    className="w-full"
                    isLoading={isTopupLoading}
                    onClick={handleTopup}
                  >
                    {bi('Complete Recharge', 'রিচার্জ সম্পন্ন করুন')}
                  </Button>
                </div>
              </Can>
            </div>

            {/* Top-up History */}
            <div className="lg:col-span-3 bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Recent Top-up Records', 'সাম্প্রতিক টপ-আপ রেকর্ডসমূহ')}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">{bi('Date', 'তারিখ')}</th>
                      <th className="py-2.5 px-4 font-semibold">{bi('Amount', 'পরিমাণ')}</th>
                      <th className="py-2.5 px-4 font-semibold">{bi('Method', 'মাধ্যম')}</th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Reference Number', 'রেফারেন্স নম্বর')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topupHistory.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-mono text-slate-600">{t.date}</td>
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                          ৳ {(t.amountPoisha / 100).toLocaleString(numberLocale)}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{t.method}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">{t.ref}</td>
                        <td className="py-2.5 px-4">
                          <span className="text-[11px] font-bold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded">
                            {t.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
                <Button type="button" variant="outline" size="sm">
                  {bi('+ New Template', '+ নতুন টেমপ্লেট')}
                </Button>
              </div>

              <div className="space-y-3">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900">{tpl.name}</span>
                      <span className="text-[10px] font-mono bg-brand-primary/10 text-brand-primary px-2 py-0.5 rounded">
                        {tpl.language.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 font-mono leading-relaxed bg-white p-2.5 rounded-lg border border-slate-200">
                      {tpl.content}
                    </p>
                    <div className="flex items-center space-x-1 rtl:space-x-reverse text-[11px] text-slate-500">
                      <span>{bi('Variables:', 'ভেরিয়েবল:')}</span>
                      {tpl.variables.map((v, i) => (
                        <span
                          key={i}
                          className="font-mono bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded"
                        >
                          {`{${v}}`}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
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
                onChange={(e) => setCustomCalculatorText(e.target.value)}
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

              <div className="text-[11px] text-slate-500 bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-amber-900">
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
              <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">{bi('Time', 'সময়')}</th>
                    <th className="py-2.5 px-4 font-semibold">
                      {bi('Recipient (Masked)', 'প্রাপক (Masked)')}
                    </th>
                    <th className="py-2.5 px-4 font-semibold">
                      {bi('Message Snippet', 'বার্তার অংশ')}
                    </th>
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
                      <td className="py-2.5 px-4 font-mono text-slate-500">{log.createdAt}</td>
                      <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                        {log.recipientMasked}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 truncate max-w-xs">
                        {log.messageSnippet}
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono font-semibold">
                        {log.segments}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded ${log.status === 'DELIVERED' ? 'bg-emerald-50 text-emerald-800' : 'bg-blue-50 text-blue-800'}`}
                        >
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Can>
  );
}

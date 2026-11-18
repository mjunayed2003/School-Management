'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Textarea } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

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
  const [activeTab, setActiveTab] = useState<NotificationTab>('wallet');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
  const [templates] = useState<SmsTemplateItem[]>([
    {
      id: 'tpl-1',
      name: 'দৈনিক অনুপস্থিতি নোটিশ (Absent Notice)',
      language: 'bn',
      content: 'সম্মানিত অভিভাবক, আপনার সন্তান {student_name} আজ {date} বিদ্যালয়ে অনুপস্থিত।',
      variables: ['student_name', 'date'],
    },
    {
      id: 'tpl-2',
      name: 'মাসিক ফি বকেয়া নোটিশ (Fee Due Notice)',
      language: 'bn',
      content:
        'প্রিয় অভিভাবক, {student_name}-এর চলতি মাসের বকেয়া ৳ {due_amount} পরিশোধের অনুরোধ করা হচ্ছে।',
      variables: ['student_name', 'due_amount'],
    },
  ]);

  // Dynamic Segment Calculator Preview
  const [calculatorText, setCalculatorText] = useState(
    'সম্মানিত অভিভাবক, আপনার সন্তান {student_name} আজ বিদ্যালয়ে অনুপস্থিত।',
  );

  // Bangla / Unicode SMS Calculation:
  // If contains Unicode (Bangla): single = 70 chars, multipart = 67 chars per segment.
  // Standard GSM-7: single = 160 chars, multipart = 153 chars per segment.
  const isUnicode = /[^\u0000-\u007F]/.test(calculatorText);
  const charLimitSingle = isUnicode ? 70 : 160;
  const charLimitMulti = isUnicode ? 67 : 153;
  const charCount = calculatorText.length;
  const segmentsCount =
    charCount === 0 ? 0 : charCount <= charLimitSingle ? 1 : Math.ceil(charCount / charLimitMulti);

  // 3. Send Logs State
  const [sendLogs] = useState<NotificationLogItem[]>([
    {
      id: 'log-1',
      recipientMasked: '017****5678',
      messageSnippet: 'সম্মানিত অভিভাবক, আপনার সন্তান আব্দুর রহমান আজ...',
      segments: 1,
      status: 'DELIVERED',
      createdAt: '2026-11-17 09:30',
    },
    {
      id: 'log-2',
      recipientMasked: '018****9012',
      messageSnippet: 'প্রিয় অভিভাবক, ফাতিমা আক্তার-এর চলতি মাসের বকেয়া...',
      segments: 2,
      status: 'DELIVERED',
      createdAt: '2026-11-17 09:32',
    },
    {
      id: 'log-3',
      recipientMasked: '019****3456',
      messageSnippet: 'সম্মানিত অভিভাবক, আপনার সন্তান তানভীর হাসান আজ...',
      segments: 1,
      status: 'SENT',
      createdAt: '2026-11-17 09:35',
    },
  ]);

  const handleTopup = async () => {
    setIsTopupLoading(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    const addedPoisha = Math.round(parseFloat(topupAmountBDT) * 100);
    setTimeout(() => {
      setWalletBalancePoisha((prev) => prev + addedPoisha);
      setIsTopupLoading(false);
      setSuccessMessage(
        `এসএমএস ওয়ালেট রিচার্জ সফল হয়েছে! বর্তমান ব্যালেন্স: ৳ ${((walletBalancePoisha + addedPoisha) / 100).toLocaleString('bn-BD')}`,
      );
    }, 700);
  };

  return (
    <Can
      permission="notification.read"
      fallback={
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
          <p className="text-rose-600 font-bold text-base">প্রবেশাধিকার সংরক্ষিত</p>
          <p className="text-slate-500 text-xs mt-1">এসএমএস ও নোটিফিকেশন দেখার অনুমতি নেই।</p>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              নোটিফিকেশন ও এসএমএস গেটওয়ে
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              প্রিপেইড এসএমএস ওয়ালেট, ইউনিকোড সেগমেন্ট হিসাবক, টেমপ্লেট ও ডেলিভারি লগ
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
                অনুরোধ আইডি (Request ID): {errorRequestId}
              </p>
            )}
          </div>
        )}

        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
            {successMessage}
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
            এসএমএস ওয়ালেট (SMS Wallet)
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
            টেমপ্লেট ও সেগমেন্ট হিসাবক (Templates)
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
            এসএমএস ডেলিভারি লগ (Send Logs)
          </button>
        </div>

        {/* Tab 1: SMS Wallet */}
        {activeTab === 'wallet' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Wallet Balance Card */}
            <div className="p-6 bg-slate-900 text-white rounded-2xl shadow-sm space-y-4">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block">
                প্রতিষ্ঠান প্রিপেইড ব্যালেন্স
              </span>
              <p className="text-3xl font-mono font-bold text-white">
                ৳ {(walletBalancePoisha / 100).toLocaleString('bn-BD')}
              </p>
              <div className="pt-2 border-t border-slate-800 text-xs text-slate-400 space-y-1">
                <p>
                  আনুমানিক এসএমএস পাঠানো সম্ভব:{' '}
                  <span className="font-bold text-emerald-400 font-mono">
                    ~{Math.floor(walletBalancePoisha / 35)} টি
                  </span>{' '}
                  (৩৫ পয়সা/বার্তা)
                </p>
                <p className="text-[10px] text-slate-500">
                  ওয়ালেট কালেকশন অপরিবর্তনীয় লেজার দ্বারা সুরক্ষিত
                </p>
              </div>
            </div>

            {/* Topup Form */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">ওয়ালেট টপ-আপ (Recharge)</h2>
              <Can
                permission="wallet.manage"
                fallback={<p className="text-xs text-slate-500">টপ-আপ করার অনুমতি নেই।</p>}
              >
                <div className="space-y-3">
                  <Input
                    label="রিচার্জের পরিমাণ (BDT)"
                    type="number"
                    value={topupAmountBDT}
                    onChange={(e) => setTopupAmountBDT(e.target.value)}
                  />
                  <Select
                    label="পেমেন্ট মাধ্যম"
                    value={topupMethod}
                    onChange={(e) => setTopupMethod(e.target.value as any)}
                    options={[
                      { value: 'BKASH', label: 'বিকাশ অনলাইন (bKash Payment)' },
                      { value: 'NAGAD', label: 'নগদ পেমেন্ট (Nagad Payment)' },
                      { value: 'BANK', label: 'ব্যাংক ফান্ড ট্রান্সফার' },
                    ]}
                  />
                  <Button
                    type="button"
                    variant="primary"
                    className="w-full"
                    isLoading={isTopupLoading}
                    onClick={handleTopup}
                  >
                    রিচার্জ সম্পন্ন করুন
                  </Button>
                </div>
              </Can>
            </div>

            {/* Top-up History */}
            <div className="lg:col-span-3 bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">সাম্প্রতিক টপ-আপ রেকর্ডসমূহ</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">তারিখ</th>
                      <th className="py-2.5 px-4 font-semibold">পরিমাণ</th>
                      <th className="py-2.5 px-4 font-semibold">মাধ্যম</th>
                      <th className="py-2.5 px-4 font-semibold">রেফারেন্স নম্বর</th>
                      <th className="py-2.5 px-4 font-semibold">স্ট্যাটাস</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topupHistory.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-mono text-slate-600">{t.date}</td>
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                          ৳ {(t.amountPoisha / 100).toLocaleString('bn-BD')}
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
                <h2 className="text-base font-bold text-slate-900">অনুমোদিত নোটিফিকেশন টেমপ্লেট</h2>
                <Button type="button" variant="outline" size="sm">
                  + নতুন টেমপ্লেট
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
                      <span>ভেরিয়েবল:</span>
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
                  বাংলা ইউনিকোড সেগমেন্ট হিসাবক (Segment Calculator)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  বাংলা বার্তা UCS-2 এনকোডিংয়ে গণিত হয় (১ম মেসেজ ৭০ অক্ষর, পরবর্তী প্রতি মেসেজ ৬৭ অক্ষর)
                </p>
              </div>

              <Textarea
                label="পরীক্ষামূলক বার্তা লিখুন"
                value={calculatorText}
                onChange={(e) => setCalculatorText(e.target.value)}
                rows={4}
              />

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-3 gap-3 text-center">
                <div>
                  <span className="text-xs text-slate-500 block">মোট অক্ষর</span>
                  <span className="text-lg font-mono font-bold text-slate-900">{charCount}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">বার্তা মোড</span>
                  <span
                    className={`text-sm font-bold ${isUnicode ? 'text-amber-700' : 'text-blue-700'}`}
                  >
                    {isUnicode ? 'ইউনিকোড (বাংলা)' : 'GSM-7 (ইংরেজি)'}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">এসএমএস সেগমেন্ট</span>
                  <span className="text-lg font-mono font-bold text-brand-primary">
                    {segmentsCount} টি
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-amber-900">
                ⚠️ একটি সেগমেন্টের অতিরিক্ত দীর্ঘ বার্তা পাঠালে একাধিক এসএমএসের ক্রেডিট কাটা হবে।
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Send Logs */}
        {activeTab === 'logs' && (
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">এসএমএস প্রেরণ ও ডেলিভারি লগ</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">সময়</th>
                    <th className="py-2.5 px-4 font-semibold">প্রাপক (Masked)</th>
                    <th className="py-2.5 px-4 font-semibold">বার্তার অংশ</th>
                    <th className="py-2.5 px-4 font-semibold text-center">সেগমেন্ট</th>
                    <th className="py-2.5 px-4 font-semibold">ডেলিভারি স্ট্যাটাস</th>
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

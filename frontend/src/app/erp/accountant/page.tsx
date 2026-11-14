'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CreditCard,
  TrendingUp,
  Receipt,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  Printer,
  Search,
  Send,
  Building2,
  PlusCircle,
  FileSpreadsheet,
  BadgeAlert,
  Wallet,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function AccountantDashboardPage() {
  const [studentRoll, setStudentRoll] = useState('১০১');
  const [loading, setLoading] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<{
    name: string;
    class: string;
    due: number;
  }>({
    name: 'আফরিন সুলতানা',
    class: '১০ম শ্রেণি - ক',
    due: 3500,
  });
  const [paymentSuccess, setPaymentSuccess] = useState<string | null>(null);

  const [kpis, setKpis] = useState([
    {
      title: 'আজকের মোট কালেকশন',
      value: '৳ ৯৮,৪৫০',
      sub: 'ক্যাশ: ৳ ৬৩,৫০০ • বিকাশ/নগদ: ৳ ৩৪,৯৫০',
      icon: CreditCard,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      title: 'চলতি মাসের মোট বকেয়া',
      value: '৳ ৪,৮০,০০০',
      sub: '১৭৮ জন শিক্ষার্থীর বকেয়া ফি',
      icon: AlertTriangle,
      color: 'bg-amber-50 text-amber-600 border-amber-100',
    },
    {
      title: 'চলতি মাসের মোট ব্যয়',
      value: '৳ ৬,২০,০০০',
      sub: 'শিক্ষক-কর্মচারী বেতন ও ইউটিলিটি',
      icon: Receipt,
      color: 'bg-rose-50 text-rose-600 border-rose-100',
    },
    {
      title: 'হাতে নগদ ও ক্যাশবুক স্থিতি',
      value: '৳ ১২,৪৫,৭২০',
      sub: 'সোনালী ব্যাংক + ক্যাশ ইন হ্যান্ড',
      icon: Wallet,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
  ]);

  const [recentVouchers, setRecentVouchers] = useState([
    {
      vNo: 'VCH-2026-1102',
      date: '১৪ নভে ২০২৬',
      type: 'রসিদ (Credit)',
      head: '৪০০১ - মাসিক বেতন ফি',
      party: 'আফরিন সুলতানা (রোল ১০১, ১০ম-ক)',
      amount: '৳ ২,৫০০',
      status: 'অনুমোদিত',
    },
    {
      vNo: 'VCH-2026-1101',
      date: '১৪ নভে ২০২৬',
      type: 'রসিদ (Credit)',
      head: '৪০০২ - বার্ষিক পরীক্ষার ফি',
      party: 'মাহমুদুল হাসান (রোল ১০২, ১০ম-ক)',
      amount: '৳ ১,২০০',
      status: 'অনুমোদিত',
    },
    {
      vNo: 'VCH-2026-1100',
      date: '১৩ নভে ২০২৬',
      type: 'পেমেন্ট (Debit)',
      head: '৫০১২ - বিজ্ঞান ল্যাব কেমিক্যাল ক্রয়',
      party: 'মেসার্স সায়েন্টিফিক স্টোর',
      amount: '৳ ১৫,৪০০',
      status: 'অনুমোদিত',
    },
    {
      vNo: 'VCH-2026-1099',
      date: '১৩ নভে ২০২৬',
      type: 'পেমেন্ট (Debit)',
      head: '৫০১৫ - ইন্টারনেট ও ব্রডব্যান্ড বিল',
      party: 'ডটনেট আইটি সলিউশনস',
      amount: '৳ ৪,৫০০',
      status: 'অনুমোদিত',
    },
  ]);

  // Live Accounts Data Fetch
  useEffect(() => {
    async function loadFinanceData() {
      const res = await apiRequest('/finance/account-heads');
      if (res.data?.data && Array.isArray(res.data.data) && res.data.data.length > 0) {
        // live heads loaded
      }
    }
    loadFinanceData();
  }, []);

  const handleCollectFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await apiRequest('/finance/payments/collect', {
      method: 'POST',
      body: JSON.stringify({
        invoiceId: 'inv-pos-101',
        amount: selectedStudent.due,
        method: 'CASH',
        receivedAt: new Date().toISOString(),
      }),
    });
    setLoading(false);
    setPaymentSuccess(
      `রোল ${studentRoll} (${selectedStudent.name}) এর কাছ থেকে ৳ ৩,৫০০ সফলভাবে আদায় হয়েছে ও ডাবল-এন্ট্রি লেজারে জমা হয়েছে!`
    );
    setTimeout(() => setPaymentSuccess(null), 5000);
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 font-bold text-xl shrink-0">
            হিসাব
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-1 border border-emerald-100">
              <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
              <span>হিসাব ও অর্থ ব্যবস্থাপনা পোর্টাল</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">জনাব এম. এ. হাসান</h1>
            <p className="text-xs text-slate-500">
              প্রধান হিসাবরক্ষক (Accounts Officer) • ডাবল-এন্ট্রি লেজার ও পজ কাউন্টার কন্ট্রোল
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/erp/finance"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-2"
          >
            <Receipt className="w-4 h-4" />
            <span>সম্পূর্ণ পিওএস কাউন্টার</span>
          </Link>
          <button
            type="button"
            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 shadow-xs transition-all flex items-center gap-2"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>আজকের ডে-বুক প্রিন্ট</span>
          </button>
        </div>
      </div>

      {paymentSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{paymentSuccess}</span>
        </div>
      )}

      {/* 4 Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => (
          <div
            key={idx}
            className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">{kpi.title}</p>
                <h3 className="text-xl font-bold text-slate-900 mt-1">{kpi.value}</h3>
              </div>
              <div className={`p-2.5 rounded-xl border ${kpi.color}`}>
                <kpi.icon className="w-5 h-5" />
              </div>
            </div>
            <p className="text-[11px] font-medium text-slate-500 mt-3 pt-3 border-t border-slate-100">
              {kpi.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Main Grid: Quick POS Desk + Double Entry Vouchers + Defaulters */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Quick Fee Desk + Recent Ledger Vouchers */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick POS Desk */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">তাত্ক্ষণিক কাউন্টার ফি আদায় (Quick POS Desk)</h2>
                <p className="text-xs text-slate-500">শিক্ষার্থীর রোল লিখে ফি আদায় করে ১-ক্লিকে রসিদ তৈরি করুন</p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                কাউন্টার ১ সক্রিয়
              </span>
            </div>

            <form onSubmit={handleCollectFee} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    শিক্ষার্থী রোল / আইডি
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={studentRoll}
                      onChange={(e) => setStudentRoll(e.target.value)}
                      placeholder="যেমন: ১০১"
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    শিক্ষার্থীর নাম ও শ্রেণি
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={`${selectedStudent.name} (${selectedStudent.class})`}
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    মোট বকেয়া পরিমাণ
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={`৳ ${selectedStudent.due}`}
                    className="w-full px-3 py-2 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-bold cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Fee Breakdown */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px] block">মাসিক বেতন:</span>
                  <span className="font-semibold text-slate-800">৳ ২,০০০</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">আইসিটি ল্যাব ফি:</span>
                  <span className="font-semibold text-slate-800">৳ ৫০০</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">পরীক্ষার ফি:</span>
                  <span className="font-semibold text-slate-800">৳ ১,০০০</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">পরিশোধের মাধ্যম:</span>
                  <span className="font-bold text-indigo-600">ক্যাশ কাউন্টার</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-2"
                >
                  <Receipt className="w-4 h-4" />
                  <span>ফি জমা নিন ও রসিদ প্রিন্ট করুন (৳ ৩,৫০০)</span>
                </button>
              </div>
            </form>
          </div>

          {/* Double-entry General Ledger Vouchers */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">সাম্প্রতিক ডাবল-এন্ট্রি ভাউচার তালিকা</h3>
                <p className="text-xs text-slate-500">ডেবিট ও ক্রেডিট স্বয়ংক্রিয় ব্যালেন্সড লেনদেন</p>
              </div>
              <button
                type="button"
                className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200 flex items-center gap-1.5 transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>নতুন ভাউচার এন্ট্রি</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-3">ভাউচার নং</th>
                    <th className="py-2.5 px-3">তারিখ ও ধরন</th>
                    <th className="py-2.5 px-3">অ্যাকাউন্ট হেড</th>
                    <th className="py-2.5 px-3">পার্টি / বিবরণ</th>
                    <th className="py-2.5 px-3 text-right">পরিমাণ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {recentVouchers.map((v) => (
                    <tr key={v.vNo} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-slate-900">{v.vNo}</td>
                      <td className="py-3 px-3">
                        <span className="block font-medium text-slate-800">{v.date}</span>
                        <span
                          className={`inline-block text-[10px] font-semibold px-2 py-0.2 rounded-full mt-0.5 ${
                            v.type.includes('Credit')
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                              : 'bg-rose-50 text-rose-700 border border-rose-100'
                          }`}
                        >
                          {v.type}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">{v.head}</td>
                      <td className="py-3 px-3 text-slate-600 text-[11px]">{v.party}</td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900">{v.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Dues / Defaulters Tracker + SMS Reminders */}
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                বকেয়া ফি তাগাদা (Defaulters)
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                ৩+ মাস বাকি
              </span>
            </div>

            <div className="space-y-3">
              {defaulters.map((d) => (
                <div key={d.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{d.student}</p>
                      <p className="text-[11px] text-slate-500">
                        রোল: {d.roll} • {d.grade}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-rose-600">{d.amount}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{d.dueMonths}</span>
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] flex items-center gap-1 transition-colors"
                    >
                      <Send className="w-3 h-3" />
                      <span>SMS রিমাইন্ডার দিন</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="mt-4 w-full py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs border border-indigo-200 text-center flex items-center justify-center gap-2 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>একসাথে সকল বকেয়া অভিভাবকদের SMS পাঠান</span>
            </button>
          </div>

          {/* Payment Gateway Status Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              অনলাইন গেটওয়ে স্ট্যাটাস
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="font-semibold text-slate-800">bKash Merchant PGW</span>
                </div>
                <span className="text-emerald-700 font-bold">সক্রিয়</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="font-semibold text-slate-800">Nagad Merchant PGW</span>
                </div>
                <span className="text-emerald-700 font-bold">সক্রিয়</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="font-semibold text-slate-800">Sonali Bank eSheba</span>
                </div>
                <span className="text-emerald-700 font-bold">সক্রিয়</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


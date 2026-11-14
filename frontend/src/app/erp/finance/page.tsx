'use client';

import { useState } from 'react';
import {
  CreditCard,
  Receipt,
  Printer,
  CheckCircle2,
  DollarSign,
  TrendingUp,
  FileText,
  Search,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function FinancePosPage() {
  const [studentSearch, setStudentSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState({
    id: 'std-1',
    name: 'মারিয়াম আক্তার',
    admissionNo: 'ADM-2026-0045',
    roll: '০১',
    class: '১০ম শ্রেণি (বিজ্ঞান)',
    tuitionFee: 1500,
    examFee: 500,
    lateFine: 100,
    waiver: 200,
  });

  const [paymentMode, setPaymentMode] = useState('CASH');
  const [receiptGenerated, setReceiptGenerated] = useState(false);

  const subtotal = selectedStudent.tuitionFee + selectedStudent.examFee + selectedStudent.lateFine;
  const grandTotal = subtotal - selectedStudent.waiver;

  const handleSearchStudent = async () => {
    if (!studentSearch.trim()) return;
    setLoading(true);
    const res = await apiRequest(`/students?search=${encodeURIComponent(studentSearch)}`);
    setLoading(false);
    if (res.data?.data?.[0]) {
      const s = res.data.data[0];
      setSelectedStudent((prev) => ({
        ...prev,
        id: s.id,
        name: s.name,
        admissionNo: s.admissionNo || prev.admissionNo,
        roll: s.roll || prev.roll,
      }));
    }
  };

  const handleCollect = async () => {
    setLoading(true);
    await apiRequest('/finance/payments/collect', {
      method: 'POST',
      body: JSON.stringify({
        invoiceId: 'inv-1',
        amount: grandTotal,
        method: paymentMode,
        receivedAt: new Date().toISOString(),
      }),
    });
    setLoading(false);
    setReceiptGenerated(true);
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-indigo-600" />
            <span>কাউন্টার ফি কালেকশন POS ও ডাবল-এন্ট্রি লেজার</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            তাৎক্ষণিক মানি রিসিট প্রিন্ট ও স্বয়ংক্রিয় অ্যাকাউন্টিং ভাউচার সমন্বয়
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[11px] text-slate-400 font-medium">আজকের মোট সংগৃহীত ফি</p>
            <p className="text-2xl font-extrabold text-emerald-600">৳ ৪২,৫০০</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Counter POS Terminal */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">শিক্ষার্থী নির্বাচন ও ইনভয়েস</h2>
              <span className="text-[11px] text-indigo-600 font-mono font-semibold bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-100">
                Invoice #INV-2026-11-042
              </span>
            </div>

            {/* Student Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="রোল বা ভর্তি নম্বর দিয়ে শিক্ষার্থী খুঁজুন..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
              />
            </div>

            {/* Selected Student Details Card */}
            <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 text-xs grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <span className="text-slate-400 text-[11px]">শিক্ষার্থীর নাম:</span>
                <p className="font-bold text-slate-900 mt-0.5">{selectedStudent.name}</p>
              </div>
              <div>
                <span className="text-slate-400 text-[11px]">ভর্তি নং:</span>
                <p className="font-mono text-slate-700 font-semibold mt-0.5">{selectedStudent.admissionNo}</p>
              </div>
              <div>
                <span className="text-slate-400 text-[11px]">শ্রেণি ও রোল:</span>
                <p className="font-medium text-slate-700 mt-0.5">{selectedStudent.class} • রোল {selectedStudent.roll}</p>
              </div>
              <div>
                <span className="text-slate-400 text-[11px]">ইনভয়েস মাস:</span>
                <p className="font-semibold text-indigo-600 mt-0.5">নভেম্বর ২০২৬</p>
              </div>
            </div>

            {/* Fee Items Table */}
            <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">ফি এর খাত (Fee Head)</th>
                    <th className="py-3 px-4 text-right">নির্ধারিত ফি</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-3 px-4 text-slate-700 font-medium">মাসিক বেতন (Tuition Fee)</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-900 font-semibold">৳ {selectedStudent.tuitionFee}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 text-slate-700 font-medium">বার্ষিক পরীক্ষা ফি</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-900 font-semibold">৳ {selectedStudent.examFee}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 text-slate-700 font-medium">স্বয়ংক্রিয় লেইট জরিমানা (Late Fine)</td>
                    <td className="py-3 px-4 text-right font-mono text-amber-600 font-bold">৳ {selectedStudent.lateFine}</td>
                  </tr>
                  <tr className="bg-emerald-50/50">
                    <td className="py-3 px-4 text-emerald-800 font-medium">মেধাভিত্তিক ওয়েভার / ছাড় (Waiver)</td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-700 font-bold">- ৳ {selectedStudent.waiver}</td>
                  </tr>
                </tbody>
                <tfoot className="bg-slate-50/80 font-bold border-t border-slate-200">
                  <tr>
                    <td className="py-3.5 px-4 text-slate-900 text-sm">সর্বমোট প্রদেয় ফি (Grand Total):</td>
                    <td className="py-3.5 px-4 text-right font-mono text-indigo-600 text-base">
                      ৳ {grandTotal.toLocaleString('bn-BD')}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Payment Method Selector & Collect Button */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-medium">পেমেন্ট মাধ্যম:</span>
                <div className="flex gap-1.5">
                  {['CASH', 'BKASH', 'BANK'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPaymentMode(mode)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        paymentMode === mode
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleCollect}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2"
              >
                <Receipt className="w-4 h-4" />
                <span>ফি গ্রহণ ও রিসিট প্রিন্ট করুন</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right 1 Col: Receipt Preview & Double-Entry Ledger */}
        <div className="space-y-6">
          {receiptGenerated ? (
            <div className="p-6 rounded-2xl bg-white border border-slate-300 shadow-md text-xs space-y-4 font-mono text-slate-800 animate-in fade-in">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <h3 className="font-extrabold text-sm uppercase text-slate-900">আইডিয়াল স্কুল অ্যান্ড কলেজ</h3>
                <p className="text-[10px] text-slate-500 font-sans">মতিঝিল, ঢাকা • ইআইআইএন: ১০৮২৫০</p>
                <div className="mt-2 inline-block px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px] text-slate-700">
                  মানি রিসিট #RCP-2026-0089
                </div>
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">শিক্ষার্থী:</span>
                  <span className="font-bold text-slate-900">{selectedStudent.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ভর্তি নং:</span>
                  <span>{selectedStudent.admissionNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">শ্রেণি / রোল:</span>
                  <span>{selectedStudent.class} • {selectedStudent.roll}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">তারিখ:</span>
                  <span>১২ নভেম্বর ২০২৬</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">পদ্ধতি:</span>
                  <span className="font-bold text-emerald-700">{paymentMode}</span>
                </div>
              </div>

              <div className="border-t border-b border-dashed border-slate-300 py-2.5 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>টিউশন ও পরীক্ষা ফি:</span>
                  <span>৳ ২০০০</span>
                </div>
                <div className="flex justify-between">
                  <span>লেইট ফাইন:</span>
                  <span>৳ ১০০</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>ওয়েভার ছাড়:</span>
                  <span>- ৳ ২০০</span>
                </div>
                <div className="flex justify-between font-bold pt-1.5 border-t border-slate-200 text-xs text-slate-900">
                  <span>পরিশোধিত টাকা:</span>
                  <span>৳ {grandTotal}</span>
                </div>
              </div>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-sans text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>রিসিট প্রিন্ট দিন (80mm Thermal)</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs text-center py-16">
              <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-xs text-slate-500 font-medium">ফি গ্রহণ করার পর মানি রিসিট এখানে দৃশ্যমান হবে</p>
            </div>
          )}

          {/* Double-Entry Ledger Preview Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-sky-600" />
              <span>স্বয়ংক্রিয় ডাবল-এন্ট্রি অ্যাকাউন্টিং ব্যালেন্স</span>
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100 font-mono">
                <span className="text-emerald-900 font-medium">Debit: Cash Account (1001)</span>
                <span className="text-emerald-700 font-bold">+ ৳ {grandTotal}</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100 font-mono">
                <span className="text-indigo-900 font-medium">Credit: Tuition Fee (4001)</span>
                <span className="text-indigo-700 font-bold">- ৳ {grandTotal}</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 leading-tight">
              পোস্ট হওয়া মাত্রই ব্যালেন্স শিটের অ্যাসেট ও ইকুইটি সমতা রিয়েল-টাইমে সংরক্ষিত হয়।
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

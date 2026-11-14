'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  CalendarCheck,
  BookOpen,
  Award,
  CreditCard,
  Sparkles,
  CheckCircle2,
  Clock,
  Send,
  Download,
  ArrowLeft,
  MessageSquare,
  School,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function StudentParentPortal() {
  const [activeTab, setActiveTab] = useState<'attendance' | 'homework' | 'result' | 'fees' | 'ai-bot'>('result');
  const [paid, setPaid] = useState(false);
  const [botQuery, setBotQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [botMessages, setBotMessages] = useState([
    {
      sender: 'bot',
      text: 'আসসালামু আলাইকুম! আমি আইডিয়াল স্কুলের AI প্যারেন্ট অ্যাসিস্ট্যান্ট। মারিয়াম আক্তারের হাজিরা, পরীক্ষার রুটিন বা বকেয়া ফি সম্পর্কে যে কোনো প্রশ্ন করতে পারেন।',
    },
  ]);

  const [student, setStudent] = useState({
    name: 'মারিয়াম আক্তার',
    admissionNo: 'ADM-2026-0045',
    roll: '০১',
    class: '১০ম শ্রেণি (বিজ্ঞান বিভাগ)',
    shift: 'প্রভাতী শিফট',
    guardian: 'মোঃ আব্দুল করিম (পিতা)',
    attendanceRate: '৯৬.৫%',
    gpa: '৫.০০ (A+)',
  });

  useEffect(() => {
    async function loadStudentData() {
      const res = await apiRequest('/students');
      if (res.data?.data?.[0]) {
        const s = res.data.data[0];
        setStudent((prev) => ({
          ...prev,
          name: s.name || prev.name,
          admissionNo: s.admissionNo || prev.admissionNo,
          roll: s.roll || prev.roll,
        }));
      }
    }
    loadStudentData();
  }, []);

  const handlePayFee = async () => {
    setLoading(true);
    await apiRequest('/finance/payments/collect', {
      method: 'POST',
      body: JSON.stringify({
        invoiceId: 'inv-nov-2026',
        amount: 1500,
        method: 'BKASH',
        receivedAt: new Date().toISOString(),
      }),
    });
    setLoading(false);
    setPaid(true);
  };

  const handleSendBot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!botQuery.trim()) return;

    const userText = botQuery;
    setBotMessages((prev) => [...prev, { sender: 'user', text: userText }]);
    setBotQuery('');

    // Live AI Parent Bot Request
    const res = await apiRequest('/ai/parent-bot', {
      method: 'POST',
      body: JSON.stringify({
        studentId: 'std-1',
        query: userText,
      }),
    });

    if (res.data?.reply) {
      setBotMessages((prev) => [...prev, { sender: 'bot', text: res.data.reply }]);
    } else {
      let reply = 'মারিয়াম আক্তারের চলতি মাসে ৯৬.৫% হাজিরা রয়েছে এবং সকল বিষয়ে চমৎকার ফলাফল করেছে।';
      if (userText.includes('ফি') || userText.includes('বকেয়া')) {
        reply = 'নভেম্বর ২০২৬ মাসের টিউশন ফি ১,৫০০ টাকা বর্তমানে বকেয়া রয়েছে। পোর্টালের "টিউশন ফি ও পেমেন্ট" ট্যাব থেকে বিকাশ দিয়ে পরিশোধ করা যাবে।';
      } else if (userText.includes('পরীক্ষা') || userText.includes('রুটিন')) {
        reply = 'বার্ষিক পরীক্ষা আগামী ১৫ই নভেম্বর শুরু হতে যাচ্ছে। প্রথম দিন বাংলা ১ম পত্র অনুষ্ঠিত হবে।';
      }
      setBotMessages((prev) => [...prev, { sender: 'bot', text: reply }]);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans antialiased">
      {/* Top Navbar */}
      <header className="border-b border-slate-200 bg-white px-6 py-4 flex items-center justify-between shadow-2xs sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-slate-400 hover:text-slate-700 mr-1 p-1 rounded-lg hover:bg-slate-50">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-600/25">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-sm text-slate-900">স্টুডেন্ট ও প্যারেন্ট সেলফ-সার্ভিস পোর্টাল</h1>
            <p className="text-[11px] text-slate-500 font-medium">আইডিয়াল স্কুল অ্যান্ড কলেজ • মতিঝিল ক্যাম্পাস</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            শিক্ষার্থী প্রোফাইল সক্রিয়
          </span>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Student 360 Profile Hero Card */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-indigo-50 border-2 border-indigo-200 flex items-center justify-center text-xl font-extrabold text-indigo-700">
              মা
            </div>
            <div>
              <div className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 mb-1.5">
                {student.shift}
              </div>
              <h2 className="text-xl font-bold text-slate-900">{student.name}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {student.class} • রোল নং {student.roll} • {student.admissionNo}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center min-w-[110px]">
              <p className="text-[11px] text-slate-500 font-medium">উপস্থিতির হার</p>
              <p className="text-base font-extrabold text-emerald-600 mt-0.5">{student.attendanceRate}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center min-w-[110px]">
              <p className="text-[11px] text-slate-500 font-medium">সর্বশেষ ফলাফল</p>
              <p className="text-base font-extrabold text-amber-600 mt-0.5">{student.gpa}</p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex bg-white p-1.5 rounded-2xl border border-slate-200/90 shadow-2xs overflow-x-auto">
          {[
            { id: 'result', name: 'পরীক্ষার মার্কশিট', icon: Award },
            { id: 'attendance', name: 'হাজিরা ক্যালেন্ডার', icon: CalendarCheck },
            { id: 'homework', name: 'ডিজিটাল ডায়েরি', icon: BookOpen },
            { id: 'fees', name: 'টিউশন ফি ও পেমেন্ট', icon: CreditCard },
            { id: 'ai-bot', name: 'AI প্যারেন্ট বট', icon: MessageSquare, badge: 'AI' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === t.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <t.icon className="w-4 h-4" />
              <span>{t.name}</span>
              {t.badge && (
                <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Content 1: Marksheet Result */}
        {activeTab === 'result' && (
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">বার্ষিক পরীক্ষা ২০২৬ ফলাফল মার্কশিট</h3>
                <p className="text-xs text-slate-500 mt-0.5">বাংলাদেশ শিক্ষা বোর্ড গ্রেডিং স্কেল ও ৪র্থ বিষয় বোনাস যুক্ত</p>
              </div>
              <button
                type="button"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF গ্রেডশিট ডাউনলোড</span>
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">বিষয়ের নাম</th>
                    <th className="py-3 px-4 text-center">পূর্ণমান</th>
                    <th className="py-3 px-4 text-center">প্রাপ্ত নম্বর</th>
                    <th className="py-3 px-4 text-center">লেটার গ্রেড</th>
                    <th className="py-3 px-4 text-center">গ্রেড পয়েন্ট (GP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-3 px-4 font-semibold text-slate-800">বাংলা (১ম ও ২য় পত্র)</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-500">১০০</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-900 font-bold">৮৫</td>
                    <td className="py-3 px-4 text-center font-bold text-emerald-600">A+</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-700">৫.০০</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-semibold text-slate-800">ইংরেজি (১ম ও ২য় পত্র)</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-500">১০০</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-900 font-bold">৮২</td>
                    <td className="py-3 px-4 text-center font-bold text-emerald-600">A+</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-700">৫.০০</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-semibold text-slate-800">গণিত</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-500">১০০</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-900 font-bold">৯৪</td>
                    <td className="py-3 px-4 text-center font-bold text-emerald-600">A+</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-700">৫.০০</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-semibold text-slate-800">পদার্থবিজ্ঞান</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-500">১০০</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-900 font-bold">৮৮</td>
                    <td className="py-3 px-4 text-center font-bold text-emerald-600">A+</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-700">৫.০০</td>
                  </tr>
                  <tr className="bg-indigo-50/50">
                    <td className="py-3 px-4 font-bold text-indigo-900">৪র্থ বিষয়: উচ্চতর গণিত</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-500">১০০</td>
                    <td className="py-3 px-4 text-center font-mono text-indigo-700 font-bold">৯০</td>
                    <td className="py-3 px-4 text-center font-bold text-emerald-600">A+</td>
                    <td className="py-3 px-4 text-center font-mono text-emerald-700 font-bold">+৩.০০ বোনাস</td>
                  </tr>
                </tbody>
                <tfoot className="bg-slate-50/80 font-bold border-t border-slate-200">
                  <tr>
                    <td className="py-3.5 px-4 text-slate-900 text-sm">সর্বমোট ফলাফল (Final Result):</td>
                    <td colSpan={4} className="py-3.5 px-4 text-right">
                      <span className="text-emerald-700 text-sm font-extrabold bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                        GPA ৫.০০ (A+) • মেধা স্থান: ১ম
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* Tab Content 2: Fees & bKash Checkout */}
        {activeTab === 'fees' && (
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-6">
            <h3 className="text-base font-bold text-slate-900">অনলাইন টিউশন ফি পরিশোধ</h3>

            {paid ? (
              <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-2 animate-in fade-in">
                <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                <p className="text-sm font-bold text-slate-900">বিকাশের মাধ্যমে ফি সফলভাবে পরিশোধিত হয়েছে!</p>
                <p className="text-slate-600">ট্রানজ্যাকশন আইডি (TrxID): BKASH902482348 • মানি রিসিট প্রস্তুত আছে।</p>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    বকেয়া ইনভয়েস
                  </span>
                  <h4 className="text-base font-bold text-slate-900 mt-2">নভেম্বর ২০২৬ মাসের টিউশন ফি</h4>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">Invoice #INV-2026-11-045</p>
                  <p className="text-2xl font-extrabold text-indigo-600 mt-2 font-mono">৳ ১,৫০০</p>
                </div>

                <button
                  type="button"
                  onClick={handlePayFee}
                  className="px-6 py-3 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-2"
                >
                  <span>বিকাশ দিয়ে ফি পরিশোধ করুন</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab Content 3: AI Parent Assistant Bot */}
        {activeTab === 'ai-bot' && (
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">AI প্যারেন্ট অ্যাসিস্ট্যান্ট (Gemini Grounded Q&A)</h3>
            </div>

            <div className="h-64 rounded-2xl bg-slate-50 border border-slate-200 p-4 overflow-y-auto space-y-3 text-xs">
              {botMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-md p-3.5 rounded-2xl ${
                      m.sender === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-none shadow-xs'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-2xs'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendBot} className="flex gap-2">
              <input
                type="text"
                placeholder="যেমন: মারিয়ামের বকেয়া ফি কত? বা পরীক্ষার ফলাফল কেমন?"
                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 shadow-2xs"
                value={botQuery}
                onChange={(e) => setBotQuery(e.target.value)}
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs shrink-0 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>পাঠান</span>
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

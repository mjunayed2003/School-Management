'use client';

import { useState } from 'react';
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
} from 'lucide-react';

export default function StudentParentPortal() {
  const [activeTab, setActiveTab] = useState<'attendance' | 'homework' | 'result' | 'fees' | 'ai-bot'>('result');
  const [paid, setPaid] = useState(false);
  const [botQuery, setBotQuery] = useState('');
  const [botMessages, setBotMessages] = useState([
    {
      sender: 'bot',
      text: 'আসসালামু আলাইকুম! আমি আইডিয়াল স্কুলের AI প্যারেন্ট অ্যাসিস্ট্যান্ট। মারিয়াম আক্তারের হাজিরা, পরীক্ষার রুটিন বা বকেয়া ফি সম্পর্কে যে কোনো প্রশ্ন করতে পারেন।',
    },
  ]);

  const student = {
    name: 'মারিয়াম আক্তার',
    admissionNo: 'ADM-2026-0045',
    roll: '০১',
    class: '১০ম শ্রেণি (বিজ্ঞান বিভাগ)',
    shift: 'প্রভাতী শিফট',
    guardian: 'মোঃ আব্দুল করিম (পিতা)',
    attendanceRate: '৯৬.৫%',
    gpa: '৫.০০ (A+)',
  };

  const handlePayFee = () => {
    setPaid(true);
  };

  const handleSendBot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!botQuery.trim()) return;

    const userText = botQuery;
    setBotMessages((prev) => [...prev, { sender: 'user', text: userText }]);
    setBotQuery('');

    setTimeout(() => {
      let reply = 'মারিয়াম আক্তারের চলতি মাসে ৯৬.৫% হাজিরা রয়েছে এবং সকল বিষয়ে চমৎকার ফলাফল করেছে।';
      if (userText.includes('ফি') || userText.includes('বকেয়া')) {
        reply = 'নভেম্বর ২০২৬ মাসের টিউশন ফি ১,৫০০ টাকা বর্তমানে বকেয়া রয়েছে। পোর্টালের "টিউশন ফি ও পেমেন্ট" ট্যাব থেকে বিকাশ দিয়ে পরিশোধ করা যাবে।';
      } else if (userText.includes('পরীক্ষা') || userText.includes('রুটিন')) {
        reply = 'বার্ষিক পরীক্ষা আগামী ১৫ই নভেম্বর শুরু হতে যাচ্ছে। প্রথম দিন বাংলা ১ম পত্র অনুষ্ঠিত হবে।';
      }
      setBotMessages((prev) => [...prev, { sender: 'bot', text: reply }]);
    }, 800);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-950 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-slate-400 hover:text-white mr-1">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-extrabold text-sm text-white">স্টুডেন্ট ও প্যারেন্ট সেলফ-সার্ভিস পোর্টাল</h1>
            <p className="text-[11px] text-slate-400">আইডিয়াল স্কুল অ্যান্ড কলেজ • মতিঝিল ক্যাম্পাস</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-semibold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            শিক্ষার্থী প্রোফাইল সক্রিয়
          </span>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Student 360 Profile Hero Card */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-900/40 via-slate-950 to-slate-950 border border-indigo-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600/20 border-2 border-indigo-500 flex items-center justify-center text-xl font-extrabold text-indigo-300">
              মা
            </div>
            <div>
              <div className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 mb-1">
                {student.shift}
              </div>
              <h2 className="text-xl font-bold text-white">{student.name}</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {student.class} • রোল নং {student.roll} • {student.admissionNo}
              </p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-center min-w-[100px]">
              <p className="text-[11px] text-slate-400">উপস্থিতি</p>
              <p className="text-base font-extrabold text-emerald-400 mt-0.5">{student.attendanceRate}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-center min-w-[100px]">
              <p className="text-[11px] text-slate-400">সর্বশেষ রেজাল্ট</p>
              <p className="text-base font-extrabold text-amber-400 mt-0.5">{student.gpa}</p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex bg-slate-950 p-1.5 rounded-2xl border border-slate-800 overflow-x-auto">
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
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <t.icon className="w-4 h-4" />
              <span>{t.name}</span>
              {t.badge && (
                <span className="text-[9px] font-extrabold px-1 rounded bg-amber-400 text-slate-950">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Content 1: Marksheet Result */}
        {activeTab === 'result' && (
          <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">বার্ষিক পরীক্ষা ২০২৬ ফলাফল মার্কশিট</h3>
                <p className="text-xs text-slate-400 mt-0.5">বাংলাদেশ শিক্ষা বোর্ড গ্রেডিং স্কেল ও ৪র্থ বিষয় বোনাস যুক্ত</p>
              </div>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF গ্রেডশিট ডাউনলোড</span>
              </button>
            </div>

            <div className="rounded-xl border border-slate-800 overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-900 text-slate-400 font-semibold border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4">বিষয়ের নাম</th>
                    <th className="py-2.5 px-4 text-center">পূর্ণমান</th>
                    <th className="py-2.5 px-4 text-center">প্রাপ্ত নম্বর</th>
                    <th className="py-2.5 px-4 text-center">লেটার গ্রেড</th>
                    <th className="py-2.5 px-4 text-center">গ্রেড পয়েন্ট (GP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-200">বাংলা (১ম ও ২য় পত্র)</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400">১০০</td>
                    <td className="py-2.5 px-4 text-center font-mono text-white font-bold">৮৫</td>
                    <td className="py-2.5 px-4 text-center font-bold text-emerald-400">A+</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-300">৫.০০</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-200">ইংরেজি (১ম ও ২য় পত্র)</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400">১০০</td>
                    <td className="py-2.5 px-4 text-center font-mono text-white font-bold">৮২</td>
                    <td className="py-2.5 px-4 text-center font-bold text-emerald-400">A+</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-300">৫.০০</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-200">গণিত</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400">১০০</td>
                    <td className="py-2.5 px-4 text-center font-mono text-white font-bold">৯৪</td>
                    <td className="py-2.5 px-4 text-center font-bold text-emerald-400">A+</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-300">৫.০০</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-200">পদার্থবিজ্ঞান</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400">১০০</td>
                    <td className="py-2.5 px-4 text-center font-mono text-white font-bold">৮৮</td>
                    <td className="py-2.5 px-4 text-center font-bold text-emerald-400">A+</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-300">৫.০০</td>
                  </tr>
                  <tr className="bg-indigo-950/20">
                    <td className="py-2.5 px-4 font-semibold text-indigo-300">৪র্থ বিষয়: উচ্চতর গণিত</td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400">১০০</td>
                    <td className="py-2.5 px-4 text-center font-mono text-indigo-300 font-bold">৯০</td>
                    <td className="py-2.5 px-4 text-center font-bold text-emerald-400">A+</td>
                    <td className="py-2.5 px-4 text-center font-mono text-emerald-400 font-bold">+৩.০০ বোনাস</td>
                  </tr>
                </tbody>
                <tfoot className="bg-slate-900 font-bold border-t border-slate-800">
                  <tr>
                    <td className="py-3 px-4 text-white">সর্বমোট ফলাফল (Final Result):</td>
                    <td colSpan={4} className="py-3 px-4 text-right">
                      <span className="text-emerald-400 text-sm font-extrabold">GPA ৫.০০ (A+) • মেধা স্থান: ১ম</span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* Tab Content 2: Fees & bKash Checkout */}
        {activeTab === 'fees' && (
          <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-6">
            <h3 className="text-base font-bold text-white">অনলাইন টিউশন ফি পরিশোধ</h3>

            {paid ? (
              <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs space-y-2 animate-in fade-in">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <p className="text-sm font-bold text-white">বিকাশের মাধ্যমে ফি সফলভাবে পরিশোধিত হয়েছে!</p>
                <p className="text-slate-300">ট্রানজ্যাকশন আইডি (TrxID): BKASH902482348 • মানি রিসিট প্রস্তুত আছে।</p>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                    বকেয়া ইনভয়েস
                  </span>
                  <h4 className="text-sm font-bold text-white mt-1">নভেম্বর ২০২৬ মাসের টিউশন ফি</h4>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">Invoice #INV-2026-11-045</p>
                  <p className="text-lg font-extrabold text-indigo-400 mt-2 font-mono">৳ ১,৫০০</p>
                </div>

                <button
                  type="button"
                  onClick={handlePayFee}
                  className="px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs shadow-lg shadow-pink-600/30 transition-all flex items-center gap-2"
                >
                  <span>বিকাশ দিয়ে ফি পরিশোধ করুন</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab Content 3: AI Parent Assistant Bot */}
        {activeTab === 'ai-bot' && (
          <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <h3 className="text-sm font-bold text-white">AI প্যারেন্ট অ্যাসিস্ট্যান্ট (Gemini Grounded Q&A)</h3>
            </div>

            <div className="h-64 rounded-xl bg-slate-900 border border-slate-800 p-4 overflow-y-auto space-y-3 text-xs">
              {botMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-md p-3 rounded-2xl ${
                      m.sender === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-none'
                        : 'bg-slate-800 text-slate-200 border border-slate-700 rounded-bl-none'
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
                className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                value={botQuery}
                onChange={(e) => setBotQuery(e.target.value)}
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shrink-0"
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


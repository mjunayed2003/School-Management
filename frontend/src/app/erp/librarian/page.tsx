'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  BookmarkCheck,
  Clock,
  AlertTriangle,
  Barcode,
  Search,
  CheckCircle2,
  Send,
  PlusCircle,
  RotateCcw,
  Library,
} from 'lucide-react';

export default function LibrarianDashboardPage() {
  const [studentId, setStudentId] = useState('STU-1001');
  const [isbn, setIsbn] = useState('978-984-500-123-4');
  const [issueSuccess, setIssueSuccess] = useState<string | null>(null);

  const kpis = [
    {
      title: 'মোট ক্যাটালগকৃত বই',
      value: '১২,৪৫০ টি',
      sub: 'বিজ্ঞান, সাহিত্য, ইতিহাস ও পাঠ্যবই',
      icon: BookOpen,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      title: 'বর্তমানে ইস্যুকৃত বই',
      value: '৩৪২ টি',
      sub: 'শিক্ষার্থী ও শিক্ষকদের নিকট সংরক্ষিত',
      icon: BookmarkCheck,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      title: 'বিলম্বিত ফেরত (Overdue)',
      value: '২৮ টি বই',
      sub: 'নির্ধারিত মেয়াদ উত্তীর্ণ হয়েছে',
      icon: AlertTriangle,
      color: 'bg-amber-50 text-amber-600 border-amber-100',
    },
    {
      title: 'চলতি মাসে আদায়কৃত জরিমানা',
      value: '৳ ২,৪০০',
      sub: 'বিলম্ব ফি হার: ৳ ৫ / প্রতিদিন',
      icon: Clock,
      color: 'bg-sky-50 text-sky-600 border-sky-100',
    },
  ];

  const [overdueList, setOverdueList] = useState([
    {
      id: 1,
      student: 'নাফিস ফুয়াদ',
      roll: '১০৬',
      grade: '১০ম - ক',
      book: 'হুমায়ূন আহমেদ: বিজ্ঞান কল্পকাহিনী সমগ্র',
      isbn: '978-984-500-441-2',
      dueDate: '০৫ নভে ২০২৬',
      overdueDays: 9,
      fine: 45, // 9 * 5
    },
    {
      id: 2,
      student: 'সাকিব আল হাসান',
      roll: '২০৩',
      grade: '৯ম - খ',
      book: 'পদার্থবিজ্ঞানের ইতিহাস ও রহস্য',
      isbn: '978-984-500-882-1',
      dueDate: '০৮ নভে ২০২৬',
      overdueDays: 6,
      fine: 30, // 6 * 5
    },
    {
      id: 3,
      student: 'ফারহানা ইয়াসমিন',
      roll: '৩০৫',
      grade: '৮ম - ক',
      book: 'বাংলা ভাষার ইতিবৃত্ত',
      isbn: '978-984-500-112-9',
      dueDate: '১০ নভে ২০২৬',
      overdueDays: 4,
      fine: 20, // 4 * 5
    },
  ]);

  const handleIssueBook = (e: React.FormEvent) => {
    e.preventDefault();
    setIssueSuccess(`আইএসবিএন ${isbn} বইটি শিক্ষার্থী ${studentId} এর নামে সফলভাবে ইস্যু করা হয়েছে (ফেরতের মেয়াদ: ২৮ নভে ২০২৬)।`);
    setTimeout(() => setIssueSuccess(null), 5000);
  };

  const handleReturnBook = (id: number, bookTitle: string) => {
    setOverdueList(overdueList.filter((item) => item.id !== id));
    setIssueSuccess(`'${bookTitle}' বইটি সফলভাবে রিটার্ন গ্রহণ করা হয়েছে এবং জরিমানা আদায় হয়েছে।`);
    setTimeout(() => setIssueSuccess(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xl shrink-0">
            বই
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-1 border border-indigo-100">
              <Library className="w-3.5 h-3.5 text-indigo-600" />
              <span>ডিজিটাল লাইব্রেরি ম্যানেজমেন্ট সিস্টেম</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">জনাব এ. টি. এম. শামসুল হক</h1>
            <p className="text-xs text-slate-500">
              প্রধান গ্রন্থাগারিক (Chief Librarian) • বারকোড ক্যাটালগ ও বই ইস্যু-রিটার্ন টার্মিনাল
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>নতুন বই ক্যাটালগ যোগ করুন</span>
          </button>
        </div>
      </div>

      {issueSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{issueSuccess}</span>
        </div>
      )}

      {/* KPI Cards */}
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

      {/* Main Grid: Barcode Scanner Issue Terminal + Overdue Fine Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Quick Barcode Issue Form & Overdue List */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Issue Barcode Terminal */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">বারকোড বই ইস্যু টার্মিনাল</h2>
                <p className="text-xs text-slate-500">বারকোড স্ক্যানার দিয়ে শিক্ষার্থী আইডি ও বইয়ের ISBN স্ক্যান করুন</p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                স্ক্যানার রেডি
              </span>
            </div>

            <form onSubmit={handleIssueBook} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    শিক্ষার্থী আইডি / রোল কার্ড
                  </label>
                  <div className="relative">
                    <Barcode className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      placeholder="STU-1001"
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    বইয়ের বারকোড / ISBN
                  </label>
                  <div className="relative">
                    <Barcode className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={isbn}
                      onChange={(e) => setIsbn(e.target.value)}
                      placeholder="978-984-500-123-4"
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between text-xs gap-3">
                <div>
                  <span className="text-slate-400 text-[10px] block">ইস্যুর তারিখ:</span>
                  <span className="font-semibold text-slate-800">১৪ নভেম্বর ২০২৬</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">ফেরতের শেষ তারিখ:</span>
                  <span className="font-semibold text-indigo-600">২৮ নভেম্বর ২০২৬ (১৪ দিন)</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">বিলম্ব ফি নিয়ম:</span>
                  <span className="font-semibold text-slate-800">৳ ৫.০০ / প্রতিদিন</span>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-2"
                >
                  <BookmarkCheck className="w-4 h-4" />
                  <span>বই ইস্যু অনুমোদন করুন</span>
                </button>
              </div>
            </form>
          </div>

          {/* Overdue Returns and Fine Collection Table */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">ফেরত বিলম্বিত বই ও জরিমানা তালিকা</h3>
                <p className="text-xs text-slate-500">বই জমা নিয়ে জরিমানা আদায় অথবা তাগাদা SMS পাঠান</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                {overdueList.length}টি পেন্ডিং
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-3">শিক্ষার্থী ও রোল</th>
                    <th className="py-2.5 px-3">বইয়ের নাম ও ISBN</th>
                    <th className="py-2.5 px-3">ফেরত তারিখ</th>
                    <th className="py-2.5 px-3">বিলম্ব ও জরিমানা</th>
                    <th className="py-2.5 px-3 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {overdueList.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {item.student}
                        <span className="block text-[11px] text-slate-400 font-mono">
                          রোল: {item.roll} ({item.grade})
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="block font-medium text-slate-800">{item.book}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{item.isbn}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 font-mono text-[11px]">
                        {item.dueDate}
                      </td>
                      <td className="py-3 px-3">
                        <span className="block text-rose-600 font-bold">
                          {item.overdueDays} দিন বিলম্ব
                        </span>
                        <span className="text-[11px] font-bold text-slate-900">
                          জরিমানা: ৳ {item.fine}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleReturnBook(item.id, item.book)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center gap-1 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>রিটার্ন ও ফি আদায়</span>
                          </button>
                          <button
                            type="button"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                            title="SMS তাগাদা"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Library Guidelines & Most Borrowed Books */}
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              সর্বাধিক পঠিত ও জনপ্রিয় বই
            </h3>
            <div className="space-y-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                <div>
                  <p className="font-bold text-slate-900">একাত্তরের দিনগুলি</p>
                  <p className="text-[10px] text-slate-500">জাহানারা ইমাম</p>
                </div>
                <span className="text-xs font-bold text-indigo-600">৪৮ বার ধার</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                <div>
                  <p className="font-bold text-slate-900">বিজ্ঞানের বিচিত্র জগত</p>
                  <p className="text-[10px] text-slate-500">আব্দুল্লাহ আল-মুতী</p>
                </div>
                <span className="text-xs font-bold text-indigo-600">৪২ বার ধার</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                <div>
                  <p className="font-bold text-slate-900">দীপু নাম্বার টু</p>
                  <p className="text-[10px] text-slate-500">মুহম্মদ জাফর ইকবাল</p>
                </div>
                <span className="text-xs font-bold text-indigo-600">৩৮ বার ধার</span>
              </div>
            </div>
          </div>

          {/* Book Catalog Search & Shelf Locator */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              বই ও সেলফ লোকেটার (OPAC)
            </h3>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="বইয়ের নাম, লেখক বা বিষয় লিখুন..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>
            <div className="p-3 rounded-xl bg-indigo-50/50 border border-indigo-100 text-xs text-slate-600">
              <span className="font-bold text-indigo-900 block mb-0.5">ডিজিটাল ক্যাটালগ শেলফ:</span>
              র‍্যাক A: সাহিত্য ও প্রবন্ধ | র‍্যাক B: সাধারণ ও উচ্চতর গণিত | র‍্যাক C: বিজ্ঞান ও প্রযুক্তি
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


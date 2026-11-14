'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  School,
  Bell,
  Award,
  Users,
  Search,
  FileText,
  Calendar,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';

export default function PublicSchoolWebsite() {
  const [searchRoll, setSearchRoll] = useState('');
  const [searchResult, setSearchResult] = useState<any | null>(null);

  const notices = [
    {
      date: '১০ নভেম্বর ২০২৬',
      title: '২০২৭ শিক্ষাবর্ষে ৬ষ্ঠ ও ৯ম শ্রেণিতে অনলাইন ভর্তি বিজ্ঞপ্তি ও ফরম পূরণ সংক্রান্ত।',
      category: 'ভর্তি',
    },
    {
      date: '০৮ নভেম্বর ২০২৬',
      title: 'বার্ষিক পরীক্ষা ২০২৬ এর সময়সূচি ও আসন বিন্যাস প্রকাশ প্রসঙ্গে।',
      category: 'পরীক্ষা',
    },
    {
      date: '০৫ নভেম্বর ২০২৬',
      title: 'জাতীয় বিপ্লব ও সংহতি দিবস উপলক্ষে বিদ্যালয় বন্ধের নোটিশ।',
      category: 'ছুটি',
    },
    {
      date: '০১ নভেম্বর ২০২৬',
      title: 'আন্তঃস্কুল বিজ্ঞান ও বিতর্ক প্রতিযোগিতায় পুরস্কারপ্রাপ্তদের তালিকা।',
      category: 'সহ-শিক্ষা',
    },
  ];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchRoll === '101' || searchRoll === '০১' || searchRoll === '1') {
      setSearchResult({
        name: 'মারিয়াম আক্তার',
        roll: '০১',
        class: '১০ম শ্রেণি (বিজ্ঞান)',
        gpa: '৫.০০',
        grade: 'A+',
        status: 'PASSED',
      });
    } else {
      setSearchResult({
        name: 'আব্দুল্লাহ আল মামুন',
        roll: searchRoll || '০২',
        class: '১০ম শ্রেণি (বিজ্ঞান)',
        gpa: '৪.৭৫',
        grade: 'A',
        status: 'PASSED',
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans antialiased selection:bg-indigo-500 selection:text-white">
      {/* Top Contact Bar */}
      <div className="bg-slate-100/80 border-b border-slate-200 text-slate-600 text-xs py-2 px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 font-medium">
            <Phone className="w-3.5 h-3.5 text-indigo-600" />
            <span>+৮৮০ ২-৯৩৫৫১২২</span>
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <Mail className="w-3.5 h-3.5 text-indigo-600" />
            <span>info@ideal.edu.bd</span>
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono text-indigo-700 font-semibold bg-white px-2 py-0.5 rounded border border-slate-200">
            ইআইআইএন (EIIN): ১০৮২৫০
          </span>
          <span className="text-slate-400">•</span>
          <span className="font-medium text-slate-600">স্থাপিত: ১৯৬৫ খ্রিষ্টাব্দ</span>
        </div>
      </div>

      {/* Main School Header */}
      <header className="border-b border-slate-200/90 bg-white/95 backdrop-blur sticky top-0 z-40 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/25">
              <School className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg sm:text-xl text-slate-900 tracking-tight">
                আইডিয়াল স্কুল অ্যান্ড কলেজ
              </h1>
              <p className="text-xs text-indigo-600 font-semibold">মতিঝিল, ঢাকা-১০০০ • বাংলাদেশ</p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <a href="#about" className="hover:text-indigo-600">আমাদের কথা</a>
            <a href="#notices" className="hover:text-indigo-600">নোটিশ বোর্ড</a>
            <a href="#admission" className="hover:text-indigo-600">ভর্তি তথ্য</a>
            <a href="#result" className="hover:text-indigo-600">অনলাইন রেজাল্ট</a>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/portal"
              className="text-xs font-bold px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-all flex items-center gap-1.5"
            >
              <span>স্টুডেন্ট লগইন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Notice Ticker */}
      <div className="bg-indigo-50/80 border-b border-indigo-100 px-4 py-2 flex items-center gap-3 text-xs overflow-hidden">
        <span className="bg-rose-500 text-white font-bold px-2 py-0.5 rounded-md text-[10px] uppercase shrink-0 shadow-2xs">
          জরুরি নোটিশ
        </span>
        <div className="truncate text-indigo-900 font-medium">
          ২০২৭ শিক্ষাবর্ষে নার্সারি হতে ৯ম শ্রেণি পর্যন্ত অনলাইন ভর্তির আবেদন শুরু হয়েছে। আবেদন জমাদানের শেষ তারিখ ৩০শে নভেম্বর ২০২৬।
        </div>
      </div>

      {/* Hero Banner */}
      <section className="relative py-20 px-4 sm:px-6 lg:px-8 border-b border-slate-200 bg-gradient-to-b from-white via-indigo-50/30 to-[#f8fafc]">
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold mb-6 shadow-2xs">
            <Award className="w-4 h-4 text-amber-500" />
            <span>ঢাকা শিক্ষা বোর্ডের শীর্ষস্থানীয় বিদ্যাপীঠ</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
            জ্ঞান, নৈতিকতা ও প্রজ্ঞায় আলোকিত <br />
            <span className="text-indigo-600">ভবিষ্যত প্রজন্ম গড়ার প্রতিশ্রুতি</span>
          </h2>

          <p className="mt-4 text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            আধুনিক ডিজিটাল মাল্টিমিডিয়া ক্লাসরুম, বায়োমেট্রিক উপস্থিতি, স্বয়ংক্রিয় ফলাফল শিট এবং শীতাতপ নিয়ন্ত্রিত আধুনিক বিজ্ঞানাগার।
          </p>

          <div className="mt-8 flex justify-center gap-3">
            <a
              href="#admission"
              className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-all"
            >
              অনলাইনে ভর্তির আবেদন করুন
            </a>
            <a
              href="#result"
              className="px-6 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold border border-slate-200 shadow-2xs transition-all"
            >
              ফলাফল অনুসন্ধান
            </a>
          </div>
        </div>
      </section>

      {/* Notice Board Section */}
      <section id="notices" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Bell className="w-5 h-5 text-indigo-600" />
              <span>ডিজিটাল নোটিশ বোর্ড</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">বিদ্যালয়ের সাম্প্রতিক বিজ্ঞপ্তি ও সার্কুলার</p>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
          <div className="divide-y divide-slate-100">
            {notices.map((n, idx) => (
              <div key={idx} className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
                <div className="flex items-start gap-3.5">
                  <div className="p-3 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {n.category}
                    </span>
                    <h3 className="font-semibold text-slate-900 text-sm mt-1">{n.title}</h3>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">প্রকাশের তারিখ: {n.date}</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="px-4 py-2 rounded-xl bg-slate-50 hover:bg-indigo-600 text-slate-700 hover:text-white border border-slate-200 text-xs font-semibold transition-all shrink-0 shadow-2xs"
                >
                  PDF ডাউনলোড
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Online Result Search Section */}
      <section id="result" className="py-16 bg-white border-t border-slate-200">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <h2 className="text-xl font-bold text-slate-900 flex items-center justify-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <span>পাবলিক রেজাল্ট সার্চ পোর্টাল</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            রোল নম্বর দিয়ে ফলাফল ও জিপিএ ৫.০০ গ্রেডশিট যাচাই করুন
          </p>

          <form onSubmit={handleSearch} className="mt-6 flex gap-2 max-w-md mx-auto">
            <input
              type="text"
              placeholder="শিক্ষার্থীর রোল নম্বর (যেমন: ০১)"
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white shadow-2xs"
              value={searchRoll}
              onChange={(e) => setSearchRoll(e.target.value)}
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs shrink-0 transition-colors"
            >
              অনুসন্ধান
            </button>
          </form>

          {searchResult && (
            <div className="mt-8 p-6 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-3 shadow-xs animate-in fade-in">
              <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{searchResult.name}</h3>
                  <p className="text-slate-500">{searchResult.class} • রোল {searchResult.roll}</p>
                </div>
                <div className="text-right">
                  <span className="text-xl font-extrabold text-emerald-600">GPA {searchResult.gpa}</span>
                  <p className="text-[11px] text-slate-500 font-bold">গ্রেড: {searchResult.grade}</p>
                </div>
              </div>
              <div className="flex justify-between text-slate-700 font-medium pt-1">
                <span>বার্ষিক পরীক্ষা ২০২৬ ফলাফল বিবরণী:</span>
                <span className="text-emerald-700 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  উত্তীর্ণ (PASSED)
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-8 px-4 text-center text-xs text-slate-500">
        © ২০২৬ আইডিয়াল স্কুল অ্যান্ড কলেজ • Powered by SchoolOS SaaS Bangladesh
      </footer>
    </div>
  );
}

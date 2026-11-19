import React from 'react';
import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col bg-slate-50 font-sans">
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-white to-slate-50 border-b border-slate-200 py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <div className="w-20 h-20 rounded-3xl bg-brand-primary text-white flex items-center justify-center font-bold text-3xl mx-auto shadow-lg mb-6">
            🎓
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 mb-4 leading-tight">
            স্মার্ট ক্যাম্পাস ম্যানেজমেন্ট প্ল্যাটফর্ম
          </h1>

          <p className="text-slate-600 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed mb-8">
            আধুনিক, মানসম্মত ও নিরাপদ শিক্ষাপ্রতিষ্ঠান ব্যবস্থাপনা। অনলাইন ভর্তি আবেদন, ক্লাস রুটিন, ফলাফল,
            নোটিশ ও শিক্ষার্থী সেবা ডিজিটালভাবে সমন্বিত।
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 max-w-md mx-auto mb-10">
            <Link
              href="/admissions-info"
              className="flex items-center justify-center px-6 py-3.5 rounded-xl bg-brand-primary text-white font-bold text-sm hover:bg-brand-primary/90 shadow-sm transition-all"
            >
              📝 ভর্তি আবেদন ও তথ্য
            </Link>
            <Link
              href="/login"
              className="flex items-center justify-center px-6 py-3.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50 shadow-xs transition-all"
            >
              🔐 অ্যাকাউন্টে লগইন
            </Link>
          </div>

          {/* Quick CMS Feature Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-3xl mx-auto pt-6 border-t border-slate-200">
            <Link
              href="/notices"
              className="p-4 rounded-xl bg-white border border-slate-200 hover:border-brand-primary/50 hover:shadow-xs transition-all group"
            >
              <div className="text-2xl mb-1 group-hover:scale-110 transition-transform">📌</div>
              <h3 className="font-bold text-xs text-slate-800">নোটিশ বোর্ড</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">জরুরি বিজ্ঞপ্তি</p>
            </Link>

            <Link
              href="/news"
              className="p-4 rounded-xl bg-white border border-slate-200 hover:border-brand-primary/50 hover:shadow-xs transition-all group"
            >
              <div className="text-2xl mb-1 group-hover:scale-110 transition-transform">📰</div>
              <h3 className="font-bold text-xs text-slate-800">সংবাদ ও কার্যক্রম</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">সাম্প্রতিক খবর</p>
            </Link>

            <Link
              href="/gallery"
              className="p-4 rounded-xl bg-white border border-slate-200 hover:border-brand-primary/50 hover:shadow-xs transition-all group"
            >
              <div className="text-2xl mb-1 group-hover:scale-110 transition-transform">🖼️</div>
              <h3 className="font-bold text-xs text-slate-800">ফটোগ্যালারি</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">ক্যাম্পাস মুহূর্ত</p>
            </Link>

            <Link
              href="/staff"
              className="p-4 rounded-xl bg-white border border-slate-200 hover:border-brand-primary/50 hover:shadow-xs transition-all group"
            >
              <div className="text-2xl mb-1 group-hover:scale-110 transition-transform">👨‍🏫</div>
              <h3 className="font-bold text-xs text-slate-800">শিক্ষক পরিচিতি</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">অনুষদ সদস্যবৃন্দ</p>
            </Link>
          </div>
        </div>
      </section>

      {/* Portals & Institutional Services */}
      <section className="py-12 px-4 sm:px-6 max-w-5xl mx-auto w-full">
        <h2 className="text-center font-bold text-slate-800 text-lg sm:text-xl mb-6">
          সংশ্লিষ্ট সেবা ও ডিজিটাল পোর্টাল
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            href="/portal"
            className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-brand-primary hover:shadow-md transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl mb-3">
                🎒
              </div>
              <h3 className="font-bold text-slate-900 text-base mb-1">শিক্ষার্থী ও অভিভাবক পোর্টাল</h3>
              <p className="text-slate-500 text-xs leading-relaxed">
                অনলাইন ফি প্রদান, ডিজিটাল উপস্থিতি, পরীক্ষার ফলাফল, ছুটির আবেদন ও একাডেমিক রুটিন।
              </p>
            </div>
            <span className="mt-4 text-xs font-semibold text-brand-primary group-hover:underline">
              প্রবেশ করুন &rarr;
            </span>
          </Link>

          <Link
            href="/dashboard"
            className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-brand-primary hover:shadow-md transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-brand-primary flex items-center justify-center text-2xl mb-3">
                💼
              </div>
              <h3 className="font-bold text-slate-900 text-base mb-1">শিক্ষক ও স্টাফ ড্যাশবোর্ড</h3>
              <p className="text-slate-500 text-xs leading-relaxed">
                উপস্থিতি গ্রহণ, মার্কস এন্ট্রি, বেতন বিবরণী (Payslip), লাইব্রেরি ও প্রশাসনিক ব্যবস্থাপনা।
              </p>
            </div>
            <span className="mt-4 text-xs font-semibold text-brand-primary group-hover:underline">
              লগইন করুন &rarr;
            </span>
          </Link>

          <Link
            href="/verify/certificate"
            className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-brand-primary hover:shadow-md transition-all group flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-2xl mb-3">
                📜
              </div>
              <h3 className="font-bold text-slate-900 text-base mb-1">সার্টিফিকেট ও সনদ যাচাই</h3>
              <p className="text-slate-500 text-xs leading-relaxed">
                অফিসিয়াল প্রশংসাপত্র, প্রত্যয়নপত্র ও ট্রান্সক্রিপ্ট কিউআর কোড বা কোড দিয়ে তাত্ক্ষণিক যাচাই।
              </p>
            </div>
            <span className="mt-4 text-xs font-semibold text-brand-primary group-hover:underline">
              যাচাই করুন &rarr;
            </span>
          </Link>
        </div>
      </section>

      {/* Footer Navigation Bar */}
      <div className="mt-auto border-t border-slate-200 py-6 text-center text-xs text-slate-400 bg-white">
        <div className="flex flex-wrap items-center justify-center gap-4 mb-2 font-medium">
          <Link href="/admissions-info" className="hover:text-brand-primary">
            ভর্তি তথ্য
          </Link>
          <span>•</span>
          <Link href="/notices" className="hover:text-brand-primary">
            নোটিশ
          </Link>
          <span>•</span>
          <Link href="/news" className="hover:text-brand-primary">
            সংবাদ
          </Link>
          <span>•</span>
          <Link href="/gallery" className="hover:text-brand-primary">
            গ্যালারি
          </Link>
          <span>•</span>
          <Link href="/staff" className="hover:text-brand-primary">
            শিক্ষকমণ্ডলী
          </Link>
          <span>•</span>
          <Link href="/contact" className="hover:text-brand-primary">
            যোগাযোগ
          </Link>
        </div>
        <p>&copy; {new Date().getFullYear()} স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম. সর্বস্বত্ব সংরক্ষিত।</p>
      </div>
    </main>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Users,
  CreditCard,
  BookOpen,
  CalendarCheck,
  Bus,
  Cpu,
  BarChart3,
  ArrowRight,
  School,
  Lock,
  Layers,
  Award,
  Zap,
} from 'lucide-react';

export default function SaaSMarketingLanding() {
  const [isAnnual, setIsAnnual] = useState(false);

  const plans = [
    {
      name: 'Basic Plan',
      tagline: 'ছোট স্কুল ও কিন্ডারগার্টেনের জন্য আদর্শ',
      studentLimit: 'সর্বোচ্চ ৩০০ জন শিক্ষার্থী',
      monthlyPrice: 2000,
      annualPrice: 20000,
      perStudentRate: '১০ ৳ / শিক্ষার্থী',
      highlight: false,
      features: [
        'ভর্তি, ক্লাস ও সেকশন ম্যানেজমেন্ট',
        'ম্যানুয়াল ১-ক্লিক হাজিরা খাতা',
        'সাধারণ মার্কশিট ও GPA ৫.০০',
        'ম্যানুয়াল ফি রিসিট ও ক্যাশ ভাউচার',
        'স্টাফ ডিরেক্টরি ও নোটিশ বোর্ড',
        'সাবডোমেইন স্টুডেন্ট পোর্টাল',
      ],
    },
    {
      name: 'Standard Plan',
      tagline: 'মাঝারি মাধ্যমিক বিদ্যালয়ের জন্য সেরা পছন্দ',
      studentLimit: 'সর্বোচ্চ ১,০০০ জন শিক্ষার্থী',
      monthlyPrice: 4000,
      annualPrice: 40000,
      perStudentRate: '১৫ ৳ / শিক্ষার্থী',
      highlight: false,
      features: [
        'বেসিক প্ল্যানের সব ফিচার',
        'এক্সেল বাল্ক ইমপোর্ট ও আইডি কার্ড স্টুডিও',
        'ম্যানুয়াল + কিউআর (QR) কোড হাজিরা',
        'কাস্টম রুব্রিক্স ও ট্যাবুলেশন শিট',
        'বিকাশ / অনলাইন পেমেন্ট ইন্টিগ্রেশন',
        'স্বয়ংক্রিয় লেইট ফাইন (বকেয়া জরিমানা)',
        'স্টাফ লিভ ম্যানেজমেন্ট ও বেসিক স্যালারি',
        'লাইব্রেরি ক্যাটালগ ও ইনভেন্টরি',
        'ডায়নামিক স্কুল পাবলিক ওয়েবসাইট',
      ],
    },
    {
      name: 'Premium & AI Plan',
      tagline: 'উচ্চ বিদ্যালয় ও কলেজের সম্পূর্ণ ইকোসিস্টেম',
      studentLimit: 'সর্বোচ্চ ৩,০০০ জন শিক্ষার্থী',
      monthlyPrice: 8000,
      annualPrice: 80000,
      perStudentRate: '২০ – ২৫ ৳ / শিক্ষার্থী',
      highlight: true,
      badge: 'জনপ্রিয় (Most Popular)',
      features: [
        'স্ট্যান্ডার্ড প্ল্যানের সব ফিচার',
        'অ্যালামনাই ও কাস্টম স্টুডেন্ট ফিল্ডস',
        'বায়োমেট্রিক / আরএফআইডি (RFID) ডিভাইস সিঙ্ক',
        'সিট প্ল্যান জেনারেটর + অনলাইন MCQ পরীক্ষা (CBT)',
        'পূর্ণাঙ্গ ডাবল-এন্ট্রি অ্যাকাউন্টিং ও ব্যালেন্স শিট',
        'অটোমেটেড পে-রোল ও প্রভিডেন্ট ফান্ড (PF)',
        'লাইভ জিপিএস (GPS) স্কুল বাস ট্র্যাকিং ও হোস্টেল',
        'কাস্টম ডোমেইন সংযোগ ও কমন মোবাইল অ্যাপ',
        'AI প্রশ্নপত্র ও লেসন প্ল্যান জেনারেটর (Gemini)',
      ],
    },
    {
      name: 'Enterprise Plan',
      tagline: 'গ্রুপ অব ইনস্টিটিউশন ও ক্যাডেট কলেজের জন্য',
      studentLimit: 'আনলিমিটেড শিক্ষার্থী + মাল্টি-ব্রাঞ্চ',
      monthlyPrice: 12999,
      annualPrice: 129990,
      perStudentRate: 'কাস্টম প্যাকেজ',
      highlight: false,
      features: [
        'প্রিমিয়াম প্ল্যানের সব ফিচার',
        'সীমাহীন একাধিক ব্রাঞ্চ (Multi-Branch Core)',
        'ফেস রিকগনিশন (Face ID) হাজিরা API',
        'কাস্টম বোর্ড স্টাইল রেজাল্ট মার্কশিট',
        'ট্যাক্স ক্যালকুলেশন ও পারফরম্যান্স রিভিউ',
        'ক্যাশলেস ক্যান্টিন POS (RFID ব্যালেন্স)',
        'হোয়াইট-লেবেল নিজস্ব নামে মোবাইল অ্যাপ',
        'AI ঝুঁকিপূর্ণ শিক্ষার্থী প্রেডিক্টর (At-Risk Early Warning)',
        'AI প্যারেন্ট অ্যাসিস্ট্যান্ট বট (বাংলা ও ইংরেজি)',
        'ডেডিকেটেড ২৪/৭ একাউন্ট ম্যানেজার ও SLA',
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans antialiased selection:bg-indigo-500 selection:text-white">
      {/* Top Navbar - Clean PeopleDesk Style */}
      <nav className="border-b border-slate-200/90 bg-white/95 backdrop-blur sticky top-0 z-50 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/25">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-xl tracking-tight text-slate-900">
                School<span className="text-indigo-600">OS</span>
              </span>
              <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                SaaS Bangladesh
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-8 text-xs font-semibold text-slate-600">
            <a href="#features" className="hover:text-indigo-600 transition-colors">
              মডিউলসমূহ
            </a>
            <a href="#pricing" className="hover:text-indigo-600 transition-colors">
              প্যাকেজ ও মূল্যতালিকা
            </a>
            <a href="#portals" className="hover:text-indigo-600 transition-colors">
              পোর্টালসমূহ
            </a>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-xs font-semibold px-4 py-2 rounded-xl text-slate-700 hover:text-indigo-600 hover:bg-slate-50 transition-all"
            >
              লগইন করুন
            </Link>
            <Link
              href="/register"
              className="text-xs font-bold px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-all flex items-center gap-1.5"
            >
              <span>১৪ দিনের ফ্রি ট্রায়াল</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 border-b border-slate-200 bg-gradient-to-b from-indigo-50/50 via-white to-[#f8fafc]">
        <div className="max-w-5xl mx-auto px-4 text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold mb-6 shadow-2xs">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span>বাংলাদেশ শিক্ষা বোর্ডের পূর্ণাঙ্গ কারিকুলাম ও জিপিএ ৫.০০ ইঞ্জিনের সাথে সামঞ্জস্যপূর্ণ</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 leading-tight">
            স্মার্ট বাংলাদেশের পরবর্তী প্রজন্মের <br />
            <span className="bg-gradient-to-r from-indigo-600 via-indigo-500 to-sky-600 bg-clip-text text-transparent">
              স্কুল ম্যানেজমেন্ট ক্লাউড ইকোসিস্টেম
            </span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-3xl mx-auto font-normal leading-relaxed">
            একক প্ল্যাটফর্মে ভর্তির সার্কুলার, বায়োমেট্রিক হাজিরা, ৪র্থ বিষয় ভিত্তিক স্বয়ংক্রিয় রেজাল্ট শিট, 
            বিকাশ ফি কালেকশন, ডাবল-এন্ট্রি হিসাববিজ্ঞান এবং গুগল জেমিনি চালিত AI কোয়েশ্চেন জেনারেটর।
          </p>

          <div className="mt-9 flex flex-wrap justify-center gap-3.5">
            <Link
              href="/register"
              className="px-7 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm flex items-center gap-2 transition-all"
            >
              <span>স্কুলের জন্য ফ্রি সাইনআপ করুন</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/erp/dashboard"
              className="px-7 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs border border-slate-200 shadow-2xs transition-all flex items-center gap-2"
            >
              <School className="w-4 h-4 text-indigo-600" />
              <span>লাইভ ডেমো ইআরপি এক্সপ্লোর করুন</span>
            </Link>
          </div>

          {/* Quick Metrics in PeopleDesk White Cards */}
          <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto text-left">
            <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
              <div className="text-3xl font-extrabold text-slate-900">৯৯.৯%</div>
              <div className="text-xs text-slate-500 font-medium mt-1">ক্লাউড আপটাইম SLA</div>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
              <div className="text-3xl font-extrabold text-emerald-600">০.০১ সে.</div>
              <div className="text-xs text-slate-500 font-medium mt-1">বায়োমেট্রিক পুশ সিঙ্ক</div>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
              <div className="text-3xl font-extrabold text-indigo-600">৪র্থ বিষয়</div>
              <div className="text-xs text-slate-500 font-medium mt-1">NCTB প্রমিত জিপিএ ৫.০০</div>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
              <div className="text-3xl font-extrabold text-amber-600">AI Powered</div>
              <div className="text-xs text-slate-500 font-medium mt-1">লেসন প্ল্যান ও প্রশ্ন ব্যাংক</div>
            </div>
          </div>

          {/* All-in-One Multi-Institution Support Showcase */}
          <div className="mt-16 p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm max-w-5xl mx-auto text-left">
            <div className="text-center mb-6">
              <span className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                একক প্ল্যাটফর্ম • সকল ধরনের শিক্ষাপ্রতিষ্ঠানের জন্য
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2">
                কিন্ডারগার্টেন, স্কুল, কলেজ ও মাদ্রাসা—সবার জন্য বিশেষায়িত মডিউল
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                প্রতিটি প্রতিষ্ঠানের নিজস্ব কারিকুলাম, ক্লাস প্যাটার্ন ও মূল্যায়ন পদ্ধতি অনুযায়ী স্বয়ংক্রিয়ভাবে রূপান্তরযোগ্য
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl border border-rose-100 bg-rose-50/40 space-y-2">
                <span className="text-2xl">🧸</span>
                <h4 className="text-sm font-bold text-slate-900">কিন্ডারগার্টেন ও প্রি-স্কুল</h4>
                <p className="text-[11px] text-slate-600">
                  প্লে, নার্সারি ও কেজি ক্লাস; তারকা মূল্যায়ন (৫-স্টার রেটিং); ওটিপিসহ নিরাপদ প্যারেন্ট পিকআপ গেটপাস ও ডে-কেয়ার ট্র্যাকিং।
                </p>
                <Link href="/erp/kindergarten" className="text-[11px] font-bold text-rose-600 hover:text-rose-700 inline-block pt-1">
                  কেজি মডিউল দেখুন →
                </Link>
              </div>

              <div className="p-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 space-y-2">
                <span className="text-2xl">🏫</span>
                <h4 className="text-sm font-bold text-slate-900">সাধারণ স্কুল (১ম-১০ম)</h4>
                <p className="text-[11px] text-slate-600">
                  এনসিটিবি সৃজনশীল কারিকুলাম, ৪র্থ বিষয় সাবজেক্ট রুলসহ GPA ৫.০০ ট্যাবুলেশন শিট, বায়োমেট্রিক হাজিরা ও অনুপস্থিত SMS।
                </p>
                <Link href="/erp/dashboard" className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 inline-block pt-1">
                  স্কুল ড্যাশবোর্ড দেখুন →
                </Link>
              </div>

              <div className="p-4 rounded-2xl border border-sky-100 bg-sky-50/40 space-y-2">
                <span className="text-2xl">🎓</span>
                <h4 className="text-sm font-bold text-slate-900">কলেজ (একাদশ-দ্বাদশ)</h4>
                <p className="text-[11px] text-slate-600">
                  এইচএসসি বিজ্ঞান, মানবিক ও বাণিজ্য গ্রুপ; সিকিউ-এমসিকিউ-ব্যবহারিক স্প্লিট মার্কস; টেস্ট পরীক্ষা ও বোর্ড এডমিট কার্ড ক্লিয়ারেন্স।
                </p>
                <Link href="/erp/college" className="text-[11px] font-bold text-sky-600 hover:text-sky-700 inline-block pt-1">
                  কলেজ স্যুট দেখুন →
                </Link>
              </div>

              <div className="p-4 rounded-2xl border border-emerald-100 bg-emerald-50/40 space-y-2">
                <span className="text-2xl">🕌</span>
                <h4 className="text-sm font-bold text-slate-900">কওমি ও আলিয়া মাদ্রাসা</h4>
                <p className="text-[11px] text-slate-600">
                  হিফজুল কুরআন ডায়েরি (সবক-সবকি-আমুক্তা); ৫ ওয়াক্ত নামাজ জামাত হাজিরা; লিল্লাহ বোর্ডিং ও মেস মিল ব্যবস্থাপনা।
                </p>
                <Link href="/erp/madrasa" className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 inline-block pt-1">
                  মাদ্রাসা স্যুট দেখুন →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10 Core Modules Grid */}
      <section id="features" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600">১০টি শক্তিশালী আর্কিটেকচারাল মডিউল</h2>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            একটি শিক্ষাপ্রতিষ্ঠান পরিচালনার যা যা প্রয়োজন, সবকিছুই সংযুক্ত
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: ShieldCheck,
              title: '১. SaaS Core ও সুপার অ্যাডমিন',
              desc: 'মাল্টি-ব্রাঞ্চ আর্কিটেকচার, অটো-প্রোভিশনিং, ট্রায়াল ম্যানেজমেন্ট, SMS ওয়ালেট এবং পাসওয়ার্ডলেস ইম্পার্সনেশন মোড।',
            },
            {
              icon: Lock,
              title: '২. গ্র্যানুলার IAM ও RBAC',
              desc: '৭০+ সিস্টেম পারমিশন ও রোল ম্যাট্রিক্স (অধ্যক্ষ, শিক্ষক, হিসাবরক্ষক, অভিভাবক, শিক্ষার্থী) সহ কঠোর অ্যাক্সেস কন্ট্রোল।',
            },
            {
              icon: BookOpen,
              title: '৩. স্মার্ট একাডেমিক ও রুটিন ইঞ্জিন',
              desc: 'শিফট, ক্লাস, সেকশন, গ্রুপ এবং রিয়েল-টাইম কনফ্লিক্ট ডিটেকশন যুক্ত স্মার্ট টিচার ক্লাস রুটিন বিল্ডার।',
            },
            {
              icon: Users,
              title: '৪. ভর্তি ও ৩৬০° স্টুডেন্ট প্রোফাইল',
              desc: 'পাবলিক অনলাইন সার্কুলার, কোটাভিত্তিক মেধা তালিকা, ১-ক্লিক শিক্ষার্থী কনভার্সন এবং কিউআর কোড ভেরিফায়েড আইডি কার্ড।',
            },
            {
              icon: CalendarCheck,
              title: '৫. বায়োমেট্রিক ও স্মার্ট হাজিরা',
              desc: 'ZKTeco হার্ডওয়্যার পুশ হুক, গ্রেস পিরিয়ড লেট ডিটেকশন, ২D রেজিস্টার শিট ও অনুপস্থিত শিক্ষার্থীদের স্বয়ংক্রিয় SMS।',
            },
            {
              icon: BarChart3,
              title: '৬. পরীক্ষা ও রেজাল্ট প্রসেসিং ইঞ্জিন',
              desc: 'বাংলাদেশ বোর্ডের প্রমিত ৪র্থ বিষয় (Optional 4th Subject) রুলস, ট্যাবুলেশন শিট এবং ফি বকেয়া রেজাল্ট লক।',
            },
            {
              icon: CreditCard,
              title: '৭. ফি কালেকশন ও পূর্ণ ডাবল-এন্ট্রি',
              desc: 'কাউন্টার ক্যাশ কালেকশন মানি রিসিট, বিকাশ গেটওয়ে, স্বয়ংক্রিয় লেইট জরিমানা ও স্বয়ংক্রিয় ব্যালেন্স শিট তৈরি।',
            },
            {
              icon: Cpu,
              title: '৮. LMS, ডিজিটাল ডায়েরি ও CBT কুইজ',
              desc: 'হোমওয়ার্ক অ্যাসাইনমেন্ট, প্রশ্ন ব্যাংক, র্যান্ডমাইজড শাফলিং CBT অনলাইন পরীক্ষা এবং ই-রিসোর্স লাইব্রেরি।',
            },
            {
              icon: Bus,
              title: '৯. অপারেশনস: GPS বাস, লাইব্রেরি ও ক্যান্টিন',
              desc: 'লাইভ স্কুল বাস ট্র্যাকিং, বারকোড বই ইস্যু/রিটার্ন জরিমানা, হোস্টেল রুম বণ্টন ও আরএফআইডি ক্যাশলেস ক্যান্টিন।',
            },
            {
              icon: Sparkles,
              title: '১০. গুগল জেমিনি AI পাওয়ার-আপস',
              desc: 'AI প্রশ্নপত্র তৈরি, ৪৫ মিনিটের স্ট্রাকচার্ড লেসন প্ল্যান, ঝুঁকিপূর্ণ শিক্ষার্থী সনাক্তকরণ ও প্রমিত রিপোর্ট কার্ড মন্তব্য।',
            },
          ].map((m, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-indigo-300 transition-all group"
            >
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-2xs">
                <m.icon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">{m.title}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{m.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Subscription Pricing Matrix Matching Proposal */}
      <section id="pricing" className="py-20 bg-white border-t border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600">স্বচ্ছ ও সাশ্রয়ী প্যাকেজ প্ল্যান</h2>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              আপনার প্রতিষ্ঠানের পরিধির সাথে মানানসই প্ল্যান বেছে নিন
            </p>

            {/* Monthly / Annual Toggle */}
            <div className="mt-8 flex items-center justify-center gap-3">
              <span className={`text-xs font-bold ${!isAnnual ? 'text-slate-900' : 'text-slate-500'}`}>
                ফিক্সড মাসিক বিলিং
              </span>
              <button
                type="button"
                onClick={() => setIsAnnual(!isAnnual)}
                className={`w-14 h-8 flex items-center rounded-full p-1 transition-colors ${
                  isAnnual ? 'bg-indigo-600' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`bg-white w-6 h-6 rounded-full shadow-md transform transition-transform ${
                    isAnnual ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
              <div className="flex items-center gap-1.5">
                <span className={`text-xs font-bold ${isAnnual ? 'text-slate-900' : 'text-slate-500'}`}>
                  বাৎসরিক বিলিং
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ২ মাস ফ্রি + ৫,০০০ SMS ফ্রি!
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {plans.map((p, idx) => {
              const price = isAnnual ? p.annualPrice : p.monthlyPrice;
              return (
                <div
                  key={idx}
                  className={`rounded-3xl p-6 flex flex-col justify-between transition-all relative ${
                    p.highlight
                      ? 'bg-white border-2 border-indigo-600 shadow-md ring-4 ring-indigo-50'
                      : 'bg-white border border-slate-200/90 shadow-xs'
                  }`}
                >
                  {p.badge && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold shadow-xs">
                      {p.badge}
                    </div>
                  )}

                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{p.name}</h3>
                    <p className="text-xs text-slate-500 mt-1 min-h-[32px]">{p.tagline}</p>
                    <div className="mt-2 text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg inline-block border border-indigo-100">
                      {p.studentLimit}
                    </div>

                    <div className="mt-6">
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold text-slate-900">৳ {price.toLocaleString('bn-BD')}</span>
                        <span className="text-xs text-slate-500 font-medium">/{isAnnual ? 'বছর' : 'মাস'}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 font-medium">অথবা {p.perStudentRate}</p>
                    </div>

                    <div className="mt-6 border-t border-slate-100 pt-6">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                        অন্তর্ভুক্ত সুবিধাসমূহ:
                      </div>
                      <ul className="space-y-2.5 text-xs text-slate-700">
                        {p.features.map((f, fIdx) => (
                          <li key={fIdx} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-8">
                    <Link
                      href={`/register?plan=${p.name.toLowerCase().split(' ')[0]}`}
                      className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                        p.highlight
                          ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200'
                      }`}
                    >
                      <span>প্ল্যানটি নির্বাচন করুন</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Portals Showcase */}
      <section id="portals" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600">ভূমিকা ভিত্তিক অ্যাক্সেস পোর্টাল</h2>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            প্রতিটি স্টেকহোল্ডারের জন্য পৃথক ডেডিকেটেড ইন্টারফেস
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
            <div>
              <div className="text-xs font-bold text-indigo-600 uppercase tracking-wide">সুপার অ্যাডমিন</div>
              <h3 className="text-lg font-bold text-slate-900 mt-1">SaaS প্ল্যাটফর্ম কন্ট্রোল রুম</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                সকল স্কুলের ইনভয়েস, সাবস্ক্রিপশন প্ল্যান আপগ্রেড, সার্বিক আয়, এসএমএস ক্রেডিট গেটওয়ে এবং ১-ক্লিক ইম্পার্সনেশন।
              </p>
            </div>
            <Link
              href="/superadmin"
              className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-indigo-600 hover:text-indigo-700"
            >
              <span>সুপার অ্যাডমিন প্যানেল দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
            <div>
              <div className="text-xs font-bold text-emerald-600 uppercase tracking-wide">স্কুল ইআরপি (ERP)</div>
              <h3 className="text-lg font-bold text-slate-900 mt-1">অধ্যক্ষ, শিক্ষক ও হিসাবরক্ষক প্যানেল</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                রুটিন কনফ্লিক্ট ম্যানেজমেন্ট, ১-ক্লিক ফাস্ট হাজিরা শিট, মার্কস এন্ট্রি, ফি কালেকশন POS এবং AI লেসন প্ল্যানার।
              </p>
            </div>
            <Link
              href="/erp/dashboard"
              className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-emerald-600 hover:text-emerald-700"
            >
              <span>স্কুল ERP এক্সপ্লোর করুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
            <div>
              <div className="text-xs font-bold text-sky-600 uppercase tracking-wide">সেলফ-সার্ভিস</div>
              <h3 className="text-lg font-bold text-slate-900 mt-1">শিক্ষার্থী ও অভিভাবক পোর্টাল</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                দৈনিক হাজিরা ক্যালেন্ডার, ডিজিটাল ডায়েরি ও হোমওয়ার্ক, অনলাইন রিপোর্ট কার্ড মার্কশিট এবং বিকাশ পেমেন্ট।
              </p>
            </div>
            <Link
              href="/portal"
              className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-sky-600 hover:text-sky-700"
            >
              <span>প্যারেন্ট ও স্টুডেন্ট পোর্টাল দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-indigo-600" />
            <span className="font-bold text-slate-800">SchoolOS Bangladesh</span>
            <span>— আধুনিক শিক্ষাব্যবস্থার বিশ্বস্ত ক্লাউড প্ল্যাটফর্ম</span>
          </div>
          <div>
            © ২০২৬ SchoolOS Inc. সকল অধিকার সংরক্ষিত।
          </div>
        </div>
      </footer>
    </div>
  );
}

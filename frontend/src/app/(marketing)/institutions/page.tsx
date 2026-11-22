'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';

export default function InstitutionsPage() {
  const { locale } = useMarketingLanguage();
  const [selectedType, setSelectedType] = useState<string>('school');

  const institutionTypes = [
    {
      id: 'kg',
      icon: '🧸',
      badge: 'KG & Pre-School',
      titleBn: 'কিন্ডারগার্টেন ও প্রাক-প্রাথমিক বিদ্যালয়',
      titleEn: 'Kindergarten & Pre-School',
      shortDescBn: 'প্লে, নার্সারি ও কেজির জন্য বিশেষায়িত শিশুতোষ মূল্যায়ন ও কঠোর পিকআপ নিরাপত্তা।',
      shortDescEn:
        'Child-centric non-stressful grading, strict gate pickup security, and parent engagement.',
      overviewBn:
        'ছোট বাচ্চাদের স্কুলে প্রচলিত কঠিন পরীক্ষার চেয়ে আনন্দময় শিখন ও ধারাবাহিক আচরণিক মূল্যায়ন বেশি জরুরি। স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম কিন্ডারগার্টেনের জন্য তৈরি করেছে বিশেষ স্টাইলিশ গ্রেডিং, পিকআপ কার্ড ভেরিফিকেশন এবং দৈনন্দিন অ্যাক্টিভিটি রিপোর্ট।',
      overviewEn:
        'Early childhood education demands visual engagement, descriptive smiley-based remarks instead of intimidating numbers, and foolproof gate security to prevent child departure errors.',
      highlights: [
        {
          titleBn: 'বর্ণনামূলক ও স্মাইলিভিত্তিক মূল্যায়ন',
          titleEn: 'Descriptive & Visual Progress Reports',
          descBn: 'অঙ্কের বদলে স্টার, স্মাইলি ও শিক্ষকের বিশেষ প্রশংসা সহ রঙিন গ্রাফিক্যাল রিপোর্ট কার্ড।',
          descEn:
            'Colorful star and sticker-based reports highlighting developmental milestones and social habits.',
        },
        {
          titleBn: 'নিরাপদ অভিভাবক পিকআপ ভেরিফিকেশন',
          titleEn: 'Guardian Pickup QR Verification',
          descBn: 'ছুটির সময়ে অনুমোদিত অভিভাবক বা ড্রাইভারের ছবি ও কিউআর স্ক্যান ছাড়া গেট ত্যাগ নিষেধ।',
          descEn:
            'Authorized guardian photo verification preventing child handover to unauthorized individuals.',
        },
        {
          titleBn: 'টিফিন, ডে-কেয়ার ও পরিবহন ফি',
          titleEn: 'Daycare, Snack & Transport Billing',
          descBn: 'মাসিক বেতনের সাথে সহজে টিফিন চার্জ ও ভ্যান ভাড়ার সমন্বিত রসিদ তৈরি।',
          descEn:
            'Seamless billing for meal plans, daycare hours, and daily neighborhood van transportation.',
        },
      ],
    },
    {
      id: 'school',
      icon: '🏫',
      badge: 'General School (NCTB)',
      titleBn: 'সাধারণ প্রাথমিক ও মাধ্যমিক বিদ্যালয়',
      titleEn: 'Primary & Secondary School',
      shortDescBn: 'জাতীয় শিক্ষাক্রম (NCTB), নতুন কারিকুলাম মূল্যায়ন (PI/BI) ও শিক্ষা বোর্ড রিপোর্টিং।',
      shortDescEn:
        'Full NCTB curriculum support, continuous assessment, PI & BI rubrics, and board exports.',
      overviewBn:
        'এনসিটিবি (NCTB) অনুমোদিত কারিকুলাম অনুযায়ী ক্লাস ১ থেকে ১০ পর্যন্ত নৈপুণ্য ও পারদর্শিতা সূচক (PI) এবং আচরণিক সূচক (BI) নির্ভুলভাবে মূল্যায়ন করা যায়। শিফট ব্যবস্থাপনা (প্রভাতী/দিবা), শাখা বণ্টন ও বোর্ড রেজিস্ট্রেশনের জন্য তৈরি এক স্বয়ংক্রিয় ব্যবস্থা।',
      overviewEn:
        'Full compatibility with Bangladesh National Curriculum guidelines. Covers continuous assessments, board registration form fill-up, shift scheduling, and section allocations.',
      highlights: [
        {
          titleBn: 'নতুন কারিকুলাম ও পারদর্শিতা সূচক (PI/BI)',
          titleEn: 'NCTB Continuous Evaluation & Rubrics',
          descBn: 'ষষ্ঠ থেকে দশম শ্রেণির শিক্ষাক্রম অনুযায়ী চতুর্ভুজ, বৃত্ত ও ত্রিভুজ স্কেলে পারদর্শিতা এন্ট্রি।',
          descEn:
            'Standardized competency symbols and behavioral metrics with automatic cumulative tabulation.',
        },
        {
          titleBn: 'দ্বৈত শিফট ও সেকশন ম্যানেজমেন্ট',
          titleEn: 'Morning/Day Shift & Section Optimization',
          descBn: 'ছাত্র ও ছাত্রীদের আলাদা প্রভাতী ও দিবা শিফট অনুযায়ী সময়সূচী ও শিক্ষক বরাদ্দ।',
          descEn:
            'Separate schedules for morning and day shifts with automated classroom and teacher allocation.',
        },
        {
          titleBn: 'ফর্ম ফিলাপ, এডমিট কার্ড ও বোর্ড এক্সপোর্ট',
          titleEn: 'Form Fill-up, Admit Cards & Board Reports',
          descBn:
            'এসএসসি ও জেএসসি ফর্ম ফিলাপ যাচাই, ছবির সঙ্গে প্রবেশপত্র প্রিন্ট এবং বোর্ডের জন্য ডাটা এক্সপোর্ট।',
          descEn:
            'One-click student admit card generation with barcode, fee clearance check, and board export format.',
        },
      ],
    },
    {
      id: 'madrasa',
      icon: '🕌',
      badge: 'Madrasa (Qawmi & Alia)',
      titleBn: 'মাদ্রাসা (কওমি ও আলিয়া)',
      titleEn: 'Madrasa (Qawmi & Alia Board)',
      shortDescBn: 'আরবি ও বাংলা উভয় ভাষায় রেকর্ড, হিফজ ট্র্যাকিং, কিতাব বিভাগ ও লিল্লাহ বোডিং ফান্ড।',
      shortDescEn:
        'First-class Arabic/Bengali, Hifz daily Quran tracking, Kitab division, and Lillah fund audit.',
      overviewBn:
        'মাদ্রাসার জন্য আরবি (Arabic) প্রথম শ্রেণির নাগরিক। আলিয়া মাদ্রাসার দাখিল ও আলিম পরীক্ষার বোর্ড মার্কশিট যেমন প্রস্তুত করা যায়, তেমনি কওমি মাদ্রাসার ক্ষেত্রে কিতাব বিভাগ ও হিফজখানার দৈনিক ছবক, আমুক্তা ও দাওর নির্ভুলভাবে ট্র্যাক করা সম্ভব। এছাড়া রয়েছে লিল্লাহ বোর্ডিং ও যাকাত ফান্ডের সম্পূর্ণ স্বচ্ছ অডিট।',
      overviewEn:
        'Engineered with dual Bengali & Arabic typography. Manages Dakhil/Alim board results alongside traditional Qawmi Hifz tracking (Sabaq, Sabaqi, Amukhta) and transparent Lillah boarding donations.',
      highlights: [
        {
          titleBn: 'হিফজখানা ডায়েরি ও ছবক-আমুক্তা ট্র্যাকিং',
          titleEn: 'Daily Hifz Tracker (Sabaq, Amukhta, Daur)',
          descBn:
            'প্রতিদিন ছাত্র কতটুকু নতুন ছবক শোনাল, পিছনের কত পারা শোনাল তা শিক্ষক এক ট্যাপে রেকর্ড করেন।',
          descEn:
            'Track Para, Ruku, and Ayah memorization progress with daily notifications sent to parents.',
        },
        {
          titleBn: 'কিতাব বিভাগ ও সেমিস্টার মূল্যায়ন',
          titleEn: 'Kitab Division & Jamat Classification',
          descBn:
            'মিযান, নাহবেমীর, শরহে বেকায়া থেকে দাওরায়ে হাদিস পর্যন্ত জামাতভিত্তিক শ্রেণি ও ফলাফল।',
          descEn:
            'Structured progression from foundational Nahv/Sarf to Dawra-e-Hadith with Arabic transcripts.',
        },
        {
          titleBn: 'লিল্লাহ বোর্ডিং ও যাকাত/দান ফান্ড অডিট',
          titleEn: 'Lillah Boarding, Zakat & Orphan Fund',
          descBn:
            'লিল্লাহ ফান্ড ও এতিমখানার আয়-ব্যয়ের স্বচ্ছ হিসাব। দাতাদের ডিজিটাল রসিদ ও মেসেজ প্রদান।',
          descEn:
            'Dedicated donor receipting, restricted-use fund allocation, and transparent social welfare ledger.',
        },
      ],
    },
    {
      id: 'college',
      icon: '🏛️',
      badge: 'College (HSC & Degree)',
      titleBn: 'উচ্চমাধ্যমিক কলেজ ও বিশ্ববিদ্যালয় কলেজ',
      titleEn: 'Intermediate & Degree College',
      shortDescBn:
        'বিজ্ঞান/মানবিক/ব্যবসায় শিক্ষা গ্রুপ, ৪র্থ বিষয় চয়েস, প্র্যাকটিক্যাল নম্বর ও জাতীয় বিশ্ববিদ্যালয়।',
      shortDescEn:
        'HSC stream combinations, 4th subject rules, practical marks, and National University sessions.',
      overviewBn:
        'কলেজ পর্যায়ে বিষয়ভিত্তিক জটিল কম্বিনেশন, বাধ্যতামূলক ও ঐচ্ছিক বিষয় নির্ধারণ এবং চতুর্থ বিষয়ের বাড়তি পয়েন্ট ক্যালকুলেশন গুরুত্বপূর্ণ। স্মার্ট ক্যাম্পাস প্ল্যাটফর্মে প্র্যাকটিক্যাল ও থিওরি আলাদা এন্ট্রি, সেশন ফি এবং জাতীয় বিশ্ববিদ্যালয়ের ডিগ্রি/অনার্স কোর্স রেজিস্ট্রেশন সহজে পরিচালনা করা যায়।',
      overviewEn:
        'Supports intricate HSC elective subject matrices, optional 4th subject GPA point calculations, practical laboratory marks, and National University degree/honors session fees.',
      highlights: [
        {
          titleBn: '৪র্থ বিষয় ও জিপিএ পয়েন্ট ক্যালকুলেশন',
          titleEn: '4th Subject GPA Bonus Rules',
          descBn: 'বোর্ড নিয়ম মেনে চতুর্থ বিষয়ের ২ পয়েন্টের অতিরিক্ত জিপিএ মূল স্কোরে সমন্বয়।',
          descEn:
            'Accurate board formulas applying bonus GPA points above 2.0 to the final cumulative score.',
        },
        {
          titleBn: 'প্র্যাকটিক্যাল ল্যাব ও টার্ম পরীক্ষা',
          titleEn: 'Practical Laboratory & Viva Assessment',
          descBn: 'পদার্থ, রসায়ন, আইসিটি ও জীববিজ্ঞানের ল্যাব প্র্যাকটিক্যাল ও মৌখিক নম্বরের পৃথক শিট।',
          descEn:
            'Separated theory, MCQ, and practical breakdown adhering to intermediate board standards.',
        },
        {
          titleBn: 'ডিগ্রি ও অনার্স সেশনভিত্তিক ফি কালেকশন',
          titleEn: 'Degree/Honors Multi-year Session Billing',
          descBn: 'বছরভিত্তিক সেশন চার্জ, ফরম ফিলাপ ফি ও বোর্ড রেজিস্ট্রেশন ফি আলাদা ম্যানেজমেন্ট।',
          descEn:
            'Multi-year cohort tracking, registration fee reconciliation, and departmental course rosters.',
        },
      ],
    },
    {
      id: 'polytechnic',
      icon: '⚙️',
      badge: 'Polytechnic & BTEB',
      titleBn: 'পলিটেকনিক ইনস্টিটিউট ও কারিগরি শিক্ষা',
      titleEn: 'Polytechnic & Technical Institute',
      shortDescBn:
        'কারিগরি শিক্ষা বোর্ড (BTEB) ৪ বছর মেয়াদী ডিপ্লোমা, ৮ সেমিস্টার ক্রেডিট ও ইন্ডাস্ট্রিয়াল এটাচমেন্ট।',
      shortDescEn:
        'BTEB 4-year diploma, 8-semester credit system, lab workshops, and industrial attachment.',
      overviewBn:
        'বাংলাদেশ কারিগরি শিক্ষা বোর্ড (BTEB) নির্ধারিত ৪ বছর মেয়াদী ডিপ্লোমা ইন ইঞ্জিনিয়ারিং কোর্সের ৮টি সেমিস্টার, ক্রেডিট আওয়ার এবং থিওরি কন্টিনিউয়াস (TC), থিওরি ফাইনাল (TF), প্র্যাকটিক্যাল কন্টিনিউয়াস (PC) ও প্র্যাকটিক্যাল ফাইনাল (PF) আলাদাভাবে হিসাব করতে হয়। অষ্টম সেমিস্টারের ইন্ডাস্ট্রিয়াল এটাচমেন্টও ডিজিটালভাবে ট্র্যাক করা যায়।',
      overviewEn:
        'BTEB-compliant semester architecture tracking 8 semesters, theory/practical continuous & final splits (TC, TF, PC, PF), credit hours, and 8th semester industrial internship evaluations.',
      highlights: [
        {
          titleBn: 'BTEB ৪-ভাগে নম্বর বণ্টন (TC, TF, PC, PF)',
          titleEn: 'BTEB Four-tier Marks Split (TC/TF/PC/PF)',
          descBn:
            'কারিগরি বোর্ডের নিয়ম অনুযায়ী থিওরি ও প্র্যাকটিক্যাল কন্টিনিউয়াস ও ফাইনাল স্বয়ংক্রিয় গণনা।',
          descEn:
            'Automatic computation conforming to BTEB criteria with conditional pass/fail in each component.',
        },
        {
          titleBn: '৮ম সেমিস্টার ইন্ডাস্ট্রিয়াল এটাচমেন্ট ট্র্যাকিং',
          titleEn: '8th Semester Industrial Internship',
          descBn: 'শিক্ষার্থীরা বিভিন্ন কারখানায় ইন্টার্নশিপ চলাকালীন সুপারভাইজার মূল্যায়ন ও রিপোর্ট জমা।',
          descEn:
            'Supervisor field logs, factory attendance records, and defense presentation scoring.',
        },
        {
          titleBn: 'ল্যাব ও ওয়ার্কশপ সরঞ্জাম ইনভেন্টরি',
          titleEn: 'Laboratory Equipment & Consumables Log',
          descBn: 'ইলেকট্রিক্যাল, সিভিল, কম্পিউটার ও মেকানিক্যাল ল্যাবের যন্ত্রপাতির রেকর্ড ও মেরামত লগ।',
          descEn:
            'Track expensive workshop machinery, student tool checkouts, and lab consumable stocks.',
        },
      ],
    },
  ];

  const currentInstitution =
    institutionTypes.find((it) => it.id === selectedType) || institutionTypes[0]!;

  return (
    <div className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* 1. Header */}
      <div className="text-center max-w-3xl mx-auto mb-12">
        <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          {locale === 'bn' ? '🎓 প্রতিষ্ঠানভিত্তিক সমাধান' : '🎓 Solutions by Institution Type'}
        </span>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mt-4 mb-4">
          {locale === 'bn'
            ? 'প্রতিটি শিক্ষাপ্রতিষ্ঠানের অনন্য কারিকুলাম ও নিয়মে মানানসই'
            : 'Tailored for Every Educational System in Bangladesh'}
        </h1>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
          {locale === 'bn'
            ? 'স্কুল, মাদ্রাসা, কলেজ কিংবা পলিটেকনিক—একই সফটওয়্যার কোনো হার্ডকোডেড সীমাবদ্ধতা ছাড়া কনফিগারেশনের মাধ্যমে আপনার নিয়ম অনুযায়ী কাজ করে।'
            : 'KG, School, Madrasa, College or Polytechnic: One robust engine fully adapted to your curriculum.'}
        </p>

        {/* Institution Type Selector Pills */}
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {institutionTypes.map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => setSelectedType(it.id)}
              className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center space-x-2 ${
                selectedType === it.id
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>{it.icon}</span>
              <span>{locale === 'bn' ? it.titleBn.split(' ')[0] : it.badge}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Focused Institution Detail Section */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-12 mb-16 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-8 mb-8 border-b border-slate-100 gap-6">
          <div className="flex items-center space-x-5">
            <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-4xl shadow-xs">
              {currentInstitution.icon}
            </div>
            <div>
              <span className="text-xs font-extrabold text-emerald-600 uppercase tracking-wider">
                {currentInstitution.badge}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-0.5">
                {locale === 'bn' ? currentInstitution.titleBn : currentInstitution.titleEn}
              </h2>
            </div>
          </div>
          <Link
            href={`/apply?type=${currentInstitution.id.toUpperCase()}`}
            className="px-6 py-3.5 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 shadow-md transition-all self-start lg:self-auto text-center"
          >
            {locale === 'bn' ? 'এই ধরনের প্রতিষ্ঠানের জন্য আবেদন' : 'Apply for this Institution Type'}{' '}
            &rarr;
          </Link>
        </div>

        <p className="text-slate-600 text-sm sm:text-base leading-relaxed mb-10 max-w-4xl">
          {locale === 'bn' ? currentInstitution.overviewBn : currentInstitution.overviewEn}
        </p>

        {/* Highlighted Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {currentInstitution.highlights.map((h, i) => (
            <div
              key={i}
              className="p-6 rounded-2xl bg-slate-50 border border-slate-100 hover:border-emerald-200 transition-all"
            >
              <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-sm font-bold mb-3">
                {i + 1}
              </div>
              <h3 className="font-bold text-base text-slate-900 mb-2">
                {locale === 'bn' ? h.titleBn : h.titleEn}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {locale === 'bn' ? h.descBn : h.descEn}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 3. All Types Grid Overview */}
      <div className="mb-16">
        <h2 className="text-2xl font-bold text-center text-slate-900 mb-8">
          {locale === 'bn'
            ? 'এক নজরে সকল শিক্ষাপ্রতিষ্ঠান ক্যাটাগরি'
            : 'All Supported Campus Categories'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {institutionTypes.map((it) => (
            <div
              key={it.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:border-emerald-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="text-3xl mb-3">{it.icon}</div>
                <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block mb-1">
                  {it.badge}
                </span>
                <h3 className="font-bold text-base text-slate-900 mb-2">
                  {locale === 'bn' ? it.titleBn : it.titleEn}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed mb-6">
                  {locale === 'bn' ? it.shortDescBn : it.shortDescEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedType(it.id);
                  window.scrollTo({ top: 300, behavior: 'smooth' });
                }}
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1"
              >
                <span>{locale === 'bn' ? 'বিস্তারিত দেখুন' : 'Explore Details'}</span>
                <span>&darr;</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

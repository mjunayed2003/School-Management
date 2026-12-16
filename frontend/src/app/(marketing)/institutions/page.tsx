'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMarketingLanguage } from '../context/language-context';

export default function InstitutionsPage() {
  const { locale } = useMarketingLanguage();
  const isBn = locale === 'bn';
  const [selectedType, setSelectedType] = useState<string>('school');

  const institutionTypes = [
    {
      id: 'kg',
      code: '01',
      badge: 'KG & Pre-School',
      tabLabelBn: 'কিন্ডারগার্টেন',
      titleBn: 'কিন্ডারগার্টেন ও প্রাক-প্রাথমিক বিদ্যালয়',
      titleEn: 'Kindergarten & Pre-School',
      shortDescBn: 'প্লে, নার্সারি ও কেজির জন্য শিশুতোষ মূল্যায়ন ও কঠোর পিকআপ নিরাপত্তা।',
      shortDescEn:
        'Descriptive early-childhood assessment, strict gate pickup verification, and parent updates.',
      overviewBn:
        'প্রাক-প্রাথমিক স্তরে প্রচলিত নম্বরভিত্তিক পরীক্ষার চেয়ে ধারাবাহিক আচরণিক ও দক্ষতা মূল্যায়ন বেশি কার্যকর। স্মার্ট এডুকেশন প্ল্যাটফর্মে কিন্ডারগার্টেনের জন্য রয়েছে বর্ণনামূলক প্রগ্রেস রিপোর্ট, অনুমোদিত অভিভাবক পিকআপ ভেরিফিকেশন এবং দৈনিক অ্যাক্টিভিটি ডায়েরি।',
      overviewEn:
        'Early childhood programs rely on descriptive developmental remarks rather than numerical scores, paired with strict gate security to verify authorized child pickup.',
      highlights: [
        {
          titleBn: 'বর্ণনামূলক ও দক্ষতাভিত্তিক মূল্যায়ন',
          titleEn: 'Descriptive & Milestone Progress Reports',
          descBn: 'নম্বরের বদলে দক্ষতা স্তর ও শিক্ষকের পর্যবেক্ষণসহ সুবিন্যস্ত প্রগ্রেস রিপোর্ট কার্ড।',
          descEn:
            'Clear milestone-based evaluation cards highlighting developmental progress and classroom habits.',
        },
        {
          titleBn: 'নিরাপদ অভিভাবক পিকআপ ভেরিফিকেশন',
          titleEn: 'Guardian Pickup QR Verification',
          descBn:
            'ছুটির সময়ে অনুমোদিত অভিভাবকের ছবি ও কিউআর কোড যাচাই ছাড়া শিক্ষার্থী হস্তান্তর প্রতিরোধ।',
          descEn:
            'Authorized guardian photo and QR verification preventing unauthorized student handover at the gate.',
        },
        {
          titleBn: 'টিফিন, ডে-কেয়ার ও পরিবহন বিলিং',
          titleEn: 'Daycare, Meal & Transport Billing',
          descBn: 'মাসিক টিউশন ফির সাথে টিফিন চার্জ ও স্কুল ভ্যান ভাড়ার সমন্বিত ইনভয়েস ও রসিদ।',
          descEn:
            'Unified monthly invoicing covering tuition, daycare hours, meal plans, and school transport.',
        },
      ],
    },
    {
      id: 'school',
      code: '02',
      badge: 'General School (NCTB)',
      tabLabelBn: 'সাধারণ স্কুল',
      titleBn: 'সাধারণ প্রাথমিক ও মাধ্যমিক বিদ্যালয়',
      titleEn: 'Primary & Secondary School',
      shortDescBn: 'জাতীয় শিক্ষাক্রম (NCTB), ধারাবাহিক মূল্যায়ন (PI/BI) ও শিক্ষা বোর্ড রিপোর্টিং।',
      shortDescEn:
        'Full NCTB curriculum support, GPA-5 and PI/BI rubrics, dual shifts, and board exports.',
      overviewBn:
        'এনসিটিবি (NCTB) কারিকুলাম অনুযায়ী ১ম থেকে ১০ম শ্রেণি পর্যন্ত জিপিএ-৫ গ্রেডিং, পারদর্শিতা সূচক (PI) ও আচরণিক সূচক (BI) নির্ভুলভাবে পরিচালনা করা যায়। প্রভাতী ও দিবা শিফট, শাখা বণ্টন এবং বোর্ড রেজিস্ট্রেশন ফর্ম ফিলাপ সম্পূর্ণ কনফিগারযোগ্য।',
      overviewEn:
        'Built for Bangladesh National Curriculum standards across grades 1 to 10. Covers continuous assessment, GPA-5 tabulation, dual-shift timetables, and statutory board exports.',
      highlights: [
        {
          titleBn: 'NCTB গ্রেডিং ও পারদর্শিতা সূচক (PI/BI)',
          titleEn: 'NCTB GPA-5 & Continuous Rubrics',
          descBn: 'জাতীয় শিক্ষাক্রমের স্কেল অনুযায়ী নম্বর বা সূচক এন্ট্রি এবং স্বয়ংক্রিয় ট্যাবুলেশন শিট।',
          descEn:
            'Standardized competency rubrics and GPA-5 computation with automated cumulative tabulation.',
        },
        {
          titleBn: 'প্রভাতী/দিবা শিফট ও শাখা ব্যবস্থাপনা',
          titleEn: 'Morning & Day Shift Management',
          descBn: 'আলাদা প্রভাতী ও দিবা শিফট অনুযায়ী ক্লাস রুটিন, রুম ও শিক্ষক বণ্টন।',
          descEn:
            'Independent schedules for morning and day shifts with conflict-free teacher and room assignment.',
        },
        {
          titleBn: 'ফর্ম ফিলাপ, প্রবেশপত্র ও বোর্ড এক্সপোর্ট',
          titleEn: 'Form Fill-Up, Admit Cards & Exports',
          descBn: 'বকেয়া যাচাই, ছবিসহ বারকোড প্রবেশপত্র প্রিন্ট এবং BANBEIS/বোর্ড ফরম্যাটে ডেটা এক্সপোর্ট।',
          descEn:
            'Fee-clearance checks, barcode admit card generation, and board-ready student registration exports.',
        },
      ],
    },
    {
      id: 'madrasa',
      code: '03',
      badge: 'Madrasa (Qawmi & Alia)',
      tabLabelBn: 'মাদরাসা',
      titleBn: 'মাদরাসা (কওমি ও আলিয়া)',
      titleEn: 'Madrasa (Qawmi & Alia Board)',
      shortDescBn: 'বাংলা ও আরবি ইউনিকোড, হিফজ ট্র্যাকিং, কিতাব বিভাগ ও লিল্লাহ বোর্ডিং ফান্ড।',
      shortDescEn:
        'First-class Bangla & Arabic Unicode, daily Hifz tracking, Kitab divisions, and Lillah fund ledgers.',
      overviewBn:
        'মাদরাসা শিক্ষাব্যবস্থার জন্য বাংলা ও আরবি ইউনিকোড পূর্ণভাবে সমর্থিত। আলিয়া মাদরাসার দাখিল ও আলিম বোর্ড মার্কশিটের পাশাপাশি কওমি মাদরাসার কিতাব বিভাগ ও হিফজখানার দৈনিক ছবক, ছবকি ও আমুক্তা ট্র্যাক করা যায়। রয়েছে লিল্লাহ বোর্ডিং ও যাকাত ফান্ডের পৃথক খতিয়ান।',
      overviewEn:
        'Engineered with first-class Bangla and Arabic Unicode typography. Supports Alia board results alongside Qawmi Kitab divisions, daily Hifz logs, and restricted Lillah/Zakat funds.',
      highlights: [
        {
          titleBn: 'হিফজখানা ডায়েরি (ছবক, ছবকি ও আমুক্তা)',
          titleEn: 'Daily Hifz Tracker (Sabaq, Sabaqi, Amukhta)',
          descBn: 'প্রতিদিন শিক্ষার্থীর নতুন ছবক ও পুনরাবৃত্তির পারা/পৃষ্ঠা রেকর্ড এবং অভিভাবককে আপডেট।',
          descEn:
            'Record daily Para, Ruku, and revision progress per student with optional guardian summaries.',
        },
        {
          titleBn: 'কিতাব বিভাগ ও জামাতভিত্তিক মূল্যায়ন',
          titleEn: 'Kitab Division & Jamat Progression',
          descBn:
            'মিযান, নাহবেমীর, শরহে বেকায়া থেকে দাওরায়ে হাদিস পর্যন্ত জামাতভিত্তিক শ্রেণি ও আরবি ট্রান্সক্রিপ্ট।',
          descEn:
            'Structured progression from foundational Nahv/Sarf through Dawra-e-Hadith with Arabic transcripts.',
        },
        {
          titleBn: 'লিল্লাহ বোর্ডিং ও যাকাত ফান্ড অডিট',
          titleEn: 'Lillah Boarding & Zakat Fund Ledger',
          descBn:
            'এতিমখানা ও লিল্লাহ বোর্ডিং ফান্ডের আলাদা খতিয়ান, দাতার রসিদ এবং অডিট-প্রস্তুত ব্যয় বিবরণী।',
          descEn:
            'Dedicated donor receipting, restricted fund accounting, and transparent hostel/boarding audits.',
        },
      ],
    },
    {
      id: 'college',
      code: '04',
      badge: 'College (HSC & Degree)',
      tabLabelBn: 'কলেজ',
      titleBn: 'উচ্চমাধ্যমিক ও ডিগ্রি কলেজ',
      titleEn: 'Intermediate & Degree College',
      shortDescBn:
        'বিজ্ঞান/মানবিক/ব্যবসায় বিভাগ, ৪র্থ বিষয় নিয়ম, প্র্যাকটিক্যাল নম্বর ও জাতীয় বিশ্ববিদ্যালয়।',
      shortDescEn:
        'HSC stream matrices, 4th subject GPA bonus rules, lab practical splits, and degree sessions.',
      overviewBn:
        'কলেজ পর্যায়ে বিভাগভিত্তিক বিষয় কম্বিনেশন, ঐচ্ছিক ও চতুর্থ বিষয়ের বাড়তি পয়েন্ট হিসাব এবং থিওরি-প্র্যাকটিক্যাল আলাদা মূল্যায়ন অপরিহার্য। স্মার্ট এডুকেশনে সেশন ফি, ফর্ম ফিলাপ ও জাতীয় বিশ্ববিদ্যালয়ের ডিগ্রি/অনার্স কোর্স রেজিস্ট্রেশন সহজেই পরিচালিত হয়।',
      overviewEn:
        'Handles complex HSC elective matrices, board-compliant 4th subject GPA bonuses, theory/MCQ/practical splits, and multi-year National University degree cohorts.',
      highlights: [
        {
          titleBn: '৪র্থ বিষয় ও জিপিএ বোনাস ক্যালকুলেশন',
          titleEn: '4th Subject GPA Bonus Rules',
          descBn: 'বোর্ড নিয়ম অনুযায়ী চতুর্থ বিষয়ের ২.০০-এর অতিরিক্ত পয়েন্ট মূল জিপিএতে সমন্বয়।',
          descEn:
            'Accurate board formulas applying optional subject points above 2.00 to cumulative GPA.',
        },
        {
          titleBn: 'প্র্যাকটিক্যাল ল্যাব ও মৌখিক মূল্যায়ন',
          titleEn: 'Practical Lab & Viva Breakdown',
          descBn: 'পদার্থ, রসায়ন, আইসিটি ও জীববিজ্ঞানের থিওরি, এমসিকিউ ও প্র্যাকটিক্যালের পৃথক শিট।',
          descEn:
            'Separated written, MCQ, and laboratory practical mark sheets adhering to board pass criteria.',
        },
        {
          titleBn: 'ডিগ্রি ও অনার্স সেশনভিত্তিক বিলিং',
          titleEn: 'Multi-Year Session & Registration Billing',
          descBn: 'বর্ষভিত্তিক সেশন চার্জ, ল্যাব ফি, ফর্ম ফিলাপ এবং বোর্ড রেজিস্ট্রেশন ফি সমন্বয়।',
          descEn:
            'Cohort-based session charges, lab fees, and departmental course registration tracking.',
        },
      ],
    },
    {
      id: 'polytechnic',
      code: '05',
      badge: 'Polytechnic & BTEB',
      tabLabelBn: 'পলিটেকনিক',
      titleBn: 'পলিটেকনিক ও কারিগরি ইনস্টিটিউট',
      titleEn: 'Polytechnic & Technical Institute',
      shortDescBn:
        'কারিগরি শিক্ষা বোর্ড (BTEB) ৪ বছর মেয়াদী ডিপ্লোমা, ৮ সেমিস্টার ক্রেডিট ও ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট।',
      shortDescEn:
        'BTEB 4-year diploma, 8-semester credit hours, TC/TF/PC/PF mark splits, and lab inventory.',
      overviewBn:
        'বাংলাদেশ কারিগরি শিক্ষা বোর্ড (BTEB) নির্ধারিত ৪ বছর মেয়াদী ডিপ্লোমা কোর্সের ৮টি সেমিস্টার, ক্রেডিট আওয়ার এবং থিওরি কন্টিনিউয়াস (TC), থিওরি ফাইনাল (TF), প্র্যাকটিক্যাল কন্টিনিউয়াস (PC) ও প্র্যাকটিক্যাল ফাইনাল (PF) আলাদাভাবে গণনা ও রেফার্ড ট্র্যাকিং সমর্থিত।',
      overviewEn:
        'BTEB-aligned semester architecture supporting 8 semesters, credit-hour CGPA, TC/TF/PC/PF component pass checks, referred/retake rosters, and 8th-semester industrial attachment.',
      highlights: [
        {
          titleBn: 'BTEB ৪-ভাগে নম্বর বণ্টন (TC, TF, PC, PF)',
          titleEn: 'BTEB Four-Tier Marks Split (TC/TF/PC/PF)',
          descBn:
            'থিওরি ও প্র্যাকটিক্যাল কন্টিনিউয়াস এবং ফাইনাল অংশে আলাদা পাস-ফেল যাচাই ও CGPA হিসাব।',
          descEn:
            'Automatic calculation conforming to BTEB component-level pass criteria and 4.00 CGPA scale.',
        },
        {
          titleBn: '৮ম সেমিস্টার ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট',
          titleEn: '8th Semester Industrial Attachment',
          descBn: 'ইন্টার্নশিপ চলাকালীন প্রতিষ্ঠান তালিকা, সুপারভাইজার মূল্যায়ন এবং প্রেজেন্টেশন স্কোরিং।',
          descEn:
            'Track host factories, supervisor field evaluations, attendance logs, and final defense grades.',
        },
        {
          titleBn: 'ল্যাব ও ওয়ার্কশপ সরঞ্জাম ইনভেন্টরি',
          titleEn: 'Lab & Workshop Equipment Inventory',
          descBn: 'ইলেকট্রিক্যাল, সিভিল, কম্পিউটার ও মেকানিক্যাল ল্যাবের যন্ত্রপাতি ও রক্ষণাবেক্ষণ রেকর্ড।',
          descEn:
            'Manage departmental machinery, student tool checkouts, maintenance logs, and lab consumables.',
        },
      ],
    },
  ];

  const currentInstitution =
    institutionTypes.find((it) => it.id === selectedType) || institutionTypes[0]!;

  return (
    <div className="bg-white text-slate-900">
      {/* 1. Editorial Page Header + Underline Selector */}
      <section className="bg-white border-b border-slate-200 pt-12 sm:pt-16 pb-0 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl space-y-4 pb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1B5E20]">
              {isBn ? 'প্রতিষ্ঠানভিত্তিক একাডেমিক টেমপ্লেট' : 'Solutions by Institution Category'}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold text-slate-950 tracking-tight leading-[1.16]">
              {isBn
                ? 'প্রতিটি শিক্ষাপ্রতিষ্ঠানের কারিকুলাম ও নিয়ম অনুযায়ী কনফিগারযোগ্য'
                : 'Configured for Every Educational System in Bangladesh'}
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              {isBn
                ? 'কিন্ডারগার্টেন, স্কুল, মাদরাসা, কলেজ কিংবা পলিটেকনিক—হার্ডকোডেড সীমাবদ্ধতা ছাড়াই কনফিগারেশন টেমপ্লেটের মাধ্যমে আপনার প্রতিষ্ঠানের কাঠামো পরিচালনা করুন।'
                : 'KG, School, Madrasa, College, or Polytechnic: one platform powered by institutional configuration templates rather than brittle workarounds.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={isBn ? 'প্রতিষ্ঠানের ধরন নির্বাচন' : 'Select institution category'}
            className="flex flex-wrap gap-1 border-t border-slate-200 pt-2 -mb-px"
          >
            {institutionTypes.map((it) => {
              const active = selectedType === it.id;
              return (
                <button
                  key={it.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedType(it.id)}
                  className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1B5E20] text-slate-950'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {isBn ? it.tabLabelBn : it.badge}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Selected Institution Specification Sheet */}
      <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 bg-[#F9FAFB] border-b border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="bg-white border border-slate-200">
            <div className="p-6 sm:p-10 border-b border-slate-200 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-3xl space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                  <span className="font-semibold text-[#1B5E20]">{currentInstitution.code}</span>
                  <span>/</span>
                  <span className="font-sans font-semibold uppercase tracking-wider text-slate-500">
                    {currentInstitution.badge}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
                  {isBn ? currentInstitution.titleBn : currentInstitution.titleEn}
                </h2>
                <p className="text-slate-600 text-sm leading-relaxed pt-1">
                  {isBn ? currentInstitution.overviewBn : currentInstitution.overviewEn}
                </p>
              </div>
              <Link
                href={`/apply?type=${currentInstitution.id.toUpperCase()}`}
                className="px-6 py-3 rounded bg-[#1B5E20] hover:bg-[#154A19] text-white font-semibold text-xs sm:text-sm transition-colors self-start lg:self-end shrink-0"
              >
                {isBn ? 'এই ক্যাটাগরিতে আবেদন করুন' : 'Apply for this Category'} &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {currentInstitution.highlights.map((h, i) => (
                <div key={h.titleEn} className="p-6 sm:p-8">
                  <span className="text-[11px] font-mono text-slate-400 block mb-2">
                    {currentInstitution.code}.{String(i + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-bold text-sm sm:text-base text-slate-950 mb-2">
                    {isBn ? h.titleBn : h.titleEn}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {isBn ? h.descBn : h.descEn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. All Categories Directory Matrix */}
      <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-8 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1B5E20]">
              {isBn ? 'পূর্ণাঙ্গ তালিকা' : 'Complete Directory'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              {isBn ? 'এক নজরে সকল শিক্ষাপ্রতিষ্ঠান ক্যাটাগরি' : 'All Supported Institution Categories'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-slate-200">
            {institutionTypes.map((it) => {
              const isCurrent = it.id === selectedType;
              return (
                <div
                  key={it.id}
                  className={`p-6 border-r border-b border-slate-200 flex flex-col justify-between transition-colors ${
                    isCurrent ? 'bg-[#F9FAFB]' : 'bg-white hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20]">
                        {it.badge}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">{it.code}</span>
                    </div>
                    <h3 className="font-bold text-base text-slate-950 mb-2">
                      {isBn ? it.titleBn : it.titleEn}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mb-6">
                      {isBn ? it.shortDescBn : it.shortDescEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedType(it.id);
                      window.scrollTo({ top: 180, behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold text-[#1B5E20] hover:underline self-start cursor-pointer"
                  >
                    {isBn ? 'বিস্তারিত কাঠামো দেখুন' : 'Inspect Specification'} &uarr;
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

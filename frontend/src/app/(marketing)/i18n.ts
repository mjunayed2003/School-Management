import type { MarketingLocale } from './types';
import { getTenantBaseDomain } from '@/lib/host-config';

const TENANT_DOMAIN_LABEL = getTenantBaseDomain();

export const MARKETING_TRANSLATIONS = {
  bn: {
    brandName: 'স্মার্ট এডুকেশন',
    brandTagline: 'শিক্ষাপ্রতিষ্ঠান ব্যবস্থাপনা সফটওয়্যার',
    navFeatures: 'ফিচার',
    navInstitutions: 'প্রতিষ্ঠান',
    navPricing: 'মূল্য ও প্যাকেজ',
    navDemo: 'ডেমো',
    navApply: 'আবেদন করুন',
    navContact: 'যোগাযোগ',
    navFindInstitution: 'লগইন',
    langToggle: 'English',

    // Hero
    heroTitle: 'বাংলাদেশের শিক্ষা প্রতিষ্ঠান ব্যবস্থাপনার আধুনিক, নিরাপদ ও পূর্ণাঙ্গ প্ল্যাটফর্ম',
    heroSubtitle:
      'কিন্ডারগার্টেন, সাধারণ স্কুল, মাদ্রাসা, কলেজ ও পলিটেকনিকের জন্য তৈরিকৃত সমন্বিত ক্লাউড সলিউশন। ভর্তি, উপস্থিতি, রেজাল্ট, একাউন্টিং, এসএমএস ও অভিভাবক পোর্টাল এক প্ল্যাটফর্মে।',
    heroApplyCta: 'প্রতিষ্ঠান নিবন্ধনের আবেদন',
    heroDemoCta: 'ডেমো দেখুন',
    heroFindCta: 'আপনার প্রতিষ্ঠানে লগইন',

    // Trust badges
    trustRls: 'প্রতিষ্ঠানভিত্তিক ডাটা আইসোলেশন (RLS)',
    trustEncryption: 'সংবেদনশীল তথ্যে AES-256 এনক্রিপশন',
    trustBackup: 'স্বয়ংক্রিয় ক্লাউড ব্যাকআপ ও অডিট লগ',
    trustBangla: 'বাংলা ও আরবি ভাষা প্রথম শ্রেণির নাগরিক',

    // Who it is for
    audienceTitle: 'সবার জন্য তৈরি — প্রতিটি প্রতিষ্ঠানের স্বতন্ত্র প্রয়োজন অনুযায়ী',
    audienceSubtitle: 'আমাদের আর্কিটেকচার প্রতিটি প্রতিষ্ঠানের ধরণ অনুযায়ী উপযোগী হয়ে কাজ করে।',
    kgTitle: 'কিন্ডারগার্টেন (KG)',
    kgDesc:
      'প্লে, নার্সারি ও কেজি শ্রেণির ডেইলি ডায়েরি, স্বাস্থ্য ও টিকা রেকর্ড, চাইল্ড পিকআপ গেটপাস ও আনন্দদায়ক গ্রেডিং।',
    schoolTitle: 'সাধারণ স্কুল (School)',
    schoolDesc:
      'এনসিটিবি কারিকুলাম, বাংলা ও ইংলিশ ভার্সন, মর্নিং/ডে শিফট, টার্মিনাল এক্সাম ও ডিজিটাল প্রোগ্রেস রিপোর্ট।',
    madrasaTitle: 'মাদ্রাসা (Madrasa)',
    madrasaDesc:
      'দাখিল ও আলিম বোর্ড, নূরানি ও হিফজ সবক/দৌর ট্র্যাকিং, কিতাব বিভাগ, আরবি হরফ সমর্থন ও ছাত্রাবাস ব্যবস্থাপনা।',
    collegeTitle: 'কলেজ (College)',
    collegeDesc:
      'একাদশ-দ্বাদশ ও ডিগ্রি, বিজ্ঞান/মানবিক/ব্যবসায় শিক্ষা গ্রুপ, বিষয়ভিত্তিক শিক্ষক লোড ও বোর্ড ফর্ম ফিলআপ।',
    polytechnicTitle: 'পলিটেকনিক (Polytechnic)',
    polytechnicDesc:
      'কারিগরি শিক্ষা বোর্ড (BTEB) কাঠামো, সেমিস্টার ও ক্রেডিট সিস্টেম, ল্যাব ওয়ার্ক ও ডিপ্লোমা রেজাল্ট ইঞ্জিন।',

    // Features Grid
    featuresTitle: 'সব কার্যক্রম এক প্ল্যাটফর্মে ডিজিটালাইজ করুন',
    featuresSubtitle: 'কাগজপত্রের ঝামেলা এড়িয়ে পরিচালনা করুন আধুনিক ডিজিটাল ক্যাম্পাস।',
    featAdmission: 'অনলাইন ভর্তি ও আবেদন',
    featAdmissionDesc: 'অনলাইন ফর্ম, অটোমেটিক রোল নম্বর, লটারি বা মেধা তালিকা ও প্রবেশপত্র জেনারেশন।',
    featAttendance: 'বায়োমেট্রিক ও ডিজিটাল উপস্থিতি',
    featAttendanceDesc:
      'ফিঙ্গারপ্রিন্ট, আরএফআইডি ও ফেস ডিভাইস ইন্টিগ্রেশন এবং অভিভাবকের ফোনে তাৎক্ষণিক অনুপস্থিতি অ্যালার্ট।',
    featFees: 'ফি ও অনলাইন পেমেন্ট',
    featFeesDesc:
      'বিকাশ, নগদ, রকেট ও কার্ডে সরাসরি ব্যাংকে ফি জমা। তাৎক্ষণিক ডিজিটাল রসিদ ও বকেয়া হিসাব।',
    featResults: 'পরীক্ষা ও ফলাফল মূল্যায়ন',
    featResultsDesc:
      'বাংলাদেশ জাতীয় কারিকুলাম (NCTB) ও মাদ্রাসা বোর্ডের জিপিএ-৫ স্কেলে অটোমেটেড রেজাল্ট কার্ড।',
    featSms: 'অটোমেটেড বাংলা এসএমএস',
    featSmsDesc:
      'উপস্থিতি, ফি বকেয়া, নোটিশ ও জরুরি বার্তা বাংলা এসএমএস গেটওয়ের মাধ্যমে শতভাগ ডেলিভারি।',
    featParentApp: 'অভিভাবক ও শিক্ষার্থী পোর্টাল',
    featParentAppDesc:
      'স্মার্টফোন থেকেই উপস্থিতি, পরীক্ষার খাতা, ক্লাস রুটিন, নোটিশ ও ফি প্রদানের সার্বক্ষণিক সুবিধা।',
    featReports: 'সরকারি ও নিরীক্ষা প্রতিবেদন',
    featReportsDesc:
      'ব্যানবেইস (BANBEIS), মাউশি ও শিক্ষা বোর্ডের ফরম্যাটে তাৎক্ষণিক সমন্বিত পরিসংখ্যান ও রিপোর্ট।',
    featHardware: 'হার্ডওয়্যার ও ডিভাইস অপশন',
    featHardwareDesc:
      'বায়োমেট্রিক পাঞ্চ মেশিন, আরএফআইডি কার্ড ও ডিজিটাল বারকোড সাপোর্ট — সম্পূর্ণ প্লাগ-এন্ড-প্লে।',

    // Trust section
    trustSectionTitle: 'শিক্ষার্থীদের তথ্যের সর্বোচ্চ নিরাপত্তা আমাদের অঙ্গীকার',
    trustSectionSubtitle:
      'অপ্রাপ্তবয়স্ক শিক্ষার্থীদের সংবেদনশীল ডাটা সুরক্ষিত রাখা আমাদের সিস্টেমের প্রধান নীতি।',
    trustRule1Title: 'জিরো ক্রস-টেন্যান্ট অ্যাক্সেস',
    trustRule1Desc:
      'ডাটাবেস লেভেলে রো-লেভেল সিকিউরিটি (RLS) বলবৎ থাকে। এক প্রতিষ্ঠানের শিক্ষক বা স্টাফ কোনোভাবেই অন্য প্রতিষ্ঠানের তথ্যে প্রবেশ করতে পারে না।',
    trustRule2Title: 'ফিল্ড-লেভেল ডেটা এনক্রিপশন',
    trustRule2Desc:
      'শিক্ষার্থীর জন্ম নিবন্ধন নম্বর, অভিভাবকের মোবাইল ও এনআইডি ডাটাবেসে উচ্চমানের ক্রিপ্টোগ্রাফিক অ্যালগরিদমে এনক্রিপ্ট থাকে।',
    trustRule3Title: 'অপরিবর্তনীয় অডিট লগ',
    trustRule3Desc:
      'সিস্টেমে প্রতিটি পরিবর্তন, পেমেন্ট ট্রানজাকশন ও রেজাল্ট এন্ট্রি সাথে সাথে অডিট ট্রেইলে সংরক্ষিত হয়।',

    // FAQ
    faqTitle: 'প্রায়শই জিজ্ঞাসিত প্রশ্নাবলী (FAQ)',
    faq1Q: 'প্ল্যাটফর্ম চালু করতে কত দিন সময় লাগে?',
    faq1A:
      'সাধারণত ১ থেকে ৩ কর্মদিবসের মধ্যে প্রাতিষ্ঠানিক অনবোর্ডিং ও কনফিগারেশন সম্পন্ন হয়। আমাদের প্রতিনিধি ডাটা মাইগ্রেশনে সহায়তা প্রদান করেন।',
    faq2Q: 'আমাদের আগের এক্সেল শিট থেকে তথ্য স্থানান্তর করা যাবে কি?',
    faq2A:
      'হ্যাঁ। আমাদের সিস্টেমে দ্বিভাষিক এক্সেল ইমপোর্ট সুবিধা রয়েছে। পূর্বের বকেয়া ফিসহ সকল ছাত্র-শিক্ষকের তথ্য সরাসরি স্থানান্তর করা যায়।',
    faq3Q: 'ইন্টারনেট সংযোগ না থাকলে কি অ্যাটেনডেন্স চলবে?',
    faq3A:
      'বায়োমেট্রিক হার্ডওয়্যার স্থানীয়ভাবে পাঞ্চ ডাটা জমা রাখে। ইন্টারনেট সংযোগ পেলেই তা স্বয়ংক্রিয়ভাবে ক্লাউড সার্ভারে সিঙ্ক হয়ে যায়।',
    faq4Q: 'এসএমএস চার্জ কি প্যাকেজের সাথে অন্তর্ভুক্ত?',
    faq4A:
      'এসএমএস খরচ প্যাকেজ থেকে আলাদা। প্রতিটি প্রতিষ্ঠান নিজস্ব প্রিপেইড ওয়ালেট থেকে রেগুলেটরি অনুমোদিত নির্ধারিত মূল্যে এসএমএস পাঠাতে পারে।',
    faq5Q: 'আমাদের প্রতিষ্ঠানের জন্য কি আলাদা সাবডোমেন পাবো?',
    faq5A: `হ্যাঁ। প্রতিটি প্রতিষ্ঠানের জন্য আপনারপছন্দ.${TENANT_DOMAIN_LABEL} সাবডোমেন বা নিজস্ব কাস্টম ডোমেন বরাদ্দ দেওয়া হয়।`,

    // Footer
    footerDesc: 'বাংলাদেশের সকল স্তরের শিক্ষা প্রতিষ্ঠানের জন্য বিশ্বমানের ক্লাউড প্ল্যাটফর্ম।',
    footerQuickLinks: 'দরকারি লিংক',
    footerSupport: 'সাপোর্ট ও যোগাযোগ',
    footerLegal: 'আইনি ও নীতিমালা',
    privacyPolicy: 'গোপনীয়তা নীতিমালা',
    termsOfService: 'ব্যবহারের শর্তাবলী',
    copyright: 'সর্বস্বত্ব সংরক্ষিত © ২০২৬ স্মার্ট এডুকেশন ম্যানেজমেন্ট প্ল্যাটফর্ম।',
  },
  en: {
    brandName: 'Smart Education',
    brandTagline: 'Education Management Software',
    navFeatures: 'Features',
    navInstitutions: 'Categories',
    navPricing: 'Pricing',
    navDemo: 'Demo',
    navApply: 'Apply Now',
    navContact: 'Contact',
    navFindInstitution: 'Login',
    langToggle: 'বাংলা',

    // Hero
    heroTitle: 'Modern, Secure & Complete Campus Management for Bangladesh',
    heroSubtitle:
      'Tailored for KG, General Schools, Madrasas, Colleges, and Polytechnics. Admissions, attendance, results, billing, SMS, and parent portals on a single platform.',
    heroApplyCta: 'Apply for Institution Registration',
    heroDemoCta: 'View Live Demo',
    heroFindCta: 'Find Your Institution',

    // Trust badges
    trustRls: 'Row-Level Security (RLS) Isolation',
    trustEncryption: 'AES-256 Field-Level Encryption',
    trustBackup: 'Automated Cloud Backups & Audits',
    trustBangla: 'First-Class Bangla & Arabic Support',

    // Who it is for
    audienceTitle: 'Built for Every Educational Institution Type',
    audienceSubtitle: 'Engineered from configuration templates, not hardcoded conditionals.',
    kgTitle: 'Kindergarten (KG)',
    kgDesc:
      'Play, nursery and KG daily diaries, immunization/health records, child pickup gate passes, and qualitative grading.',
    schoolTitle: 'General School',
    schoolDesc:
      'NCTB curriculum (Bangla & English version), morning/day shifts, terminal exams, and digital progress reports.',
    madrasaTitle: 'Madrasa',
    madrasaDesc:
      'Dakhil and Alim boards, Noorani and Hifz Sabaq/Dour tracking, Kitab division, Arabic typography, and residential hostels.',
    collegeTitle: 'College',
    collegeDesc:
      'Higher secondary (HSC) & Degree levels, Science/Arts/Commerce streams, teacher workload allocations, and board form fillup.',
    polytechnicTitle: 'Polytechnic',
    polytechnicDesc:
      'BTEB diploma structure, semester and credit calculations, laboratory practicals, and automated semester GPA calculation.',

    // Features Grid
    featuresTitle: 'Digitize Your Entire Campus Workflow',
    featuresSubtitle: 'Eliminate manual paperwork and manage a modern, paperless campus.',
    featAdmission: 'Online Admissions & Intake',
    featAdmissionDesc:
      'Custom online forms, auto-roll allocation, lottery/merit ranking, and admit card generation.',
    featAttendance: 'Biometric & Digital Attendance',
    featAttendanceDesc:
      'Fingerprint, RFID, and facial recognition integration with real-time absence SMS alerts to guardians.',
    featFees: 'Fees & Online Payments',
    featFeesDesc:
      'Direct bank settlement via bKash, Nagad, Rocket, and cards with instant digital vouchers and automated dues tracking.',
    featResults: 'Exams & Result Analytics',
    featResultsDesc:
      'NCTB and Madrasa Board 5.00 GPA grading, automated merit tabulation, and printable transcript generation.',
    featSms: 'Automated Unicode SMS',
    featSmsDesc:
      'High-throughput Bengali SMS delivery for attendance alerts, fee reminders, notices, and emergency announcements.',
    featParentApp: 'Parent & Student Portal',
    featParentAppDesc:
      'Mobile-friendly web portal for fee clearance, grade inspection, attendance tracking, and teacher messaging.',
    featReports: 'Regulatory & Ministry Reports',
    featReportsDesc:
      'One-click compliance reporting formatted for BANBEIS, DSHE, and regional Education Boards.',
    featHardware: 'Hardware & Devices Integration',
    featHardwareDesc:
      'Plug-and-play support for biometric punch clocks, RFID smart cards, and barcode scanners.',

    // Trust section
    trustSectionTitle: 'Uncompromising Security for Student & Minor Data',
    trustSectionSubtitle: 'Protecting minor records is our highest engineering priority.',
    trustRule1Title: 'Zero Cross-Tenant Leakage',
    trustRule1Desc:
      'Enforced at the database engine via PostgreSQL Row-Level Security (RLS). No operator can ever cross institution boundaries.',
    trustRule2Title: 'Field-Level Data Encryption',
    trustRule2Desc:
      'Birth registration numbers, guardian phone numbers, and NIDs are encrypted with AES-256-GCM before reaching disk.',
    trustRule3Title: 'Tamper-Evident Audit Trails',
    trustRule3Desc:
      'Every grade change, fee collection, and administrative action is recorded in an immutable audit ledger.',

    // FAQ
    faqTitle: 'Frequently Asked Questions (FAQ)',
    faq1Q: 'How long does setup take?',
    faq1A:
      'Initial onboarding is completed within 1 to 3 business days. Our team assists with template selection and spreadsheet data import.',
    faq2Q: 'Can we import data from our legacy Excel sheets?',
    faq2A:
      'Yes. Our platform provides bilingual spreadsheet templates and dry-run validation to import students, staff, and opening fee arrears.',
    faq3Q: 'Does attendance work when the internet is down?',
    faq3A:
      'Biometric devices store punch logs locally in internal memory. As soon as connectivity resumes, data syncs automatically to the cloud.',
    faq4Q: 'Are SMS charges included in the software fee?',
    faq4A:
      'SMS dispatches are billed separately from your prepaid SMS wallet based on actual segment usage approved by BTRC.',
    faq5Q: 'Do we get a dedicated subdomain?',
    faq5A: `Yes. Each institution receives yourname.${TENANT_DOMAIN_LABEL}, with full support for custom institution domains.`,

    // Footer
    footerDesc:
      'World-class campus operating system built specifically for Bangladeshi educational institutions.',
    footerQuickLinks: 'Quick Links',
    footerSupport: 'Support & Contact',
    footerLegal: 'Legal & Policies',
    privacyPolicy: 'Privacy Policy',
    termsOfService: 'Terms of Service',
    copyright: 'All rights reserved © 2026 Smart Education Management Platform.',
  },
} as const;

export function getTranslation(locale: MarketingLocale) {
  return MARKETING_TRANSLATIONS[locale] || MARKETING_TRANSLATIONS.bn;
}

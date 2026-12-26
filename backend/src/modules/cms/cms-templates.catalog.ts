export const CMS_TEMPLATE_KEYS = [
  'modern-campus',
  'classic-academic',
  'madrasa-heritage',
  'vibrant-kg',
  'tech-polytechnic',
] as const;

export type CmsTemplateKey = (typeof CMS_TEMPLATE_KEYS)[number];

export interface CmsTemplateDefinition {
  key: CmsTemplateKey;
  nameEn: string;
  nameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  recommendedFor: string[];
  defaultPrimaryColor: string;
  defaultAccentColor: string;
  badgeEn: string;
  badgeBn: string;
  highlightsEn: string[];
  highlightsBn: string[];
}

export const CMS_TEMPLATE_CATALOG: readonly CmsTemplateDefinition[] = [
  {
    key: 'modern-campus',
    nameEn: 'Modern Campus',
    nameBn: 'মডার্ন ক্যাম্পাস',
    descriptionEn:
      'Clean, contemporary institutional portal with crisp cards, structured notice & news panels, and clear digital portal access.',
    descriptionBn:
      'পরিচ্ছন্ন ও আধুনিক শিক্ষাপ্রতিষ্ঠান পোর্টাল—সুসজ্জিত কার্ড, নোটিশ-সংবাদ প্যানেল এবং ডিজিটাল পোর্টাল অ্যাক্সেসসহ।',
    recommendedFor: ['SCHOOL', 'COLLEGE'],
    defaultPrimaryColor: '#2E7D32',
    defaultAccentColor: '#1B5E20',
    badgeEn: 'Clean & Modern',
    badgeBn: 'আধুনিক ও পরিচ্ছন্ন',
    highlightsEn: ['Modern Hero Card', 'Campus Stats Bar', 'Principal Message', 'Digital Portals'],
    highlightsBn: ['আধুনিক হিরো ব্যানার', 'প্রতিষ্ঠান পরিসংখ্যান', 'অধ্যক্ষের বাণী', 'ডিজিটাল পোর্টাল'],
  },
  {
    key: 'classic-academic',
    nameEn: 'Classic Academic',
    nameBn: 'ক্লাসিক একাডেমিক',
    descriptionEn:
      'Traditional Bangladeshi school & college portal featuring a live notice ticker, framed crest header, principal desk, and sidebar notice board.',
    descriptionBn:
      'বাংলাদেশের ঐতিহ্যবাহী স্কুল-কলেজ স্টাইল—চলমান নোটিশ টিকার, প্রাতিষ্ঠানিক হেডার, প্রধান শিক্ষকের বাণী ও সাইডবার নোটিশ বোর্ডসহ।',
    recommendedFor: ['SCHOOL', 'COLLEGE'],
    defaultPrimaryColor: '#1E3A8A',
    defaultAccentColor: '#B45309',
    badgeEn: 'Traditional Board Style',
    badgeBn: 'ঐতিহ্যবাহী স্কুল-কলেজ',
    highlightsEn: [
      'Notice Ticker Bar',
      'Sidebar Notice Board',
      'Principal Desk',
      'EIIN & Est. Badge',
    ],
    highlightsBn: [
      'চলমান নোটিশ বার',
      'সাইডবার নোটিশ বোর্ড',
      'প্রধান শিক্ষকের বাণী',
      'EIIN ও প্রতিষ্ঠাকাল',
    ],
  },
  {
    key: 'madrasa-heritage',
    nameEn: 'Madrasa Heritage',
    nameBn: 'মাদরাসা হেরিটেজ',
    descriptionEn:
      'Dignified Islamic & Madrasa layout with emerald-gold harmony, prominent Arabic & Bangla institutional title, and Muhtamim message.',
    descriptionBn:
      'মাদরাসার জন্য উপযোগী অভিজাত ডিজাইন—সবুজ-সোনালি রঙের সমন্বয়, বাংলা ও আরবি নামের প্রাধান্য এবং মুহতামিম/অধ্যক্ষের বাণীসহ।',
    recommendedFor: ['MADRASA'],
    defaultPrimaryColor: '#065F46',
    defaultAccentColor: '#B45309',
    badgeEn: 'Madrasa & Islamic',
    badgeBn: 'মাদরাসা ও ইসলামী',
    highlightsEn: [
      'Arabic & Bangla Header',
      'Emerald-Gold Accent',
      'Muhtamim Message',
      'Admissions Spotlight',
    ],
    highlightsBn: ['বাংলা ও আরবি শিরোনাম', 'সবুজ-সোনালি থিম', 'মুহতামিমের বাণী', 'ভর্তি হাইলাইট'],
  },
  {
    key: 'vibrant-kg',
    nameEn: 'Vibrant Kids & KG',
    nameBn: 'রঙিন কিন্ডারগার্টেন',
    descriptionEn:
      'Warm, joyful, parent-friendly layout crafted for kindergartens and primary schools with soft rounded cards and cheerful color accents.',
    descriptionBn:
      'কিন্ডারগার্টেন ও প্রাথমিক বিদ্যালয়ের জন্য প্রাণবন্ত ও অভিভাবক-বান্ধব লেআউট—রঙিন কার্ড ও সহজ ভর্তি নির্দেশনাসহ।',
    recommendedFor: ['KG', 'SCHOOL'],
    defaultPrimaryColor: '#EA580C',
    defaultAccentColor: '#0284C7',
    badgeEn: 'Playful & Warm',
    badgeBn: 'প্রাণবন্ত ও রঙিন',
    highlightsEn: [
      'Parent-Friendly Layout',
      'Rounded Colorful Cards',
      'Photo Gallery Focus',
      'Easy Admission CTA',
    ],
    highlightsBn: [
      'অভিভাবক-বান্ধব ডিজাইন',
      'রঙিন গোলাকার কার্ড',
      'ফটোগ্যালারি ফোকাস',
      'সহজ ভর্তি বাটন',
    ],
  },
  {
    key: 'tech-polytechnic',
    nameEn: 'Tech & Polytechnic',
    nameBn: 'টেক ও পলিটেকনিক',
    descriptionEn:
      'Bold dark-slate hero, sharp technical styling, high-contrast KPI metrics, and streamlined verification & academic portals for colleges and polytechnics.',
    descriptionBn:
      'পলিটেকনিক ও কলেজের জন্য আধুনিক ডার্ক-হিরো, হাই-কনট্রাস্ট পরিসংখ্যান, সনদ যাচাই ও একাডেমিক পোর্টাল ফোকাসড লেআউট।',
    recommendedFor: ['POLYTECHNIC', 'COLLEGE'],
    defaultPrimaryColor: '#0F172A',
    defaultAccentColor: '#0EA5E9',
    badgeEn: 'Technical & Bold',
    badgeBn: 'টেকনিক্যাল ও স্মার্ট',
    highlightsEn: ['Dark Slate Hero', 'KPI Metric Strip', 'Certificate Verify', 'Department Ready'],
    highlightsBn: [
      'ডার্ক হিরো ব্যানার',
      'স্মার্ট পরিসংখ্যান বার',
      'সনদ যাচাই হাইলাইট',
      'কারিগরি ফোকাসড',
    ],
  },
] as const;

export function isValidCmsTemplateKey(value: string): value is CmsTemplateKey {
  return (CMS_TEMPLATE_KEYS as readonly string[]).includes(value);
}

export function getDefaultTemplateForInstitutionType(
  institutionType?: string | null,
): CmsTemplateKey {
  switch ((institutionType ?? '').toUpperCase()) {
    case 'MADRASA':
      return 'madrasa-heritage';
    case 'KG':
      return 'vibrant-kg';
    case 'POLYTECHNIC':
      return 'tech-polytechnic';
    case 'COLLEGE':
      return 'classic-academic';
    default:
      return 'modern-campus';
  }
}

export function getTemplateDefinition(key?: string | null): CmsTemplateDefinition {
  const found = CMS_TEMPLATE_CATALOG.find((t) => t.key === key);
  return found ?? CMS_TEMPLATE_CATALOG[0]!;
}

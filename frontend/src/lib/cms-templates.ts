export const CMS_TEMPLATE_KEYS = [
  'modern-campus',
  'classic-academic',
  'madrasa-heritage',
  'vibrant-kg',
  'tech-polytechnic',
] as const;

export type CmsTemplateKey = (typeof CMS_TEMPLATE_KEYS)[number];

export interface CmsHeroSlide {
  imageUrl: string;
  captionEn?: string | null;
  captionBn?: string | null;
}

export interface CmsStatItem {
  labelEn: string;
  labelBn?: string | null;
  value: string;
}

export interface CmsSectionVisibility {
  notices: boolean;
  news: boolean;
  gallery: boolean;
  staff: boolean;
  admissions: boolean;
  principalMessage: boolean;
  stats: boolean;
  portals: boolean;
}

export interface CmsSiteConfig {
  templateKey: CmsTemplateKey;
  primaryColor: string;
  accentColor: string;
  taglineEn: string | null;
  taglineBn: string | null;
  heroTitleEn: string | null;
  heroTitleBn: string | null;
  heroSubtitleEn: string | null;
  heroSubtitleBn: string | null;
  heroBannerUrl: string | null;
  heroSlides: CmsHeroSlide[];
  establishedYear: string | null;
  eiinNumber: string | null;
  schoolCode: string | null;
  collegeCode: string | null;
  chairmanNameEn: string | null;
  chairmanNameBn: string | null;
  chairmanTitleEn: string | null;
  chairmanTitleBn: string | null;
  chairmanPhotoUrl: string | null;
  chairmanMessageEn: string | null;
  chairmanMessageBn: string | null;
  principalNameEn: string | null;
  principalNameBn: string | null;
  principalTitleEn: string | null;
  principalTitleBn: string | null;
  principalPhotoUrl: string | null;
  principalMessageEn: string | null;
  principalMessageBn: string | null;
  aboutBodyEn: string | null;
  aboutBodyBn: string | null;
  aboutImageUrl: string | null;
  stats: CmsStatItem[];
  sectionVisibility: CmsSectionVisibility;
}

export interface CmsTemplateCatalogItem {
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

export const DEFAULT_SECTION_VISIBILITY: CmsSectionVisibility = {
  notices: true,
  news: true,
  gallery: true,
  staff: true,
  admissions: true,
  principalMessage: true,
  stats: true,
  portals: true,
};

export const CMS_TEMPLATE_CATALOG: readonly CmsTemplateCatalogItem[] = [
  {
    key: 'modern-campus',
    nameEn: 'Royal Indigo School & College',
    nameBn: 'রয়্যাল ইন্ডিগো স্কুল ও কলেজ',
    descriptionEn:
      'Public school & college portal (RCCI style) with full-width photo carousel, red breaking ticker, Notice Board, Chairman & Principal portrait cards, and 4-column event cards.',
    descriptionBn:
      'আধুনিক পাবলিক স্কুল ও কলেজ স্টাইল—ফুল-উইডথ ফটো স্লাইডার, লাল নোটিশ টিকার, নোটিশ বোর্ড, সভাপতি ও অধ্যক্ষের ছবিসহ কার্ড এবং ৪-কলাম নিউজ গ্রিড।',
    recommendedFor: ['SCHOOL', 'COLLEGE'],
    defaultPrimaryColor: '#19007B',
    defaultAccentColor: '#DC2626',
    badgeEn: 'Public School & College',
    badgeBn: 'স্কুল ও কলেজ স্টাইল',
    highlightsEn: [
      'Full Photo Slider',
      'Red News Ticker',
      'Chairman & Principal Cards',
      'Event Photo Grid',
    ],
    highlightsBn: ['ফুল ফটো স্লাইডার', 'নোটিশ টিকার', 'সভাপতি ও অধ্যক্ষ কার্ড', 'ফটো নিউজ গ্রিড'],
  },
  {
    key: 'classic-academic',
    nameEn: 'Heritage Maroon Split-Hero',
    nameBn: 'হেরিটেজ মেরুন সরকারি স্কুল',
    descriptionEn:
      'Classic Bangladeshi Govt. High School style (GGBHS style) with campus slider beside a live Notice Board with date pills, horizontal Chairman & Headmaster cards, and maroon quick-action bars.',
    descriptionBn:
      'ঐতিহ্যবাহী সরকারি উচ্চ বিদ্যালয় স্টাইল—বামে ক্যাম্পাস ফটো স্লাইডার ও ডানে সরাসরি নোটিশ বোর্ড, সভাপতি ও প্রধান শিক্ষকের বাণী এবং মেরুন কুইক লিংক।',
    recommendedFor: ['SCHOOL', 'COLLEGE'],
    defaultPrimaryColor: '#8B1E1E',
    defaultAccentColor: '#EA580C',
    badgeEn: 'Govt. High School Style',
    badgeBn: 'সরকারি বিদ্যালয় স্টাইল',
    highlightsEn: [
      'Slider + Notice Split',
      'Date-Badge Notices',
      'Quick Action Bars',
      'History & Map',
    ],
    highlightsBn: ['স্লাইডার + নোটিশ বোর্ড', 'তারিখসহ নোটিশ', 'কুইক অ্যাকশন বার', 'প্রতিষ্ঠানের ইতিহাস'],
  },
  {
    key: 'madrasa-heritage',
    nameEn: 'Cantonment & Madrasa Crest',
    nameBn: 'ক্যান্টনমেন্ট ও মাদরাসা ক্রেস্ট',
    descriptionEn:
      'Formal institutional & Madrasa layout (CPSCR style) with forest-green & navy header, EIIN/School/College codes, Bismillah & motto crest, history, and right-sidebar leadership portraits.',
    descriptionBn:
      'ক্যান্টনমেন্ট ও মাদরাসা স্টাইল—সবুজ ও নেভি হেডার, EIIN ও কোড, বিসমিল্লাহ ও মূলমন্ত্র ব্যানার, ইতিহাস এবং ডানপাশে সভাপতি-অধ্যক্ষের ছবিসহ বাণী।',
    recommendedFor: ['MADRASA', 'COLLEGE', 'SCHOOL'],
    defaultPrimaryColor: '#1E3A5F',
    defaultAccentColor: '#2E7D32',
    badgeEn: 'Formal & Madrasa Crest',
    badgeBn: 'ক্রেস্ট ও মাদরাসা স্টাইল',
    highlightsEn: [
      'Crest & Bismillah Banner',
      'School/College Codes',
      'Sidebar Portraits',
      'Formal Notice List',
    ],
    highlightsBn: ['ক্রেস্ট ও মূলমন্ত্র', 'EIIN ও কোড ব্যাজ', 'সাইডবার পোর্ট্রেট', 'অফিসিয়াল নোটিশ'],
  },
  {
    key: 'vibrant-kg',
    nameEn: 'National Portal Boxed',
    nameBn: 'জাতীয় তথ্য বাতায়ন স্টাইল',
    descriptionEn:
      'Classic Bangladesh National Portal boxed layout (Lions School style) with royal purple & emerald palette, campus photo banner, 2x3 quick-info category cards, dense photo gallery, and emergency helplines.',
    descriptionBn:
      'জাতীয় তথ্য বাতায়ন অনুপ্রাণিত বক্সড পোর্টাল—বেগুনি ও সবুজ থিম, ক্যাম্পাস ব্যানার, ৬টি ক্যাটাগরি বক্স, ফটোগ্যালারি গ্রিড ও জরুরি হেল্পলাইন (৩৩৩, ৯৯৯)।',
    recommendedFor: ['SCHOOL', 'KG', 'COLLEGE'],
    defaultPrimaryColor: '#6B2D8F',
    defaultAccentColor: '#15803D',
    badgeEn: 'BD National Portal',
    badgeBn: 'তথ্য বাতায়ন স্টাইল',
    highlightsEn: [
      'Boxed Portal Layout',
      '2x3 Info Boxes',
      'Dense Photo Gallery',
      'Govt Helplines',
    ],
    highlightsBn: ['বক্সড পোর্টাল ডিজাইন', '৬টি তথ্য কার্ড', 'ফটোগ্যালারি গ্রিড', 'জরুরি হেল্পলাইন'],
  },
  {
    key: 'tech-polytechnic',
    nameEn: 'Engineering & Polytechnic',
    nameBn: 'ইঞ্জিনিয়ারিং ও পলিটেকনিক',
    descriptionEn:
      'Technical & polytechnic institute layout (IET style) with dark-navy navbar, wide campus cover slider, tabular Notice Board, department/feature photo cards, and horizontal gallery strip.',
    descriptionBn:
      'পলিটেকনিক ও কারিগরি প্রতিষ্ঠান স্টাইল—ডার্ক নেভি মেনু, ওয়াইড কভার ব্যানার, টেবিল আকারে নোটিশ বোর্ড, ফটো কার্ড ও ডানপাশে চেয়ারম্যান-অধ্যক্ষের বাণী।',
    recommendedFor: ['POLYTECHNIC', 'COLLEGE'],
    defaultPrimaryColor: '#141B38',
    defaultAccentColor: '#991B1B',
    badgeEn: 'Technical & Polytechnic',
    badgeBn: 'কারিগরি ও পলিটেকনিক',
    highlightsEn: [
      'Tabular Notice Board',
      'Campus Cover Slider',
      'Chairman & Principal',
      'Gallery Strip',
    ],
    highlightsBn: ['টেবিল নোটিশ বোর্ড', 'ক্যাম্পাস স্লাইডার', 'চেয়ারম্যান ও অধ্যক্ষ', 'গ্যালারি স্ট্রিপ'],
  },
];

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export function isValidCmsTemplateKey(key?: string | null): key is CmsTemplateKey {
  return Boolean(key && (CMS_TEMPLATE_KEYS as readonly string[]).includes(key));
}

export function getTemplateMeta(key?: string | null): CmsTemplateCatalogItem {
  return CMS_TEMPLATE_CATALOG.find((t) => t.key === key) ?? CMS_TEMPLATE_CATALOG[0]!;
}

export function getSafeHexColor(value: string | null | undefined, fallback: string): string {
  return value && HEX_COLOR_RE.test(value) ? value : fallback;
}

export function getDefaultCmsSiteConfig(
  templateKey: CmsTemplateKey = 'modern-campus',
): CmsSiteConfig {
  const meta = getTemplateMeta(templateKey);
  return {
    templateKey: meta.key,
    primaryColor: meta.defaultPrimaryColor,
    accentColor: meta.defaultAccentColor,
    taglineEn: null,
    taglineBn: null,
    heroTitleEn: null,
    heroTitleBn: null,
    heroSubtitleEn: null,
    heroSubtitleBn: null,
    heroBannerUrl: null,
    heroSlides: [],
    establishedYear: null,
    eiinNumber: null,
    schoolCode: null,
    collegeCode: null,
    chairmanNameEn: null,
    chairmanNameBn: null,
    chairmanTitleEn: null,
    chairmanTitleBn: null,
    chairmanPhotoUrl: null,
    chairmanMessageEn: null,
    chairmanMessageBn: null,
    principalNameEn: null,
    principalNameBn: null,
    principalTitleEn: null,
    principalTitleBn: null,
    principalPhotoUrl: null,
    principalMessageEn: null,
    principalMessageBn: null,
    aboutBodyEn: null,
    aboutBodyBn: null,
    aboutImageUrl: null,
    stats: [],
    sectionVisibility: { ...DEFAULT_SECTION_VISIBILITY },
  };
}

export function resolveCmsSiteConfig(
  raw?: Partial<CmsSiteConfig> | null,
  overrideTemplateKey?: CmsTemplateKey,
): CmsSiteConfig {
  const key =
    overrideTemplateKey && isValidCmsTemplateKey(overrideTemplateKey)
      ? overrideTemplateKey
      : isValidCmsTemplateKey(raw?.templateKey)
        ? raw.templateKey
        : 'modern-campus';
  const meta = getTemplateMeta(key);

  return {
    templateKey: key,
    primaryColor: overrideTemplateKey
      ? meta.defaultPrimaryColor
      : getSafeHexColor(raw?.primaryColor, meta.defaultPrimaryColor),
    accentColor: overrideTemplateKey
      ? meta.defaultAccentColor
      : getSafeHexColor(raw?.accentColor, meta.defaultAccentColor),
    taglineEn: raw?.taglineEn ?? null,
    taglineBn: raw?.taglineBn ?? null,
    heroTitleEn: raw?.heroTitleEn ?? null,
    heroTitleBn: raw?.heroTitleBn ?? null,
    heroSubtitleEn: raw?.heroSubtitleEn ?? null,
    heroSubtitleBn: raw?.heroSubtitleBn ?? null,
    heroBannerUrl: raw?.heroBannerUrl ?? null,
    heroSlides: Array.isArray(raw?.heroSlides) ? raw.heroSlides.slice(0, 5) : [],
    establishedYear: raw?.establishedYear ?? null,
    eiinNumber: raw?.eiinNumber ?? null,
    schoolCode: raw?.schoolCode ?? null,
    collegeCode: raw?.collegeCode ?? null,
    chairmanNameEn: raw?.chairmanNameEn ?? null,
    chairmanNameBn: raw?.chairmanNameBn ?? null,
    chairmanTitleEn: raw?.chairmanTitleEn ?? null,
    chairmanTitleBn: raw?.chairmanTitleBn ?? null,
    chairmanPhotoUrl: raw?.chairmanPhotoUrl ?? null,
    chairmanMessageEn: raw?.chairmanMessageEn ?? null,
    chairmanMessageBn: raw?.chairmanMessageBn ?? null,
    principalNameEn: raw?.principalNameEn ?? null,
    principalNameBn: raw?.principalNameBn ?? null,
    principalTitleEn: raw?.principalTitleEn ?? null,
    principalTitleBn: raw?.principalTitleBn ?? null,
    principalPhotoUrl: raw?.principalPhotoUrl ?? null,
    principalMessageEn: raw?.principalMessageEn ?? null,
    principalMessageBn: raw?.principalMessageBn ?? null,
    aboutBodyEn: raw?.aboutBodyEn ?? null,
    aboutBodyBn: raw?.aboutBodyBn ?? null,
    aboutImageUrl: raw?.aboutImageUrl ?? null,
    stats: Array.isArray(raw?.stats) ? raw.stats.slice(0, 4) : [],
    sectionVisibility: {
      ...DEFAULT_SECTION_VISIBILITY,
      ...(raw?.sectionVisibility ?? {}),
    },
  };
}

import type { CmsHeroSlide, CmsSiteConfig, CmsStatItem } from '@/lib/cms-templates';
import type {
  TenantPublicGalleryPhoto,
  TenantPublicHomeData,
  TenantPublicNews,
  TenantPublicNotice,
  TenantPublicSite,
} from '@/lib/tenant-public-server';

export interface TemplateRenderContext {
  site?: TenantPublicSite | undefined;
  config: CmsSiteConfig;
  notices: TenantPublicNotice[];
  news: TenantPublicNews[];
  galleryPhotos: TenantPublicGalleryPhoto[];
  staffCount: number;
  isBn: boolean;
  isAuthenticated: boolean;
  dashboardHref: string;
  isPreview?: boolean;
}

export const BD_IMPORTANT_LINKS = [
  {
    labelEn: 'Education Board Results',
    labelBn: 'শিক্ষা বোর্ড ফলাফল',
    href: 'https://www.educationboardresults.gov.bd/',
  },
  {
    labelEn: 'Ministry of Education (MoE)',
    labelBn: 'শিক্ষা মন্ত্রণালয়',
    href: 'https://moedu.gov.bd/',
  },
  {
    labelEn: 'DSHE (Secondary & Higher Ed)',
    labelBn: 'মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর',
    href: 'https://dshe.gov.bd/',
  },
  { labelEn: 'BANBEIS', labelBn: 'ব্যানবেইস (BANBEIS)', href: 'https://banbeis.gov.bd/' },
  { labelEn: 'NCTB (Textbooks)', labelBn: 'এনসিটিবি (পাঠ্যপুস্তক)', href: 'https://nctb.gov.bd/' },
  {
    labelEn: 'Teachers Portal (শিক্ষক বাতায়ন)',
    labelBn: 'শিক্ষক বাতায়ন',
    href: 'https://www.teachers.gov.bd/',
  },
] as const;

export const BD_EMERGENCY_HELPLINES = [
  { number: '333', labelBn: 'সরকারি তথ্য ও সেবা', labelEn: 'Govt Info & Service' },
  { number: '999', labelBn: 'জাতীয় জরুরি সেবা', labelEn: 'National Emergency' },
  { number: '109', labelBn: 'নারী ও শিশু নির্যাতন প্রতিরোধ', labelEn: 'Women & Child Helpline' },
  { number: '1098', labelBn: 'শিশু সহায়তা ফোন', labelEn: 'Child Helpline' },
] as const;

export const INSTITUTION_TYPE_LABELS: Record<string, { en: string; bn: string }> = {
  KG: { en: 'Kindergarten & Early Childhood', bn: 'কিন্ডারগার্টেন ও প্রাথমিক শিক্ষা' },
  SCHOOL: { en: 'Secondary & High School', bn: 'বিদ্যালয় ও মাধ্যমিক শিক্ষা' },
  MADRASA: { en: 'Madrasa & Islamic Studies', bn: 'মাদরাসা ও ইসলামী শিক্ষা' },
  COLLEGE: { en: 'College & Higher Secondary', bn: 'কলেজ ও উচ্চ মাধ্যমিক' },
  POLYTECHNIC: { en: 'Polytechnic & Technical Institute', bn: 'পলিটেকনিক ও কারিগরি প্রতিষ্ঠান' },
};

export function formatPublicDate(dateStr: string | null, isBn: boolean): string {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Dhaka',
    });
  } catch {
    return '';
  }
}

export function resolveTemplateStrings(ctx: TemplateRenderContext) {
  const { site, config, isBn } = ctx;
  const bi = (en: string, bn: string) => (isBn ? bn : en);

  const institutionName = isBn
    ? site?.nameBn || site?.name || 'স্মার্ট এডুকেশন শিক্ষাপ্রতিষ্ঠান'
    : site?.nameEn || site?.name || 'Smart Education Institution';

  const typeKey = (site?.institutionType ?? 'SCHOOL').toUpperCase();
  const typeLabel = INSTITUTION_TYPE_LABELS[typeKey] ?? INSTITUTION_TYPE_LABELS.SCHOOL!;

  const heroTitle =
    (isBn ? config.heroTitleBn || config.heroTitleEn : config.heroTitleEn || config.heroTitleBn) ||
    institutionName;

  const tagline =
    (isBn ? config.taglineBn || config.taglineEn : config.taglineEn || config.taglineBn) ||
    bi(typeLabel.en, typeLabel.bn);

  const heroSubtitle =
    (isBn
      ? config.heroSubtitleBn || config.heroSubtitleEn
      : config.heroSubtitleEn || config.heroSubtitleBn) ||
    bi(
      'Modern, transparent, and secure campus administration. Online admissions, class routines, examination results, official notices, and guardian services unified in one digital portal.',
      'আধুনিক, মানসম্মত ও নিরাপদ শিক্ষাপ্রতিষ্ঠান ব্যবস্থাপনা। অনলাইন ভর্তি আবেদন, ক্লাস রুটিন, ফলাফল, জরুরি নোটিশ ও শিক্ষার্থী-অভিভাবক সেবা এক প্ল্যাটফর্মে সমন্বিত।',
    );

  const principalName =
    (isBn
      ? config.principalNameBn || config.principalNameEn
      : config.principalNameEn || config.principalNameBn) ||
    bi('Office of the Principal', 'অধ্যক্ষ / প্রধান শিক্ষকের কার্যালয়');

  const principalTitle =
    (isBn
      ? config.principalTitleBn || config.principalTitleEn
      : config.principalTitleEn || config.principalTitleBn) ||
    (typeKey === 'MADRASA'
      ? bi('Principal / Muhtamim', 'অধ্যক্ষ / মুহতামিম')
      : bi('Principal / Headmaster', 'অধ্যক্ষ / প্রধান শিক্ষক'));

  const principalMessage =
    (isBn
      ? config.principalMessageBn || config.principalMessageEn
      : config.principalMessageEn || config.principalMessageBn) ||
    bi(
      'Welcome to our digital campus portal. Our mission is to nurture disciplined, knowledgeable, and compassionate learners prepared for the future.',
      'আমাদের ডিজিটাল শিক্ষাপ্রতিষ্ঠান পোর্টালে স্বাগতম। নৈতিকতা, মানসম্মত শিক্ষা ও আধুনিক প্রযুক্তির সমন্বয়ে আগামীর যোগ্য নাগরিক গড়ে তোলাই আমাদের লক্ষ্য।',
    );

  const defaultStats: CmsStatItem[] = [
    {
      labelEn: 'Established',
      labelBn: 'প্রতিষ্ঠাকাল',
      value: config.establishedYear || bi('1998', '১৯৯৮'),
    },
    {
      labelEn: 'Faculty & Staff',
      labelBn: 'শিক্ষকমণ্ডলী',
      value: ctx.staffCount > 0 ? `${ctx.staffCount}+` : bi('40+', '৪০+'),
    },
    {
      labelEn: 'Digital Services',
      labelBn: 'ডিজিটাল সেবা',
      value: '24/7',
    },
    {
      labelEn: 'Campus Status',
      labelBn: 'ভর্তি অবস্থা',
      value: site?.isAdmissionOpen ? bi('Open', 'চলমান') : bi('Active', 'সক্রিয়'),
    },
  ];

  const stats = config.stats.length > 0 ? config.stats : defaultStats;

  const chairmanName =
    (isBn
      ? config.chairmanNameBn || config.chairmanNameEn
      : config.chairmanNameEn || config.chairmanNameBn) ||
    bi('Chairman, Governing Body', 'সভাপতি, পরিচালনা পরিষদ');

  const chairmanTitle =
    (isBn
      ? config.chairmanTitleBn || config.chairmanTitleEn
      : config.chairmanTitleEn || config.chairmanTitleBn) || bi('Chairman / President', 'সভাপতি');

  const chairmanMessage =
    (isBn
      ? config.chairmanMessageBn || config.chairmanMessageEn
      : config.chairmanMessageEn || config.chairmanMessageBn) ||
    bi(
      'Education is the cornerstone of an enlightened society. We are committed to providing a safe, disciplined, and modern learning environment for every student.',
      'শিক্ষাই জাতির মেরুদণ্ড। প্রতিটি শিক্ষার্থীর নৈতিক, মানবিক ও মেধার বিকাশে একটি নিরাপদ, শৃঙ্খলাপূর্ণ ও আধুনিক শিক্ষাবান্ধব পরিবেশ নিশ্চিত করতে আমরা প্রতিশ্রুতিবদ্ধ।',
    );

  const aboutBody =
    (isBn ? config.aboutBodyBn || config.aboutBodyEn : config.aboutBodyEn || config.aboutBodyBn) ||
    bi(
      'Established with a vision of academic excellence and moral integrity, our institution serves students with experienced faculty, modern classrooms, science & computer labs, and a transparent digital management system.',
      'মানসম্মত শিক্ষা, নৈতিকতা ও শৃঙ্খলার সমন্বয়ে প্রতিষ্ঠিত আমাদের শিক্ষাপ্রতিষ্ঠান অভিজ্ঞ শিক্ষকমণ্ডলী, আধুনিক শ্রেণিকক্ষ, বিজ্ঞান ও কম্পিউটার ল্যাব এবং স্বচ্ছ ডিজিটাল ব্যবস্থাপনার মাধ্যমে শিক্ষার্থীদের গড়ে তুলছে।',
    );

  const slides: CmsHeroSlide[] =
    config.heroSlides.length > 0
      ? config.heroSlides
      : config.heroBannerUrl
        ? [{ imageUrl: config.heroBannerUrl, captionEn: heroTitle, captionBn: heroTitle }]
        : [];

  const officeHours =
    site?.contact?.officeHours ||
    bi('09:00 AM – 04:00 PM (Sun–Thu)', 'সকাল ৯:০০ – বিকাল ৪:০০ (রবি–বৃহস্পতি)');

  const address =
    (isBn ? site?.contact?.addressBn : site?.contact?.address) ||
    site?.contact?.address ||
    site?.contact?.addressBn ||
    bi('Main Campus, Bangladesh', 'মূল ক্যাম্পাস, বাংলাদেশ');

  const phone = site?.contact?.phone || bi('Online Support Active', 'অনলাইন সেবা সক্রিয়');

  return {
    bi,
    institutionName,
    typeKey,
    typeLabel,
    heroTitle,
    tagline,
    heroSubtitle,
    chairmanName,
    chairmanTitle,
    chairmanMessage,
    principalName,
    principalTitle,
    principalMessage,
    aboutBody,
    slides,
    stats,
    officeHours,
    address,
    phone,
  };
}

export type { TenantPublicHomeData };

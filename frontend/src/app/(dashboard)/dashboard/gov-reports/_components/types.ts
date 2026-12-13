import { ApiClientError } from '@/lib/api-client';

export type GovTemplateType =
  'EMIS_ENROLLMENT' | 'TEACHER_MPO_PROFILE' | 'RESULTS_SUMMARY' | 'INSTITUTION_PROFILE';

export interface GovTemplateOption {
  type: GovTemplateType;
  nameBn: string;
  nameEn: string;
  authority: string;
  authorityCode: string;
  descriptionBn: string;
  descriptionEn: string;
  allowedSourceFields: string[];
  defaultMappings: Record<string, string>;
}

export interface SavedGovTemplate {
  id: string;
  templateType: GovTemplateType;
  name: string;
  targetAuthority: string;
  fieldMappings: Record<string, string>;
  version: number;
  isActive: boolean;
  updatedAt?: string;
}

export interface GovPreviewResponse {
  columns: string[];
  sampleRows: Record<string, unknown>[];
  rowCount: number;
  officialLayoutNotice: string;
}

export const GOV_TEMPLATES: GovTemplateOption[] = [
  {
    type: 'EMIS_ENROLLMENT',
    nameBn: 'ব্যানবেইস ও শিক্ষা বোর্ড ইএমআইএস শিক্ষার্থী পরিসংখ্যান',
    nameEn: 'BANBEIS EMIS Student Enrollment Report',
    authority: 'BANBEIS & DSHE',
    authorityCode: 'BANBEIS',
    descriptionBn: 'শ্রেণিভিত্তিক ছাত্র-ছাত্রী বন্টন, মোট ভর্তি এবং বিভাগীয় পরিসংখ্যান।',
    descriptionEn: 'Class-wise student gender distribution and live active enrollment counts.',
    allowedSourceFields: ['classLevel', 'boysCount', 'girlsCount', 'totalCount'],
    defaultMappings: {
      'Class / Grade': 'classLevel',
      'Boys Enrolled': 'boysCount',
      'Girls Enrolled': 'girlsCount',
      'Total Students': 'totalCount',
    },
  },
  {
    type: 'TEACHER_MPO_PROFILE',
    nameBn: 'মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর (মাউশি) এমপিও শিক্ষক তালিকা',
    nameEn: 'DSHE Teacher MPO & Staff Profile',
    authority: 'Directorate of Secondary and Higher Education (DSHE)',
    authorityCode: 'DSHE',
    descriptionBn: 'এমপিওভুক্ত শিক্ষক-কর্মচারীদের পদবি, যোগ্যতা ও সক্রিয় অবস্থান বিবরণী।',
    descriptionEn: 'Active teacher and staff designations, qualifications, and employment status.',
    allowedSourceFields: ['nameBn', 'nameEn', 'designation', 'qualification', 'status'],
    defaultMappings: {
      'Staff Name (BN)': 'nameBn',
      'Staff Name (EN)': 'nameEn',
      Designation: 'designation',
      Qualification: 'qualification',
      Status: 'status',
    },
  },
  {
    type: 'RESULTS_SUMMARY',
    nameBn: 'বোর্ড পাবলিক পরীক্ষার ফলাফল সারসংক্ষেপ (SSC/Dakhil/HSC)',
    nameEn: 'Board Exam Results Tabulation Summary',
    authority: 'Education Board & Madrasah Board',
    authorityCode: 'EDUCATION_BOARD',
    descriptionBn: 'জিপিএ-৫ সংখ্যা, পাশের হার এবং পরীক্ষাভিত্তিক ফলাফল পরিসংখ্যান।',
    descriptionEn: 'Exam candidate counts, pass percentage, and A+ / GPA-5 totals.',
    allowedSourceFields: ['examId', 'examName', 'totalCandidates', 'passRate', 'gpa5Count'],
    defaultMappings: {
      'Exam Code': 'examId',
      'Exam Title': 'examName',
      'Total Candidates': 'totalCandidates',
      'Pass Rate %': 'passRate',
      'GPA 5 Count': 'gpa5Count',
    },
  },
  {
    type: 'INSTITUTION_PROFILE',
    nameBn: 'শিক্ষা প্রতিষ্ঠান মৌলিক প্রোফাইল ও ইআইআইএন তথ্য',
    nameEn: 'Institution Basic Profile & EIIN Record',
    authority: 'Ministry of Education, Bangladesh',
    authorityCode: 'MINISTRY_OF_EDUCATION',
    descriptionBn: 'প্রতিষ্ঠানের ধরন, শাখা সংখ্যা, মোট শিক্ষার্থী ও শিক্ষক পরিসংখ্যান।',
    descriptionEn: 'Institution EIIN/slug, campus branch count, and total headcount summary.',
    allowedSourceFields: [
      'nameBn',
      'nameEn',
      'slug',
      'institutionType',
      'totalBranches',
      'totalStudents',
      'totalTeachers',
    ],
    defaultMappings: {
      'Institution Name': 'nameBn',
      'EIIN / Code': 'slug',
      'Total Branches': 'totalBranches',
      'Total Students': 'totalStudents',
      'Total Teachers': 'totalTeachers',
    },
  },
];

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const SECTION_HEADER_CLASS =
  'px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2';
export const INPUT_CLASS =
  'w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-none text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2E7D32] focus:ring-1 focus:ring-[#2E7D32]';
export const PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const OUTLINE_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

const DHAKA_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDateTimeDhaka(date: Date = new Date()): string {
  return DHAKA_FMT.format(date);
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    return err.userMessage || err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

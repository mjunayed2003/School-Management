import { convertBanglaDigits } from '../../../core/security/field-encryption/blind-index.js';

export function normalizeHeaderKey(rawHeader: string): string {
  const cleaned = rawHeader
    .trim()
    .toLowerCase()
    .replace(/[\s\-_()/[\]]/g, '');

  return cleaned;
}

export function normalizeBanglaDigitsInString(val: string): string {
  if (!val || typeof val !== 'string') return '';
  return convertBanglaDigits(val.trim());
}

// Canonical header dictionary mapping diverse English and Bangla aliases
const HEADER_MAP: Record<string, string> = {
  // Student fields
  nameen: 'nameEn',
  name: 'nameEn',
  englishname: 'nameEn',
  নামইংরেজি: 'nameEn',
  namebn: 'nameBn',
  banglaname: 'nameBn',
  নামবাংলা: 'nameBn',
  namear: 'nameAr',
  arabicname: 'nameAr',
  নামআরবি: 'nameAr',
  studentcode: 'studentCode',
  studentid: 'studentCode',
  ছাত্রকোড: 'studentCode',
  শিক্ষার্থীকোড: 'studentCode',
  dateofbirth: 'dateOfBirth',
  dob: 'dateOfBirth',
  জন্মতারিখ: 'dateOfBirth',
  gender: 'gender',
  sex: 'gender',
  লিঙ্গ: 'gender',
  birthregno: 'birthRegNo',
  birthregistrationnumber: 'birthRegNo',
  brn: 'birthRegNo',
  জন্মনিবন্ধননম্বর: 'birthRegNo',
  জন্মনিবন্ধন: 'birthRegNo',
  religion: 'religion',
  ধর্ম: 'religion',
  bloodgroup: 'bloodGroup',
  রক্তেরগ্রুপ: 'bloodGroup',
  academicyearid: 'academicYearId',
  academicyear: 'academicYearId',
  শিক্ষাবর্ষ: 'academicYearId',
  levelid: 'levelId',
  classid: 'levelId',
  শ্রেণি: 'levelId',
  শ্রেণী: 'levelId',
  sectionid: 'sectionId',
  section: 'sectionId',
  শাখা: 'sectionId',
  rollnumber: 'rollNumber',
  roll: 'rollNumber',
  রোলনম্বর: 'rollNumber',
  রোল: 'rollNumber',
  guardianphone: 'guardianPhone',
  অভিভাবকেরমোবাইল: 'guardianPhone',
  guardianid: 'guardianId',
  অভিভাবকআইডি: 'guardianId',
  allowduplicate: 'allowDuplicate',
  অনুমতি: 'allowDuplicate',
  নকলঅনুমতি: 'allowDuplicate',

  // Teacher fields
  designation: 'designation',
  পদবী: 'designation',
  পদবি: 'designation',
  subjects: 'subjects',
  subject: 'subjects',
  বিষয়সমূহ: 'subjects',
  বিষয়সমূহ: 'subjects',
  qualification: 'qualification',
  degree: 'qualification',
  শিক্ষাগতযোগ্যতা: 'qualification',
  joiningdate: 'joiningDate',
  যোগদানেরতারিখ: 'joiningDate',
  phone: 'phone',
  phonenumber: 'phone',
  mobile: 'phone',
  মোবাইল: 'phone',
  মোবাইলনম্বর: 'phone',
  email: 'email',
  ইমেইল: 'email',
  ইমেল: 'email',

  // Guardian fields
  relationshiptype: 'relationshipType',
  relationship: 'relationshipType',
  সম্পর্ক: 'relationshipType',
  occupation: 'occupation',
  পেশা: 'occupation',
  nid: 'nid',
  nationalid: 'nid',
  জাতীয়পরিচয়পত্র: 'nid',
  জাতীয়পরিচয়পত্রনম্বর: 'nid',
};

export function resolveHeaderToCanonicalKey(header: string): string {
  const norm = normalizeHeaderKey(header);
  return HEADER_MAP[norm] ?? header.trim();
}

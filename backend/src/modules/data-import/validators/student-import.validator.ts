import type { BloodGroup, Gender, Religion } from '@prisma/client';
import type { CreateStudentDto } from '../../students/dto/student.dto.js';
import { createStudentSchema } from '../../students/dto/student.dto.js';
import type { RowValidationError, RowValidationResult, RowWarning } from '../data-import.types.js';
import { normalizeBanglaDigitsInString, resolveHeaderToCanonicalKey } from './header-normalizer.js';

export function validateStudentImportRow(
  rawRow: Record<string, string>,
  rowNumber: number,
): RowValidationResult<CreateStudentDto> {
  const errors: RowValidationError[] = [];
  const warnings: RowWarning[] = [];

  // 1. Map raw row keys to canonical keys
  const mapped: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawRow)) {
    const canonicalKey = resolveHeaderToCanonicalKey(k);
    mapped[canonicalKey] = (v ?? '').trim();
  }

  // 2. Pre-process values
  const nameEn = mapped['nameEn'] ?? '';
  const nameBn = mapped['nameBn'] ?? '';
  const nameAr = mapped['nameAr'] || undefined;
  const studentCode = mapped['studentCode'] || undefined;

  // Normalize Date of Birth (convert Bangla numerals and handle DD/MM/YYYY vs YYYY-MM-DD)
  let dateOfBirth = normalizeBanglaDigitsInString(mapped['dateOfBirth'] ?? '');
  if (dateOfBirth.includes('/') || dateOfBirth.includes('.')) {
    const parts = dateOfBirth.split(/[./-]/);
    if (parts.length === 3) {
      if (parts[0]!.length === 4) {
        // YYYY-MM-DD
        dateOfBirth = `${parts[0]}-${parts[1]!.padStart(2, '0')}-${parts[2]!.padStart(2, '0')}`;
      } else if (parts[2]!.length === 4) {
        // DD-MM-YYYY
        dateOfBirth = `${parts[2]}-${parts[1]!.padStart(2, '0')}-${parts[0]!.padStart(2, '0')}`;
      }
    }
  }

  // Normalize Gender
  let genderRaw = (mapped['gender'] ?? '').toUpperCase();
  if (genderRaw === 'পুরুষ' || genderRaw === 'M' || genderRaw === 'MALE' || genderRaw === 'BOY') {
    genderRaw = 'MALE';
  } else if (
    genderRaw === 'মহিলা' ||
    genderRaw === 'F' ||
    genderRaw === 'FEMALE' ||
    genderRaw === 'GIRL'
  ) {
    genderRaw = 'FEMALE';
  } else if (genderRaw === 'অন্যান্য' || genderRaw === 'OTHER') {
    genderRaw = 'OTHER';
  }

  // Normalize Birth Registration Number (convert Bangla digits & strip non-digits)
  const rawBrn = mapped['birthRegNo'] ?? '';
  const birthRegNo = normalizeBanglaDigitsInString(rawBrn).replace(/\D/g, '');

  // Normalize Roll Number
  const rollNumber = normalizeBanglaDigitsInString(mapped['rollNumber'] ?? '');

  // Normalize Guardian Phone
  let guardianPhone = mapped['guardianPhone']
    ? normalizeBanglaDigitsInString(mapped['guardianPhone'])
    : undefined;
  if (guardianPhone) {
    guardianPhone = guardianPhone.replace(/\D/g, '');
    if (guardianPhone.startsWith('880')) {
      guardianPhone = '0' + guardianPhone.slice(3);
    }
  }

  // Normalize Religion
  let religion = mapped['religion']?.toUpperCase() || undefined;
  if (religion) {
    if (religion === 'ইসলাম' || religion.includes('ISLAM')) religion = 'ISLAM';
    else if (religion === 'হিন্দু' || religion.includes('HINDU')) religion = 'HINDUISM';
    else if (religion === 'বৌদ্ধ' || religion.includes('BUDDH')) religion = 'BUDDHISM';
    else if (religion === 'খ্রিস্টান' || religion.includes('CHRIST')) religion = 'CHRISTIANITY';
    else religion = 'OTHER';
  }

  // Normalize Blood Group
  let bloodGroup = mapped['bloodGroup']?.toUpperCase().replace(/\s+/g, '_') || undefined;
  if (bloodGroup) {
    bloodGroup = bloodGroup
      .replace('+', '_POSITIVE')
      .replace('-', '_NEGATIVE')
      .replace('POSITIVE', 'POSITIVE')
      .replace('NEGATIVE', 'NEGATIVE');
  }

  // Normalize Allow Duplicate flag
  const allowDuplicateRaw = (mapped['allowDuplicate'] ?? '').toUpperCase();
  const allowDuplicate =
    allowDuplicateRaw === 'TRUE' ||
    allowDuplicateRaw === '1' ||
    allowDuplicateRaw === 'YES' ||
    allowDuplicateRaw === 'হ্যাঁ';

  // Academic structure links
  const academicYearId = mapped['academicYearId'] ?? '';
  const levelId = mapped['levelId'] ?? '';
  const sectionId = mapped['sectionId'] ?? '';
  const guardianId = mapped['guardianId'] || undefined;

  const candidate = {
    nameEn,
    nameBn,
    nameAr,
    studentCode,
    dateOfBirth,
    gender: genderRaw as Gender,
    birthRegNo,
    rollNumber,
    academicYearId,
    levelId,
    sectionId,
    guardianPhone,
    guardianId,
    religion: religion as Religion | undefined,
    bloodGroup: bloodGroup as BloodGroup | undefined,
    allowDuplicate,
  };

  const parsed = createStudentSchema.safeParse(candidate);

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] ? String(issue.path[0]) : 'unknown';
      errors.push({
        rowNumber,
        column: field,
        field,
        message: issue.message,
        rawValue: mapped[field] ?? '',
      });
    }
    return {
      isValid: false,
      errors,
      warnings,
    };
  }

  return {
    isValid: true,
    data: parsed.data,
    errors: [],
    warnings,
  };
}

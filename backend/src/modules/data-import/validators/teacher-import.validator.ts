import type { CreateTeacherDto } from '../../teachers/dto/teacher.dto.js';
import { createTeacherSchema } from '../../teachers/dto/teacher.dto.js';
import type { RowValidationError, RowValidationResult, RowWarning } from '../data-import.types.js';
import { normalizeBanglaDigitsInString, resolveHeaderToCanonicalKey } from './header-normalizer.js';

export function validateTeacherImportRow(
  rawRow: Record<string, string>,
  rowNumber: number,
): RowValidationResult<CreateTeacherDto> {
  const errors: RowValidationError[] = [];
  const warnings: RowWarning[] = [];

  const mapped: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawRow)) {
    const canonicalKey = resolveHeaderToCanonicalKey(k);
    mapped[canonicalKey] = (v ?? '').trim();
  }

  const nameEn = mapped['nameEn'] ?? '';
  const nameBn = mapped['nameBn'] ?? '';
  const designation = mapped['designation'] ?? '';
  const qualification = mapped['qualification'] ?? '';

  // Parse subjects: split by comma, semicolon, or newline
  const subjectsRaw = mapped['subjects'] ?? '';
  const subjects = subjectsRaw
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  // Normalize joining date
  let joiningDate = normalizeBanglaDigitsInString(mapped['joiningDate'] ?? '');
  if (joiningDate.includes('/') || joiningDate.includes('.')) {
    const parts = joiningDate.split(/[./-]/);
    if (parts.length === 3) {
      if (parts[0]!.length === 4) {
        joiningDate = `${parts[0]}-${parts[1]!.padStart(2, '0')}-${parts[2]!.padStart(2, '0')}`;
      } else if (parts[2]!.length === 4) {
        joiningDate = `${parts[2]}-${parts[1]!.padStart(2, '0')}-${parts[0]!.padStart(2, '0')}`;
      }
    }
  }

  // Normalize phone
  let phone = normalizeBanglaDigitsInString(mapped['phone'] ?? '').replace(/\D/g, '');
  if (phone.startsWith('880')) {
    phone = '0' + phone.slice(3);
  }

  const email = mapped['email'] || undefined;

  const candidate = {
    nameEn,
    nameBn,
    designation,
    subjects,
    qualification,
    joiningDate,
    phone,
    email,
  };

  const parsed = createTeacherSchema.safeParse(candidate);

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

import type { GuardianRelationshipType } from '@prisma/client';
import type { CreateGuardianDto } from '../../guardians/dto/guardian.dto.js';
import { createGuardianSchema } from '../../guardians/dto/guardian.dto.js';
import type { RowValidationError, RowValidationResult, RowWarning } from '../data-import.types.js';
import { normalizeBanglaDigitsInString, resolveHeaderToCanonicalKey } from './header-normalizer.js';

export function validateGuardianImportRow(
  rawRow: Record<string, string>,
  rowNumber: number,
): RowValidationResult<CreateGuardianDto> {
  const errors: RowValidationError[] = [];
  const warnings: RowWarning[] = [];

  const mapped: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawRow)) {
    const canonicalKey = resolveHeaderToCanonicalKey(k);
    mapped[canonicalKey] = (v ?? '').trim();
  }

  const nameEn = mapped['nameEn'] ?? '';
  const nameBn = mapped['nameBn'] || undefined;

  // Normalize Relationship Type
  let relationshipTypeRaw = (mapped['relationshipType'] ?? '').toUpperCase().trim();
  if (
    relationshipTypeRaw === 'FATHER' ||
    relationshipTypeRaw === 'বাবা' ||
    relationshipTypeRaw === 'পিতা'
  ) {
    relationshipTypeRaw = 'FATHER';
  } else if (
    relationshipTypeRaw === 'MOTHER' ||
    relationshipTypeRaw === 'মা' ||
    relationshipTypeRaw === 'মাতা'
  ) {
    relationshipTypeRaw = 'MOTHER';
  } else if (relationshipTypeRaw === 'BROTHER' || relationshipTypeRaw === 'ভাই') {
    relationshipTypeRaw = 'BROTHER';
  } else if (relationshipTypeRaw === 'SISTER' || relationshipTypeRaw === 'বোন') {
    relationshipTypeRaw = 'SISTER';
  } else if (
    relationshipTypeRaw === 'UNCLE' ||
    relationshipTypeRaw === 'চাচা' ||
    relationshipTypeRaw === 'মামা'
  ) {
    relationshipTypeRaw = 'UNCLE';
  } else if (
    relationshipTypeRaw === 'AUNT' ||
    relationshipTypeRaw === 'খালা' ||
    relationshipTypeRaw === 'ফুফু'
  ) {
    relationshipTypeRaw = 'AUNT';
  } else if (
    relationshipTypeRaw === 'LEGAL_GUARDIAN' ||
    relationshipTypeRaw === 'আইনগত অভিভাবক' ||
    relationshipTypeRaw === 'অভিভাবক'
  ) {
    relationshipTypeRaw = 'LEGAL_GUARDIAN';
  } else {
    relationshipTypeRaw = 'OTHER';
  }

  // Normalize phone
  let phone = normalizeBanglaDigitsInString(mapped['phone'] ?? '').replace(/\D/g, '');
  if (phone.startsWith('880')) {
    phone = '0' + phone.slice(3);
  }

  const email = mapped['email'] || undefined;
  const occupation = mapped['occupation'] || undefined;

  // Normalize NID
  let nid = mapped['nid']
    ? normalizeBanglaDigitsInString(mapped['nid']).replace(/[\s\-_.]/g, '')
    : undefined;
  if (!nid) nid = undefined;

  const candidate = {
    nameEn,
    nameBn,
    relationshipType: relationshipTypeRaw as GuardianRelationshipType,
    phone,
    email,
    occupation,
    nid,
  };

  const parsed = createGuardianSchema.safeParse(candidate);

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

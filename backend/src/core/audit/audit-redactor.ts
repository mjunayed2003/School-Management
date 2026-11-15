/**
 * Security Rule: Sensitive fields (NID, birth registration, passwords, health data, financial data)
 * must be redacted or masked before being written to persistent audit logs.
 */

const SECRET_PATTERNS = [
  'password',
  'passwordhash',
  'twofactorsecret',
  'two_factor_secret',
  'totpsecret',
  'totp_secret',
  'token',
  'refreshtoken',
  'refresh_token',
  'secret',
  'apikey',
  'api_key',
  'authorization',
  'bidx',
  'blindindex',
  'phonebidx',
  'nidbidx',
  'birthregnobidx',
];

export const CIPHERTEXT_BUNDLE_REGEX =
  /^v[a-zA-Z0-9_-]+:[0-9a-fA-F]{24}:[0-9a-fA-F]{32}:[0-9a-fA-F]+$/;

const NATIONAL_ID_PATTERNS = [
  'nid',
  'nationalid',
  'national_id',
  'birthcertificateno',
  'birth_certificate_no',
  'birthregno',
  'birth_reg_no',
  'birthregistration',
  'birth_registration',
];

const FINANCIAL_PATTERNS = [
  'salary',
  'basicsalary',
  'basic_salary',
  'bankaccountno',
  'bank_account_no',
  'bankaccount',
  'bank_account',
  'cardnumber',
  'card_number',
  'creditcard',
  'credit_card',
  'cvv',
];

const HEALTH_PATTERNS = [
  'health',
  'healthinfo',
  'health_info',
  'medical',
  'medicalrecord',
  'medical_record',
  'allergies',
  'allergy',
  'disability',
  'diagnosis',
];

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[-_]/g, '');
}

/**
 * Mask a phone number to reveal only the prefix and the last 3 digits.
 * E.g., +8801712345678 -> +88017****678
 */
export function maskPhoneNumber(phone: string): string {
  const cleaned = phone.trim();
  if (cleaned.length <= 6) {
    return '[MASKED_PHONE]';
  }
  const prefixLength = cleaned.startsWith('+') ? 6 : 5;
  const prefix = cleaned.slice(0, prefixLength);
  const suffix = cleaned.slice(-3);
  return `${prefix}****${suffix}`;
}

/**
 * Recursively scans and sanitizes sensitive data objects before persistence.
 */
export function redactSensitiveAuditData(
  data: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (data === null || data === undefined) {
    return null;
  }

  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(data)) {
    const normalizedKey = normalizeKey(key);

    if (SECRET_PATTERNS.some((p) => normalizedKey.includes(p))) {
      result[key] = '[REDACTED_SECRET]';
    } else if (typeof value === 'string' && CIPHERTEXT_BUNDLE_REGEX.test(value.trim())) {
      result[key] = '[ENCRYPTED_PII]';
    } else if (NATIONAL_ID_PATTERNS.some((p) => normalizedKey.includes(p))) {
      result[key] = '[REDACTED_NATIONAL_IDENTIFIER]';
    } else if (FINANCIAL_PATTERNS.some((p) => normalizedKey.includes(p))) {
      result[key] = '[REDACTED_FINANCIAL_DATA]';
    } else if (HEALTH_PATTERNS.some((p) => normalizedKey.includes(p))) {
      result[key] = '[REDACTED_HEALTH_DATA]';
    } else if (normalizedKey.includes('phone') && typeof value === 'string') {
      result[key] = maskPhoneNumber(value);
    } else if (Array.isArray(value)) {
      result[key] = value.map((item) =>
        item !== null && typeof item === 'object'
          ? redactSensitiveAuditData(item as Record<string, unknown>)
          : item,
      );
    } else if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
      result[key] = redactSensitiveAuditData(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }

  return result;
}

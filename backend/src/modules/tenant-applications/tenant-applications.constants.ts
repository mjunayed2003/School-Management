export const TENANT_APPLICATION_CONSTANTS = {
  CURRENT_CONSENT_VERSION: 'v2026.1',
  DUPLICATE_WINDOW_HOURS: 24,
  RETENTION_ANONYMIZE_DAYS: 30,
  GENERIC_SUCCESS_MESSAGE:
    'Application received successfully. Our onboarding team will review your application and reach out to you shortly.',
} as const;

export const APPLICATION_AUDIT_ACTIONS = {
  SUBMITTED: 'TENANT_APPLICATION_SUBMITTED',
  STATUS_UPDATED: 'TENANT_APPLICATION_STATUS_UPDATED',
  NOTE_ADDED: 'TENANT_APPLICATION_NOTE_ADDED',
  BULK_SPAM: 'TENANT_APPLICATION_BULK_SPAM',
  BLOCKLIST_ADDED: 'TENANT_APPLICATION_BLOCKLIST_ADDED',
  BLOCKLIST_REMOVED: 'TENANT_APPLICATION_BLOCKLIST_REMOVED',
  ANONYMIZED: 'TENANT_APPLICATION_ANONYMIZED',
} as const;

export const APPLICATION_PERMISSIONS = {
  READ: 'platform.applications.read',
  MANAGE: 'platform.applications.manage',
} as const;

export const VALID_INSTITUTION_TYPES = [
  'kg',
  'school',
  'madrasa',
  'college',
  'polytechnic',
] as const;

export type ValidInstitutionType = (typeof VALID_INSTITUTION_TYPES)[number];

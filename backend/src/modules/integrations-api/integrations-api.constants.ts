export const API_KEY_SCOPES = {
  STUDENTS_READ: 'students:read',
  STUDENTS_WRITE: 'students:write',
  ATTENDANCE_READ: 'attendance:read',
  ATTENDANCE_WRITE: 'attendance:write',
  FEES_READ: 'fees:read',
  FEES_WRITE: 'fees:write',
  EXAMS_READ: 'exams:read',
  EXAMS_WRITE: 'exams:write',
  BRANCHES_READ: 'branches:read',
} as const;

export type ApiKeyScope = (typeof API_KEY_SCOPES)[keyof typeof API_KEY_SCOPES];

export const ALL_API_KEY_SCOPES = Object.values(API_KEY_SCOPES);

export const WEBHOOK_EVENTS = {
  STUDENT_CREATED: 'student.created',
  PAYMENT_RECEIVED: 'payment.received',
  RESULT_PUBLISHED: 'result.published',
  ATTENDANCE_ABSENT: 'attendance.absent',
} as const;

export type WebhookEventType = (typeof WEBHOOK_EVENTS)[keyof typeof WEBHOOK_EVENTS];

export const ALL_WEBHOOK_EVENTS = Object.values(WEBHOOK_EVENTS);

export const INTEGRATION_PERMISSIONS = {
  APIKEY_MANAGE: 'apikey.manage',
  WEBHOOK_MANAGE: 'webhook.manage',
} as const;

export const INTEGRATION_HEADERS = {
  API_KEY: 'x-api-key',
  SIGNATURE: 'x-smartcampus-signature',
  IDEMPOTENCY_KEY: 'idempotency-key',
  DEPRECATION: 'deprecation',
  SUNSET: 'sunset',
  LINK: 'link',
} as const;

export const RESTRICTED_FIELDS = [
  'nid',
  'nidBidx',
  'birthRegNo',
  'birthRegNoBidx',
  'health',
  'medical',
  'counseling',
  'salary',
  'twoFactorSecret',
  'twoFactorTempSecret',
  'passwordHash',
] as const;

export const DEFAULT_API_KEY_RATE_LIMIT_RPM = 60;
export const MAX_API_KEY_RATE_LIMIT_RPM = 600;
export const WEBHOOK_REPLAY_WINDOW_SECONDS = 300; // 5 minutes
export const MAX_WEBHOOK_FAILURES_BEFORE_DISABLE = 10;
export const WEBHOOK_TIMEOUT_MS = 5000; // 5 seconds
export const WEBHOOK_MAX_RESPONSE_BYTES = 64 * 1024; // 64 KB

export const INTEGRATION_AUDIT_ACTIONS = {
  API_KEY_CREATED: 'integrations.apikey.created',
  API_KEY_ROTATED: 'integrations.apikey.rotated',
  API_KEY_REVOKED: 'integrations.apikey.revoked',
  WEBHOOK_CREATED: 'integrations.webhook.created',
  WEBHOOK_UPDATED: 'integrations.webhook.updated',
  WEBHOOK_ROTATED: 'integrations.webhook.rotated',
  WEBHOOK_DISABLED: 'integrations.webhook.auto_disabled',
  WEBHOOK_DELIVERED: 'integrations.webhook.delivered',
  WEBHOOK_FAILED: 'integrations.webhook.failed',
} as const;

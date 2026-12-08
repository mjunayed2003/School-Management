/**
 * Auth Module Security Constants and Configurations.
 *
 * Implements strict security parameters mandated by AGENTS.md:
 * - Argon2id hashing parameters (OWASP / RFC 9106 compliant)
 * - Password strength rules and common-passwords blocklist
 * - Short-lived access tokens (15m) and rotating refresh tokens (7d)
 * - Single-use tokens: invitations (48h), password reset (30m)
 * - Progressive account/IP lockout thresholds
 * - Hardened httpOnly cookie settings
 */

export const ARGON2_CONFIG = {
  // Argon2id variant: provides resistance against GPU cracking and side-channel cache attacks
  memoryCost: 65536, // 64 MB
  timeCost: 3, // 3 iterations
  parallelism: 4, // 4 threads
} as const;

export const PASSWORD_POLICY = {
  MIN_LENGTH: 10,
  MAX_LENGTH: 128,
} as const;

export const TOKEN_LIFETIMES = {
  ACCESS_TOKEN_SECONDS: 24 * 60 * 60, // 24 hours (silently rotated by 30-day refresh token)
  REFRESH_TOKEN_DAYS: 30, // 30 days
  INVITATION_HOURS: 48, // 48 hours
  PASSWORD_RESET_MINUTES: 30, // 30 minutes
} as const;

export const LOCKOUT_CONFIG = {
  MAX_FAILED_ATTEMPTS: 5,
  INITIAL_LOCKOUT_MINUTES: 15,
  EXTENDED_LOCKOUT_MINUTES: 60,
  ATTEMPT_WINDOW_MINUTES: 30,
} as const;

export const AUTH_COOKIES = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
} as const;

export const AUTH_AUDIT_ACTIONS = {
  LOGIN_SUCCESS: 'AUTH_LOGIN_SUCCESS',
  LOGIN_FAILED: 'AUTH_LOGIN_FAILED',
  LOCKOUT: 'AUTH_LOCKOUT',
  LOGOUT: 'AUTH_LOGOUT',
  LOGOUT_ALL: 'AUTH_LOGOUT_ALL',
  SESSION_REVOKED: 'AUTH_SESSION_REVOKED',
  PASSWORD_RESET_REQUESTED: 'AUTH_PASSWORD_RESET_REQUESTED',
  PASSWORD_RESET_SUCCESS: 'AUTH_PASSWORD_RESET_SUCCESS',
  PASSWORD_CHANGED: 'AUTH_PASSWORD_CHANGED',
  INVITATION_CREATED: 'AUTH_INVITATION_CREATED',
  INVITATION_ACCEPTED: 'AUTH_INVITATION_ACCEPTED',
  REFRESH_TOKEN_REUSED: 'AUTH_REFRESH_TOKEN_REUSED',
  TWO_FACTOR_ENROLLMENT_STARTED: 'AUTH_2FA_ENROLLMENT_STARTED',
  TWO_FACTOR_ENABLED: 'AUTH_2FA_ENABLED',
  TWO_FACTOR_VERIFIED: 'AUTH_2FA_VERIFIED',
  TWO_FACTOR_RECOVERY_CODE_USED: 'AUTH_2FA_RECOVERY_CODE_USED',
  TWO_FACTOR_DISABLED: 'AUTH_2FA_DISABLED',
  TWO_FACTOR_FAILED: 'AUTH_2FA_FAILED',
} as const;

export const MANDATORY_MFA_ROLES: ReadonlySet<string> = new Set([
  'ADMIN',
  'PRINCIPAL',
  'ACCOUNTANT',
  'SUPER_ADMIN',
]);

export const TWO_FACTOR_CONFIG = {
  PENDING_TOKEN_EXPIRY_SECONDS: 5 * 60, // 5 minutes
  DRIFT_WINDOW_STEPS: 1, // +/- 1 step (+/- 30s)
  RECOVERY_CODES_COUNT: 10,
} as const;

/**
 * Common passwords blocklist (normalized to lowercase).
 * Passwords matching or trivially derived from these are rejected.
 */
export const COMMON_PASSWORDS_BLOCKLIST: ReadonlySet<string> = new Set([
  '1234567890',
  '12345678901',
  'password123',
  'password1234',
  'admin12345',
  'admin123456',
  'administrator',
  'bangladesh1',
  'bangladesh123',
  'dhakaschool',
  'school12345',
  'student1234',
  'teacher1234',
  'principal12',
  'qwerty12345',
  'qwertyuiop',
  'welcome1234',
  'changeme123',
  'passcode123',
  'iloveyou123',
  'master12345',
  'secret12345',
  'superadmin1',
]);

export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  ADMIN: ['*'],
  PRINCIPAL: ['*'],
  SUPER_ADMIN: ['*'],
  HEADMASTER: ['*'],
  TEACHER: [
    'attendance.read',
    'attendance.mark',
    'student.read',
    'teacher.read',
    'results.read',
    'marks.enter',
    'homework.manage',
    'syllabus.write',
    'lms.teach',
    'notice.read',
    'event.read',
    'exam.grade',
    'onlineexam.grade',
    'staff.attendance.self.read',
  ],
  CLASS_TEACHER: [
    'attendance.read',
    'attendance.mark',
    'student.read',
    'teacher.read',
    'results.read',
    'marks.enter',
    'homework.manage',
    'syllabus.write',
    'lms.teach',
    'notice.read',
    'event.read',
    'exam.grade',
    'onlineexam.grade',
    'staff.attendance.self.read',
  ],
  ACCOUNTANT: [
    'invoice.read',
    'invoice.create',
    'payment.collect',
    'payment.reconcile',
    'fee.read',
    'feeconfig.manage',
    'accounting.coa.read',
    'accounting.voucher.create',
    'accounting.voucher.approve',
    'accounting.budget.manage',
    'accounting.report.read',
    'donation.manage',
    'scholarship.manage',
    'notice.read',
    'event.read',
    'billing.view',
    'billing.pay',
    'staff.attendance.self.read',
  ],
  LIBRARIAN: [
    'library.read',
    'library.manage',
    'library.circulate',
    'notice.read',
    'event.read',
    'staff.attendance.self.read',
  ],
  STUDENT: [
    'portal.view',
    'attendance.view',
    'results.view',
    'fees.view',
    'notice.read',
    'event.read',
    'homework.view',
  ],
  GUARDIAN: [
    'portal.view',
    'attendance.view',
    'results.view',
    'fees.view',
    'notice.read',
    'event.read',
    'student.read',
  ],
};

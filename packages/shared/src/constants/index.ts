export const INSTITUTION_TYPES = ['KG', 'SCHOOL', 'MADRASA', 'COLLEGE', 'POLYTECHNIC'] as const;

export const PLAN_TIERS = ['BASIC', 'STANDARD', 'PREMIUM'] as const;

export const PLATFORM_ROLES = ['SUPER_ADMIN'] as const;

export const TENANT_ROLES = [
  'OWNER',
  'PRINCIPAL',
  'TEACHER',
  'CLASS_TEACHER',
  'ACCOUNTANT',
  'LIBRARIAN',
  'GUARDIAN',
  'STUDENT',
  'DRIVER',
] as const;

export const USER_ROLES = [
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'TEACHER',
  'CLASS_TEACHER',
  'ACCOUNTANT',
  'LIBRARIAN',
  'GUARDIAN',
  'STUDENT',
  'DRIVER',
] as const;

export const ACADEMIC_PERMISSIONS = ['academic.read', 'academic.manage'] as const;

export const GRADING_PERMISSIONS = ['grading.read', 'grading.manage'] as const;

export const FEE_CONFIG_PERMISSIONS = ['feeconfig.read', 'feeconfig.manage'] as const;

export const BRANDING_PERMISSIONS = ['branding.read', 'branding.manage'] as const;

export const SECURITY_PERMISSIONS = ['pii.reveal', 'security.manage'] as const;

export const STUDENT_PERMISSIONS = [
  'student.read',
  'student.create',
  'student.update',
  'student.delete',
] as const;

export const TEACHER_PERMISSIONS = ['teacher.read', 'teacher.manage'] as const;

export const GUARDIAN_PERMISSIONS = ['guardian.read', 'guardian.manage'] as const;

export const IMPORT_PERMISSIONS = ['import.read', 'import.run'] as const;

export const ADMISSION_PERMISSIONS = [
  'admission.read',
  'admission.manage',
  'admission.review',
  'admission.enroll',
] as const;

export const NOTIFICATION_PERMISSIONS = [
  'notification.send',
  'notification.read',
  'wallet.manage',
] as const;

export const ATTENDANCE_PERMISSIONS = [
  'attendance.read',
  'attendance.mark',
  'attendance.override',
  'leave.request',
  'leave.approve',
] as const;

export const FINANCE_PERMISSIONS = [
  'invoice.read',
  'invoice.generate',
  'payment.collect',
  'payment.refund',
  'payment.approve',
  'ledger.read',
  'report.finance',
] as const;

export const EXAM_PERMISSIONS = [
  'exam.manage',
  'marks.enter',
  'marks.review',
  'results.publish',
  'results.amend',
  'results.read',
] as const;

export const POISHA_PER_BDT = 100n;
export const DEFAULT_TIMEZONE = 'Asia/Dhaka';
export const DEFAULT_LOCALE = 'bn-BD';
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const RESERVED_SUBDOMAINS = [
  'admin',
  'administrator',
  'api',
  'app',
  'assets',
  'auth',
  'billing',
  'cdn',
  'dashboard',
  'dev',
  'developer',
  'docs',
  'ftp',
  'graphql',
  'help',
  'imap',
  'mail',
  'metrics',
  'monitor',
  'ns',
  'ns1',
  'ns2',
  'oauth',
  'payment',
  'pop',
  'portal',
  'root',
  'secure',
  'security',
  'smtp',
  'ssl',
  'status',
  'superadmin',
  'support',
  'sysadmin',
  'system',
  'test',
  'vpn',
  'webmail',
  'www',
] as const;

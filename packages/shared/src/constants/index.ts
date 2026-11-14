export const INSTITUTION_TYPES = ['KG', 'SCHOOL', 'MADRASA', 'COLLEGE', 'POLYTECHNIC'] as const;

export const PLAN_TIERS = ['BASIC', 'STANDARD', 'PREMIUM'] as const;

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

export const POISHA_PER_BDT = 100n;
export const DEFAULT_TIMEZONE = 'Asia/Dhaka';
export const DEFAULT_LOCALE = 'bn-BD';
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

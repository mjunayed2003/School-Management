export type RegistrationStatus = 'REGISTERED' | 'DROPPED' | 'WITHDRAWN' | 'COMPLETED';

export type RegistrationType = 'SELF' | 'ADVISOR' | 'ADMIN';

export type RegistrationAuditAction = 'REGISTER' | 'DROP' | 'FORCE_REGISTER' | 'OVERRIDE';

export type RegistrationWindowStatus = 'DRAFT' | 'OPEN' | 'CLOSED';

export interface CourseRegistrationValidationResult {
  isValid: boolean;
  errors: string[];
  totalCredits: number;
}

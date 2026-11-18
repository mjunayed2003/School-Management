import type {
  INSTITUTION_TYPES,
  PLAN_TIERS,
  USER_ROLES,
  LIFECYCLE_PERMISSIONS,
  PROMOTION_ACTIONS,
  SECTION_ASSIGNMENT_RULES,
  UNPAID_DUES_ACTIONS,
  CERTIFICATE_TYPE_CODES,
  CERTIFICATE_STATUSES,
  ID_CARD_HOLDER_TYPES,
  ID_CARD_STATUSES,
  WELFARE_PERMISSIONS,
  DISCIPLINE_SEVERITIES,
  DISCIPLINE_INCIDENT_TYPES,
  HEALTH_UPDATE_STATUSES,
  COUNSELING_SESSION_TYPES,
  WELFARE_MODULE_TYPES,
  WELFARE_ACCESS_ACTIONS,
} from '../constants/index.js';

export type InstitutionType = (typeof INSTITUTION_TYPES)[number];
export type PlanTier = (typeof PLAN_TIERS)[number];
export type UserRole = (typeof USER_ROLES)[number];

export type LifecyclePermission = (typeof LIFECYCLE_PERMISSIONS)[number];
export type PromotionAction = (typeof PROMOTION_ACTIONS)[number];
export type SectionAssignmentRule = (typeof SECTION_ASSIGNMENT_RULES)[number];
export type UnpaidDuesAction = (typeof UNPAID_DUES_ACTIONS)[number];
export type CertificateTypeCode = (typeof CERTIFICATE_TYPE_CODES)[number];
export type CertificateStatus = (typeof CERTIFICATE_STATUSES)[number];
export type IdCardHolderType = (typeof ID_CARD_HOLDER_TYPES)[number];
export type IdCardStatus = (typeof ID_CARD_STATUSES)[number];

export type WelfarePermission = (typeof WELFARE_PERMISSIONS)[number];
export type DisciplineSeverity = (typeof DISCIPLINE_SEVERITIES)[number];
export type DisciplineIncidentType = (typeof DISCIPLINE_INCIDENT_TYPES)[number];
export type HealthUpdateRequestStatus = (typeof HEALTH_UPDATE_STATUSES)[number];
export type CounselingSessionType = (typeof COUNSELING_SESSION_TYPES)[number];
export type WelfareModuleType = (typeof WELFARE_MODULE_TYPES)[number];
export type WelfareAccessAction = (typeof WELFARE_ACCESS_ACTIONS)[number];

export interface TenantContext {
  readonly tenantId: string;
  readonly institutionType: InstitutionType;
  readonly planTier: PlanTier;
}

export interface PaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
}

export interface PaginatedResult<T> {
  readonly data: readonly T[];
  readonly meta: PaginationMeta;
}

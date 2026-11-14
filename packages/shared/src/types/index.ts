import type { INSTITUTION_TYPES, PLAN_TIERS, USER_ROLES } from '../constants/index.js';

export type InstitutionType = (typeof INSTITUTION_TYPES)[number];
export type PlanTier = (typeof PLAN_TIERS)[number];
export type UserRole = (typeof USER_ROLES)[number];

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

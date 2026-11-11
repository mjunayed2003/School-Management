import { ClsService, ClsServiceManager } from 'nestjs-cls';

export interface TenantContext {
  schoolId: string | null;
  branchId?: string | null;
  userId?: string | null;
  role?: string | null;
  isSuperAdmin?: boolean;
  tenantSlug?: string | null;
}

export const TENANT_CONTEXT_KEYS = {
  SCHOOL_ID: 'schoolId',
  BRANCH_ID: 'branchId',
  USER_ID: 'userId',
  ROLE: 'role',
  IS_SUPER_ADMIN: 'isSuperAdmin',
  TENANT_SLUG: 'tenantSlug',
} as const;

export function getCurrentTenant(cls?: ClsService): TenantContext {
  const service = cls ?? ClsServiceManager.getClsService();
  if (!service || !service.isActive()) {
    return {
      schoolId: null,
      branchId: null,
      userId: null,
      role: null,
      isSuperAdmin: false,
      tenantSlug: null,
    };
  }

  return {
    schoolId: (service.get<string>(TENANT_CONTEXT_KEYS.SCHOOL_ID) as string) ?? null,
    branchId: service.get<string>(TENANT_CONTEXT_KEYS.BRANCH_ID),
    userId: service.get<string>(TENANT_CONTEXT_KEYS.USER_ID),
    role: service.get<string>(TENANT_CONTEXT_KEYS.ROLE),
    isSuperAdmin: Boolean(service.get<boolean>(TENANT_CONTEXT_KEYS.IS_SUPER_ADMIN)),
    tenantSlug: service.get<string>(TENANT_CONTEXT_KEYS.TENANT_SLUG),
  };
}


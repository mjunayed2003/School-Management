export interface AuthenticatedPrincipal {
  userId: string;
  tenantId: string;
  role: string;
  email?: string;
}

export interface TenantContextState {
  tenantId: string;
  userId?: string;
  requestId?: string;
  isPlatform?: boolean;
}

export interface TenantPublicBranding {
  id: string;
  name: string;
  slug: string;
  type: string;
  status: string;
}

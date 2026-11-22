export interface AuthenticatedPrincipal {
  userId: string;
  tenantId: string;
  role: string;
  email?: string | undefined;
  sub?: string | undefined;
  id?: string | undefined;
  userType?: string | undefined;
  sessionId?: string | undefined;
  mfaVerified?: boolean | undefined;
  isImpersonating?: boolean | undefined;
  impersonatedBy?: string | undefined;
  impersonationReason?: string | undefined;
  impersonationSessionId?: string | undefined;
  isReadOnly?: boolean | undefined;
  permissions?: string[] | undefined;
  // Multi-branch context
  activeBranchId?: string | undefined;
  allowedBranchIds?: string[] | undefined;
  isOrgWide?: boolean | undefined;
}

export interface TenantContextState {
  tenantId: string;
  userId?: string | undefined;
  requestId?: string | undefined;
  branchIds?: string[] | undefined;
  activeBranchId?: string | undefined;
  isOrgWide?: boolean | undefined;
  isPlatform?: boolean | undefined;
}

export interface TenantPublicBranding {
  id: string;
  name: string;
  slug: string;
  type: string;
  status: string;
}

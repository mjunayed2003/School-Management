/**
 * Public API of the Auth Module.
 *
 * In accordance with AGENTS.md modular architecture:
 * External modules must NEVER import Auth repositories or Prisma tables directly.
 * All cross-module interactions must proceed via this Public API service.
 */

export interface PublicAuthPrincipal {
  userId: string;
  tenantId: string;
  userType: string;
  sessionId: string;
}

export interface SessionInfo {
  id: string;
  deviceInfo: string | null;
  ipAddress: string | null;
  createdAt: Date;
  lastUsedAt: Date | null;
  isCurrent: boolean;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

export interface LoginResult {
  tokens?: AuthTokens;
  requireTwoFactor?: boolean;
  twoFactorToken?: string;
  requireTwoFactorEnrollment?: boolean;
  setupToken?: string;
  user: {
    id: string;
    email: string | null;
    fullName: string;
    name?: string;
    status: string;
    twoFactorEnabled: boolean;
    role?: string;
    tenantId?: string;
    permissions?: string[];
    activeBranchId?: string;
    branches?: unknown[];
  };
}

export abstract class AuthPublicService {
  abstract validateActiveSession(
    tenantId: string,
    userId: string,
    sessionId: string,
  ): Promise<boolean>;

  abstract getUserPrincipal(tenantId: string, userId: string): Promise<PublicAuthPrincipal | null>;
}

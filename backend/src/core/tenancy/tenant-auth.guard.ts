import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantDbService, UUID_REGEX } from '../database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from './tenant-context.interface.js';

interface AuthenticatedRequest extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class TenantAuthGuard implements CanActivate {
  constructor(
    @Optional()
    @Inject(TenantDbService)
    private readonly tenantDb?: TenantDbService,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();

    // 1. Tenant comes strictly from verified authenticated principal token
    const principal = req.user;
    if (!principal || !principal.tenantId || !UUID_REGEX.test(principal.tenantId)) {
      throw new UnauthorizedException('Authentication required with a valid tenant principal');
    }

    // Super admin token cannot call tenant routes without active impersonation
    if (
      (principal.userType === 'super_admin' || principal.role === 'SUPER_ADMIN') &&
      !principal.isImpersonating
    ) {
      throw new ForbiddenException(
        'Super admin tokens cannot access tenant routes directly without active impersonation',
      );
    }

    const tokenTenantId = principal.tenantId;

    // 2. Reject any attempt to spoof or override tenant_id via body, query, or headers.
    // Robustly extract and flatten values to prevent array smuggling (duplicate headers or query params).
    const candidateSupplied: unknown[] = [];

    // Body
    if (req.body && typeof req.body === 'object') {
      const b = req.body as Record<string, unknown>;
      candidateSupplied.push(b['tenant_id'], b['tenantId'], b['tenant-id']);
    }

    // Query
    if (req.query && typeof req.query === 'object') {
      const q = req.query as Record<string, unknown>;
      candidateSupplied.push(q['tenant_id'], q['tenantId'], q['tenant-id']);
    }

    // Headers
    const headerKeys = ['x-tenant-id', 'x-tenant_id', 'tenant-id', 'tenant_id'];
    for (const hk of headerKeys) {
      const headerVal = req.headers[hk];
      if (headerVal !== undefined) {
        candidateSupplied.push(headerVal);
      }
    }

    const flattenedStrings: string[] = [];
    const extractStrings = (item: unknown): void => {
      if (typeof item === 'string') {
        const trimmed = item.trim();
        if (trimmed !== '') {
          flattenedStrings.push(trimmed);
        }
      } else if (Array.isArray(item)) {
        for (const sub of item) {
          extractStrings(sub);
        }
      }
    };
    extractStrings(candidateSupplied);

    for (const supplied of flattenedStrings) {
      if (supplied.toLowerCase() !== tokenTenantId.toLowerCase()) {
        throw new ForbiddenException(
          `Security violation: Client attempted to access or override tenant context '${supplied}'. ` +
            'Tenant context is strictly derived from the verified authentication token.',
        );
      }
    }

    // 3. Impersonation Guardrails
    if (principal.isImpersonating) {
      // 3a. Enforce read-only constraint on mutating HTTP methods
      if (principal.isReadOnly) {
        const method = (req.method ?? 'GET').toUpperCase();
        if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
          throw new ForbiddenException(
            'Impersonation session is in read-only mode. Mutations are prohibited.',
          );
        }
      }

      // 3b. Real-time revocation and expiry verification against platform database
      const sessionId = principal.impersonationSessionId;
      if (this.tenantDb && sessionId) {
        return this.verifyRevocationStatus(sessionId);
      }
    }

    return true;
  }

  private async verifyRevocationStatus(sessionId: string): Promise<boolean> {
    const isRevokedOrExpired = await this.tenantDb!.runPlatform(
      { reason: 'Check impersonation session revocation status', actorId: 'tenant_auth_guard' },
      async (tx) => {
        const session = await tx.impersonationSession.findUnique({
          where: { id: sessionId },
          select: { isRevoked: true, expiresAt: true },
        });
        if (!session) return true;
        return session.isRevoked || session.expiresAt <= new Date();
      },
    );

    if (isRevokedOrExpired) {
      throw new UnauthorizedException('Impersonation session has been revoked or expired');
    }

    return true;
  }
}

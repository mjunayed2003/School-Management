import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { UUID_REGEX } from '../database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from './tenant-context.interface.js';

interface AuthenticatedRequest extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class TenantAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();

    // 1. Tenant comes strictly from verified authenticated principal token
    const principal = req.user;
    if (!principal || !principal.tenantId || !UUID_REGEX.test(principal.tenantId)) {
      throw new UnauthorizedException('Authentication required with a valid tenant principal');
    }

    const tokenTenantId = principal.tenantId;

    // 2. Reject any attempt to spoof or override tenant_id via body, query, or headers
    const candidateBody = req.body as Record<string, unknown> | undefined;
    const clientProvidedBodyTenant = candidateBody?.['tenant_id'] ?? candidateBody?.['tenantId'];
    const clientProvidedQueryTenant = req.query?.['tenant_id'] ?? req.query?.['tenantId'];
    const clientProvidedHeaderTenant = req.headers['x-tenant-id'];

    const clientSuppliedTenants = [
      clientProvidedBodyTenant,
      clientProvidedQueryTenant,
      clientProvidedHeaderTenant,
    ].filter((val): val is string => typeof val === 'string' && val.trim() !== '');

    for (const supplied of clientSuppliedTenants) {
      if (supplied !== tokenTenantId) {
        throw new ForbiddenException(
          `Security violation: Client attempted to access or override tenant context '${supplied}'. ` +
            'Tenant context is strictly derived from the verified authentication token.',
        );
      }
    }

    return true;
  }
}

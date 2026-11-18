import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

export type CertificatePermissionAction =
  'certificate.request' | 'certificate.approve' | 'certificate.issue' | 'certificate.revoke';

export const CERTIFICATE_PERMISSION_KEY = 'certificate_permission_action';
export const RequireCertificatePermission = (action: CertificatePermissionAction) =>
  SetMetadata(CERTIFICATE_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'ADMIN']);
const APPROVER_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'ADMIN', 'HEADMASTER']);
const ISSUER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'ACCOUNTANT',
  'STAFF',
]);
const REQUESTER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'TEACHER',
  'STAFF',
  'GUARDIAN',
  'STUDENT',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class CertificatePermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<CertificatePermissionAction>(
      CERTIFICATE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no specific action specified, default to request check
    const action: CertificatePermissionAction = requiredAction || 'certificate.request';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    // Administrative roles have full permissions
    if (ADMIN_ROLES.has(role)) {
      return true;
    }

    switch (action) {
      case 'certificate.request':
        if (REQUESTER_ROLES.has(role)) return true;
        break;
      case 'certificate.approve':
        if (APPROVER_ROLES.has(role)) return true;
        break;
      case 'certificate.issue':
        if (ISSUER_ROLES.has(role)) return true;
        break;
      case 'certificate.revoke':
        if (APPROVER_ROLES.has(role)) return true;
        break;
      default:
        break;
    }

    throw new ForbiddenException(`Missing required permission: ${action}`);
  }
}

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

export const COMPLAINT_PERMISSION_KEY = 'COMPLAINT_PERMISSION';
export const RequireComplaintPermission = (permission: 'complaint.submit' | 'complaint.manage') =>
  SetMetadata(COMPLAINT_PERMISSION_KEY, permission);

const MANAGE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'DISCIPLINE_COMMITTEE',
]);

@Injectable()
export class ComplaintsPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(COMPLAINT_PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermission) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request & { user?: AuthenticatedPrincipal }>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    switch (requiredPermission) {
      case 'complaint.manage': {
        if (!MANAGE_ROLES.has(role)) {
          throw new ForbiddenException('Access denied: You lack permission to manage complaints');
        }
        return true;
      }

      case 'complaint.submit': {
        return true; // Any authenticated user can submit
      }

      default:
        return false;
    }
  }
}

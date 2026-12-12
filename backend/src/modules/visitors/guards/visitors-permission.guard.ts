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

export const VISITOR_PERMISSION_KEY = 'VISITOR_PERMISSION';
export const RequireVisitorPermission = (
  permission: 'visitor.manage' | 'visitor.log' | 'visitor.register',
) => SetMetadata(VISITOR_PERMISSION_KEY, permission);

const MANAGE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'STAFF',
  'TEACHER',
  'GUARDIAN',
]);

const LOG_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'STAFF',
  'SECURITY',
  'GATE_OFFICER',
]);

@Injectable()
export class VisitorsPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(VISITOR_PERMISSION_KEY, [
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
      case 'visitor.manage': {
        if (!MANAGE_ROLES.has(role)) {
          throw new ForbiddenException('Access denied: You lack permission to manage visitors');
        }
        return true;
      }

      case 'visitor.log': {
        if (!LOG_ROLES.has(role)) {
          throw new ForbiddenException(
            'Access denied: You lack permission to log visitor check-in/out',
          );
        }
        return true;
      }

      case 'visitor.register': {
        if (!MANAGE_ROLES.has(role) && !LOG_ROLES.has(role)) {
          throw new ForbiddenException('Access denied: You lack permission to register visitors');
        }
        return true;
      }

      default:
        return false;
    }
  }
}

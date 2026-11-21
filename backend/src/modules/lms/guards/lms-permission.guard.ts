import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

export const LMS_PERMISSION_KEY = 'lms_permission';

export type LmsPermission = 'lms.read' | 'lms.manage' | 'lms.teach';

export const RequireLmsPermission = (permission: LmsPermission) =>
  SetMetadata(LMS_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class LmsPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<LmsPermission>(
      LMS_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // Platform Super Admin / Tenant Admin has all permissions
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') {
      return true;
    }

    // Check explicit permissions array from token
    if (user.permissions?.includes(requiredPermission) || user.permissions?.includes('lms.manage')) {
      return true;
    }

    switch (requiredPermission) {
      case 'lms.read':
        return [
          'PRINCIPAL',
          'HEADMASTER',
          'TEACHER',
          'STUDENT',
          'GUARDIAN',
          'ACCOUNTANT',
        ].includes(user.role);

      case 'lms.teach':
        return ['PRINCIPAL', 'HEADMASTER', 'TEACHER'].includes(user.role);

      case 'lms.manage':
        return ['PRINCIPAL', 'HEADMASTER'].includes(user.role);

      default:
        return false;
    }
  }
}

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

export const HR_PERMISSION_KEY = 'hr_permission';
export const RequireHrPermission = (permission: string) =>
  SetMetadata(HR_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class HrPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(HR_PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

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

    // Role-based permissions
    switch (requiredPermission) {
      case 'hr.read':
        return ['PRINCIPAL', 'HEADMASTER', 'HR_MANAGER', 'TEACHER', 'STAFF', 'ACCOUNTANT'].includes(
          user.role,
        );

      case 'hr.manage':
        return ['PRINCIPAL', 'HEADMASTER', 'HR_MANAGER'].includes(user.role);

      case 'hr.documents.read':
        return ['PRINCIPAL', 'HEADMASTER', 'HR_MANAGER', 'TEACHER', 'STAFF'].includes(user.role);

      case 'leave.request':
        return ['PRINCIPAL', 'HEADMASTER', 'HR_MANAGER', 'TEACHER', 'STAFF', 'ACCOUNTANT'].includes(
          user.role,
        );

      case 'leave.approve':
        return ['PRINCIPAL', 'HEADMASTER', 'HR_MANAGER', 'ADMIN'].includes(user.role);

      case 'performance.read':
        return ['PRINCIPAL', 'HEADMASTER', 'HR_MANAGER', 'TEACHER', 'STAFF'].includes(user.role);

      case 'performance.manage':
        return ['PRINCIPAL', 'HEADMASTER', 'HR_MANAGER'].includes(user.role);

      default:
        throw new ForbiddenException(
          `Access denied for required permission: ${requiredPermission}`,
        );
    }
  }
}

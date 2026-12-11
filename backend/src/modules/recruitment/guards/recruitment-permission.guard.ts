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

export const RECRUITMENT_PERMISSION_KEY = 'recruitment_permission';
export const RequireRecruitmentPermission = (permission: string) =>
  SetMetadata(RECRUITMENT_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class RecruitmentPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(
      RECRUITMENT_PERMISSION_KEY,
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

    // Super Admin / Tenant Admin has all permissions
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') {
      return true;
    }

    switch (requiredPermission) {
      case 'recruitment.read':
        return ['PRINCIPAL', 'HEADMASTER', 'HR_MANAGER', 'TEACHER', 'STAFF'].includes(user.role);

      case 'recruitment.manage':
        return ['PRINCIPAL', 'HEADMASTER', 'HR_MANAGER'].includes(user.role);

      default:
        throw new ForbiddenException(`Access denied for permission: ${requiredPermission}`);
    }
  }
}

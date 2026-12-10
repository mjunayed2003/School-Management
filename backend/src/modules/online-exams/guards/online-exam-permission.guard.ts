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

export const ONLINE_EXAM_PERMISSION_KEY = 'online_exam_permission';

export type OnlineExamPermission =
  'question.manage' | 'onlineexam.manage' | 'onlineexam.take' | 'onlineexam.grade';

export const RequireOnlineExamPermission = (permission: OnlineExamPermission) =>
  SetMetadata(ONLINE_EXAM_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class OnlineExamPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<OnlineExamPermission>(
      ONLINE_EXAM_PERMISSION_KEY,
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

    // Platform Super Admin / Tenant Admin / Owner has all permissions
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || user.role === 'OWNER') {
      return true;
    }

    // Check explicit permissions array from JWT
    if (
      user.permissions?.includes(requiredPermission) ||
      user.permissions?.includes('onlineexam.manage')
    ) {
      return true;
    }

    switch (requiredPermission) {
      case 'question.manage':
        return ['PRINCIPAL', 'HEADMASTER', 'TEACHER'].includes(user.role);

      case 'onlineexam.manage':
        return ['PRINCIPAL', 'HEADMASTER'].includes(user.role);

      case 'onlineexam.grade':
        return ['PRINCIPAL', 'HEADMASTER', 'TEACHER'].includes(user.role);

      case 'onlineexam.take':
        return ['STUDENT'].includes(user.role);

      default:
        return false;
    }
  }
}

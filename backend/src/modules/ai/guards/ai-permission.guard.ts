import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { AiPermission } from '../ai.constants.js';

export const AI_PERMISSION_KEY = 'ai_permission';
export const RequireAiPermission = (permission: AiPermission) =>
  SetMetadata(AI_PERMISSION_KEY, permission);

@Injectable()
export class AiPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<AiPermission | undefined>(
      AI_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user: AuthenticatedPrincipal | undefined = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // Platform Super Admin and Tenant Admin have full access
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') {
      return true;
    }

    // Check explicit permissions array from JWT
    if (user.permissions?.includes(requiredPermission)) {
      return true;
    }

    // Role-based fallbacks for educational workflows
    switch (requiredPermission) {
      case 'ai.use':
        // Teachers, Principals, Headmasters can generate AI drafts
        return ['PRINCIPAL', 'HEADMASTER', 'TEACHER'].includes(user.role);

      case 'ai.review':
        // Teachers, Principals, Headmasters can review and approve AI drafts
        return ['PRINCIPAL', 'HEADMASTER', 'TEACHER'].includes(user.role);

      case 'ai.admin':
        // Only Institutional leaders and Admins can configure AI limits and tenant flags
        return ['PRINCIPAL', 'HEADMASTER'].includes(user.role);

      case 'insights.read':
        // Student risk indicator & insights: restricted to institutional leaders and teachers
        // Students and guardians are strictly forbidden from viewing risk indicators!
        return ['PRINCIPAL', 'HEADMASTER', 'TEACHER', 'COUNSELOR'].includes(user.role);

      default:
        return false;
    }
  }
}

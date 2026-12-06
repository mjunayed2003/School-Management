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

export const CMS_PERMISSION_KEY = 'cms_permission';
export const RequireCmsPermission = (permission: string) =>
  SetMetadata(CMS_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal & { permissions?: string[] };
}

@Injectable()
export class CmsPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(CMS_PERMISSION_KEY, [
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

    const role = (user.role ?? '').toUpperCase();

    // Platform Super Admin / Tenant Admin / Principal / Owner has all permissions
    if (
      role === 'SUPER_ADMIN' ||
      role === 'OWNER' ||
      role === 'ADMIN' ||
      role === 'PRINCIPAL' ||
      role === 'HEADMASTER'
    ) {
      return true;
    }

    // Check specific permission claim in user permissions array if available
    const permissions: string[] = user.permissions ?? [];
    if (permissions.includes(requiredPermission)) {
      return true;
    }

    // Role-based defaults
    if (
      role === 'STAFF' &&
      (requiredPermission === 'cms.read' || requiredPermission === 'cms.edit')
    ) {
      return true;
    }

    if (role === 'TEACHER' && requiredPermission === 'cms.read') {
      return true;
    }

    throw new ForbiddenException(
      `Access denied: Missing required permission '${requiredPermission}'`,
    );
  }
}

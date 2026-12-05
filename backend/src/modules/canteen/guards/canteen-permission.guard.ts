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

export const CANTEEN_PERMISSION_KEY = 'canteen_permission';
export const RequireCanteenPermission = (permission: string) =>
  SetMetadata(CANTEEN_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal & { permissions?: string[] };
}

@Injectable()
export class CanteenPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(CANTEEN_PERMISSION_KEY, [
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

    if (
      user.role === 'SUPER_ADMIN' ||
      user.role === 'ADMIN' ||
      user.role === 'PRINCIPAL' ||
      user.role === 'HEADMASTER'
    ) {
      return true;
    }

    if (user.role === 'GUARDIAN') {
      if (requiredPermission === 'wallet.topup' || requiredPermission === 'wallet.limits') {
        return true;
      }
    }

    if (user.role === 'STAFF' || user.role === 'TEACHER') {
      if (user.permissions?.includes(requiredPermission)) {
        return true;
      }
    }

    const userPermissions = user.permissions ?? [];
    if (userPermissions.includes(requiredPermission)) {
      return true;
    }

    throw new ForbiddenException(
      `Access denied: Missing required permission ${requiredPermission}`,
    );
  }
}

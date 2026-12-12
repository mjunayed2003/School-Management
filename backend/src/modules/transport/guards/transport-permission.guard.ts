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

export const TRANSPORT_PERMISSION_KEY = 'transport_permission';
export const RequireTransportPermission = (permission: string) =>
  SetMetadata(TRANSPORT_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class TransportPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(TRANSPORT_PERMISSION_KEY, [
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

    // Platform Super Admin / Tenant Owner / Admin has all permissions
    if (
      user.role === 'SUPER_ADMIN' ||
      user.role === 'OWNER' ||
      user.role === 'ADMIN' ||
      user.role === 'PRINCIPAL' ||
      user.role === 'HEADMASTER'
    ) {
      return true;
    }

    // Role-based defaults
    if (user.role === 'DRIVER') {
      if (requiredPermission === 'transport.trip' || requiredPermission === 'transport.read') {
        return true;
      }
    }

    if (user.role === 'GUARDIAN') {
      if (
        requiredPermission === 'transport.track.child' ||
        requiredPermission === 'transport.read'
      ) {
        return true;
      }
    }

    // Check permissions array if assigned to staff/user
    const userPermissions = user.permissions ?? [];
    if (userPermissions.includes('*') || userPermissions.includes(requiredPermission)) {
      return true;
    }

    throw new ForbiddenException(
      `Access denied: Missing required permission ${requiredPermission}`,
    );
  }
}

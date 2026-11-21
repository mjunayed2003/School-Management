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

export const ASSET_PERMISSION_KEY = 'asset_permission';
export const RequireAssetPermission = (permission: string) =>
  SetMetadata(ASSET_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class AssetsPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(ASSET_PERMISSION_KEY, [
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

    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') {
      return true;
    }

    switch (requiredPermission) {
      case 'asset.read':
        return ['PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT', 'TEACHER', 'STAFF'].includes(user.role);

      case 'asset.manage':
        return ['PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT'].includes(user.role);

      case 'asset.dispose':
        return ['PRINCIPAL', 'HEADMASTER'].includes(user.role);

      case 'maintenance.request':
        return ['TEACHER', 'STAFF', 'PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT'].includes(user.role);

      case 'maintenance.manage':
        return ['PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT', 'STAFF'].includes(user.role);

      case 'booking.request':
        return ['TEACHER', 'STAFF', 'PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT'].includes(user.role);

      case 'booking.approve':
        return ['PRINCIPAL', 'HEADMASTER'].includes(user.role);

      default:
        throw new ForbiddenException(`Access denied for permission: ${requiredPermission}`);
    }
  }
}

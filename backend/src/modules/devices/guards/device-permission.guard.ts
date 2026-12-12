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

export type DevicePermissionAction = 'device.manage' | 'device.read' | 'device.events.review';

export const DEVICE_PERMISSION_KEY = 'device_permission_action';
export const RequireDevicePermission = (action: DevicePermissionAction) =>
  SetMetadata(DEVICE_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'ADMIN', 'HEADMASTER']);
const MANAGER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'VICE_PRINCIPAL',
  'STAFF',
  'ACADEMIC_COORDINATOR',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class DevicePermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<DevicePermissionAction>(
      DEVICE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: DevicePermissionAction = requiredAction || 'device.read';
    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = principal.role;
    const perms = new Set(principal.permissions ?? []);
    const hasWildcard = role === 'SUPER_ADMIN' || perms.has('*');
    const hasManagePerm = hasWildcard || perms.has('device.manage') || perms.has('devices.manage');
    const hasReviewPerm = hasManagePerm || perms.has('device.events.review');
    const hasReadPerm = hasReviewPerm || perms.has('device.read') || perms.has('devices.read');

    switch (action) {
      case 'device.manage':
        if (!ADMIN_ROLES.has(role) && !hasManagePerm) {
          throw new ForbiddenException(
            `Role ${role} is not authorized for device management (${action})`,
          );
        }
        return true;

      case 'device.events.review':
        if (!MANAGER_ROLES.has(role) && !hasReviewPerm) {
          throw new ForbiddenException(
            `Role ${role} is not authorized to review device anomalies (${action})`,
          );
        }
        return true;

      case 'device.read':
      default:
        if (!MANAGER_ROLES.has(role) && !hasReadPerm) {
          throw new ForbiddenException(
            `Role ${role} is not authorized to access device configuration (${action})`,
          );
        }
        return true;
    }
  }
}

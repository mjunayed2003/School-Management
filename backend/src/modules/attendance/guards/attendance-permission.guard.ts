import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

export type RequiredAttendancePermission =
  'read' | 'mark' | 'override' | 'leave.request' | 'leave.approve';

export const ATTENDANCE_PERMISSION_KEY = 'attendance_permission';
export const RequireAttendancePermission = (permission: RequiredAttendancePermission) =>
  SetMetadata(ATTENDANCE_PERMISSION_KEY, permission);

interface RequestWithUser extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class AttendancePermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<RequiredAttendancePermission>(
      ATTENDANCE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const principal = request.user;

    if (!principal) {
      throw new ForbiddenException('Unauthenticated request');
    }

    const role = (principal.role ?? '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'OWNER' || role === 'ADMIN' || role === 'PRINCIPAL') {
      return true;
    }

    const permissionCode = this.mapToPermissionCode(required);

    const hasPermission = await this.tenantDb.run(principal.tenantId, async (tx) => {
      const count = await tx.userRole.count({
        where: {
          tenantId: principal.tenantId,
          userId: principal.userId,
          role: {
            rolePermissions: {
              some: {
                permission: { code: permissionCode },
              },
            },
          },
        },
      });
      return count > 0;
    });

    if (!hasPermission) {
      throw new ForbiddenException(
        `Insufficient permissions: explicit permission '${permissionCode}' is required`,
      );
    }

    return true;
  }

  private mapToPermissionCode(required: RequiredAttendancePermission): string {
    switch (required) {
      case 'read':
        return 'attendance.read';
      case 'mark':
        return 'attendance.mark';
      case 'override':
        return 'attendance.override';
      case 'leave.request':
        return 'leave.request';
      case 'leave.approve':
        return 'leave.approve';
      default:
        return 'attendance.read';
    }
  }
}

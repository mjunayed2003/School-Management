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
  | 'read'
  | 'mark'
  | 'override'
  | 'leave.request'
  | 'leave.approve'
  | 'staff.mark'
  | 'staff.read'
  | 'staff.self.read'
  | 'student.calendar.read';

const PRINCIPAL_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'ADMIN', 'PRINCIPAL', 'HEADMASTER']);
const STAFF_SELF_ATTENDANCE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'ADMIN',
  'PRINCIPAL',
  'HEADMASTER',
  'TEACHER',
  'CLASS_TEACHER',
  'ACCOUNTANT',
  'LIBRARIAN',
  'STAFF',
]);
const STUDENT_CALENDAR_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'ADMIN',
  'PRINCIPAL',
  'HEADMASTER',
  'TEACHER',
  'CLASS_TEACHER',
  'STUDENT',
  'GUARDIAN',
]);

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

    // Strictly Principal-only manual staff attendance management
    if (required === 'staff.mark' || required === 'staff.read') {
      if (PRINCIPAL_ROLES.has(role)) {
        return true;
      }
      throw new ForbiddenException(
        'Only the Principal can manually take or manage staff attendance',
      );
    }

    // Staff self-service read of own attendance history (Teacher, Accountant, Librarian, etc.)
    if (required === 'staff.self.read') {
      if (STAFF_SELF_ATTENDANCE_ROLES.has(role)) {
        return true;
      }
      throw new ForbiddenException('Only institutional staff accounts can view staff attendance');
    }

    // Student calendar read (object-level scoping enforced inside StudentAttendanceService)
    if (required === 'student.calendar.read') {
      if (STUDENT_CALENDAR_ROLES.has(role)) {
        return true;
      }
      throw new ForbiddenException('Insufficient permissions to view student attendance calendar');
    }

    if (PRINCIPAL_ROLES.has(role)) {
      return true;
    }

    const permissionCode = this.mapToPermissionCode(required);

    // Built-in TEACHER / CLASS_TEACHER baseline for daily/subject attendance & own leave requests.
    // Section-level and subject-level scoping is strictly enforced in StudentAttendanceService.
    if (
      (role === 'TEACHER' || role === 'CLASS_TEACHER') &&
      (required === 'read' || required === 'mark' || required === 'leave.request')
    ) {
      return true;
    }

    // Verified signed JWT permissions (populated from DB rolePermissions or DEFAULT_ROLE_PERMISSIONS)
    if (Array.isArray(principal.permissions) && principal.permissions.includes(permissionCode)) {
      return true;
    }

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
      case 'staff.mark':
        return 'staff.attendance.manage';
      case 'staff.read':
        return 'staff.attendance.read';
      case 'staff.self.read':
        return 'staff.attendance.self.read';
      case 'student.calendar.read':
        return 'attendance.view';
      default:
        return 'attendance.read';
    }
  }
}

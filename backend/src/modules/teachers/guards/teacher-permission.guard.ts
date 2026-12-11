import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

export type TeacherPermissionLevel = 'read' | 'manage';

export const TEACHER_PERMISSION_KEY = 'teacher_permission_level';
export const RequireTeacherPermission = (level: TeacherPermissionLevel) =>
  SetMetadata(TEACHER_PERMISSION_KEY, level);

const MANAGE_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'HEADMASTER', 'ADMIN']);
const READ_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'TEACHER',
  'CLASS_TEACHER',
  'ACCOUNTANT',
  'LIBRARIAN',
  'STUDENT',
  'GUARDIAN',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class TeacherPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Optional()
    @Inject(TenantDbService)
    private readonly tenantDb?: TenantDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredLevel = this.reflector.getAllAndOverride<TeacherPermissionLevel>(
      TEACHER_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const level: TeacherPermissionLevel = requiredLevel || 'read';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    // Fast-path: Super Admin & Primary Admins
    if (role === 'SUPER_ADMIN' || role === 'OWNER' || role === 'PRINCIPAL') {
      return true;
    }

    if (level === 'manage') {
      if (MANAGE_ROLES.has(role)) {
        return true;
      }
    } else if (level === 'read') {
      if (READ_ROLES.has(role)) {
        return true;
      }
    }

    // Check DB permissions if principal has explicit RBAC permissions
    if (this.tenantDb && principal.userId && principal.tenantId) {
      const requiredPerm = level === 'manage' ? 'teacher.manage' : 'teacher.read';
      const hasPerm = await this.tenantDb.runWithTenant(principal.tenantId, async (tx) => {
        const userRoleCount = await tx.userRole.count({
          where: {
            tenantId: principal.tenantId,
            userId: principal.userId,
            role: {
              rolePermissions: {
                some: {
                  permission: {
                    code: requiredPerm,
                  },
                },
              },
            },
          },
        });
        return userRoleCount > 0;
      });

      if (hasPerm) {
        return true;
      }
    }

    throw new ForbiddenException(
      `Access denied: Missing '${level === 'manage' ? 'teacher.manage' : 'teacher.read'}' permission`,
    );
  }
}

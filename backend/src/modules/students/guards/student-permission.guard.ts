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

export type StudentPermissionAction = 'read' | 'create' | 'update' | 'delete';

export const STUDENT_PERMISSION_KEY = 'student_permission_action';
export const RequireStudentPermission = (action: StudentPermissionAction) =>
  SetMetadata(STUDENT_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'HEADMASTER', 'ADMIN']);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class StudentPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Optional()
    @Inject(TenantDbService)
    private readonly tenantDb?: TenantDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredAction = this.reflector.getAllAndOverride<StudentPermissionAction>(
      STUDENT_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: StudentPermissionAction = requiredAction || 'read';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    // Fast-path: Administrative roles
    if (ADMIN_ROLES.has(role)) {
      return true;
    }

    // Role-based defaults for read operations
    if (action === 'read') {
      if (
        role === 'TEACHER' ||
        role === 'CLASS_TEACHER' ||
        role === 'ACCOUNTANT' ||
        role === 'STUDENT' ||
        role === 'GUARDIAN'
      ) {
        return true;
      }
    }

    // Check DB permissions for custom roles or granular assignments
    if (this.tenantDb && principal.userId && principal.tenantId) {
      const requiredPerm = `student.${action}`;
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

    throw new ForbiddenException(`Access denied: Missing 'student.${action}' permission`);
  }
}

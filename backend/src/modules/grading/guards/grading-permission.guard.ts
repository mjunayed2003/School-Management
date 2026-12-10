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

export type GradingPermissionLevel = 'read' | 'manage';

export const GRADING_PERMISSION_KEY = 'grading_permission_level';
export const RequireGradingPermission = (level: GradingPermissionLevel) =>
  SetMetadata(GRADING_PERMISSION_KEY, level);

const MANAGE_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'ADMIN']);
const READ_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'TEACHER',
  'CLASS_TEACHER',
  'ACCOUNTANT',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class GradingPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Optional()
    @Inject(TenantDbService)
    private readonly tenantDb?: TenantDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredLevel = this.reflector.getAllAndOverride<GradingPermissionLevel>(
      GRADING_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const level: GradingPermissionLevel = requiredLevel || 'read';
    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Access denied: Unauthenticated user');
    }

    const role = (principal.role || principal.userType || '').toUpperCase();

    // 1. Role-based fast path
    if (level === 'manage') {
      if (MANAGE_ROLES.has(role)) {
        return true;
      }
    } else {
      if (READ_ROLES.has(role)) {
        return true;
      }
    }

    // 2. Database permissions check
    if (this.tenantDb && principal.tenantId && principal.userId) {
      const permissionCode = level === 'manage' ? 'grading.manage' : 'grading.read';
      const hasDbPermission = await this.tenantDb.run(principal.tenantId, async (tx) => {
        const found = await tx.userRole.findFirst({
          where: {
            tenantId: principal.tenantId,
            userId: principal.userId,
            role: {
              deletedAt: null,
              rolePermissions: {
                some: {
                  tenantId: principal.tenantId,
                  permission: {
                    code: permissionCode,
                  },
                },
              },
            },
          },
        });
        return Boolean(found);
      });

      if (hasDbPermission) {
        return true;
      }
    }

    throw new ForbiddenException(
      `Access denied: Missing required permission '${level === 'manage' ? 'grading.manage' : 'grading.read'}'`,
    );
  }
}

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

export type GuardianPermissionLevel = 'read' | 'manage';

export const GUARDIAN_PERMISSION_KEY = 'guardian_permission_level';
export const RequireGuardianPermission = (level: GuardianPermissionLevel) =>
  SetMetadata(GUARDIAN_PERMISSION_KEY, level);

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
  'GUARDIAN',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class GuardianPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Optional()
    @Inject(TenantDbService)
    private readonly tenantDb?: TenantDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredLevel = this.reflector.getAllAndOverride<GuardianPermissionLevel>(
      GUARDIAN_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const level: GuardianPermissionLevel = requiredLevel || 'read';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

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

    if (this.tenantDb && principal.userId && principal.tenantId) {
      const requiredPerm = level === 'manage' ? 'guardian.manage' : 'guardian.read';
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
      `Access denied: Missing '${level === 'manage' ? 'guardian.manage' : 'guardian.read'}' permission`,
    );
  }
}

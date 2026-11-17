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

export type AdmissionPermissionAction = 'read' | 'manage' | 'review' | 'enroll';

export const ADMISSION_PERMISSION_KEY = 'admission_permission_action';
export const RequireAdmissionPermission = (action: AdmissionPermissionAction) =>
  SetMetadata(ADMISSION_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'ADMIN']);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class AdmissionPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(TenantDbService)
    private readonly tenantDb?: TenantDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredAction = this.reflector.getAllAndOverride<AdmissionPermissionAction>(
      ADMISSION_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: AdmissionPermissionAction = requiredAction || 'read';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    // Fast-path: Administrative roles have full access
    if (ADMIN_ROLES.has(role)) {
      return true;
    }

    // Role-based defaults for non-superadmin roles
    if (action === 'read' && (role === 'TEACHER' || role === 'ACCOUNTANT')) {
      return true;
    }
    if (action === 'review' && role === 'TEACHER') {
      return true;
    }

    // Check database granular permissions
    if (this.tenantDb && principal.userId && principal.tenantId) {
      const requiredPerm = `admission.${action}`;
      const hasPerm = await this.tenantDb.runWithTenant(principal.tenantId, async (tx) => {
        const count = await tx.userRole.count({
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
        return count > 0;
      });

      if (hasPerm) {
        return true;
      }
    }

    throw new ForbiddenException(`Access denied: Missing 'admission.${action}' permission`);
  }
}

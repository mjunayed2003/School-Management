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

export type ImportPermissionAction = 'read' | 'run';

export const IMPORT_PERMISSION_KEY = 'import_permission_action';
export const RequireImportPermission = (action: ImportPermissionAction) =>
  SetMetadata(IMPORT_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'HEADMASTER', 'ADMIN']);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class ImportPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Optional()
    @Inject(TenantDbService)
    private readonly tenantDb?: TenantDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredAction = this.reflector.getAllAndOverride<ImportPermissionAction>(
      IMPORT_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: ImportPermissionAction = requiredAction || 'read';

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

    // Check DB permissions for custom roles or granular assignments
    if (this.tenantDb && principal.userId && principal.tenantId) {
      const requiredPerm = `import.${action}`;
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

    throw new ForbiddenException(`Access denied: Missing 'import.${action}' permission`);
  }
}

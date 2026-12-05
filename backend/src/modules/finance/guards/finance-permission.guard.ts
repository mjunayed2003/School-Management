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

export type RequiredFinancePermission =
  | 'invoice.read'
  | 'invoice.generate'
  | 'payment.collect'
  | 'payment.refund'
  | 'payment.approve'
  | 'ledger.read'
  | 'report.finance';

export const FINANCE_PERMISSION_KEY = 'finance_permission';
export const RequireFinancePermission = (permission: RequiredFinancePermission) =>
  SetMetadata(FINANCE_PERMISSION_KEY, permission);

interface RequestWithUser extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class FinancePermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission = this.reflector.getAllAndOverride<RequiredFinancePermission>(
      FINANCE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const principal = request.user;

    if (!principal) {
      throw new ForbiddenException('Unauthenticated request');
    }

    const role = (principal.role ?? '').toUpperCase();
    if (
      role === 'SUPER_ADMIN' ||
      role === 'OWNER' ||
      role === 'ADMIN' ||
      role === 'PRINCIPAL' ||
      role === 'HEADMASTER' ||
      role === 'ACCOUNTANT'
    ) {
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
                permission: { code: requiredPermission },
              },
            },
          },
        },
      });
      return count > 0;
    });

    if (!hasPermission) {
      throw new ForbiddenException(
        `Insufficient permissions: explicit permission '${requiredPermission}' is required`,
      );
    }

    return true;
  }
}

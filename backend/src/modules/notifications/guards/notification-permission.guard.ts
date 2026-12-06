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

export const NOTIFICATION_PERMISSION_KEY = 'notification_permission';
export const RequireNotificationPermission = (permission: 'send' | 'read' | 'wallet') =>
  SetMetadata(NOTIFICATION_PERMISSION_KEY, permission);

interface RequestWithUser extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class NotificationPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission = this.reflector.getAllAndOverride<'send' | 'read' | 'wallet'>(
      NOTIFICATION_PERMISSION_KEY,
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
      role === 'HEADMASTER'
    ) {
      return true;
    }

    const permissionCode =
      requiredPermission === 'send'
        ? 'notification.send'
        : requiredPermission === 'wallet'
          ? 'wallet.manage'
          : 'notification.read';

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
}

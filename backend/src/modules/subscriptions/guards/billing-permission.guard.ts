import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { SubscriptionPermission } from '../subscriptions.constants.js';

export const BILLING_PERMISSION_KEY = 'billing_permission';

export const RequireBillingPermission = (permission: SubscriptionPermission) =>
  SetMetadata(BILLING_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class BillingPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<SubscriptionPermission>(
      BILLING_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required for billing operations');
    }

    if (
      user.role === 'SUPER_ADMIN' ||
      user.role === 'ADMIN' ||
      user.role === 'PRINCIPAL' ||
      user.role === 'HEADMASTER'
    ) {
      return true;
    }

    const permissions = user.permissions ?? [];
    if (permissions.includes(requiredPermission)) {
      return true;
    }

    throw new ForbiddenException(
      `Access denied: Missing required billing permission '${requiredPermission}'`,
    );
  }
}

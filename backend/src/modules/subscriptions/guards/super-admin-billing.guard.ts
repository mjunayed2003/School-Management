import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { SUBSCRIPTION_PERMISSIONS } from '../subscriptions.constants.js';

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class SuperAdminBillingGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    if (user.role === 'SUPER_ADMIN') {
      return true;
    }

    const permissions = user.permissions ?? [];
    if (permissions.includes(SUBSCRIPTION_PERMISSIONS.PLATFORM_BILLING_MANAGE)) {
      return true;
    }

    throw new ForbiddenException(
      'Access denied: Super admin or platform.billing.manage permission required',
    );
  }
}

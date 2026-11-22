import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { SUPPORT_PERMISSIONS } from '../support-tickets.constants.js';
import type { RequestWithPrincipal } from '../support-tickets.types.js';

@Injectable()
export class PlatformSupportGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    const roleUpper = (user.role ?? user.userType ?? '').toUpperCase();
    if (roleUpper === 'SUPER_ADMIN') {
      return true;
    }

    const permissions = user.permissions ?? [];
    if (
      permissions.includes(SUPPORT_PERMISSIONS.PLATFORM_AGENT) ||
      permissions.includes(SUPPORT_PERMISSIONS.PLATFORM_MANAGE)
    ) {
      return true;
    }

    throw new ForbiddenException(
      'Access denied: Platform support agent or manager privileges required',
    );
  }
}

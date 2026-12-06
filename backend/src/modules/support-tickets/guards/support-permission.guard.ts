import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { SupportPermission } from '../support-tickets.constants.js';
import type { RequestWithPrincipal } from '../support-tickets.types.js';

export const SUPPORT_PERMISSION_KEY = 'support_permission';

export const RequireSupportPermission = (permission: SupportPermission) =>
  SetMetadata(SUPPORT_PERMISSION_KEY, permission);

@Injectable()
export class SupportPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required to access support tickets');
    }

    // Explicitly forbid students and guardians from accessing platform support tickets
    const roleUpper = (user.role ?? user.userType ?? '').toUpperCase();
    if (roleUpper === 'STUDENT' || roleUpper === 'GUARDIAN') {
      throw new ForbiddenException(
        'Students and guardians cannot create or access platform support tickets',
      );
    }

    const requiredPermission = this.reflector.getAllAndOverride<SupportPermission>(
      SUPPORT_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission) {
      return true;
    }

    if (
      roleUpper === 'SUPER_ADMIN' ||
      roleUpper === 'ADMIN' ||
      roleUpper === 'PRINCIPAL' ||
      roleUpper === 'HEADMASTER'
    ) {
      return true;
    }

    const permissions = user.permissions ?? [];
    if (permissions.includes(requiredPermission)) {
      return true;
    }

    throw new ForbiddenException(
      `Access denied: Missing required support permission '${requiredPermission}'`,
    );
  }
}

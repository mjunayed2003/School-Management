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
import type { ReportingPermission } from '../reporting.constants.js';

export const REPORTING_PERMISSION_KEY = 'reporting_permission';

export const RequireReportingPermission = (permission: ReportingPermission) =>
  SetMetadata(REPORTING_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class ReportingPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<ReportingPermission>(
      REPORTING_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // Platform Super Admin / Tenant Leadership has all reporting permissions
    if (
      user.role === 'SUPER_ADMIN' ||
      user.role === 'ADMIN' ||
      user.role === 'OWNER' ||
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
      `Access denied: Required permission '${requiredPermission}' is missing`,
    );
  }
}

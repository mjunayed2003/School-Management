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
import type { BranchPermission } from '../branches.constants.js';

export const BRANCH_PERMISSION_KEY = 'branch_permission';

export const RequireBranchPermission = (permission: BranchPermission) =>
  SetMetadata(BRANCH_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class BranchPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<BranchPermission>(
      BRANCH_PERMISSION_KEY,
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

    // Platform Super Admin / Tenant Admin / Principal has all branch permissions
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || user.role === 'PRINCIPAL') {
      return true;
    }

    // Role-based permission check
    const permissions = user.permissions ?? [];
    if (permissions.includes('*') || permissions.includes(requiredPermission)) {
      return true;
    }

    throw new ForbiddenException(
      `Access denied: Required permission '${requiredPermission}' is missing`,
    );
  }
}

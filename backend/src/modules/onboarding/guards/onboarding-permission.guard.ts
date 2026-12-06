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
import { ONBOARDING_PERMISSIONS } from '../onboarding.constants.js';

export const ONBOARDING_PERMISSION_KEY = 'onboarding_permission';
export const RequireOnboardingPermission = (permission: string) =>
  SetMetadata(ONBOARDING_PERMISSION_KEY, permission);

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class OnboardingPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required to access onboarding wizard');
    }

    const roleUpper = (user.role ?? user.userType ?? '').toUpperCase();
    if (roleUpper === 'STUDENT' || roleUpper === 'GUARDIAN') {
      throw new ForbiddenException('Students and guardians cannot access onboarding wizard');
    }

    if (
      roleUpper === 'SUPER_ADMIN' ||
      roleUpper === 'ADMIN' ||
      roleUpper === 'PRINCIPAL' ||
      roleUpper === 'HEADMASTER'
    ) {
      return true;
    }

    const requiredPermission =
      this.reflector.getAllAndOverride<string>(ONBOARDING_PERMISSION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? ONBOARDING_PERMISSIONS.MANAGE;

    const permissions = user.permissions ?? [];
    if (permissions.includes(requiredPermission)) {
      return true;
    }

    throw new ForbiddenException(
      `Access denied: Missing required onboarding permission '${requiredPermission}'`,
    );
  }
}

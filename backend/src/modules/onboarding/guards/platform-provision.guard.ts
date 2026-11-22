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

export const PLATFORM_ONBOARDING_PERMISSION_KEY = 'platform_onboarding_permission';
export const RequirePlatformOnboardingPermission = (permission: string) =>
  SetMetadata(PLATFORM_ONBOARDING_PERMISSION_KEY, permission);

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class PlatformProvisionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required for platform operations');
    }

    const roleUpper = (user.role ?? user.userType ?? '').toUpperCase();
    if (roleUpper === 'SUPER_ADMIN') {
      return true;
    }

    const requiredPermission =
      this.reflector.getAllAndOverride<string>(PLATFORM_ONBOARDING_PERMISSION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? ONBOARDING_PERMISSIONS.PROVISION;

    const permissions = user.permissions ?? [];
    if (permissions.includes(requiredPermission)) {
      return true;
    }

    throw new ForbiddenException(
      `Access denied: Missing required platform permission '${requiredPermission}'`,
    );
  }
}

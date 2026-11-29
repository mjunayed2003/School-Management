import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { MANDATORY_MFA_ROLES } from '../auth.constants.js';
import { REQUIRE_MFA_KEY } from '../decorators/require-mfa.decorator.js';

interface RequestWithMfaUser {
  user?: AuthenticatedPrincipal & { mfaVerified?: boolean };
}

@Injectable()
export class MfaGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isMfaRequired = this.reflector.getAllAndOverride<boolean>(REQUIRE_MFA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const req = context.switchToHttp().getRequest<RequestWithMfaUser>();
    const user = req.user;

    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    const roleName = (user.role ?? '').toUpperCase();
    const enforceMandatoryMfa = process.env.ENFORCE_MANDATORY_MFA === 'true';
    const isMandatoryRole = enforceMandatoryMfa && MANDATORY_MFA_ROLES.has(roleName);

    // Enforce 2FA verification if the route has @RequireMfa() OR if mandatory 2FA is active in config
    if (isMfaRequired || isMandatoryRole) {
      if (!user.mfaVerified) {
        throw new ForbiddenException(
          'Two-factor authentication (MFA) verification is required to access this resource',
        );
      }
    }

    return true;
  }
}

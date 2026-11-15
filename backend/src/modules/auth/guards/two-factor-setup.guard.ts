import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AUTH_COOKIES } from '../auth.constants.js';
import { TokenService } from '../token.service.js';

interface RequestWithAuthUser extends Request {
  user?: AuthenticatedPrincipal & { sessionId: string; userType: string; mfaVerified?: boolean };
}

/**
 * Guard for two-factor enrollment and confirmation endpoints.
 * Allows requests with either:
 * 1. A valid setupToken (with twoFactorSetupRequired = true), OR
 * 2. A regular authenticated session (user opting in to 2FA).
 * Explicitly rejects tokens with twoFactorPending = true (login verification must use /auth/2fa/verify).
 */
@Injectable()
export class TwoFactorSetupGuard implements CanActivate {
  constructor(@Inject(TokenService) private readonly tokenService: TokenService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RequestWithAuthUser>();

    // 1. Extract token from cookie or Authorization Bearer header
    const cookies = req.cookies as Record<string, string> | undefined;
    let token = cookies?.[AUTH_COOKIES.ACCESS_TOKEN];

    if (!token) {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
      }
    }

    if (!token) {
      throw new UnauthorizedException('Authentication or setup token is required');
    }

    // 2. Cryptographic signature and expiry verification
    const payload = this.tokenService.verifyAccessToken(token);

    // 3. Partial 2FA pending tokens cannot access enrollment; they must complete verification
    if (payload.twoFactorPending) {
      throw new UnauthorizedException(
        'Complete two-factor login verification before accessing this resource',
      );
    }

    // 4. Attach authenticated principal to request
    req.user = {
      userId: payload.userId,
      tenantId: payload.tenantId,
      role: (payload.userType as string) || 'USER',
      userType: payload.userType as string,
      sessionId: payload.sessionId,
      mfaVerified: Boolean(payload.mfaVerified),
    };

    return true;
  }
}

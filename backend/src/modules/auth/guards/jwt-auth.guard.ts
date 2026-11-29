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

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(TokenService) private readonly tokenService: TokenService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RequestWithAuthUser>();

    // 1. Extract token from httpOnly cookie or Authorization Bearer header
    const cookies = req.cookies as Record<string, string> | undefined;
    let token =
      cookies?.[AUTH_COOKIES.ACCESS_TOKEN] ||
      cookies?.['accessToken'] ||
      cookies?.['sc_plat_access_token'];

    if (!token) {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
      }
    }

    if (!token) {
      throw new UnauthorizedException('Authentication required. Missing access token.');
    }

    // 2. Cryptographic signature and expiry verification
    const payload = this.tokenService.verifyAccessToken(token);

    // 3. Enforce that partial 2FA pending tokens CANNOT access any protected route!
    if (payload.twoFactorPending || payload.twoFactorSetupRequired) {
      throw new UnauthorizedException(
        'Incomplete authentication: Two-factor verification is required to access this endpoint',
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
      isImpersonating: Boolean(payload.isImpersonating),
      impersonatedBy: payload.impersonatedBy as string | undefined,
      impersonationReason: payload.impersonationReason as string | undefined,
      impersonationSessionId: payload.impersonationSessionId as string | undefined,
      isReadOnly: Boolean(payload.isReadOnly),
    };

    return true;
  }
}

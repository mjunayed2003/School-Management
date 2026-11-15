import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { ConfigService } from '../../../core/config/config.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { TokenService } from '../../auth/token.service.js';
import { PLATFORM_COOKIES } from '../platform.constants.js';

interface RequestWithAuthUser extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class SuperAdminGuard implements CanActivate {
  private readonly platformAllowedIps: string[];

  constructor(
    @Inject(TokenService) private readonly tokenService: TokenService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {
    this.platformAllowedIps = this.config.get('platformAllowedIps');
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RequestWithAuthUser>();

    // 1. IP Allowlist Check (Optional PLATFORM_ALLOWED_IPS evaluated safely against req.ip)
    if (this.platformAllowedIps && this.platformAllowedIps.length > 0) {
      const clientIp = req.ip || req.socket.remoteAddress || '';
      const normalizedClientIp = clientIp.replace(/^::ffff:/, '').trim();

      const isAllowed = this.platformAllowedIps.some((allowedIp) => {
        const normalizedAllowed = allowedIp.replace(/^::ffff:/, '').trim();
        return (
          normalizedAllowed === normalizedClientIp ||
          (normalizedAllowed === '127.0.0.1' && normalizedClientIp === '::1') ||
          (normalizedAllowed === '::1' && normalizedClientIp === '127.0.0.1')
        );
      });

      if (!isAllowed) {
        throw new ForbiddenException(
          `Forbidden: Client IP address '${clientIp}' is not authorized for platform operations`,
        );
      }
    }

    // 2. Extract Platform Access Token (Cookie or Bearer Header)
    const cookies = req.cookies as Record<string, string> | undefined;
    let token = cookies?.[PLATFORM_COOKIES.ACCESS_TOKEN];

    if (!token) {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
      }
    }

    if (!token) {
      throw new UnauthorizedException('Authentication required. Missing platform access token.');
    }

    // 3. Cryptographic Signature and Expiry Verification
    const payload = this.tokenService.verifyAccessToken(token);

    // 4. Deny-by-default: Verify user type is strictly super_admin
    const userType = String(payload.userType ?? '').toLowerCase();
    if (userType !== 'super_admin') {
      throw new ForbiddenException(
        'Forbidden: Only super admin operators may access the platform layer',
      );
    }

    // 5. Mandatory Two-Factor Verification in Current Session
    if (!payload.mfaVerified) {
      throw new ForbiddenException(
        'Forbidden: Super admin 2FA verification is mandatory in the current session',
      );
    }

    // 6. Attach authenticated super admin principal to request
    req.user = {
      userId: payload.userId,
      tenantId: '00000000-0000-0000-0000-000000000000',
      role: 'SUPER_ADMIN',
      userType: 'super_admin',
      sessionId: payload.sessionId,
      mfaVerified: true,
    };

    return true;
  }
}

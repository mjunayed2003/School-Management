import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Ip,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Optional,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { getDefaultTenantBaseDomain } from '../../core/tenancy/tenant-resolver.service.js';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { AUTH_COOKIES, TOKEN_LIFETIMES } from './auth.constants.js';
import { PLATFORM_COOKIES, PLATFORM_TOKEN_LIFETIMES } from '../platform/platform.constants.js';
import { AuthService } from './auth.service.js';
import { TokenService } from './token.service.js';
import {
  type AcceptInvitationDto,
  acceptInvitationSchema,
  adminSetTwoFactorSchema,
  type ChangePasswordDto,
  changePasswordSchema,
  type ConfirmTwoFactorDto,
  confirmTwoFactorSchema,
  createCustomRoleSchema,
  type CreateInvitationDto,
  createInvitationSchema,
  type DemoLoginDto,
  demoLoginSchema,
  type DisableTwoFactorDto,
  disableTwoFactorSchema,
  type LoginDto,
  loginSchema,
  type RefreshTokenDto,
  type RequestPasswordResetDto,
  requestPasswordResetSchema,
  type ResetPasswordDto,
  resetPasswordSchema,
  type VerifyPasswordResetOtpDto,
  verifyPasswordResetOtpSchema,
  type VerifyTwoFactorDto,
  verifyTwoFactorSchema,
} from './dto/auth.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { TwoFactorSetupGuard } from './guards/two-factor-setup.guard.js';
import { TwoFactorService } from './two-factor.service.js';

interface RequestWithAuthUser extends Request {
  user?: AuthenticatedPrincipal & { sessionId: string };
}

function isValidTenantSlug(slug: string): boolean {
  return (
    slug.length >= 1 &&
    slug.length <= 63 &&
    /^[a-z0-9-]+$/.test(slug) &&
    !slug.startsWith('-') &&
    !slug.endsWith('-')
  );
}

function isMobileClient(clientTypeHeader?: string): boolean {
  return clientTypeHeader?.trim().toLowerCase() === 'mobile';
}

function resolvePreLoginHost(
  host: string | undefined,
  xForwardedHost: string | undefined,
  tenantSlugHeader: string | undefined,
  mobileClient: boolean,
): string | undefined {
  if (mobileClient && tenantSlugHeader !== undefined && tenantSlugHeader.trim() !== '') {
    const cleanSlug = tenantSlugHeader.trim().toLowerCase();
    if (!isValidTenantSlug(cleanSlug)) {
      throw new BadRequestException('Invalid institution slug format');
    }
    return `${cleanSlug}.${getDefaultTenantBaseDomain()}`;
  }
  return xForwardedHost || host;
}

@Controller('auth')
export class AuthController {
  private readonly isProduction: boolean;
  private readonly logger = new Logger(AuthController.name);

  constructor(
    @Inject(AuthService) private readonly authService: AuthService,
    @Inject(TwoFactorService) private readonly twoFactorService: TwoFactorService,
    @Optional() @Inject(TokenService) private readonly tokenService?: TokenService,
  ) {
    this.isProduction = process.env.NODE_ENV === 'production';
  }

  private setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
    // 1. Access Token Cookie (15 min expiry, httpOnly, strict SameSite)
    res.cookie(AUTH_COOKIES.ACCESS_TOKEN, accessToken, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
      maxAge: TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS * 1000,
    });
    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
      maxAge: TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS * 1000,
    });

    // 2. Refresh Token Cookie (7 days expiry, httpOnly, strict SameSite)
    res.cookie(AUTH_COOKIES.REFRESH_TOKEN, refreshToken, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
      maxAge: TOKEN_LIFETIMES.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
    });
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
      maxAge: TOKEN_LIFETIMES.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
    });
  }

  private setPlatformCookies(res: Response, accessToken: string, refreshToken: string): void {
    // 1. Platform Access Token (10 min expiry, httpOnly, strict SameSite)
    res.cookie(PLATFORM_COOKIES.ACCESS_TOKEN, accessToken, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
      maxAge: PLATFORM_TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS * 1000,
    });

    // 2. Platform Refresh Token (4 hours expiry, httpOnly, strict SameSite)
    res.cookie(PLATFORM_COOKIES.REFRESH_TOKEN, refreshToken, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
      maxAge: PLATFORM_TOKEN_LIFETIMES.REFRESH_TOKEN_HOURS * 3600 * 1000,
    });

    // 3. User Role indicator for frontend middleware
    res.cookie('auth_role', 'SUPER_ADMIN', {
      httpOnly: false,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
      maxAge: PLATFORM_TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS * 1000,
    });

    // 4. Platform Token indicator cookie for frontend middleware
    res.cookie('platform_token', 'verified_super_admin', {
      httpOnly: false,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
      maxAge: PLATFORM_TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS * 1000,
    });
  }

  /**
   * Issues strictly scoped session cookies without duplicating tenant + platform JWTs
   * in the same response (prevents >4KB Set-Cookie headers that trigger Nginx 502s).
   */
  private applySessionCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
    role?: string,
  ): void {
    if (role === 'SUPER_ADMIN') {
      this.setPlatformCookies(res, accessToken, refreshToken);
      return;
    }

    this.setAuthCookies(res, accessToken, refreshToken);
    if (role && role !== 'USER') {
      res.cookie('auth_role', role, {
        httpOnly: false,
        secure: this.isProduction,
        sameSite: 'strict',
        path: '/',
        maxAge: TOKEN_LIFETIMES.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
      });
    }
  }

  private clearPlatformCookies(res: Response): void {
    res.clearCookie(PLATFORM_COOKIES.ACCESS_TOKEN, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
    });
    res.clearCookie(PLATFORM_COOKIES.REFRESH_TOKEN, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
    });
    res.clearCookie('auth_role', {
      httpOnly: false,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
    });
    res.clearCookie('platform_token', {
      httpOnly: false,
      secure: this.isProduction,
      sameSite: 'strict',
      path: '/',
    });
  }

  private clearAuthCookies(res: Response): void {
    const cookieNames = [
      AUTH_COOKIES.ACCESS_TOKEN,
      'accessToken',
      AUTH_COOKIES.REFRESH_TOKEN,
      'refreshToken',
      'session_id',
      'sessionId',
      'auth_role',
      'sc_plat_access_token',
      'sc_plat_refresh_token',
      'platform_token',
    ];

    for (const name of cookieNames) {
      res.clearCookie(name, {
        httpOnly: name !== 'auth_role' && name !== 'platform_token',
        secure: this.isProduction,
        sameSite: 'strict',
        path: '/',
      });
    }
    this.clearPlatformCookies(res);
  }

  @Post('login')
  @RateLimit({ isSensitive: true })
  @HttpCode(HttpStatus.OK)
  async login(
    @Headers('host') host: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ipAddress: string,
    @Body() body: LoginDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-client-type') clientType?: string,
    @Headers('x-tenant-slug') tenantSlug?: string,
  ) {
    const validated = loginSchema.parse(body);
    const mobileClient = isMobileClient(clientType);
    const effectiveHost = resolvePreLoginHost(host, xForwardedHost, tenantSlug, mobileClient);
    this.logger.log(
      `[AUTH] Login API request received for host '${effectiveHost || 'unknown'}' (${mobileClient ? 'mobile' : 'web'}) from IP ${ipAddress}`,
    );
    const result = await this.authService.login(effectiveHost, validated, ipAddress, userAgent);

    // Case 1: 2FA required on enrolled account -> return short-lived pending state (NO session cookies)
    if (result.requireTwoFactor) {
      return {
        success: true,
        requireTwoFactor: true,
        twoFactorToken: result.twoFactorToken,
        user: result.user,
      };
    }

    // Case 2: Mandatory 2FA role requiring initial enrollment -> return short-lived setup token (NO session cookies)
    if (result.requireTwoFactorEnrollment) {
      return {
        success: true,
        requireTwoFactorEnrollment: true,
        setupToken: result.setupToken,
        user: result.user,
      };
    }

    // Case 3a: Native mobile client -> return Bearer tokens in JSON (never set browser cookies)
    if (mobileClient && result.tokens) {
      return {
        success: true,
        user: result.user,
        tokens: {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          tokenType: 'Bearer',
          expiresIn: TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS,
        },
      };
    }

    // Case 3b: Web browser client -> set secure httpOnly cookies (never leak tokens in JSON body)
    if (result.tokens) {
      this.applySessionCookies(
        res,
        result.tokens.accessToken,
        result.tokens.refreshToken,
        result.user?.role,
      );
    }

    return {
      success: true,
      user: result.user,
    };
  }

  @Post('demo-login')
  @RateLimit({ isSensitive: true })
  @HttpCode(HttpStatus.OK)
  async demoLogin(
    @Headers('host') host: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ipAddress: string,
    @Body() body: DemoLoginDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-client-type') clientType?: string,
    @Headers('x-tenant-slug') tenantSlug?: string,
  ) {
    const validated = demoLoginSchema.parse(body);
    const mobileClient = isMobileClient(clientType);
    const effectiveHost = resolvePreLoginHost(host, xForwardedHost, tenantSlug, mobileClient);
    this.logger.log(
      `[AUTH] Demo login API request received for host '${effectiveHost || 'unknown'}' role '${validated.role}' from IP ${ipAddress}`,
    );
    const result = await this.authService.demoLogin(effectiveHost, validated, ipAddress, userAgent);

    if (mobileClient && result.tokens) {
      return {
        success: true,
        user: result.user,
        tokens: {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          tokenType: 'Bearer',
          expiresIn: TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS,
        },
      };
    }

    if (result.tokens) {
      this.clearPlatformCookies(res);
      this.setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
      if (result.user?.role && result.user.role !== 'SUPER_ADMIN') {
        res.cookie('auth_role', result.user.role, {
          httpOnly: false,
          secure: this.isProduction,
          sameSite: 'strict',
          path: '/',
          maxAge: TOKEN_LIFETIMES.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
        });
      }
    }

    return {
      success: true,
      user: result.user,
    };
  }

  @Post('2fa/verify')
  @RateLimit({ isSensitive: true })
  @HttpCode(HttpStatus.OK)
  async verifyTwoFactor(
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ipAddress: string,
    @Body() body: VerifyTwoFactorDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-client-type') clientType?: string,
  ) {
    const validated = verifyTwoFactorSchema.parse(body);
    const mobileClient = isMobileClient(clientType);
    const result = await this.authService.verifyTwoFactorLogin(
      validated.twoFactorToken,
      validated.code,
      ipAddress,
      userAgent,
    );

    if (mobileClient && result.tokens) {
      return {
        success: true,
        message: 'Two-factor authentication verified successfully',
        user: result.user,
        tokens: {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          tokenType: 'Bearer',
          expiresIn: TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS,
        },
      };
    }

    if (result.tokens) {
      this.applySessionCookies(
        res,
        result.tokens.accessToken,
        result.tokens.refreshToken,
        result.user?.role,
      );
    }

    return {
      success: true,
      message: 'Two-factor authentication verified successfully',
      user: result.user,
    };
  }

  @Post('2fa/enroll')
  @UseGuards(TwoFactorSetupGuard, TenantAuthGuard)
  @HttpCode(HttpStatus.OK)
  async startTwoFactorEnrollment(@Req() req: RequestWithAuthUser, @Ip() ipAddress: string) {
    const user = req.user!;
    if (user.isImpersonating) {
      throw new ForbiddenException(
        'Impersonated sessions cannot modify passwords, 2FA, or security settings',
      );
    }
    const enrollment = await this.twoFactorService.startEnrollment(
      user.tenantId,
      user.userId,
      ipAddress,
    );

    return {
      success: true,
      ...enrollment,
    };
  }

  @Post('2fa/confirm')
  @UseGuards(TwoFactorSetupGuard, TenantAuthGuard)
  @HttpCode(HttpStatus.OK)
  async confirmTwoFactorEnrollment(
    @Req() req: RequestWithAuthUser,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ipAddress: string,
    @Body() body: ConfirmTwoFactorDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-client-type') clientType?: string,
  ) {
    const user = req.user!;
    if (user.isImpersonating) {
      throw new ForbiddenException(
        'Impersonated sessions cannot modify passwords, 2FA, or security settings',
      );
    }
    const validated = confirmTwoFactorSchema.parse(body);
    const mobileClient = isMobileClient(clientType);

    const result = await this.authService.confirmTwoFactorEnrollment(
      user.tenantId,
      user.userId,
      validated.code,
      user.role || 'USER',
      ipAddress,
      userAgent,
    );

    if (mobileClient && result.tokens) {
      return {
        success: true,
        message: result.message,
        user: result.user,
        tokens: {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          tokenType: 'Bearer',
          expiresIn: TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS,
        },
      };
    }

    if (result.tokens) {
      this.applySessionCookies(
        res,
        result.tokens.accessToken,
        result.tokens.refreshToken,
        result.user?.role,
      );
    }

    return {
      success: true,
      message: result.message,
      user: result.user,
    };
  }

  @Post('2fa/disable')
  @RateLimit({ isSensitive: true })
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  @HttpCode(HttpStatus.OK)
  async disableTwoFactor(
    @Req() req: RequestWithAuthUser,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ipAddress: string,
    @Body() body: DisableTwoFactorDto,
  ) {
    const user = req.user!;
    if (user.isImpersonating) {
      throw new ForbiddenException(
        'Impersonated sessions cannot modify passwords, 2FA, or security settings',
      );
    }
    const validated = disableTwoFactorSchema.parse(body);

    const result = await this.twoFactorService.disableTwoFactor(
      user.tenantId,
      user.userId,
      validated.currentPassword,
      validated.code,
      ipAddress,
      userAgent,
    );

    return result;
  }

  @Get('admin/users')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async adminListUsers(@Req() req: RequestWithAuthUser) {
    const user = req.user!;
    const role = (user.role ?? '').toUpperCase();
    const perms = user.permissions ?? [];
    if (
      role !== 'ADMIN' &&
      role !== 'PRINCIPAL' &&
      role !== 'HEADMASTER' &&
      role !== 'SUPER_ADMIN' &&
      role !== 'OWNER' &&
      !perms.includes('security.manage')
    ) {
      throw new ForbiddenException('Only administrators can view tenant users');
    }
    return this.authService.listTenantUsersAndInvitations(user.tenantId);
  }

  @Get('admin/users/:userId/profile')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async adminGetUserFullProfile(
    @Req() req: RequestWithAuthUser,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent: string | undefined,
  ) {
    const user = req.user!;
    const role = (user.role ?? '').toUpperCase();
    const perms = user.permissions ?? [];
    if (
      role !== 'ADMIN' &&
      role !== 'PRINCIPAL' &&
      role !== 'HEADMASTER' &&
      role !== 'SUPER_ADMIN' &&
      role !== 'OWNER' &&
      !perms.includes('security.manage')
    ) {
      throw new ForbiddenException('Only administrators can view full user profiles');
    }
    return this.authService.getTenantUserFullProfile(user.tenantId, targetUserId, {
      userId: user.userId,
      role: user.role || 'ADMIN',
      ipAddress,
      userAgent,
    });
  }

  @Get('admin/roles')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async adminListRoles(@Req() req: RequestWithAuthUser) {
    const user = req.user!;
    const role = (user.role ?? '').toUpperCase();
    const perms = user.permissions ?? [];
    if (
      role !== 'ADMIN' &&
      role !== 'PRINCIPAL' &&
      role !== 'HEADMASTER' &&
      role !== 'SUPER_ADMIN' &&
      role !== 'OWNER' &&
      !perms.includes('security.manage')
    ) {
      throw new ForbiddenException('Only administrators can view tenant roles');
    }
    return this.authService.listTenantRoles(user.tenantId);
  }

  @Post('admin/roles')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async adminCreateRole(
    @Req() req: RequestWithAuthUser,
    @Body() body: unknown,
    @Ip() ipAddress: string,
  ) {
    const user = req.user!;
    if (user.isImpersonating && user.isReadOnly) {
      throw new ForbiddenException('Read-only impersonation session cannot create custom roles');
    }
    const role = (user.role ?? '').toUpperCase();
    const perms = user.permissions ?? [];
    if (
      role !== 'ADMIN' &&
      role !== 'PRINCIPAL' &&
      role !== 'HEADMASTER' &&
      role !== 'SUPER_ADMIN' &&
      role !== 'OWNER' &&
      !perms.includes('security.manage')
    ) {
      throw new ForbiddenException('Only administrators can create custom roles');
    }
    const validated = createCustomRoleSchema.parse(body);
    return this.authService.createCustomRole(
      user.tenantId,
      user.userId,
      user.role || 'STAFF',
      perms,
      validated,
      ipAddress,
    );
  }

  @Post('admin/users/:userId/2fa')
  @RateLimit({ isSensitive: true })
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  @HttpCode(HttpStatus.OK)
  async adminSetUserTwoFactor(
    @Req() req: RequestWithAuthUser,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @Body() body: unknown,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent: string | undefined,
  ) {
    const user = req.user!;
    if (user.isImpersonating) {
      throw new ForbiddenException(
        'Impersonated sessions cannot modify passwords, 2FA, or security settings',
      );
    }

    const role = (user.role ?? '').toUpperCase();
    if (
      role !== 'ADMIN' &&
      role !== 'PRINCIPAL' &&
      role !== 'HEADMASTER' &&
      role !== 'SUPER_ADMIN' &&
      role !== 'OWNER'
    ) {
      throw new ForbiddenException('Only administrators can manage user 2FA settings');
    }

    const validated = adminSetTwoFactorSchema.parse(body);

    return this.twoFactorService.adminSetUserTwoFactor(
      user.tenantId,
      targetUserId,
      validated.enabled,
      user.userId,
      ipAddress,
      userAgent,
    );
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: RequestWithAuthUser,
    @Headers('user-agent') userAgent: string | undefined,
    @Ip() ipAddress: string,
    @Body() body: RefreshTokenDto,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-client-type') clientType?: string,
  ) {
    const mobileClient = isMobileClient(clientType);
    const cookies = req.cookies as Record<string, string> | undefined;
    const token =
      cookies?.[PLATFORM_COOKIES.REFRESH_TOKEN] ??
      cookies?.[AUTH_COOKIES.REFRESH_TOKEN] ??
      cookies?.['refreshToken'] ??
      body?.refreshToken;
    const rotated = await this.authService.rotateRefreshToken(token, ipAddress, userAgent);

    if (mobileClient) {
      return {
        success: true,
        message: 'Tokens rotated successfully',
        tokens: {
          accessToken: rotated.accessToken,
          refreshToken: rotated.refreshToken,
          tokenType: 'Bearer',
          expiresIn: TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS,
        },
      };
    }

    this.applySessionCookies(res, rotated.accessToken, rotated.refreshToken, rotated.role);

    return {
      success: true,
      message: 'Tokens rotated successfully',
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: RequestWithAuthUser,
    @Ip() ipAddress: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      let user = req.user;

      if (!user) {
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

        if (token && this.tokenService) {
          try {
            const payload = this.tokenService.verifyAccessToken(token);
            if (payload) {
              user = {
                userId: payload.userId,
                tenantId: payload.tenantId,
                role: (payload.userType as string) || 'USER',
                sessionId: payload.sessionId || '',
                isImpersonating: Boolean(payload.isImpersonating),
              };
            }
          } catch {
            // Expired or invalid token: client is logging out anyway, ignore error
          }
        }
      }

      if (user) {
        if (user.isImpersonating) {
          throw new ForbiddenException('Impersonated sessions cannot terminate user sessions');
        }
        if (user.tenantId && user.userId) {
          await this.authService.logout(user.tenantId, user.userId, user.sessionId, ipAddress);
        }
      }
    } finally {
      this.clearAuthCookies(res);
    }

    return {
      success: true,
      message: 'Logged out successfully',
    };
  }

  @Post('logout-all')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @Req() req: RequestWithAuthUser,
    @Ip() ipAddress: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = req.user!;
    if (user.isImpersonating) {
      throw new ForbiddenException('Impersonated sessions cannot terminate user sessions');
    }
    await this.authService.logoutAll(user.tenantId, user.userId, ipAddress);

    this.clearAuthCookies(res);

    return {
      success: true,
      message: 'Logged out from all devices successfully',
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Req() req: RequestWithAuthUser) {
    const user = req.user!;
    return this.authService.getCurrentUserProfile(user.tenantId, user.userId, user.role);
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listSessions(@Req() req: RequestWithAuthUser) {
    const user = req.user!;
    const sessions = await this.authService.listSessions(
      user.tenantId,
      user.userId,
      user.sessionId,
    );

    return {
      sessions,
    };
  }

  @Delete('sessions/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  @HttpCode(HttpStatus.OK)
  async revokeSession(
    @Req() req: RequestWithAuthUser,
    @Param('id', ParseUUIDPipe) sessionIdToRevoke: string,
    @Ip() ipAddress: string,
  ) {
    const user = req.user!;
    if (user.isImpersonating) {
      throw new ForbiddenException(
        'Impersonated sessions cannot modify passwords, 2FA, or security settings',
      );
    }
    await this.authService.revokeSession(user.tenantId, user.userId, sessionIdToRevoke, ipAddress);

    return {
      success: true,
      message: 'Session terminated successfully',
    };
  }

  @Post('invitations')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async createInvitation(
    @Req() req: RequestWithAuthUser,
    @Body() body: CreateInvitationDto,
    @Ip() ipAddress: string,
  ) {
    const user = req.user!;
    if (user.isImpersonating && user.isReadOnly) {
      throw new ForbiddenException('Read-only impersonation session cannot create invitations');
    }
    const validated = createInvitationSchema.parse(body);

    const result = await this.authService.createInvitation(
      user.tenantId,
      user.userId,
      user.role || 'USER',
      validated,
      ipAddress,
    );

    return {
      success: true,
      invitation: result,
    };
  }

  @Post('invitations/accept')
  @RateLimit({ isSensitive: true })
  @HttpCode(HttpStatus.OK)
  async acceptInvitation(
    @Body() body: AcceptInvitationDto,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent: string | undefined,
  ) {
    const validated = acceptInvitationSchema.parse(body);
    return this.authService.acceptInvitation(validated, ipAddress, userAgent);
  }

  @Post('password-reset/request')
  @RateLimit({ isSensitive: true })
  @HttpCode(HttpStatus.OK)
  async requestPasswordReset(
    @Headers('host') host: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Body() body: RequestPasswordResetDto,
    @Ip() ipAddress: string,
    @Headers('x-client-type') clientType?: string,
    @Headers('x-tenant-slug') tenantSlug?: string,
  ) {
    const validated = requestPasswordResetSchema.parse(body);
    const effectiveHost = resolvePreLoginHost(
      host,
      xForwardedHost,
      tenantSlug,
      isMobileClient(clientType),
    );
    return this.authService.requestPasswordReset(effectiveHost, validated, ipAddress);
  }

  @Post('password-reset/verify-otp')
  @RateLimit({ isSensitive: true })
  @HttpCode(HttpStatus.OK)
  async verifyPasswordResetOtp(
    @Headers('host') host: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Body() body: VerifyPasswordResetOtpDto,
    @Ip() ipAddress: string,
    @Headers('x-client-type') clientType?: string,
    @Headers('x-tenant-slug') tenantSlug?: string,
  ) {
    const validated = verifyPasswordResetOtpSchema.parse(body);
    const effectiveHost = resolvePreLoginHost(
      host,
      xForwardedHost,
      tenantSlug,
      isMobileClient(clientType),
    );
    return this.authService.verifyPasswordResetOtp(effectiveHost, validated, ipAddress);
  }

  @Post('password-reset/confirm')
  @RateLimit({ isSensitive: true })
  @HttpCode(HttpStatus.OK)
  async confirmPasswordReset(
    @Headers('host') host: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Body() body: ResetPasswordDto,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Headers('x-client-type') clientType?: string,
    @Headers('x-tenant-slug') tenantSlug?: string,
  ) {
    const validated = resetPasswordSchema.parse(body);
    const effectiveHost = resolvePreLoginHost(
      host,
      xForwardedHost,
      tenantSlug,
      isMobileClient(clientType),
    );
    return this.authService.resetPassword(validated, ipAddress, userAgent, effectiveHost);
  }

  @Post('change-password')
  @RateLimit({ isSensitive: true })
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @Req() req: RequestWithAuthUser,
    @Body() body: ChangePasswordDto,
    @Ip() ipAddress: string,
  ) {
    const user = req.user!;
    if (user.isImpersonating) {
      throw new ForbiddenException(
        'Impersonated sessions cannot modify passwords, 2FA, or security settings',
      );
    }
    const validated = changePasswordSchema.parse(body);

    return this.authService.changePassword(
      user.tenantId,
      user.userId,
      validated,
      user.sessionId,
      ipAddress,
    );
  }

  @Get('impersonation-history')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getImpersonationHistory(@Req() req: RequestWithAuthUser) {
    const user = req.user!;
    const history = await this.authService.getImpersonationHistory(user.tenantId, user.userId);
    return {
      success: true,
      history,
    };
  }
}

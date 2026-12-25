import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { PLATFORM_TENANT_ID } from '@smart-campus/shared';
import { AuditService } from '../../core/audit/audit.service.js';
import {
  TenantDbService,
  type TenantTx,
  UUID_REGEX,
} from '../../core/database/tenant-db.service.js';
import {
  getDefaultTenantBaseDomain,
  TenantResolverService,
} from '../../core/tenancy/tenant-resolver.service.js';
import { PLAN_FEATURE_ENTITLEMENTS } from '../../core/feature-flags/feature-flags.types.js';
import {
  AUTH_AUDIT_ACTIONS,
  DEFAULT_ROLE_PERMISSIONS,
  MANDATORY_MFA_ROLES,
  TOKEN_LIFETIMES,
  TWO_FACTOR_CONFIG,
} from './auth.constants.js';
import {
  type AuthPublicService,
  type AuthTokens,
  type LoginResult,
  type ProvisionGuardianUserInput,
  type ProvisionGuardianUserResult,
  type PublicAuthPrincipal,
  type SendPasswordSetupLinkInput,
  type SessionInfo,
} from './auth.public-api.js';
import type {
  AcceptInvitationDto,
  ChangePasswordDto,
  CreateInvitationDto,
  DemoLoginDto,
  LoginDto,
  RequestPasswordResetDto,
  ResetPasswordDto,
} from './dto/auth.dto.js';
import { RedisService } from '../../core/security/redis.service.js';
import type { NotificationsPublicService } from '../notifications/notifications.public-api.js';
import { AuthMailService } from './auth-mail.service.js';
import { LockoutService } from './lockout.service.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';
import { TwoFactorService } from './two-factor.service.js';
import { TotpService } from './totp.service.js';
import { CipherService } from '../../core/security/cipher.service.js';
import {
  computeBlindIndex,
  normalizePhoneNumber,
} from '../../core/security/field-encryption/blind-index.js';
import { FieldEncryptionService } from '../../core/security/field-encryption/field-encryption.service.js';
import { PLATFORM_TOKEN_LIFETIMES } from '../platform/platform.constants.js';

function decryptTwoFactorSecret(bundle: string): string {
  if (!bundle) return '';
  if (!bundle.startsWith('v1:')) {
    return bundle; // Plain Base32 secret
  }
  const parts = bundle.split(':');
  if (parts.length !== 4) return bundle;
  const [, ivHex, tagHex, cipherHex] = parts;
  const encryptionKey =
    process.env.ENCRYPTION_KEY ||
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const key = Buffer.from(encryptionKey, 'hex');
  const iv = Buffer.from(ivHex!, 'hex');
  const tag = Buffer.from(tagHex!, 'hex');
  const ciphertext = Buffer.from(cipherHex!, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

@Injectable()
export class AuthService implements AuthPublicService {
  private readonly logger = new Logger(AuthService.name);
  private readonly otpMinuteBuckets = new Map<string, { count: number; resetAt: number }>();

  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(TenantResolverService) private readonly tenantResolver: TenantResolverService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
    @Inject(TokenService) private readonly tokenService: TokenService,
    @Inject(TwoFactorService) private readonly twoFactorService: TwoFactorService,
    @Inject(LockoutService) private readonly lockoutService: LockoutService,
    @Inject(AuditService) private readonly auditService: AuditService,
    @Inject(AuthMailService) private readonly authMailService: AuthMailService,
    @Optional()
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption?: FieldEncryptionService,
    @Optional()
    @Inject(CipherService)
    private readonly cipherService?: CipherService,
    @Optional()
    @Inject(TotpService)
    private readonly totpService?: TotpService,
    @Optional()
    @Inject('NotificationsPublicService')
    private readonly notificationsPublicService?: NotificationsPublicService,
    @Optional()
    @Inject(RedisService)
    private readonly redisService?: RedisService,
  ) {}

  private buildTenantPortalOrigin(subdomain: string): string {
    const cleanSub = subdomain.trim().toLowerCase();
    if (process.env.NODE_ENV === 'development') {
      return `http://${cleanSub}.localhost:3000`;
    }
    const baseDomain = getDefaultTenantBaseDomain();
    return `https://${cleanSub}.${baseDomain}`;
  }

  private computeOtpHash(tenantId: string, normalizedIdentifier: string, otp: string): string {
    return this.tokenService.hashToken(`otp:v1:${tenantId}:${normalizedIdentifier}:${otp}`);
  }

  private async assertOtpMinuteRateLimit(
    tenantId: string,
    identifierKey: string,
    maxPerMinute = 3,
  ): Promise<void> {
    const windowMs = 60 * 1000;
    const key = `rl:auth:otp:min:${tenantId}:${identifierKey}`;

    const client = this.redisService?.getClient();
    if (client && client.status === 'ready') {
      const count = await client.incr(key);
      if (count === 1) {
        await client.pexpire(key, windowMs);
      }
      if (count > maxPerMinute) {
        throw new HttpException(
          'প্রতি মিনিটে সর্বোচ্চ ৩ বার OTP পাঠানো যাবে। অনুগ্রহ করে ১ মিনিট পর আবার চেষ্টা করুন।',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      return;
    }

    const now = Date.now();
    let bucket = this.otpMinuteBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
    }
    bucket.count += 1;
    this.otpMinuteBuckets.set(key, bucket);

    if (bucket.count > maxPerMinute) {
      throw new HttpException(
        'প্রতি মিনিটে সর্বোচ্চ ৩ বার OTP পাঠানো যাবে। অনুগ্রহ করে ১ মিনিট পর আবার চেষ্টা করুন।',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Public API Implementation: Creates a single-use 24-hour Set Password link
   * and sends it via SMTP email to a newly provisioned principal/user.
   */
  async sendPasswordSetupLink(
    input: SendPasswordSetupLinkInput,
  ): Promise<{ sent: boolean; expiresAt: Date }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const opaqueToken = this.tokenService.generateOpaqueToken(32);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.tenantDb.run(input.tenantId, async (tx) => {
      await tx.passwordResetToken.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          tokenHash: opaqueToken.hash,
          expiresAt,
        },
      });

      await this.auditService.record(tx, {
        tenantId: input.tenantId,
        userId: input.userId,
        action: AUTH_AUDIT_ACTIONS.PASSWORD_RESET_REQUESTED,
        entityType: 'User',
        entityId: input.userId,
        metadata: { type: 'INITIAL_SET_PASSWORD_LINK' },
      });
    });

    const baseUrl = this.buildTenantPortalOrigin(input.subdomain);
    try {
      await this.authMailService.sendMail({
        to: normalizedEmail,
        subject: `${input.institutionName || 'Smart Campus'} — Set Your Account Password`,
        template: 'set-password',
        data: {
          resetToken: opaqueToken.token,
          expiresAt: expiresAt.toISOString(),
          baseUrl,
          institutionName: input.institutionName || 'Smart Campus',
        },
      });
      return { sent: true, expiresAt };
    } catch (err) {
      this.logger.warn(
        `[AuthService] Failed to send initial set-password email for tenant ${input.tenantId}: ${
          (err as Error)?.message ?? 'unknown error'
        }`,
      );
      return { sent: false, expiresAt };
    }
  }

  /**
   * Public API Implementation: Validates if a session is currently active and unrevoked.
   */
  async validateActiveSession(
    tenantId: string,
    userId: string,
    sessionId: string,
  ): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.refreshToken.findFirst({
        where: {
          tenantId,
          userId,
          id: sessionId,
          isRevoked: false,
          expiresAt: { gt: new Date() },
        },
      });
      return session !== null;
    });
  }

  /**
   * Public API Implementation: Retrieves basic principal details for cross-module authorization.
   */
  async getUserPrincipal(tenantId: string, userId: string): Promise<PublicAuthPrincipal | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findFirst({
        where: { tenantId, id: userId, status: 'ACTIVE' },
      });
      if (!user) {
        return null;
      }
      return {
        userId: user.id,
        tenantId,
        userType: 'USER',
        sessionId: '',
      };
    });
  }

  /**
   * Generates a cryptographically secure 12-character temporary password
   * meeting Argon2id/complexity requirements (upper + lower + digits, no ambiguous chars).
   */
  private generateTemporaryPassword(): string {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const all = upper + lower + digits;
    const bytes = crypto.randomBytes(12);
    const chars: string[] = [
      upper[bytes[0]! % upper.length]!,
      lower[bytes[1]! % lower.length]!,
      digits[bytes[2]! % digits.length]!,
    ];
    for (let i = 3; i < 12; i++) {
      chars.push(all[bytes[i]! % all.length]!);
    }
    // Fisher-Yates shuffle using random bytes
    const shuffleBytes = crypto.randomBytes(chars.length);
    for (let i = chars.length - 1; i > 0; i--) {
      const j = shuffleBytes[i]! % (i + 1);
      const tmp = chars[i]!;
      chars[i] = chars[j]!;
      chars[j] = tmp;
    }
    return chars.join('');
  }

  private computePhoneBlindIndex(phone: string): string {
    if (this.fieldEncryption) {
      return this.fieldEncryption.blindIndex(phone, 'phone');
    }
    const fallbackKey =
      process.env.BLIND_INDEX_KEY ||
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    return computeBlindIndex(phone, fallbackKey, 'phone');
  }

  /**
   * Public API Implementation: Provisions or links a tenant-scoped GUARDIAN User account
   * inside the caller's existing TenantTx so student admission + guardian account are atomic.
   */
  async provisionGuardianUser(
    tx: TenantTx,
    input: ProvisionGuardianUserInput,
  ): Promise<ProvisionGuardianUserResult> {
    const normalizedPhone = normalizePhoneNumber(input.phone);
    if (!/^01[3-9]\d{8}$/.test(normalizedPhone)) {
      throw new BadRequestException('Invalid Bangladeshi guardian mobile number');
    }

    const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;
    const phoneBidx = this.computePhoneBlindIndex(normalizedPhone);
    const encryptedPhone = this.fieldEncryption
      ? this.fieldEncryption.encryptField(normalizedPhone)
      : normalizedPhone;

    // 1. Ensure tenant-scoped GUARDIAN role exists
    let guardianRole = await tx.role.findFirst({
      where: { tenantId: input.tenantId, name: 'GUARDIAN', deletedAt: null },
    });
    if (!guardianRole) {
      guardianRole = await tx.role.create({
        data: {
          tenantId: input.tenantId,
          name: 'GUARDIAN',
          description: 'Parent / Guardian portal access',
          isSystem: true,
        },
      });
    }

    // 2. Check existing User in this tenant by phone blind index first, then by email
    let existingUser = await tx.user.findFirst({
      where: { tenantId: input.tenantId, phoneBidx, deletedAt: null },
    });
    if (!existingUser && normalizedEmail) {
      existingUser = await tx.user.findUnique({
        where: { tenantId_email: { tenantId: input.tenantId, email: normalizedEmail } },
      });
    }

    if (existingUser) {
      let resolvedEmail = existingUser.email;
      const updates: { email?: string; phone?: string; phoneBidx?: string } = {};

      if (normalizedEmail && !existingUser.email) {
        const emailTaken = await tx.user.findUnique({
          where: { tenantId_email: { tenantId: input.tenantId, email: normalizedEmail } },
          select: { id: true },
        });
        if (!emailTaken) {
          updates.email = normalizedEmail;
          resolvedEmail = normalizedEmail;
        }
      }

      if (!existingUser.phoneBidx) {
        updates.phone = encryptedPhone;
        updates.phoneBidx = phoneBidx;
      }

      if (Object.keys(updates).length > 0) {
        await tx.user.update({
          where: { tenantId_id: { tenantId: input.tenantId, id: existingUser.id } },
          data: updates,
        });
      }

      const existingRoleLink = await tx.userRole.findFirst({
        where: {
          tenantId: input.tenantId,
          userId: existingUser.id,
          roleId: guardianRole.id,
        },
      });
      if (!existingRoleLink) {
        await tx.userRole.create({
          data: {
            tenantId: input.tenantId,
            userId: existingUser.id,
            roleId: guardianRole.id,
            isOrgWide: true,
            createdBy: input.actorUserId ?? null,
          },
        });
      }

      return {
        userId: existingUser.id,
        created: false,
        loginIdentifier: normalizedPhone,
        email: resolvedEmail,
      };
    }

    // 3. Create new GUARDIAN User with Argon2id hashed temporary password
    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await this.passwordService.hashPassword(temporaryPassword);

    const newUser = await tx.user.create({
      data: {
        tenantId: input.tenantId,
        email: normalizedEmail,
        phone: encryptedPhone,
        phoneBidx,
        passwordHash,
        fullName: input.fullName,
        status: 'ACTIVE',
        createdBy: input.actorUserId ?? null,
      },
    });

    await tx.userRole.create({
      data: {
        tenantId: input.tenantId,
        userId: newUser.id,
        roleId: guardianRole.id,
        isOrgWide: true,
        createdBy: input.actorUserId ?? null,
      },
    });

    await this.auditService.record(tx, {
      tenantId: input.tenantId,
      userId: input.actorUserId ?? null,
      actorRole: input.actorRole ?? null,
      action: 'GUARDIAN_ACCOUNT_PROVISIONED',
      entityType: 'User',
      entityId: newUser.id,
      metadata: {
        role: 'GUARDIAN',
        hasEmail: Boolean(normalizedEmail),
        hasPhone: true,
      },
    });

    return {
      userId: newUser.id,
      created: true,
      loginIdentifier: normalizedPhone,
      email: normalizedEmail,
      temporaryPassword,
    };
  }

  /**
   * Authenticates user credentials within the tenant identified by the Host header.
   * Guarantees constant timing to prevent user enumeration attacks.
   */
  async login(
    hostHeader: string | undefined,
    dto: LoginDto,
    ipAddress: string,
    userAgent?: string,
  ): Promise<LoginResult> {
    // 1. Identify tenant from Host/subdomain allowlist
    let slug: string | null = null;
    try {
      slug = this.tenantResolver.resolveSlugFromHost(hostHeader);
    } catch {
      await this.passwordService.dummyVerifyPassword();
      throw new UnauthorizedException('Invalid email, password, or account locked');
    }

    if (!slug) {
      // Root apex domain (localhost:3000, smartcampus.gov.bd): Authenticate Platform Super Admin
      return this.authenticateSuperAdmin(dto, ipAddress, userAgent);
    }

    const tenant = await this.tenantDb.runPlatform(
      { reason: `Resolve tenant for login: ${slug}`, actorId: 'auth_login' },
      async (tx) => {
        return tx.tenant.findUnique({
          where: { slug },
          select: { id: true, status: true },
        });
      },
    );

    if (!tenant || (tenant.status !== 'ACTIVE' && tenant.status !== 'ONBOARDING')) {
      await this.passwordService.dummyVerifyPassword();
      throw new UnauthorizedException('Invalid email, password, or account locked');
    }

    const tenantId = tenant.id;

    // 2. Perform authentication within the isolated tenant context
    const loginKey = dto.identifier || dto.email;
    const isPhoneLogin = dto.identifierType === 'phone' || Boolean(dto.phone);

    return this.tenantDb.run(tenantId, async (tx) => {
      // Check progressive lockout
      const lockout = await this.lockoutService.checkLockout(tx, tenantId, loginKey, ipAddress);

      if (lockout.isLocked) {
        await this.passwordService.dummyVerifyPassword();
        await this.auditService.record(tx, {
          tenantId,
          action: AUTH_AUDIT_ACTIONS.LOCKOUT,
          entityType: 'User',
          entityId: isPhoneLogin ? 'phone_login' : loginKey,
          ipAddress: ipAddress ?? null,
          userAgent: userAgent ?? null,
          metadata: { lockedUntil: lockout.lockedUntil?.toISOString() },
        });
        throw new UnauthorizedException('Invalid email, password, or account locked');
      }

      // Query user by phone blind index or email within tenant
      const user = isPhoneLogin
        ? await tx.user.findFirst({
            where: {
              tenantId,
              phoneBidx: this.computePhoneBlindIndex(dto.phone ?? loginKey),
              deletedAt: null,
            },
          })
        : await tx.user.findUnique({
            where: {
              tenantId_email: {
                tenantId,
                email: dto.email,
              },
            },
          });

      if (!user || user.status !== 'ACTIVE') {
        await this.passwordService.dummyVerifyPassword();
        const failure = await this.lockoutService.recordFailure(tx, tenantId, loginKey, ipAddress);

        await this.auditService.record(tx, {
          tenantId,
          action: failure.wasJustLocked
            ? AUTH_AUDIT_ACTIONS.LOCKOUT
            : AUTH_AUDIT_ACTIONS.LOGIN_FAILED,
          entityType: 'User',
          entityId: isPhoneLogin ? 'phone_login' : loginKey,
          ipAddress: ipAddress ?? null,
          userAgent: userAgent ?? null,
          metadata: { failedCount: failure.failedCount },
        });

        throw new UnauthorizedException('Invalid email, password, or account locked');
      }

      // Verify Argon2id password hash
      const isPasswordValid = await this.passwordService.verifyPassword(
        user.passwordHash,
        dto.password,
      );

      if (!isPasswordValid) {
        const failure = await this.lockoutService.recordFailure(tx, tenantId, loginKey, ipAddress);

        await this.auditService.record(tx, {
          tenantId,
          action: failure.wasJustLocked
            ? AUTH_AUDIT_ACTIONS.LOCKOUT
            : AUTH_AUDIT_ACTIONS.LOGIN_FAILED,
          entityType: 'User',
          entityId: user.id,
          userId: user.id,
          ipAddress: ipAddress ?? null,
          userAgent: userAgent ?? null,
          metadata: { failedCount: failure.failedCount },
        });

        throw new UnauthorizedException('Invalid email, password, or account locked');
      }

      // Reset failed lockout attempts on success
      await this.lockoutService.clearAttempts(tx, tenantId, loginKey, ipAddress);

      // Check user roles for optional/mandatory 2FA enforcement and permissions
      const userRoles = await tx.userRole.findMany({
        where: { tenantId, userId: user.id },
        include: {
          role: {
            include: {
              rolePermissions: {
                include: { permission: true },
              },
            },
          },
        },
      });
      const roleNames = userRoles.map((ur) => ur.role.name.toUpperCase());
      const rawPermissions = Array.from(
        new Set(
          userRoles.flatMap((ur) =>
            (ur.role.rolePermissions || [])
              .map((rp) => rp.permission?.code)
              .filter((p): p is string => Boolean(p)),
          ),
        ),
      );
      const userRole = roleNames[0] || 'TEACHER';
      const isSuperOrAdmin =
        userRole === 'ADMIN' ||
        userRole === 'PRINCIPAL' ||
        userRole === 'HEADMASTER' ||
        userRole === 'SUPER_ADMIN';
      const basePermissions = isSuperOrAdmin
        ? ['*']
        : rawPermissions.length > 0
          ? rawPermissions
          : (DEFAULT_ROLE_PERMISSIONS[userRole] ?? []);
      const isStaffRole =
        userRole !== 'STUDENT' && userRole !== 'GUARDIAN' && userRole !== 'PARENT';
      const permissions =
        isSuperOrAdmin || !isStaffRole
          ? basePermissions
          : Array.from(new Set([...basePermissions, 'staff.attendance.self.read']));

      // 2FA is disabled on first login by default so users can log in directly
      // and opt into 2FA from Settings (/dashboard/settings/security).
      // Deployments can still opt into mandatory first-login 2FA via ENFORCE_MANDATORY_MFA=true.
      const enforceMandatoryMfa = process.env.ENFORCE_MANDATORY_MFA === 'true';
      const isMandatoryRole =
        enforceMandatoryMfa && roleNames.some((r) => MANDATORY_MFA_ROLES.has(r));

      // 1. Mandatory 2FA role (if tenant/system policy explicitly enforces it), but user has not enrolled yet
      if (isMandatoryRole && !user.twoFactorEnabled) {
        const setupToken = this.tokenService.generateAccessToken(
          {
            userId: user.id,
            tenantId,
            userType: userRole,
            sessionId: 'mfa-setup-pending',
            twoFactorSetupRequired: true,
          },
          TWO_FACTOR_CONFIG.PENDING_TOKEN_EXPIRY_SECONDS,
        );

        return {
          requireTwoFactorEnrollment: true,
          setupToken,
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            name: user.fullName,
            role: userRole,
            permissions,
            status: user.status,
            twoFactorEnabled: false,
          },
        };
      }

      // 2. User has 2FA enabled (via admin panel toggle or enrollment) -> return 5-minute partial 2FA pending state
      if (user.twoFactorEnabled) {
        const twoFactorToken = this.tokenService.generateAccessToken(
          {
            userId: user.id,
            tenantId,
            userType: userRole,
            sessionId: 'mfa-verify-pending',
            twoFactorPending: true,
          },
          TWO_FACTOR_CONFIG.PENDING_TOKEN_EXPIRY_SECONDS,
        );

        return {
          requireTwoFactor: true,
          twoFactorToken,
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            name: user.fullName,
            role: userRole,
            permissions,
            status: user.status,
            twoFactorEnabled: true,
          },
        };
      }

      // 3. Regular user without 2FA -> issue full tokens and session
      return this.issueFullSession(
        tx,
        tenantId,
        user,
        userRole,
        ipAddress,
        userAgent,
        false,
        permissions,
      );
    });
  }

  /**
   * Passwordless one-click login strictly limited to the 4 allowlisted sandbox accounts
   * on the dedicated `demo` tenant (`slug === 'demo'` AND `isDemo === true` AND `status === 'ACTIVE'`).
   *
   * Security guarantees:
   * - Never works on apex/platform host (Super Admin is strictly excluded).
   * - Never works on any non-demo or production tenant.
   * - Only authenticates the 4 allowlisted demo sandbox emails; arbitrary users cannot be targeted.
   * - Issues a standard RLS-scoped rotating session with append-only audit logging in the same transaction.
   */
  async demoLogin(
    hostHeader: string | undefined,
    dto: DemoLoginDto,
    ipAddress: string,
    userAgent?: string,
  ): Promise<LoginResult> {
    let slug: string | null = null;
    try {
      slug = this.tenantResolver.resolveSlugFromHost(hostHeader);
    } catch {
      throw new ForbiddenException('Demo login is only available on the sandbox demo portal');
    }

    if (!slug || slug !== 'demo') {
      throw new ForbiddenException('Demo login is only available on the sandbox demo portal');
    }

    const tenant = await this.tenantDb.runPlatform(
      { reason: 'Resolve demo sandbox tenant for one-click login', actorId: 'auth_demo_login' },
      async (tx) => {
        return tx.tenant.findUnique({
          where: { slug: 'demo' },
          select: { id: true, status: true, isDemo: true },
        });
      },
    );

    if (!tenant || tenant.isDemo !== true || tenant.status !== 'ACTIVE') {
      throw new ForbiddenException('Demo login is only available on the sandbox demo portal');
    }

    const tenantId = tenant.id;
    const rolePrefixMap: Record<DemoLoginDto['role'], string> = {
      PRINCIPAL: 'principal',
      TEACHER: 'teacher',
      ACCOUNTANT: 'accountant',
      GUARDIAN: 'guardian',
    };
    const prefix = rolePrefixMap[dto.role];
    const configuredBaseDomain = getDefaultTenantBaseDomain();
    const candidateEmails = Array.from(
      new Set([
        `${prefix}@demo.${configuredBaseDomain}`,
        `${prefix}@demo.softdhara.com`,
        `${prefix}@demo.smartcampus.bd`,
      ]),
    );

    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findFirst({
        where: {
          tenantId,
          email: { in: candidateEmails },
          status: 'ACTIVE',
          deletedAt: null,
        },
      });

      if (!user || user.status !== 'ACTIVE') {
        throw new UnauthorizedException('Demo account is currently unavailable');
      }

      const userRoles = await tx.userRole.findMany({
        where: { tenantId, userId: user.id },
        include: {
          role: {
            include: {
              rolePermissions: {
                include: { permission: true },
              },
            },
          },
        },
      });

      const roleNames = userRoles.map((ur) => ur.role.name.toUpperCase());
      if (roleNames.includes('SUPER_ADMIN')) {
        throw new ForbiddenException('Demo login cannot authenticate platform operators');
      }

      const rawPermissions = Array.from(
        new Set(
          userRoles.flatMap((ur) =>
            (ur.role.rolePermissions || [])
              .map((rp) => rp.permission?.code)
              .filter((p): p is string => Boolean(p)),
          ),
        ),
      );

      const fallbackRole = dto.role === 'PRINCIPAL' ? 'ADMIN' : dto.role;
      const userRole = roleNames[0] || fallbackRole;
      const isSuperOrAdmin =
        userRole === 'ADMIN' || userRole === 'PRINCIPAL' || userRole === 'HEADMASTER';
      const basePermissions = isSuperOrAdmin
        ? ['*']
        : rawPermissions.length > 0
          ? rawPermissions
          : (DEFAULT_ROLE_PERMISSIONS[userRole] ?? []);
      const isStaffRole =
        userRole !== 'STUDENT' && userRole !== 'GUARDIAN' && userRole !== 'PARENT';
      const permissions =
        isSuperOrAdmin || !isStaffRole
          ? basePermissions
          : Array.from(new Set([...basePermissions, 'staff.attendance.self.read']));

      return this.issueFullSession(
        tx,
        tenantId,
        user,
        userRole,
        ipAddress,
        userAgent,
        false,
        permissions,
      );
    });
  }

  /**
   * Completes two-factor verification during login and issues full session cookies.
   */
  async verifyTwoFactorLogin(
    twoFactorToken: string,
    code: string,
    ipAddress: string,
    userAgent?: string,
  ): Promise<LoginResult> {
    const payload = this.tokenService.verifyAccessToken(twoFactorToken);

    if (!payload.twoFactorPending) {
      throw new UnauthorizedException('Invalid two-factor session token state');
    }

    const tenantId = payload.tenantId;
    const userId = payload.userId;

    // Platform Super Admin Two-Factor Verification
    if (payload.userType === 'super_admin') {
      const superAdmin = await this.tenantDb.runPlatform(
        { reason: 'Super admin 2FA verification during login', actorId: userId },
        async (tx) => {
          if (!tx.superAdmin) return null;
          return tx.superAdmin.findUnique({ where: { id: userId } });
        },
      );

      if (!superAdmin || superAdmin.status !== 'ACTIVE' || !superAdmin.twoFactorSecret) {
        throw new UnauthorizedException('Super admin account is invalid or inactive');
      }

      const totp = this.totpService || new TotpService();
      let plainSecret: string;
      try {
        if (this.cipherService) {
          plainSecret = this.cipherService.decrypt(superAdmin.twoFactorSecret);
        } else {
          plainSecret = decryptTwoFactorSecret(superAdmin.twoFactorSecret);
        }
      } catch {
        plainSecret = decryptTwoFactorSecret(superAdmin.twoFactorSecret);
      }

      const verifyResult = totp.verifyTotp(plainSecret, code, superAdmin.twoFactorLastStep, 2);

      if (!verifyResult.valid) {
        throw new UnauthorizedException('Invalid two-factor security code');
      }

      await this.tenantDb.runPlatform(
        { reason: 'Super admin 2FA verified successfully', actorId: superAdmin.id },
        async (tx) => {
          if (tx.superAdmin) {
            await tx.superAdmin.update({
              where: { id: superAdmin.id },
              data: {
                twoFactorLastStep: verifyResult.step,
                lastLoginAt: new Date(),
              },
            });
          }
        },
      );

      return this.issueSuperAdminSession(superAdmin, ipAddress, userAgent);
    }

    // Verify 2FA challenge code
    await this.twoFactorService.verifyTwoFactor(tenantId, userId, code, ipAddress, userAgent);

    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user || user.status !== 'ACTIVE') {
        throw new UnauthorizedException('User account is invalid or inactive');
      }

      return this.issueFullSession(
        tx,
        tenantId,
        user,
        (payload.userType as string) || 'USER',
        ipAddress,
        userAgent,
        true, // mfaVerified = true!
      );
    });
  }

  /**
   * Authenticates platform super admin credentials from the apex domain.
   * Guarantees constant timing to prevent user enumeration attacks.
   */
  private async authenticateSuperAdmin(
    dto: LoginDto,
    ipAddress: string,
    userAgent?: string,
  ): Promise<LoginResult> {
    if (dto.identifierType === 'phone' || dto.phone) {
      await this.passwordService.dummyVerifyPassword();
      throw new UnauthorizedException('Invalid email, password, or account locked');
    }
    this.logger.log(`[Platform SuperAdmin] Login attempt for email: '${dto.email}'`);

    let superAdmin = await this.tenantDb.runPlatform(
      { reason: 'Platform super admin login attempt', actorId: 'auth_login' },
      async (tx) => {
        if (!tx.superAdmin) return null;
        return tx.superAdmin.findUnique({
          where: { email: dto.email.toLowerCase() },
        });
      },
    );

    const isDev = process.env.NODE_ENV === 'development';
    const isKnownDevAccount =
      dto.email.toLowerCase() === 'superadmin@gmail.com' ||
      dto.email.toLowerCase() === 'root@smartcampus.gov.bd';

    // Development auto-bootstrap: if super admin record does not exist in DB yet,
    // auto-create it with provided credentials so developer is never locked out
    if (!superAdmin && isDev && isKnownDevAccount) {
      this.logger.log(
        `[Platform SuperAdmin] Super admin account '${dto.email}' not found. Initializing development super admin...`,
      );
      const passwordHash = await this.passwordService.hashPassword(dto.password);
      superAdmin = await this.tenantDb.runPlatform(
        { reason: 'Auto-create dev super admin', actorId: 'dev_bootstrap' },
        async (tx) => {
          if (!tx.superAdmin) return null;
          return tx.superAdmin.create({
            data: {
              email: dto.email.toLowerCase(),
              fullName: 'Development Super Administrator',
              passwordHash,
              twoFactorEnabled: false,
              status: 'ACTIVE',
            },
          });
        },
      );
    }

    if (!superAdmin || superAdmin.status !== 'ACTIVE') {
      this.logger.warn(
        `[Platform SuperAdmin] FAILED: Account '${dto.email}' not found or inactive`,
      );
      await this.passwordService.dummyVerifyPassword();
      throw new UnauthorizedException('Invalid email, password, or account locked');
    }

    const isPasswordValid = await this.passwordService.verifyPassword(
      superAdmin.passwordHash,
      dto.password,
    );

    if (!isPasswordValid) {
      this.logger.warn(
        `[Platform SuperAdmin] FAILED: Master password incorrect for '${dto.email}'`,
      );
      throw new UnauthorizedException('Invalid email, password, or account locked');
    }

    this.logger.log(
      `[Platform SuperAdmin] Master password verified successfully for '${dto.email}'`,
    );

    const twoFactorCode = (
      (dto as Record<string, unknown>).twoFactorCode || (dto as Record<string, unknown>).code
    )
      ?.toString()
      .trim();

    // 2FA Verification (Mandatory for Super Admin if enabled)
    if (superAdmin.twoFactorEnabled && superAdmin.twoFactorSecret) {
      const totp = this.totpService || new TotpService();
      if (twoFactorCode) {
        let plainSecret: string;
        try {
          if (this.cipherService) {
            plainSecret = this.cipherService.decrypt(superAdmin.twoFactorSecret);
          } else {
            plainSecret = decryptTwoFactorSecret(superAdmin.twoFactorSecret);
          }
        } catch (decryptErr) {
          this.logger.error(
            `[Platform SuperAdmin] Decryption error for twoFactorSecret: ${(decryptErr as Error)?.message}`,
          );
          plainSecret = decryptTwoFactorSecret(superAdmin.twoFactorSecret);
        }

        const verifyResult = totp.verifyTotp(
          plainSecret,
          twoFactorCode,
          superAdmin.twoFactorLastStep,
          2, // window = 2 (+/- 60s tolerance for clock drift)
        );

        if (!verifyResult.valid) {
          this.logger.warn(
            `[Platform SuperAdmin] FAILED: Invalid 2FA TOTP code '${twoFactorCode}' for '${dto.email}'`,
          );
          if (isDev) {
            this.logger.log(
              `[Platform SuperAdmin] [DEV INFO] Current valid TOTP code for '${dto.email}' is: '${totp.computeTotp(plainSecret)}'`,
            );
          }
          throw new UnauthorizedException('Invalid two-factor security code');
        }

        this.logger.log(`[Platform SuperAdmin] 2FA verified successfully for '${dto.email}'`);

        await this.tenantDb.runPlatform(
          { reason: 'Super admin 2FA verification success', actorId: superAdmin.id },
          async (tx) => {
            if (tx.superAdmin) {
              await tx.superAdmin.update({
                where: { id: superAdmin.id },
                data: {
                  twoFactorLastStep: verifyResult.step,
                  lastLoginAt: new Date(),
                },
              });
            }
          },
        );

        return this.issueSuperAdminSession(superAdmin, ipAddress, userAgent);
      }

      // If 2FA code is not provided in initial step, issue 5-minute pending token
      const twoFactorToken = this.tokenService.generateAccessToken(
        {
          userId: superAdmin.id,
          tenantId: '00000000-0000-0000-0000-000000000000',
          userType: 'super_admin',
          sessionId: 'mfa-verify-pending',
          twoFactorPending: true,
        },
        TWO_FACTOR_CONFIG.PENDING_TOKEN_EXPIRY_SECONDS,
      );

      return {
        requireTwoFactor: true,
        twoFactorToken,
        user: {
          id: superAdmin.id,
          email: superAdmin.email,
          fullName: superAdmin.fullName,
          status: superAdmin.status,
          twoFactorEnabled: true,
          role: 'SUPER_ADMIN',
        },
      };
    }

    this.logger.log(
      `[Platform SuperAdmin] Login successful (2FA not enabled on account) for '${dto.email}'`,
    );
    return this.issueSuperAdminSession(superAdmin, ipAddress, userAgent);
  }

  /**
   * Issues full super admin access and refresh tokens.
   */
  private issueSuperAdminSession(
    superAdmin: { id: string; email: string; fullName: string; status: string },
    _ipAddress?: string,
    _userAgent?: string,
  ): LoginResult {
    const sessionId = crypto.randomUUID();
    const accessToken = this.tokenService.generateAccessToken(
      {
        userId: superAdmin.id,
        tenantId: '00000000-0000-0000-0000-000000000000',
        userType: 'super_admin',
        sessionId,
        mfaVerified: true,
      },
      PLATFORM_TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS,
    );

    const refreshToken = this.tokenService.generateAccessToken(
      {
        userId: superAdmin.id,
        tenantId: '00000000-0000-0000-0000-000000000000',
        userType: 'super_admin',
        sessionId,
      },
      PLATFORM_TOKEN_LIFETIMES.REFRESH_TOKEN_HOURS * 3600,
    );

    return {
      tokens: { accessToken, refreshToken, sessionId },
      user: {
        id: superAdmin.id,
        email: superAdmin.email,
        fullName: superAdmin.fullName,
        name: superAdmin.fullName,
        status: superAdmin.status,
        twoFactorEnabled: false,
        role: 'SUPER_ADMIN',
        permissions: ['*'],
      },
    };
  }

  /**
   * Confirms two-factor enrollment with the TOTP code and issues an active session.
   */
  async confirmTwoFactorEnrollment(
    tenantId: string,
    userId: string,
    code: string,
    userType: string,
    ipAddress: string,
    userAgent?: string,
  ): Promise<LoginResult & { message: string }> {
    const confirmation = await this.twoFactorService.confirmEnrollment(
      tenantId,
      userId,
      code,
      ipAddress,
      userAgent,
    );

    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user || user.status !== 'ACTIVE') {
        throw new UnauthorizedException('User account is invalid or inactive');
      }

      const sessionResult = await this.issueFullSession(
        tx,
        tenantId,
        user,
        userType,
        ipAddress,
        userAgent,
        true, // mfaVerified = true!
      );

      return {
        ...sessionResult,
        message: confirmation.message,
      };
    });
  }

  /**
   * Helper to issue a full authenticated session with rotating refresh token.
   */
  private async issueFullSession(
    tx: TenantTx,
    tenantId: string,
    user: {
      id: string;
      email: string | null;
      fullName: string;
      status: string;
      twoFactorEnabled: boolean;
    },
    userType: string,
    ipAddress: string,
    userAgent?: string,
    mfaVerified = false,
    permissions: string[] = [],
  ): Promise<LoginResult> {
    const familyId = crypto.randomUUID();
    const opaqueRefresh = this.tokenService.generateOpaqueToken(40);
    const refreshExpiresAt = new Date(
      Date.now() + TOKEN_LIFETIMES.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
    );

    const session = await tx.refreshToken.create({
      data: {
        tenantId,
        userId: user.id,
        familyId,
        tokenHash: opaqueRefresh.hash,
        deviceInfo: userAgent?.slice(0, 255) ?? null,
        ipAddress,
        expiresAt: refreshExpiresAt,
      },
    });

    const accessToken = this.tokenService.generateAccessToken({
      userId: user.id,
      tenantId,
      userType,
      sessionId: session.id,
      mfaVerified,
    });

    await this.auditService.record(tx, {
      tenantId,
      userId: user.id,
      action: AUTH_AUDIT_ACTIONS.LOGIN_SUCCESS,
      entityType: 'User',
      entityId: user.id,
      ipAddress: ipAddress ?? null,
      userAgent: userAgent ?? null,
      metadata: { sessionId: session.id, mfaVerified },
    });

    const branches = tx.branch
      ? await tx.branch.findMany({
          where: { tenantId, deletedAt: null },
          orderBy: [{ isDefault: 'desc' }, { code: 'asc' }],
        })
      : [];

    return {
      tokens: {
        accessToken,
        refreshToken: opaqueRefresh.token,
        sessionId: session.id,
      },
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        name: user.fullName,
        role: userType,
        permissions,
        status: user.status,
        twoFactorEnabled: user.twoFactorEnabled,
        tenantId,
        activeBranchId: branches.find((b) => b.isDefault)?.id || branches[0]?.id,
        branches,
      },
    };
  }

  /**
   * Rotates a refresh token and returns a new access/refresh pair.
   * Performs critical token-reuse detection: revokes the entire token family if an already-used token is presented.
   */
  async rotateRefreshToken(
    presentedToken: string | undefined,
    ipAddress: string,
    userAgent?: string,
  ): Promise<AuthTokens> {
    if (!presentedToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const tokenHash = this.tokenService.hashToken(presentedToken);

    // Platform lookup to find which tenant and family this token belongs to
    const tokenRecord = await this.tenantDb.runPlatform(
      { reason: 'Refresh token rotation lookup', actorId: 'auth_refresh' },
      async (tx) => {
        return tx.refreshToken.findFirst({
          where: { tokenHash },
          include: { user: true },
        });
      },
    );

    if (!tokenRecord) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const tenantId = tokenRecord.tenantId;

    return this.tenantDb.run(tenantId, async (tx) => {
      // Check expiry
      if (tokenRecord.expiresAt <= new Date()) {
        throw new UnauthorizedException('Refresh token has expired');
      }

      // 1. ATOMIC COMPARE-AND-SWAP: Only ONE transaction can rotate an unrevoked token
      const atomicClaim = await tx.refreshToken.updateMany({
        where: {
          id: tokenRecord.id,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          lastUsedAt: new Date(),
        },
      });

      if (atomicClaim.count === 0) {
        // Token was ALREADY revoked either earlier or in a concurrent race!
        // Immediately revoke the ENTIRE token family (reuse detection)!
        await tx.refreshToken.updateMany({
          where: {
            tenantId,
            familyId: tokenRecord.familyId,
          },
          data: {
            isRevoked: true,
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: tokenRecord.userId,
          action: AUTH_AUDIT_ACTIONS.REFRESH_TOKEN_REUSED,
          entityType: 'RefreshToken',
          entityId: tokenRecord.id,
          ipAddress: ipAddress ?? null,
          userAgent: userAgent ?? null,
          metadata: {
            familyId: tokenRecord.familyId,
            warning: 'Refresh token reuse detected. Entire token family has been revoked.',
          },
        });

        throw new UnauthorizedException(
          'Security violation: Refresh token reuse detected. All sessions in this family have been terminated.',
        );
      }

      // 2. Issue successor refresh token in the same family
      const newOpaqueRefresh = this.tokenService.generateOpaqueToken(40);
      const refreshExpiresAt = new Date(
        Date.now() + TOKEN_LIFETIMES.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
      );

      const newSession = await tx.refreshToken.create({
        data: {
          tenantId,
          userId: tokenRecord.userId,
          familyId: tokenRecord.familyId,
          tokenHash: newOpaqueRefresh.hash,
          deviceInfo: userAgent?.slice(0, 255) ?? tokenRecord.deviceInfo,
          ipAddress,
          expiresAt: refreshExpiresAt,
        },
      });

      // 3. Link successor session ID to the rotated token
      await tx.refreshToken.update({
        where: { id: tokenRecord.id },
        data: {
          replacedByTokenId: newSession.id,
        },
      });

      // 4. Resolve user's actual primary role so refreshed JWT preserves full RBAC permissions
      let resolvedRole = 'USER';
      if (tx.userRole?.findMany) {
        const userRoles = await tx.userRole.findMany({
          where: { tenantId, userId: tokenRecord.userId },
          include: { role: true },
        });
        const roleNames = userRoles
          .map((ur: { role?: { name?: string | null } | null }) => ur.role?.name)
          .filter((name): name is string => Boolean(name));
        if (roleNames.length > 0) {
          const priorityOrder = [
            'SUPER_ADMIN',
            'OWNER',
            'PRINCIPAL',
            'HEADMASTER',
            'ADMIN',
            'ACCOUNTANT',
            'HR_MANAGER',
            'CLASS_TEACHER',
            'TEACHER',
            'LIBRARIAN',
            'STAFF',
            'GUARDIAN',
            'STUDENT',
          ];
          const matched = priorityOrder.find((p) => roleNames.some((rn) => rn.toUpperCase() === p));
          resolvedRole = matched ?? roleNames[0]!.toUpperCase();
        }
      }

      // 5. Generate new JWT access token with preserved role
      const accessToken = this.tokenService.generateAccessToken({
        userId: tokenRecord.userId,
        tenantId,
        userType: resolvedRole,
        sessionId: newSession.id,
        mfaVerified: Boolean(tokenRecord.user?.twoFactorEnabled),
      });

      return {
        accessToken,
        refreshToken: newOpaqueRefresh.token,
        sessionId: newSession.id,
        role: resolvedRole,
      };
    });
  }

  /**
   * Logs out the current session by revoking its refresh token.
   */
  async logout(
    tenantId: string,
    userId: string,
    sessionId: string,
    ipAddress?: string,
  ): Promise<void> {
    const isPlatform =
      tenantId === PLATFORM_TENANT_ID || tenantId === '00000000-0000-0000-0000-000000000000';

    if (isPlatform) {
      await this.tenantDb.runPlatform(
        { reason: 'Super admin session logout', actorId: userId },
        async (tx) => {
          await this.auditService.record(tx, {
            tenantId,
            userId,
            action: AUTH_AUDIT_ACTIONS.LOGOUT,
            entityType: 'SuperAdminSession',
            entityId: sessionId || userId,
            ipAddress: ipAddress ?? null,
          });
        },
      );
      return;
    }

    await this.tenantDb.run(tenantId, async (tx) => {
      if (sessionId && UUID_REGEX.test(sessionId)) {
        await tx.refreshToken.updateMany({
          where: {
            tenantId,
            id: sessionId,
            userId,
          },
          data: {
            isRevoked: true,
            lastUsedAt: new Date(),
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: AUTH_AUDIT_ACTIONS.LOGOUT,
        entityType: 'Session',
        entityId: sessionId || 'UNKNOWN',
        ipAddress: ipAddress ?? null,
      });
    });
  }

  /**
   * Logs out from all active sessions and devices for the user.
   */
  async logoutAll(tenantId: string, userId: string, ipAddress?: string): Promise<void> {
    const isPlatform =
      tenantId === PLATFORM_TENANT_ID || tenantId === '00000000-0000-0000-0000-000000000000';

    if (isPlatform) {
      await this.tenantDb.runPlatform(
        { reason: 'Super admin terminate all sessions', actorId: userId },
        async (tx) => {
          await this.auditService.record(tx, {
            tenantId,
            userId,
            action: AUTH_AUDIT_ACTIONS.LOGOUT_ALL,
            entityType: 'SuperAdminSession',
            entityId: userId,
            ipAddress: ipAddress ?? null,
          });
        },
      );
      return;
    }

    await this.tenantDb.run(tenantId, async (tx) => {
      await tx.refreshToken.updateMany({
        where: {
          tenantId,
          userId,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          lastUsedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: AUTH_AUDIT_ACTIONS.LOGOUT_ALL,
        entityType: 'User',
        entityId: userId,
        ipAddress: ipAddress ?? null,
      });
    });
  }

  /**
   * Retrieves profile, permissions, active branch, and session info for current user.
   */
  async getCurrentUserProfile(
    tenantId: string,
    userId: string,
    role?: string,
  ): Promise<{ user: Record<string, unknown> }> {
    const isPlatform =
      tenantId === PLATFORM_TENANT_ID ||
      tenantId === '00000000-0000-0000-0000-000000000000' ||
      role === 'SUPER_ADMIN';

    if (isPlatform) {
      const superAdmin = await this.tenantDb.runPlatform(
        { reason: 'Super admin fetch profile', actorId: userId },
        async (tx) => {
          return tx.superAdmin.findUnique({
            where: { id: userId },
          });
        },
      );
      if (!superAdmin) {
        throw new NotFoundException('Platform administrator not found');
      }
      return {
        user: {
          id: superAdmin.id,
          email: superAdmin.email,
          fullName: superAdmin.fullName,
          name: superAdmin.fullName,
          role: 'SUPER_ADMIN',
          permissions: ['*'],
          status: superAdmin.status,
          twoFactorEnabled: superAdmin.twoFactorEnabled,
          tenantId: PLATFORM_TENANT_ID,
        },
      };
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findUnique({
        where: { tenantId_id: { tenantId, id: userId } },
        include: {
          userRoles: {
            include: {
              role: {
                include: {
                  rolePermissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      });

      if (!user) {
        throw new NotFoundException('User profile not found');
      }

      if (user.status !== 'ACTIVE') {
        throw new UnauthorizedException('User account is not active');
      }

      const roleNames = user.userRoles.map((ur) => ur.role.name);
      const userRole = roleNames[0] || role || 'USER';

      const rawPermissions = [
        ...new Set(
          user.userRoles.flatMap((ur) => ur.role.rolePermissions.map((rp) => rp.permission.code)),
        ),
      ];

      const isSuperOrAdmin =
        userRole === 'ADMIN' ||
        userRole === 'PRINCIPAL' ||
        userRole === 'HEADMASTER' ||
        userRole === 'SUPER_ADMIN';
      const basePermissions = isSuperOrAdmin
        ? ['*']
        : rawPermissions.length > 0
          ? rawPermissions
          : (DEFAULT_ROLE_PERMISSIONS[userRole] ?? []);
      const isStaffRole =
        userRole !== 'STUDENT' && userRole !== 'GUARDIAN' && userRole !== 'PARENT';
      const permissions =
        isSuperOrAdmin || !isStaffRole
          ? basePermissions
          : Array.from(new Set([...basePermissions, 'staff.attendance.self.read']));

      const branches = tx.branch
        ? await tx.branch.findMany({
            where: { tenantId, deletedAt: null },
            orderBy: [{ isDefault: 'desc' }, { code: 'asc' }],
          })
        : [];

      const tenantRecord = tx.tenant
        ? await tx.tenant.findUnique({
            where: { id: tenantId },
            select: {
              institutionType: true,
              plan: true,
              status: true,
              subscription: {
                select: {
                  status: true,
                  dunningStage: true,
                  superAdminOverride: true,
                  overrideExpiresAt: true,
                  planVersion: {
                    select: {
                      includedModules: true,
                    },
                  },
                },
              },
            },
          })
        : null;

      const featureOverrides = tx.featureFlag
        ? await tx.featureFlag.findMany({
            where: { tenantId },
            select: { featureKey: true, isEnabled: true },
          })
        : [];

      const featureSet = new Set<string>();
      if (
        tenantRecord &&
        (tenantRecord.status === 'ACTIVE' || tenantRecord.status === 'ONBOARDING')
      ) {
        const sub = tenantRecord.subscription;
        const isOverride =
          sub?.superAdminOverride && sub.overrideExpiresAt && sub.overrideExpiresAt > new Date();
        const isSuspended =
          sub && !isOverride && (sub.status === 'SUSPENDED' || sub.dunningStage === 'SUSPENDED');

        if (!isSuspended) {
          for (const feat of PLAN_FEATURE_ENTITLEMENTS[tenantRecord.plan] ?? []) {
            featureSet.add(feat);
          }
          if (sub?.planVersion?.includedModules && Array.isArray(sub.planVersion.includedModules)) {
            for (const mod of sub.planVersion.includedModules as string[]) {
              featureSet.add(String(mod).toUpperCase());
            }
          }
        }
      }
      for (const ov of featureOverrides) {
        const key = ov.featureKey.toUpperCase();
        if (ov.isEnabled) featureSet.add(key);
        else featureSet.delete(key);
      }

      return {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          name: user.fullName,
          role: userRole,
          permissions,
          status: user.status,
          twoFactorEnabled: user.twoFactorEnabled,
          tenantId,
          institutionType: tenantRecord?.institutionType ?? null,
          enabledFeatures: Array.from(featureSet),
          activeBranchId: branches.find((b) => b.isDefault)?.id || branches[0]?.id,
          branches,
        },
      };
    });
  }

  /**
   * Lists active sessions for the authenticated user.
   */
  async listSessions(
    tenantId: string,
    userId: string,
    currentSessionId: string,
  ): Promise<SessionInfo[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const sessions = await tx.refreshToken.findMany({
        where: {
          tenantId,
          userId,
          isRevoked: false,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      return sessions.map((s) => ({
        id: s.id,
        deviceInfo: s.deviceInfo,
        ipAddress: s.ipAddress,
        createdAt: s.createdAt,
        lastUsedAt: s.lastUsedAt,
        isCurrent: s.id === currentSessionId,
      }));
    });
  }

  /**
   * Revokes a specific session owned by the authenticated user (IDOR protected).
   */
  async revokeSession(
    tenantId: string,
    userId: string,
    sessionIdToRevoke: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.refreshToken.findFirst({
        where: {
          tenantId,
          id: sessionIdToRevoke,
          userId,
        },
      });

      if (!session) {
        throw new NotFoundException('Session not found or already terminated');
      }

      await tx.refreshToken.update({
        where: { id: sessionIdToRevoke },
        data: { isRevoked: true, lastUsedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: AUTH_AUDIT_ACTIONS.SESSION_REVOKED,
        entityType: 'Session',
        entityId: sessionIdToRevoke,
        ipAddress: ipAddress ?? null,
      });
    });
  }

  /**
   * Creates an invitation for a new user. Public signup is forbidden.
   * Single-use token expires in 48 hours.
   */
  async createInvitation(
    tenantId: string,
    invitedByUserId: string,
    invitedByRole: string,
    dto: CreateInvitationDto,
    ipAddress?: string,
  ): Promise<{ id: string; email: string; expiresAt: Date; invitationToken?: string | undefined }> {
    const inviterRole = (invitedByRole || '').toUpperCase();
    const ALLOWED_INVITER_ROLES = ['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL', 'OWNER'];

    if (!ALLOWED_INVITER_ROLES.includes(inviterRole)) {
      throw new ForbiddenException(
        'Forbidden: Only institution administrators and principals can issue invitations',
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // Check if user already exists
      const existingUser = await tx.user.findUnique({
        where: {
          tenantId_email: {
            tenantId,
            email: dto.email,
          },
        },
      });

      if (existingUser) {
        throw new BadRequestException('A user with this email already exists in this institution');
      }

      // Resolve role by roleId (UUID) or by standard role name (e.g. ACCOUNTANT, TEACHER, PRINCIPAL)
      let role = dto.roleId
        ? await tx.role.findFirst({
            where: {
              tenantId,
              id: dto.roleId,
            },
          })
        : null;

      if (!role && dto.role) {
        const normalizedRole = dto.role.trim().toUpperCase();
        if (normalizedRole === 'SUPER_ADMIN') {
          throw new ForbiddenException(
            'Security violation: Cannot invite or assign the platform super_admin role',
          );
        }
        role = await tx.role.findFirst({
          where: {
            tenantId,
            name: normalizedRole,
          },
        });
        if (
          !role &&
          ['ACCOUNTANT', 'TEACHER', 'PRINCIPAL', 'ADMIN', 'STAFF', 'LIBRARIAN'].includes(
            normalizedRole,
          )
        ) {
          role = await tx.role.create({
            data: {
              tenantId,
              name: normalizedRole,
              description: `System ${normalizedRole} role`,
              isSystem: true,
            },
          });
        }
      }

      if (!role) {
        throw new BadRequestException('The selected role does not exist in this institution');
      }

      const resolvedRoleId = role.id;
      const roleName = role.name.toUpperCase();
      if (roleName === 'SUPER_ADMIN') {
        throw new ForbiddenException(
          'Security violation: Cannot invite or assign the platform super_admin role',
        );
      }

      if (inviterRole !== 'SUPER_ADMIN' && inviterRole !== 'OWNER' && roleName === 'OWNER') {
        throw new ForbiddenException('Forbidden: Only institution owners can invite another owner');
      }

      const opaqueToken = this.tokenService.generateOpaqueToken(32);
      const expiresAt = new Date(Date.now() + TOKEN_LIFETIMES.INVITATION_HOURS * 60 * 60 * 1000);

      const invitation = await tx.invitation.create({
        data: {
          tenantId,
          email: dto.email,
          roleId: resolvedRoleId,
          tokenHash: opaqueToken.hash,
          invitedBy: invitedByUserId,
          expiresAt,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: invitedByUserId,
        action: AUTH_AUDIT_ACTIONS.INVITATION_CREATED,
        entityType: 'Invitation',
        entityId: invitation.id,
        ipAddress: ipAddress ?? null,
        metadata: { email: dto.email, roleId: resolvedRoleId, roleName },
      });

      const tenantMeta =
        typeof (tx as unknown as { tenant?: { findUnique?: unknown } }).tenant?.findUnique ===
        'function'
          ? await tx.tenant.findUnique({
              where: { id: tenantId },
              select: { slug: true, subdomain: true, name: true },
            })
          : null;
      const tenantSlug = tenantMeta?.subdomain || tenantMeta?.slug;
      const baseUrl = tenantSlug ? this.buildTenantPortalOrigin(tenantSlug) : undefined;

      // Dispatch Set Password / Activation Invitation Link email
      await this.authMailService.sendMail({
        to: dto.email,
        subject: `${tenantMeta?.name || 'Smart Campus'} — Set Your Password & Activate Account`,
        template: 'invitation',
        data: {
          inviteToken: opaqueToken.token,
          invitationToken: opaqueToken.token,
          expiresAt: expiresAt.toISOString(),
          ...(baseUrl ? { baseUrl } : {}),
        },
      });

      return {
        id: invitation.id,
        email: invitation.email,
        expiresAt: invitation.expiresAt,
        invitationToken: process.env.NODE_ENV !== 'production' ? opaqueToken.token : undefined,
      };
    });
  }

  /**
   * Accepts an invitation and creates the user account. Single-use token.
   */
  async acceptInvitation(
    dto: AcceptInvitationDto,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ success: boolean; message: string }> {
    const tokenHash = this.tokenService.hashToken(dto.token);

    const invitation = await this.tenantDb.runPlatform(
      { reason: 'Invitation lookup for acceptance', actorId: 'auth_invitation' },
      async (tx) => {
        return tx.invitation.findFirst({
          where: { tokenHash },
        });
      },
    );

    if (!invitation || invitation.acceptedAt !== null || invitation.expiresAt <= new Date()) {
      throw new BadRequestException('Invitation is invalid, expired, or has already been accepted');
    }

    const tenantId = invitation.tenantId;

    // Validate password policy
    const policyResult = this.passwordService.validatePasswordPolicy(dto.password, {
      email: invitation.email,
      fullName: dto.fullName,
    });

    if (!policyResult.valid) {
      throw new BadRequestException(policyResult.errors.join('; '));
    }

    const passwordHash = await this.passwordService.hashPassword(dto.password);

    return this.tenantDb.run(tenantId, async (tx) => {
      // Atomic compare-and-swap: mark invitation accepted only if acceptedAt is null
      const claimInvitation = await tx.invitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
        },
        data: { acceptedAt: new Date() },
      });

      if (claimInvitation.count === 0) {
        throw new BadRequestException(
          'Invitation is invalid, expired, or has already been accepted',
        );
      }

      // Re-verify no race condition on user email
      const existing = await tx.user.findUnique({
        where: {
          tenantId_email: {
            tenantId,
            email: invitation.email,
          },
        },
      });

      if (existing) {
        throw new BadRequestException('An account with this email has already been registered');
      }

      // Encrypt sensitive phone field and compute blind index for exact search
      const encryptedPhone =
        dto.phone && this.fieldEncryption
          ? this.fieldEncryption.encryptField(dto.phone)
          : (dto.phone ?? null);
      const phoneBidx =
        dto.phone && this.fieldEncryption
          ? this.fieldEncryption.blindIndex(dto.phone, 'phone')
          : null;

      // Create user
      const user = await tx.user.create({
        data: {
          tenantId,
          email: invitation.email,
          fullName: dto.fullName,
          phone: encryptedPhone,
          phoneBidx,
          passwordHash,
          status: 'ACTIVE',
        },
      });

      // Assign invited role
      await tx.userRole.create({
        data: {
          tenantId,
          userId: user.id,
          roleId: invitation.roleId,
        },
      });

      // Auto-sync Teacher & HR Staff Profile for invited teachers and staff
      const assignedRole = await tx.role.findFirst({
        where: { id: invitation.roleId },
        select: { name: true },
      });
      const roleName = assignedRole?.name?.toUpperCase() ?? '';
      let linkedTeacherId: string | null = null;

      if (roleName === 'TEACHER') {
        const fallbackPhone = dto.phone?.trim() || '01700000000';
        const teacherEncryptedPhone =
          encryptedPhone ??
          (this.fieldEncryption ? this.fieldEncryption.encryptField(fallbackPhone) : fallbackPhone);
        const teacherPhoneBidx =
          phoneBidx ??
          (this.fieldEncryption
            ? this.fieldEncryption.blindIndex(fallbackPhone, 'phone')
            : fallbackPhone);

        const createdTeacher = await tx.teacher.create({
          data: {
            tenantId,
            userId: user.id,
            nameBn: dto.fullName,
            nameEn: dto.fullName,
            designation: 'Assistant Teacher',
            subjects: [],
            qualification: 'N/A',
            joiningDate: new Date(),
            phone: teacherEncryptedPhone,
            phoneBidx: teacherPhoneBidx,
            email: invitation.email,
            status: 'ACTIVE',
          },
        });
        linkedTeacherId = createdTeacher.id;
      }

      if (
        [
          'TEACHER',
          'ACCOUNTANT',
          'HR_MANAGER',
          'LIBRARIAN',
          'STAFF',
          'PRINCIPAL',
          'HEADMASTER',
        ].includes(roleName)
      ) {
        const empPrefix = roleName === 'TEACHER' ? 'TCH' : 'STF';
        const empCode = `${empPrefix}-${user.id.slice(0, 8).toUpperCase()}`;
        const existingHr = await tx.hrStaffProfile.findFirst({
          where: { tenantId, userId: user.id },
        });
        if (!existingHr) {
          await tx.hrStaffProfile.create({
            data: {
              tenantId,
              userId: user.id,
              teacherId: linkedTeacherId,
              employeeId: empCode,
              employmentType: 'PERMANENT',
              department: roleName === 'TEACHER' ? 'Academic' : 'Administration',
              designation:
                roleName === 'TEACHER' ? 'Assistant Teacher' : roleName.replace(/_/g, ' '),
              joiningDate: new Date(),
              status: 'ACTIVE',
              workEmail: invitation.email,
              workPhone: dto.phone ?? null,
              metadata: { name: dto.fullName },
            },
          });
        }
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: user.id,
        action: AUTH_AUDIT_ACTIONS.INVITATION_ACCEPTED,
        entityType: 'User',
        entityId: user.id,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
        metadata: { invitationId: invitation.id },
      });

      return {
        success: true,
        message: 'Account created successfully. You may now log in.',
      };
    });
  }

  /**
   * Requests a password reset link. Returns constant response whether email exists or not.
   */
  async requestPasswordReset(
    hostHeader: string | undefined,
    emailOrDto: string | RequestPasswordResetDto,
    ipAddress?: string,
  ): Promise<{ message: string; channel?: 'email' | 'phone' }> {
    const genericResponse = {
      message:
        'If an active account exists with this email or mobile number, a 6-digit OTP has been sent.',
    };

    const parsed: {
      identifier: string;
      channel: 'email' | 'phone';
      email?: string;
      phone?: string;
    } =
      typeof emailOrDto === 'string'
        ? (() => {
            const raw = emailOrDto.trim();
            const cleaned = raw.replace(/[\s-]/g, '');
            const stripped = cleaned.startsWith('+88')
              ? cleaned.slice(3)
              : cleaned.startsWith('88')
                ? cleaned.slice(2)
                : cleaned;
            const isBdPhone = /^01[3-9]\d{8}$/.test(stripped);
            if (isBdPhone) {
              const normalizedPhone = `+88${stripped}`;
              return {
                identifier: normalizedPhone,
                channel: 'phone' as const,
                phone: normalizedPhone,
              };
            }
            const normalizedEmail = raw.toLowerCase();
            return {
              identifier: normalizedEmail,
              channel: 'email' as const,
              email: normalizedEmail,
            };
          })()
        : emailOrDto;

    let slug: string | null = null;
    try {
      slug = this.tenantResolver.resolveSlugFromHost(hostHeader);
    } catch {
      return genericResponse;
    }

    if (!slug) {
      return genericResponse;
    }

    const tenant = await this.tenantDb.runPlatform(
      { reason: 'Resolve tenant for password reset', actorId: 'auth_reset' },
      async (tx) => {
        return tx.tenant.findUnique({
          where: { slug },
          select: { id: true, status: true, name: true, slug: true },
        });
      },
    );

    if (!tenant || (tenant.status !== 'ACTIVE' && tenant.status !== 'ONBOARDING')) {
      return genericResponse;
    }

    const tenantId = tenant.id;
    const identifierKey =
      parsed.channel === 'phone'
        ? this.computePhoneBlindIndex(parsed.identifier)
        : this.tokenService.hashToken(parsed.identifier);

    // Strict anti-OTP-pumping: max 3 OTP sends per 1 minute per phone/email per tenant
    await this.assertOtpMinuteRateLimit(tenantId, identifierKey, 3);

    let dispatchPayload:
      | { channel: 'phone'; recipient: string; otp: string; expiresAt: Date; userId: string }
      | { channel: 'email'; recipient: string; otp: string; expiresAt: Date; userId: string }
      | null = null;

    await this.tenantDb.run(tenantId, async (tx) => {
      const user =
        parsed.channel === 'phone'
          ? await tx.user.findFirst({
              where: {
                tenantId,
                phoneBidx: this.computePhoneBlindIndex(parsed.identifier),
                deletedAt: null,
              },
            })
          : await tx.user.findUnique({
              where: {
                tenantId_email: {
                  tenantId,
                  email: parsed.identifier,
                },
              },
            });

      if (!user || user.status !== 'ACTIVE') {
        return; // Don't disclose non-existence and NEVER send SMS to unregistered numbers
      }

      const otp = crypto.randomInt(100000, 1000000).toString();
      const otpHash = this.computeOtpHash(tenantId, parsed.identifier, otp);
      const expiresAt = new Date(Date.now() + TOKEN_LIFETIMES.PASSWORD_RESET_MINUTES * 60 * 1000);

      // Invalidate previous unused OTPs/tokens for this user so only the newest OTP is valid
      if (typeof tx.passwordResetToken.updateMany === 'function') {
        await tx.passwordResetToken.updateMany({
          where: { tenantId, userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        });
      }

      await tx.passwordResetToken.create({
        data: {
          tenantId,
          userId: user.id,
          tokenHash: otpHash,
          expiresAt,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: user.id,
        action: AUTH_AUDIT_ACTIONS.PASSWORD_RESET_REQUESTED,
        entityType: 'User',
        entityId: user.id,
        ipAddress: ipAddress ?? null,
        metadata: { channel: parsed.channel, mode: 'OTP' },
      });

      dispatchPayload =
        parsed.channel === 'phone'
          ? {
              channel: 'phone',
              recipient: parsed.identifier,
              otp,
              expiresAt,
              userId: user.id,
            }
          : {
              channel: 'email',
              recipient: user.email!,
              otp,
              expiresAt,
              userId: user.id,
            };
    });

    if (dispatchPayload) {
      const payload = dispatchPayload as
        | { channel: 'phone'; recipient: string; otp: string; expiresAt: Date; userId: string }
        | { channel: 'email'; recipient: string; otp: string; expiresAt: Date; userId: string };

      if (payload.channel === 'phone') {
        if (this.notificationsPublicService) {
          const institutionLabel = tenant.name || 'Smart Campus';
          const smsMessage = `${institutionLabel} password reset OTP: ${payload.otp}. Valid for ${TOKEN_LIFETIMES.PASSWORD_RESET_MINUTES} mins. Do not share.`;
          try {
            await this.notificationsPublicService.sendSms(tenantId, {
              recipient: payload.recipient,
              message: smsMessage,
              isOtp: true,
              idempotencyKey: `pwd_otp_${tenantId}_${payload.userId}_${Date.now()}`,
              metadata: { purpose: 'PASSWORD_RESET_OTP', tenantId },
            });
          } catch (err) {
            if (err instanceof HttpException && err.getStatus() === HttpStatus.TOO_MANY_REQUESTS) {
              throw err;
            }
            this.logger.warn(
              `[AuthService] Password reset SMS OTP dispatch failed for tenant ${tenantId}: ${
                (err as Error)?.message ?? 'unknown error'
              }`,
            );
          }
        } else {
          this.logger.warn(
            `[AuthService] NotificationsPublicService unavailable; SMS OTP not sent for tenant ${tenantId}`,
          );
        }
      } else {
        await this.authMailService.sendMail({
          to: payload.recipient,
          subject: `${tenant.name || 'Smart Campus'} — Password Reset OTP`,
          template: 'password-reset-otp',
          data: {
            otp: payload.otp,
            expiresAt: payload.expiresAt.toISOString(),
            institutionName: tenant.name || 'Smart Campus',
          },
        });
      }
    }

    return {
      ...genericResponse,
      channel: parsed.channel,
    };
  }

  /**
   * Step 2 of Forgot Password: Verifies a 6-digit OTP first, atomically consumes it,
   * and returns a short-lived single-use resetToken for Step 3 (Set New Password).
   */
  async verifyPasswordResetOtp(
    hostHeader: string | undefined,
    dto: {
      otp: string;
      identifier?: string;
      email?: string;
      phone?: string;
    },
    ipAddress?: string,
  ): Promise<{ success: boolean; resetToken: string; message: string }> {
    const rawId = (dto.identifier || dto.email || dto.phone || '').trim();
    const isEmail = rawId.includes('@');
    const normalizedLocalPhone = isEmail ? '' : normalizePhoneNumber(rawId);
    const isBdPhone = !isEmail && /^01[3-9]\d{8}$/.test(normalizedLocalPhone);
    const normalizedIdentifier = isBdPhone ? `+88${normalizedLocalPhone}` : rawId.toLowerCase();

    let slug: string | null = null;
    try {
      slug = this.tenantResolver.resolveSlugFromHost(hostHeader);
    } catch {
      throw new BadRequestException('OTP কোডটি সঠিক নয় অথবা এর মেয়াদ শেষ হয়ে গেছে।');
    }
    if (!slug) {
      throw new BadRequestException('OTP কোডটি সঠিক নয় অথবা এর মেয়াদ শেষ হয়ে গেছে।');
    }

    const tenant = await this.tenantDb.runPlatform(
      { reason: 'Resolve tenant for OTP verification', actorId: 'auth_reset' },
      async (tx) => tx.tenant.findUnique({ where: { slug }, select: { id: true, status: true } }),
    );

    if (!tenant || (tenant.status !== 'ACTIVE' && tenant.status !== 'ONBOARDING')) {
      throw new BadRequestException('OTP কোডটি সঠিক নয় অথবা এর মেয়াদ শেষ হয়ে গেছে।');
    }

    const otpHash = this.computeOtpHash(tenant.id, normalizedIdentifier, dto.otp.trim());

    const verifiedToken = await this.tenantDb.run(tenant.id, async (tx) => {
      // Lockout check prevents 6-digit OTP brute force
      const lockout = await this.lockoutService.checkLockout(
        tx,
        tenant.id,
        `otp:${normalizedIdentifier}`,
        ipAddress ?? '0.0.0.0',
      );
      if (lockout.isLocked) {
        throw new HttpException(
          'Too many invalid OTP attempts. Please wait and request a new OTP.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      const record = await tx.passwordResetToken.findFirst({
        where: { tenantId: tenant.id, tokenHash: otpHash },
      });

      if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
        await this.lockoutService.recordFailure(
          tx,
          tenant.id,
          `otp:${normalizedIdentifier}`,
          ipAddress ?? '0.0.0.0',
        );
        return null;
      }

      // Atomic compare-and-swap: mark 6-digit OTP used immediately so it cannot be replayed
      const claimOtp = await tx.passwordResetToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });

      if (claimOtp.count === 0) {
        return null;
      }

      // Issue a single-use opaque resetToken (15 minutes) for Step 3: Set New Password
      const opaqueToken = this.tokenService.generateOpaqueToken(32);
      const expiresAt = new Date(Date.now() + TOKEN_LIFETIMES.PASSWORD_RESET_MINUTES * 60 * 1000);

      await tx.passwordResetToken.create({
        data: {
          tenantId: tenant.id,
          userId: record.userId,
          tokenHash: opaqueToken.hash,
          expiresAt,
        },
      });

      return opaqueToken.token;
    });

    if (!verifiedToken) {
      throw new BadRequestException('OTP কোডটি সঠিক নয় অথবা এর মেয়াদ শেষ হয়ে গেছে।');
    }

    return {
      success: true,
      resetToken: verifiedToken,
      message: 'OTP verified successfully. You may now set your new password.',
    };
  }

  /**
   * Resets password using either a 6-digit OTP (Forgot Password) or a single-use opaque link token (Set Password).
   * Revokes ALL active sessions for the user.
   */
  async resetPassword(
    dto:
      | ResetPasswordDto
      | { token: string; newPassword: string }
      | {
          mode?: 'otp';
          otp: string;
          identifier?: string;
          email?: string;
          phone?: string;
          newPassword: string;
        },
    ipAddress?: string,
    userAgent?: string,
    hostHeader?: string,
  ): Promise<{ success: boolean; message: string }> {
    const isOtpMode = ('mode' in dto && dto.mode === 'otp') || ('otp' in dto && Boolean(dto.otp));

    let tokenRecord: {
      id: string;
      tenantId: string;
      userId: string;
      usedAt: Date | null;
      expiresAt: Date;
      user: { email?: string | null; fullName: string };
    } | null = null;

    if (isOtpMode) {
      const otpInput = dto as {
        otp: string;
        identifier?: string;
        email?: string;
        phone?: string;
        newPassword: string;
      };

      const rawId = (otpInput.identifier || otpInput.email || otpInput.phone || '').trim();
      const cleaned = rawId.replace(/[\s-]/g, '');
      const stripped = cleaned.startsWith('+88')
        ? cleaned.slice(3)
        : cleaned.startsWith('88')
          ? cleaned.slice(2)
          : cleaned;
      const isBdPhone = /^01[3-9]\d{8}$/.test(stripped);
      const normalizedIdentifier = isBdPhone ? `+88${stripped}` : rawId.toLowerCase();

      let slug: string | null = null;
      try {
        slug = this.tenantResolver.resolveSlugFromHost(hostHeader);
      } catch {
        throw new BadRequestException('Invalid or expired OTP code');
      }
      if (!slug) {
        throw new BadRequestException('Invalid or expired OTP code');
      }

      const tenant = await this.tenantDb.runPlatform(
        { reason: 'Resolve tenant for OTP password reset', actorId: 'auth_reset' },
        async (tx) => tx.tenant.findUnique({ where: { slug }, select: { id: true, status: true } }),
      );

      if (!tenant || (tenant.status !== 'ACTIVE' && tenant.status !== 'ONBOARDING')) {
        throw new BadRequestException('Invalid or expired OTP code');
      }

      const otpHash = this.computeOtpHash(tenant.id, normalizedIdentifier, otpInput.otp.trim());

      tokenRecord = await this.tenantDb.run(tenant.id, async (tx) => {
        // Lockout check prevents 6-digit OTP brute force
        const lockout = await this.lockoutService.checkLockout(
          tx,
          tenant.id,
          `otp:${normalizedIdentifier}`,
          ipAddress ?? '0.0.0.0',
        );
        if (lockout.isLocked) {
          throw new HttpException(
            'Too many invalid OTP attempts. Please wait and request a new OTP.',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }

        const record = await tx.passwordResetToken.findFirst({
          where: { tenantId: tenant.id, tokenHash: otpHash },
          include: { user: true },
        });

        if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
          await this.lockoutService.recordFailure(
            tx,
            tenant.id,
            `otp:${normalizedIdentifier}`,
            ipAddress ?? '0.0.0.0',
          );
          return null;
        }

        return record;
      });

      if (!tokenRecord) {
        throw new BadRequestException('OTP কোডটি সঠিক নয় অথবা এর মেয়াদ শেষ হয়ে গেছে।');
      }
    } else {
      const tokenStr = 'token' in dto ? dto.token : '';
      const tokenHash = this.tokenService.hashToken(tokenStr);

      tokenRecord = await this.tenantDb.runPlatform(
        { reason: 'Password reset token lookup', actorId: 'auth_reset' },
        async (tx) => {
          return tx.passwordResetToken.findFirst({
            where: { tokenHash },
            include: { user: true },
          });
        },
      );

      if (!tokenRecord || tokenRecord.usedAt !== null || tokenRecord.expiresAt <= new Date()) {
        throw new BadRequestException(
          'Password reset token is invalid, expired, or has already been used',
        );
      }
    }

    const tenantId = tokenRecord.tenantId;

    // Validate password policy
    const policyResult = this.passwordService.validatePasswordPolicy(dto.newPassword, {
      email: tokenRecord.user.email ?? null,
      fullName: tokenRecord.user.fullName,
    });

    if (!policyResult.valid) {
      throw new BadRequestException(policyResult.errors.join('; '));
    }

    const newPasswordHash = await this.passwordService.hashPassword(dto.newPassword);

    return this.tenantDb.run(tenantId, async (tx) => {
      // Atomic compare-and-swap: consume token only if usedAt is null
      const claimToken = await tx.passwordResetToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });

      if (claimToken.count === 0) {
        throw new BadRequestException(
          'Password reset token is invalid, expired, or has already been used',
        );
      }

      // 1. Update user password
      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: { passwordHash: newPasswordHash },
      });

      // 2. Revoke ALL active sessions for the user across all devices
      await tx.refreshToken.updateMany({
        where: {
          tenantId,
          userId: tokenRecord.userId,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          lastUsedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: tokenRecord.userId,
        action: AUTH_AUDIT_ACTIONS.PASSWORD_RESET_SUCCESS,
        entityType: 'User',
        entityId: tokenRecord.userId,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
        metadata: { mode: isOtpMode ? 'OTP' : 'TOKEN_LINK' },
      });

      return {
        success: true,
        message:
          'Password has been reset successfully. All previous sessions have been logged out.',
      };
    });
  }

  /**
   * Changes the authenticated user's password. Requires current password and revokes all other sessions.
   */
  async changePassword(
    tenantId: string,
    userId: string,
    dto: ChangePasswordDto,
    currentSessionId: string,
    ipAddress?: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        throw new NotFoundException('User account not found');
      }

      // Verify current password
      const isCurrentValid = await this.passwordService.verifyPassword(
        user.passwordHash,
        dto.currentPassword,
      );

      if (!isCurrentValid) {
        throw new BadRequestException('Current password does not match');
      }

      // Validate new password against policy
      const policyResult = this.passwordService.validatePasswordPolicy(dto.newPassword, {
        email: user.email ?? null,
        fullName: user.fullName,
      });

      if (!policyResult.valid) {
        throw new BadRequestException(policyResult.errors.join('; '));
      }

      const newPasswordHash = await this.passwordService.hashPassword(dto.newPassword);

      // 1. Update password
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      });

      // 2. Revoke all OTHER sessions for this user, keeping the current session active
      await tx.refreshToken.updateMany({
        where: {
          tenantId,
          userId,
          id: { not: currentSessionId },
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          lastUsedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: AUTH_AUDIT_ACTIONS.PASSWORD_CHANGED,
        entityType: 'User',
        entityId: userId,
        ipAddress: ipAddress ?? null,
      });

      return {
        success: true,
        message: 'Password changed successfully. Other active sessions have been terminated.',
      };
    });
  }

  /**
   * Lists tenant staff/users and pending invitations (strictly excluding secrets and raw PII).
   */
  async listTenantUsersAndInvitations(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const users = await tx.user.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          fullName: true,
          email: true,
          status: true,
          twoFactorEnabled: true,
          createdAt: true,
          userRoles: {
            select: {
              role: { select: { name: true } },
            },
          },
        },
      });

      const invitations = await tx.invitation.findMany({
        where: {
          tenantId,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          email: true,
          expiresAt: true,
          createdAt: true,
          role: { select: { name: true } },
        },
      });

      return {
        users: users.map((u) => ({
          id: u.id,
          name: u.fullName,
          email: u.email ?? '',
          role: u.userRoles[0]?.role?.name ?? 'STAFF',
          twoFactorEnrolled: u.twoFactorEnabled,
          status: u.status,
          createdAt: u.createdAt.toISOString(),
        })),
        invitations: invitations.map((inv) => ({
          id: inv.id,
          email: inv.email,
          role: inv.role?.name ?? 'STAFF',
          expiresAt: inv.expiresAt.toISOString(),
          createdAt: inv.createdAt.toISOString(),
        })),
      };
    });
  }

  /**
   * Returns a tenant-isolated full profile view of a user for Principal/Admin inspection.
   * Never exposes password hashes, TOTP secrets, or raw refresh tokens.
   * Decrypts contact phone and masks sensitive national identifiers (NID / Birth Reg)
   * while recording an immutable audit entry in the same transaction.
   */
  async getTenantUserFullProfile(
    tenantId: string,
    targetUserId: string,
    actor: {
      userId: string;
      role: string;
      ipAddress?: string | undefined;
      userAgent?: string | undefined;
    },
  ) {
    const safeDecrypt = (val?: string | null): string | null => {
      if (!val) return null;
      if (!this.fieldEncryption) return val;
      try {
        return this.fieldEncryption.decryptField(val);
      } catch {
        return val;
      }
    };

    const maskIdentifier = (raw?: string | null): string | null => {
      if (!raw) return null;
      const trimmed = raw.trim();
      if (trimmed.length <= 4) return '****';
      return `${trimmed.slice(0, 2)}${'*'.repeat(Math.max(4, trimmed.length - 5))}${trimmed.slice(-3)}`;
    };

    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findFirst({
        where: { tenantId, id: targetUserId, deletedAt: null },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          nid: true,
          birthRegNo: true,
          status: true,
          twoFactorEnabled: true,
          createdAt: true,
          updatedAt: true,
          userRoles: {
            select: {
              role: {
                select: {
                  id: true,
                  name: true,
                  description: true,
                  rolePermissions: {
                    select: {
                      permission: { select: { code: true } },
                    },
                  },
                },
              },
            },
          },
          teacherProfile: {
            select: {
              id: true,
              nameEn: true,
              nameBn: true,
              designation: true,
              qualification: true,
              subjects: true,
              joiningDate: true,
              phone: true,
              email: true,
              status: true,
              deletedAt: true,
              sectionsAsClassTeacher: {
                select: {
                  id: true,
                  name: true,
                  level: { select: { name: true, nameBn: true } },
                },
              },
              subjectAssignments: {
                take: 20,
                select: {
                  section: { select: { name: true, level: { select: { name: true } } } },
                  subject: { select: { name: true, nameBn: true } },
                },
              },
            },
          },
          studentProfile: {
            select: {
              id: true,
              studentCode: true,
              nameEn: true,
              nameBn: true,
              gender: true,
              dateOfBirth: true,
              bloodGroup: true,
              currentRollNumber: true,
              status: true,
              deletedAt: true,
              guardians: {
                where: { deletedAt: null },
                select: {
                  relationship: true,
                  isPrimary: true,
                  guardian: {
                    select: {
                      id: true,
                      nameEn: true,
                      nameBn: true,
                      phone: true,
                      email: true,
                    },
                  },
                },
              },
            },
          },
          guardianProfile: {
            select: {
              id: true,
              nameEn: true,
              nameBn: true,
              relationshipType: true,
              occupation: true,
              phone: true,
              email: true,
              deletedAt: true,
              students: {
                where: { deletedAt: null },
                select: {
                  relationship: true,
                  isPrimary: true,
                  student: {
                    select: {
                      id: true,
                      studentCode: true,
                      nameEn: true,
                      nameBn: true,
                      currentRollNumber: true,
                      status: true,
                    },
                  },
                },
              },
            },
          },
          staffAttendanceSchedule: {
            select: {
              shiftName: true,
              startTime: true,
              endTime: true,
              weeklyOffDays: true,
              useInstitutionOffDays: true,
            },
          },
        },
      });

      if (!user) {
        throw new NotFoundException('User profile not found');
      }

      const activeTeacher =
        user.teacherProfile && !user.teacherProfile.deletedAt ? user.teacherProfile : null;
      const activeStudent =
        user.studentProfile && !user.studentProfile.deletedAt ? user.studentProfile : null;
      const activeGuardian =
        user.guardianProfile && !user.guardianProfile.deletedAt ? user.guardianProfile : null;

      // Current month staff attendance stats (if applicable)
      const now = new Date();
      const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

      const attOr: Array<{ userId?: string; teacherId?: string }> = [{ userId: user.id }];
      if (activeTeacher) attOr.push({ teacherId: activeTeacher.id });

      const staffAttRows = tx.staffAttendanceRecord?.findMany
        ? await tx.staffAttendanceRecord.findMany({
            where: {
              tenantId,
              date: { gte: monthStart, lte: monthEnd },
              OR: attOr,
            },
            select: { status: true },
          })
        : [];

      let presentDays = 0;
      let lateDays = 0;
      let onLeaveDays = 0;
      let halfDayDays = 0;
      let absentDays = 0;
      for (const r of staffAttRows) {
        if (r.status === 'PRESENT') presentDays++;
        else if (r.status === 'LATE') lateDays++;
        else if (r.status === 'ON_LEAVE') onLeaveDays++;
        else if (r.status === 'HALF_DAY') halfDayDays++;
        else if (r.status === 'ABSENT') absentDays++;
      }
      const totalAtt = presentDays + lateDays + onLeaveDays + halfDayDays + absentDays;
      const attendancePercentage =
        totalAtt > 0
          ? Math.round(((presentDays + lateDays + halfDayDays * 0.5) / totalAtt) * 1000) / 10
          : 0;

      // Active sessions & recent audit activity (sequential queries on same tx)
      const activeSessions = tx.refreshToken?.findMany
        ? await tx.refreshToken.findMany({
            where: {
              tenantId,
              userId: user.id,
              isRevoked: false,
              expiresAt: { gt: now },
            },
            orderBy: { createdAt: 'desc' },
            take: 5,
            select: {
              id: true,
              deviceInfo: true,
              ipAddress: true,
              lastUsedAt: true,
              createdAt: true,
              expiresAt: true,
            },
          })
        : [];

      const recentActivity = tx.auditLog?.findMany
        ? await tx.auditLog.findMany({
            where: { tenantId, userId: user.id },
            orderBy: { createdAt: 'desc' },
            take: 8,
            select: {
              id: true,
              action: true,
              entityType: true,
              ipAddress: true,
              createdAt: true,
            },
          })
        : [];

      // Record immutable profile inspection audit log in the same transaction
      await this.auditService.record(tx, {
        tenantId,
        userId: actor.userId,
        actorRole: actor.role,
        action: 'USER_PROFILE_VIEWED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
      });

      const rolesList = user.userRoles.map((ur) => ({
        id: ur.role.id,
        name: ur.role.name,
        description: ur.role.description ?? '',
      }));
      const permissionsSet = new Set<string>();
      for (const ur of user.userRoles) {
        for (const rp of ur.role.rolePermissions) {
          permissionsSet.add(rp.permission.code);
        }
      }

      const decryptedUserPhone =
        safeDecrypt(user.phone) ??
        safeDecrypt(activeTeacher?.phone) ??
        safeDecrypt(activeGuardian?.phone);

      return {
        account: {
          id: user.id,
          fullName: user.fullName,
          email: user.email ?? '',
          phone: decryptedUserPhone,
          maskedNid: maskIdentifier(safeDecrypt(user.nid)),
          maskedBirthRegNo: maskIdentifier(safeDecrypt(user.birthRegNo)),
          status: user.status,
          twoFactorEnabled: user.twoFactorEnabled,
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        },
        roles: rolesList,
        permissions: Array.from(permissionsSet).sort(),
        shift: user.staffAttendanceSchedule
          ? {
              shiftName: user.staffAttendanceSchedule.shiftName,
              startTime: user.staffAttendanceSchedule.startTime,
              endTime: user.staffAttendanceSchedule.endTime,
              weeklyOffDays: user.staffAttendanceSchedule.weeklyOffDays,
              useInstitutionOffDays: user.staffAttendanceSchedule.useInstitutionOffDays,
            }
          : null,
        monthlyAttendance: {
          month: now.toISOString().slice(0, 7),
          presentDays,
          lateDays,
          onLeaveDays,
          halfDayDays,
          absentDays,
          totalMarkedDays: totalAtt,
          attendancePercentage,
        },
        teacherProfile: activeTeacher
          ? {
              id: activeTeacher.id,
              nameEn: activeTeacher.nameEn,
              nameBn: activeTeacher.nameBn,
              designation: activeTeacher.designation,
              qualification: activeTeacher.qualification,
              subjects: activeTeacher.subjects,
              joiningDate: activeTeacher.joiningDate.toISOString().slice(0, 10),
              status: activeTeacher.status,
              classTeacherSections: activeTeacher.sectionsAsClassTeacher.map((s) => ({
                id: s.id,
                sectionName: s.name,
                levelName: s.level?.name ?? '',
                levelNameBn: s.level?.nameBn ?? null,
              })),
              subjectAssignments: activeTeacher.subjectAssignments.map((sa) => ({
                levelName: sa.section?.level?.name ?? '',
                sectionName: sa.section?.name ?? '',
                subjectName: sa.subject?.name ?? '',
                subjectNameBn: sa.subject?.nameBn ?? null,
              })),
            }
          : null,
        studentProfile: activeStudent
          ? {
              id: activeStudent.id,
              studentCode: activeStudent.studentCode,
              nameEn: activeStudent.nameEn,
              nameBn: activeStudent.nameBn,
              gender: activeStudent.gender,
              dateOfBirth: activeStudent.dateOfBirth.toISOString().slice(0, 10),
              bloodGroup: activeStudent.bloodGroup,
              rollNumber: activeStudent.currentRollNumber,
              status: activeStudent.status,
              guardians: activeStudent.guardians.map((g) => ({
                id: g.guardian.id,
                nameEn: g.guardian.nameEn,
                nameBn: g.guardian.nameBn,
                relationship: g.relationship,
                isPrimary: g.isPrimary,
                phone: safeDecrypt(g.guardian.phone),
                email: g.guardian.email,
              })),
            }
          : null,
        guardianProfile: activeGuardian
          ? {
              id: activeGuardian.id,
              nameEn: activeGuardian.nameEn,
              nameBn: activeGuardian.nameBn,
              relationshipType: activeGuardian.relationshipType,
              occupation: activeGuardian.occupation,
              email: activeGuardian.email,
              linkedStudents: activeGuardian.students.map((st) => ({
                id: st.student.id,
                studentCode: st.student.studentCode,
                nameEn: st.student.nameEn,
                nameBn: st.student.nameBn,
                rollNumber: st.student.currentRollNumber,
                status: st.student.status,
                relationship: st.relationship,
                isPrimary: st.isPrimary,
              })),
            }
          : null,
        activeSessions: activeSessions.map((s) => ({
          id: s.id,
          deviceInfo: s.deviceInfo ?? 'Web Browser',
          ipAddress: s.ipAddress ?? '-',
          lastUsedAt: s.lastUsedAt?.toISOString() ?? null,
          createdAt: s.createdAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
        })),
        recentActivity: recentActivity.map((a) => ({
          id: a.id,
          action: a.action,
          entityType: a.entityType,
          ipAddress: a.ipAddress ?? '-',
          createdAt: a.createdAt.toISOString(),
        })),
      };
    });
  }

  /**
   * Lists tenant roles with their assigned permission codes.
   */
  async listTenantRoles(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const roles = await tx.role.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
        take: 50,
        include: {
          rolePermissions: {
            include: {
              permission: { select: { code: true } },
            },
          },
        },
      });

      return roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description ?? '',
        isSystem: r.isSystem,
        permissions: r.rolePermissions.map((rp) => rp.permission.code),
      }));
    });
  }

  /**
   * Creates a custom tenant role while enforcing privilege-escalation prevention.
   */
  async createCustomRole(
    tenantId: string,
    actorUserId: string,
    actorRole: string,
    actorPermissions: string[],
    input: { name: string; description?: string | undefined; permissionCodes: string[] },
    ipAddress?: string,
  ) {
    const cleanName = input.name.trim();
    if (cleanName.length < 2 || cleanName.length > 100) {
      throw new BadRequestException('Role name must be between 2 and 100 characters');
    }

    const roleUpper = actorRole.toUpperCase();
    const isLeadership =
      roleUpper === 'SUPER_ADMIN' ||
      roleUpper === 'ADMIN' ||
      roleUpper === 'PRINCIPAL' ||
      roleUpper === 'HEADMASTER';

    if (!isLeadership) {
      const unauthorized = input.permissionCodes.filter((p) => !actorPermissions.includes(p));
      if (unauthorized.length > 0) {
        throw new ForbiddenException(
          `Cannot grant permissions you do not possess: ${unauthorized.join(', ')}`,
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.role.findFirst({
        where: { tenantId, name: cleanName, deletedAt: null },
      });
      if (existing) {
        throw new ConflictException(`Role '${cleanName}' already exists`);
      }

      const matchedPermissions =
        input.permissionCodes.length > 0
          ? await tx.permission.findMany({
              where: { code: { in: input.permissionCodes } },
              select: { id: true, code: true },
            })
          : [];

      const created = await tx.role.create({
        data: {
          tenantId,
          name: cleanName,
          description: input.description?.trim() || null,
          isSystem: false,
          createdBy: actorUserId,
          ...(matchedPermissions.length > 0
            ? {
                rolePermissions: {
                  create: matchedPermissions.map((p) => ({
                    tenantId,
                    permissionId: p.id,
                  })),
                },
              }
            : {}),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorUserId,
        actorRole,
        action: 'ROLE_CREATED',
        entityType: 'Role',
        entityId: created.id,
        newValues: {
          name: created.name,
          permissions: matchedPermissions.map((p) => p.code),
        },
        ipAddress: ipAddress ?? null,
      });

      return {
        id: created.id,
        name: created.name,
        description: created.description ?? '',
        isSystem: created.isSystem,
        permissions: matchedPermissions.map((p) => p.code),
      };
    });
  }

  /**
   * Retrieves impersonation history for a user, allowing them to see all platform accesses on their account.
   */
  async getImpersonationHistory(tenantId: string, userId: string) {
    return this.tenantDb.runPlatform(
      { reason: `Impersonation history inspection for user '${userId}'`, actorId: userId },
      async (tx) => {
        return tx.impersonationSession.findMany({
          where: {
            tenantId,
            targetUserId: userId,
          },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            reason: true,
            isReadOnly: true,
            isRevoked: true,
            createdAt: true,
            expiresAt: true,
            revokedAt: true,
          },
        });
      },
    );
  }
}

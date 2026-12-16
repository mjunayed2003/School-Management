import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import { wrapSecret } from '../../../core/config/secret.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import { TenantResolverService } from '../../../core/tenancy/tenant-resolver.service.js';
import { TEST_TENANT_A, TEST_TENANT_B } from '../../../core/tenancy/test-utils/tenant-fixture.js';
import { AUTH_AUDIT_ACTIONS } from '../auth.constants.js';
import { demoLoginSchema } from '../dto/auth.dto.js';
import { AuthService } from '../auth.service.js';
import type { FakeMailService } from '../fake-mail.service.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { LockoutService } from '../lockout.service.js';
import { PasswordService } from '../password.service.js';
import { TokenService } from '../token.service.js';
import type { TwoFactorService } from '../two-factor.service.js';

describe('AuthModule Security & Compliance Test Suite', () => {
  const mockJwtSecret = 'super-secret-jwt-signing-key-for-testing-at-least-32-chars!';

  const mockConfigService = {
    get: (key: string) => {
      if (key === 'jwtAccessSecret') return wrapSecret(mockJwtSecret);
      return null;
    },
  } as unknown as ConfigService;

  let passwordService: PasswordService;
  let tokenService: TokenService;
  let lockoutService: LockoutService;
  let tenantResolver: TenantResolverService;
  let fakeMailService: FakeMailService;
  let recordedAudits: Array<{ action: string; metadata?: unknown; entityId?: string }>;
  let mockAuditService: AuditService;

  // In-memory test store per tenant
  let tenantsStore: Map<string, { id: string; slug: string; status: string; isDemo?: boolean }>;
  let usersStore: Map<
    string,
    {
      id: string;
      tenantId: string;
      email: string;
      fullName: string;
      passwordHash: string;
      status: string;
      twoFactorEnabled: boolean;
    }
  >;
  let refreshTokensStore: Map<
    string,
    {
      id: string;
      tenantId: string;
      userId: string;
      familyId: string;
      tokenHash: string;
      deviceInfo?: string | null;
      ipAddress?: string | null;
      isRevoked: boolean;
      expiresAt: Date;
      createdAt: Date;
      lastUsedAt?: Date | null;
    }
  >;
  let invitationsStore: Map<
    string,
    {
      id: string;
      tenantId: string;
      email: string;
      roleId: string;
      tokenHash: string;
      invitedBy: string;
      expiresAt: Date;
      acceptedAt: Date | null;
    }
  >;
  let passwordResetTokensStore: Map<
    string,
    {
      id: string;
      tenantId: string;
      userId: string;
      tokenHash: string;
      expiresAt: Date;
      usedAt: Date | null;
    }
  >;
  let superAdminStore: Map<string, any>;
  let loginAttemptsStore: Map<
    string,
    {
      id: string;
      tenantId: string;
      identifier: string;
      ipAddress: string;
      failedCount: number;
      lockedUntil: Date | null;
      lastFailedAt: Date;
    }
  >;

  let mockTenantDb: TenantDbService;
  let authService: AuthService;

  beforeEach(async () => {
    passwordService = new PasswordService();
    tokenService = new TokenService(mockConfigService);
    lockoutService = new LockoutService();
    fakeMailService = {
      sendMail: vi.fn().mockResolvedValue(undefined),
    } as unknown as FakeMailService;
    recordedAudits = [];

    mockAuditService = {
      record: vi.fn().mockImplementation(async (_tx, entry) => {
        recordedAudits.push(entry);
        return entry;
      }),
    } as unknown as AuditService;

    tenantsStore = new Map();
    usersStore = new Map();
    refreshTokensStore = new Map();
    invitationsStore = new Map();
    passwordResetTokensStore = new Map();
    loginAttemptsStore = new Map();
    superAdminStore = new Map();

    const superAdminPasswordHash = await passwordService.hashPassword('SuperAdminMaster2026!');
    superAdminStore.set('root@smartcampus.gov.bd', {
      id: 'super-admin-root-uuid',
      email: 'root@smartcampus.gov.bd',
      fullName: 'Root Platform Operator',
      passwordHash: superAdminPasswordHash,
      status: 'ACTIVE',
      twoFactorEnabled: false,
    });

    // Populate initial tenants
    tenantsStore.set(TEST_TENANT_A.tenantId, {
      id: TEST_TENANT_A.tenantId,
      slug: 'dhaka-school',
      status: 'ACTIVE',
    });
    tenantsStore.set(TEST_TENANT_B.tenantId, {
      id: TEST_TENANT_B.tenantId,
      slug: 'chittagong-college',
      status: 'ACTIVE',
    });

    // Populate a test user in Tenant A
    const passwordHash = await passwordService.hashPassword('DhakaCampus2026!Secure');
    usersStore.set('user-a-1', {
      id: 'user-a-1',
      tenantId: TEST_TENANT_A.tenantId,
      email: 'teacher@dhaka.edu.bd',
      fullName: 'Rashid Khan',
      passwordHash,
      status: 'ACTIVE',
      twoFactorEnabled: false,
    });

    const createTxMock = (currentTenantId?: string): Prisma.TransactionClient => {
      return {
        tenant: {
          findUnique: vi.fn().mockImplementation(async ({ where }) => {
            for (const t of tenantsStore.values()) {
              if (where.slug && t.slug === where.slug) return t;
              if (where.id && t.id === where.id) return t;
            }
            return null;
          }),
        },
        user: {
          findUnique: vi.fn().mockImplementation(async ({ where }) => {
            if (where.id) return usersStore.get(where.id) ?? null;
            if (where.tenantId_email) {
              const { tenantId, email } = where.tenantId_email;
              for (const u of usersStore.values()) {
                if (u.tenantId === tenantId && u.email === email) return u;
              }
            }
            return null;
          }),
          findFirst: vi.fn().mockImplementation(async ({ where }) => {
            for (const u of usersStore.values()) {
              if (where.tenantId && u.tenantId !== where.tenantId) continue;
              if (where.status && u.status !== where.status) continue;
              if (where.email?.in && !where.email.in.includes(u.email)) continue;
              if (typeof where.email === 'string' && u.email !== where.email) continue;
              return u;
            }
            return null;
          }),
          create: vi.fn().mockImplementation(async ({ data }) => {
            const id = `user-${Date.now()}`;
            const user = { id, ...data };
            usersStore.set(id, user);
            return user;
          }),
          update: vi.fn().mockImplementation(async ({ where, data }) => {
            const user = usersStore.get(where.id);
            if (user) {
              Object.assign(user, data);
            }
            return user;
          }),
        },
        userRole: {
          create: vi.fn().mockResolvedValue({ id: 'role-mapping-1' }),
          findMany: vi.fn().mockImplementation(async () => []),
        },
        role: {
          findFirst: vi.fn().mockImplementation(async ({ where }) => {
            if (where.tenantId === currentTenantId && where.id === 'valid-role-id') {
              return { id: 'valid-role-id', tenantId: currentTenantId, name: 'TEACHER' };
            }
            return null;
          }),
        },
        loginAttempt: {
          findUnique: vi.fn().mockImplementation(async ({ where }) => {
            const { tenantId, identifier, ipAddress } = where.tenantId_identifier_ipAddress;
            return loginAttemptsStore.get(`${tenantId}:${identifier}:${ipAddress}`) ?? null;
          }),
          findFirst: vi.fn().mockImplementation(async ({ where }) => {
            for (const att of loginAttemptsStore.values()) {
              if (where.tenantId && att.tenantId !== where.tenantId) continue;
              if (where.identifier && att.identifier !== where.identifier) continue;
              if (where.ipAddress && att.ipAddress !== where.ipAddress) continue;
              if (
                where.lockedUntil?.gt &&
                (!att.lockedUntil || att.lockedUntil <= where.lockedUntil.gt)
              )
                continue;
              return att;
            }
            return null;
          }),
          findMany: vi.fn().mockImplementation(async ({ where }) => {
            const results = [];
            for (const att of loginAttemptsStore.values()) {
              if (where.tenantId && att.tenantId !== where.tenantId) continue;
              if (where.identifier && att.identifier !== where.identifier) continue;
              if (where.ipAddress && att.ipAddress !== where.ipAddress) continue;
              results.push(att);
            }
            return results;
          }),
          upsert: vi.fn().mockImplementation(async ({ where, update, create }) => {
            const { tenantId, identifier, ipAddress } = where.tenantId_identifier_ipAddress;
            const key = `${tenantId}:${identifier}:${ipAddress}`;
            const existing = loginAttemptsStore.get(key);
            if (existing) {
              Object.assign(existing, update);
              return existing;
            }
            const record = { id: `attempt-${Date.now()}`, ...create };
            loginAttemptsStore.set(key, record);
            return record;
          }),
          updateMany: vi.fn().mockImplementation(async ({ where, data }) => {
            let count = 0;
            for (const att of loginAttemptsStore.values()) {
              if (where.tenantId && att.tenantId !== where.tenantId) continue;
              if (where.identifier && att.identifier !== where.identifier) continue;
              Object.assign(att, data);
              count++;
            }
            return { count };
          }),
          deleteMany: vi.fn().mockImplementation(async ({ where }) => {
            for (const [key, att] of loginAttemptsStore.entries()) {
              if (where.tenantId && att.tenantId !== where.tenantId) continue;
              if (where.identifier && att.identifier !== where.identifier) continue;
              if (where.ipAddress && att.ipAddress !== where.ipAddress) continue;
              loginAttemptsStore.delete(key);
            }
          }),
        },
        refreshToken: {
          create: vi.fn().mockImplementation(async ({ data }) => {
            const id = `session-${Date.now()}-${Math.random()}`;
            const record = { id, createdAt: new Date(), isRevoked: false, ...data };
            refreshTokensStore.set(id, record);
            return record;
          }),
          findFirst: vi.fn().mockImplementation(async ({ where }) => {
            for (const r of refreshTokensStore.values()) {
              if (where.tokenHash && r.tokenHash === where.tokenHash) {
                const user = usersStore.get(r.userId);
                return { ...r, user };
              }
              if (where.tenantId && r.tenantId !== where.tenantId) continue;
              if (where.id && r.id !== where.id) continue;
              if (where.userId && r.userId !== where.userId) continue;
              if (where.isRevoked !== undefined && r.isRevoked !== where.isRevoked) continue;
              const user = usersStore.get(r.userId);
              return { ...r, user };
            }
            return null;
          }),
          findMany: vi.fn().mockImplementation(async ({ where }) => {
            const results = [];
            for (const r of refreshTokensStore.values()) {
              if (where.tenantId && r.tenantId !== where.tenantId) continue;
              if (where.userId && r.userId !== where.userId) continue;
              if (where.isRevoked !== undefined && r.isRevoked !== where.isRevoked) continue;
              results.push(r);
            }
            return results;
          }),
          findUnique: vi.fn().mockImplementation(async ({ where }) => {
            return refreshTokensStore.get(where.id) ?? null;
          }),
          update: vi.fn().mockImplementation(async ({ where, data }) => {
            const record = refreshTokensStore.get(where.id);
            if (record) Object.assign(record, data);
            return record;
          }),
          updateMany: vi.fn().mockImplementation(async ({ where, data }) => {
            let count = 0;
            for (const r of refreshTokensStore.values()) {
              if (where.tenantId && r.tenantId !== where.tenantId) continue;
              if (where.userId && r.userId !== where.userId) continue;
              if (where.familyId && r.familyId !== where.familyId) continue;
              if (where.id?.not && r.id === where.id.not) continue;
              if (typeof where.id === 'string' && r.id !== where.id) continue;
              if (where.isRevoked !== undefined && r.isRevoked !== where.isRevoked) continue;
              Object.assign(r, data);
              count++;
            }
            return { count };
          }),
        },
        invitation: {
          create: vi.fn().mockImplementation(async ({ data }) => {
            const id = `invitation-${Date.now()}`;
            const inv = { id, acceptedAt: null, ...data };
            invitationsStore.set(id, inv);
            return inv;
          }),
          findFirst: vi.fn().mockImplementation(async ({ where }) => {
            for (const inv of invitationsStore.values()) {
              if (where.tokenHash && inv.tokenHash === where.tokenHash) return inv;
            }
            return null;
          }),
          update: vi.fn().mockImplementation(async ({ where, data }) => {
            const inv = invitationsStore.get(where.id);
            if (inv) Object.assign(inv, data);
            return inv;
          }),
          updateMany: vi.fn().mockImplementation(async ({ where, data }) => {
            let count = 0;
            for (const inv of invitationsStore.values()) {
              if (where.id && inv.id !== where.id) continue;
              if (where.acceptedAt === null && inv.acceptedAt !== null) continue;
              Object.assign(inv, data);
              count++;
            }
            return { count };
          }),
        },
        superAdmin: {
          findUnique: vi.fn().mockImplementation(async ({ where }) => {
            if (where.email) return superAdminStore.get(where.email.toLowerCase()) ?? null;
            if (where.id) {
              for (const sa of superAdminStore.values()) {
                if (sa.id === where.id) return sa;
              }
            }
            return null;
          }),
          create: vi.fn().mockImplementation(async ({ data }) => {
            const id = `super-admin-${Date.now()}`;
            const record = { id, ...data };
            superAdminStore.set(data.email.toLowerCase(), record);
            return record;
          }),
          update: vi.fn().mockImplementation(async ({ where, data }) => {
            for (const sa of superAdminStore.values()) {
              if (sa.id === where.id) {
                Object.assign(sa, data);
                return sa;
              }
            }
            return null;
          }),
        },
        passwordResetToken: {
          create: vi.fn().mockImplementation(async ({ data }) => {
            const id = `reset-${Date.now()}`;
            const rec = { id, usedAt: null, ...data };
            passwordResetTokensStore.set(id, rec);
            return rec;
          }),
          findFirst: vi.fn().mockImplementation(async ({ where }) => {
            for (const rec of passwordResetTokensStore.values()) {
              if (where.tokenHash && rec.tokenHash === where.tokenHash) {
                const user = usersStore.get(rec.userId);
                return { ...rec, user };
              }
            }
            return null;
          }),
          update: vi.fn().mockImplementation(async ({ where, data }) => {
            const rec = passwordResetTokensStore.get(where.id);
            if (rec) Object.assign(rec, data);
            return rec;
          }),
          updateMany: vi.fn().mockImplementation(async ({ where, data }) => {
            let count = 0;
            for (const rec of passwordResetTokensStore.values()) {
              if (where.id && rec.id !== where.id) continue;
              if (where.usedAt === null && rec.usedAt !== null) continue;
              Object.assign(rec, data);
              count++;
            }
            return { count };
          }),
        },
      } as unknown as Prisma.TransactionClient;
    };

    mockTenantDb = {
      run: vi.fn().mockImplementation(async (tenantId, fn) => fn(createTxMock(tenantId))),
      runPlatform: vi.fn().mockImplementation(async (_options, fn) => fn(createTxMock())),
    } as unknown as TenantDbService;

    tenantResolver = new TenantResolverService(mockTenantDb);
    tenantResolver.setAllowedBaseDomains(['smartcampus.edu.bd', 'localhost']);

    const mockTwoFactorService = {
      verifyTwoFactor: vi.fn(),
      startEnrollment: vi.fn(),
      confirmEnrollment: vi.fn(),
      disableTwoFactor: vi.fn(),
    } as unknown as TwoFactorService;

    authService = new AuthService(
      mockTenantDb,
      tenantResolver,
      passwordService,
      tokenService,
      mockTwoFactorService,
      lockoutService,
      mockAuditService,
      fakeMailService,
    );
  });

  describe('1. Equalized Timing & Generic Error Rejection (No User Enumeration)', () => {
    it('returns the exact same generic error for unknown email vs incorrect password', async () => {
      // 1. Unknown email
      await expect(
        authService.login(
          'dhaka-school.localhost',
          { email: 'nonexistent@dhaka.edu.bd', password: 'SomePassword123!' },
          '192.168.1.10',
        ),
      ).rejects.toThrowError(
        new UnauthorizedException('Invalid email, password, or account locked'),
      );

      // 2. Existing email with wrong password
      await expect(
        authService.login(
          'dhaka-school.localhost',
          { email: 'teacher@dhaka.edu.bd', password: 'WrongPassword999!' },
          '192.168.1.10',
        ),
      ).rejects.toThrowError(
        new UnauthorizedException('Invalid email, password, or account locked'),
      );
    });
  });

  describe('2. Progressive Lockout on Repeated Failures', () => {
    it('triggers progressive lockout after 5 consecutive failed login attempts and audits the event', async () => {
      const email = 'teacher@dhaka.edu.bd';
      const ip = '10.0.0.5';

      // 5 consecutive failures
      for (let i = 1; i <= 5; i++) {
        await expect(
          authService.login(
            'dhaka-school.localhost',
            { email, password: `WrongPassword${i}!` },
            ip,
          ),
        ).rejects.toThrowError(UnauthorizedException);
      }

      // Check lockout audit recorded
      const lockoutAudit = recordedAudits.find((a) => a.action === AUTH_AUDIT_ACTIONS.LOCKOUT);
      expect(lockoutAudit).toBeDefined();

      // 6th attempt is blocked immediately due to active lockout
      await expect(
        authService.login(
          'dhaka-school.localhost',
          { email, password: 'DhakaCampus2026!Secure' }, // even with correct password!
          ip,
        ),
      ).rejects.toThrowError('Invalid email, password, or account locked');
    });
  });

  describe('3. Single-Use Invitations & Expiration Check', () => {
    it('rejects expired invitation tokens and used invitation tokens', async () => {
      // Create valid invitation
      const inv = await authService.createInvitation(TEST_TENANT_A.tenantId, 'user-a-1', 'ADMIN', {
        email: 'newstudent@dhaka.edu.bd',
        roleId: 'valid-role-id',
      });

      const rawToken = inv.invitationToken!;
      expect(rawToken).toBeDefined();

      // 1. Accept successfully
      const acceptResult = await authService.acceptInvitation({
        token: rawToken,
        fullName: 'Kamal Hossain',
        password: 'Dhaka#Campus$Secure2026',
      });
      expect(acceptResult.success).toBe(true);

      // 2. Re-acceptance must fail (single-use)
      await expect(
        authService.acceptInvitation({
          token: rawToken,
          fullName: 'Kamal Hossain',
          password: 'Dhaka#Campus$Secure2026',
        }),
      ).rejects.toThrowError('Invitation is invalid, expired, or has already been accepted');

      // 3. Expired token rejection
      const expiredInv = await authService.createInvitation(
        TEST_TENANT_A.tenantId,
        'user-a-1',
        'ADMIN',
        {
          email: 'expired@dhaka.edu.bd',
          roleId: 'valid-role-id',
        },
      );
      // Fast-forward expiration in store
      const record = invitationsStore.get(expiredInv.id)!;
      record.expiresAt = new Date(Date.now() - 1000);

      await expect(
        authService.acceptInvitation({
          token: expiredInv.invitationToken!,
          fullName: 'Kamal Hossain',
          password: 'Dhaka#Campus$Secure2026',
        }),
      ).rejects.toThrowError('Invitation is invalid, expired, or has already been accepted');
    });
  });

  describe('4. Rotating Refresh Tokens & Reuse Family Revocation', () => {
    it('rotates refresh token and revokes entire family upon reuse detection', async () => {
      // Successful login creates initial refresh token
      const loginRes = await authService.login(
        'dhaka-school.localhost',
        { email: 'teacher@dhaka.edu.bd', password: 'DhakaCampus2026!Secure' },
        '127.0.0.1',
      );

      const initialRefreshToken = loginRes.tokens!.refreshToken;

      // First rotation: valid
      const rotation1 = await authService.rotateRefreshToken(initialRefreshToken, '127.0.0.1');
      expect(rotation1.refreshToken).toBeDefined();
      expect(rotation1.refreshToken).not.toBe(initialRefreshToken);

      // Attacker replays initialRefreshToken (token reuse attack!)
      await expect(
        authService.rotateRefreshToken(initialRefreshToken, '127.0.0.1'),
      ).rejects.toThrowError('Security violation: Refresh token reuse detected');

      // Audit recorded for security incident
      const reuseAudit = recordedAudits.find(
        (a) => a.action === AUTH_AUDIT_ACTIONS.REFRESH_TOKEN_REUSED,
      );
      expect(reuseAudit).toBeDefined();

      // Legitimate user trying to use rotation1 token is now also rejected because entire family was terminated!
      await expect(
        authService.rotateRefreshToken(rotation1.refreshToken, '127.0.0.1'),
      ).rejects.toThrowError('Security violation: Refresh token reuse detected');
    });
  });

  describe('5. Password Reset Revokes All Active Sessions', () => {
    it('invalidates all existing refresh tokens when password is reset', async () => {
      // Create active session
      const loginRes = await authService.login(
        'dhaka-school.localhost',
        { email: 'teacher@dhaka.edu.bd', password: 'DhakaCampus2026!Secure' },
        '127.0.0.1',
      );

      // Request reset
      await authService.requestPasswordReset('dhaka-school.localhost', 'teacher@dhaka.edu.bd');

      // Extract generated reset token from mock fakeMailService call
      const mailCalls = vi.mocked(fakeMailService.sendMail).mock.calls;
      const lastMail = mailCalls[mailCalls.length - 1]![0];
      const resetToken = lastMail.data.resetToken!;

      // Execute password reset
      const resetResult = await authService.resetPassword({
        token: resetToken,
        newPassword: 'BrandNewPassword2026#Secure',
      });
      expect(resetResult.success).toBe(true);

      // Old session refresh token must now be revoked
      await expect(
        authService.rotateRefreshToken(loginRes.tokens!.refreshToken, '127.0.0.1'),
      ).rejects.toThrowError();

      // Login with new password succeeds
      const newLogin = await authService.login(
        'dhaka-school.localhost',
        { email: 'teacher@dhaka.edu.bd', password: 'BrandNewPassword2026#Secure' },
        '127.0.0.1',
      );
      expect(newLogin.user.id).toBe('user-a-1');
    });
  });

  describe('6. Change Password Revokes Other Sessions (Keeps Current)', () => {
    it('revokes other active sessions while preserving the current active session', async () => {
      // Session 1
      const login1 = await authService.login(
        'dhaka-school.localhost',
        { email: 'teacher@dhaka.edu.bd', password: 'DhakaCampus2026!Secure' },
        '127.0.0.1',
      );
      // Session 2
      const login2 = await authService.login(
        'dhaka-school.localhost',
        { email: 'teacher@dhaka.edu.bd', password: 'DhakaCampus2026!Secure' },
        '127.0.0.1',
      );

      // User changes password from Session 2
      await authService.changePassword(
        TEST_TENANT_A.tenantId,
        'user-a-1',
        {
          currentPassword: 'DhakaCampus2026!Secure',
          newPassword: 'UpdatedPassword2026#Sec',
        },
        login2.tokens!.sessionId,
      );

      // Session 1 is now revoked
      const session1 = refreshTokensStore.get(login1.tokens!.sessionId)!;
      expect(session1.isRevoked).toBe(true);

      // Session 2 remains active
      const session2 = refreshTokensStore.get(login2.tokens!.sessionId)!;
      expect(session2.isRevoked).toBe(false);
    });
  });

  describe('7. Cross-Tenant Login Isolation', () => {
    it('refuses login when a Tenant A user attempts to authenticate under Tenant B host', async () => {
      // User exists in Tenant A (dhaka-school), but attacker targets Tenant B (chittagong-college)
      await expect(
        authService.login(
          'chittagong-college.localhost',
          { email: 'teacher@dhaka.edu.bd', password: 'DhakaCampus2026!Secure' },
          '127.0.0.1',
        ),
      ).rejects.toThrowError('Invalid email, password, or account locked');
    });
  });

  describe('8. Guards & Header/Body Tenant Spoofing Prevention', () => {
    const tenantGuard = new TenantAuthGuard();

    function createMockCtx(req: Record<string, unknown>) {
      return {
        switchToHttp: () => ({ getRequest: () => req }),
      } as never;
    }

    it('rejects missing access token', () => {
      const jwtGuard = new JwtAuthGuard(tokenService);
      expect(() => jwtGuard.canActivate(createMockCtx({ headers: {} }))).toThrowError(
        'Authentication required. Missing access token.',
      );
    });

    it('prevents overriding tenantId in request body, query, or headers when authenticated', () => {
      const jwtGuard = new JwtAuthGuard(tokenService);
      const validToken = tokenService.generateAccessToken({
        userId: 'user-a-1',
        tenantId: TEST_TENANT_A.tenantId,
        userType: 'USER',
        sessionId: 'session-1',
      });

      const maliciousRequest = {
        headers: {
          authorization: `Bearer ${validToken}`,
          'x-tenant-id': TEST_TENANT_B.tenantId, // Attempted spoof!
        },
        body: {},
        query: {},
      };

      // 1. JWT guard extracts token and sets req.user.tenantId = TEST_TENANT_A
      jwtGuard.canActivate(createMockCtx(maliciousRequest));

      // 2. TenantAuthGuard detects conflicting x-tenant-id and raises security violation!
      expect(() => tenantGuard.canActivate(createMockCtx(maliciousRequest))).toThrowError(
        ForbiddenException,
      );
    });
  });

  describe('9. Sensitive Information Redaction in Audits', () => {
    it('verifies passwords and sensitive tokens are never stored in audit logs', async () => {
      await authService.login(
        'dhaka-school.localhost',
        { email: 'teacher@dhaka.edu.bd', password: 'DhakaCampus2026!Secure' },
        '127.0.0.1',
      );

      for (const audit of recordedAudits) {
        const serialized = JSON.stringify(audit);
        expect(serialized).not.toContain('DhakaCampus2026!Secure');
      }
    });
  });

  describe('10. Platform Super Admin Apex Login & Isolation', () => {
    it('successfully authenticates active super admin on apex base host (localhost:3000)', async () => {
      const result = await authService.login(
        'localhost:3000',
        { email: 'root@smartcampus.gov.bd', password: 'SuperAdminMaster2026!' },
        '127.0.0.1',
      );

      expect(result.tokens).toBeDefined();
      expect(result.tokens?.accessToken).toBeDefined();
      expect(result.user.email).toBe('root@smartcampus.gov.bd');
      expect(result.user.role).toBe('SUPER_ADMIN');

      const claims = tokenService.verifyAccessToken(result.tokens!.accessToken);
      expect(claims.userType).toBe('super_admin');
      expect(claims.mfaVerified).toBe(true);
      expect(claims.tenantId).toBe('00000000-0000-0000-0000-000000000000');
    });

    it('rejects super admin login with invalid password with generic UnauthorizedException', async () => {
      await expect(
        authService.login(
          'localhost:3000',
          { email: 'root@smartcampus.gov.bd', password: 'WrongPassword123!' },
          '127.0.0.1',
        ),
      ).rejects.toThrowError(UnauthorizedException);
    });

    it('rejects nonexistent user on apex base host with generic UnauthorizedException', async () => {
      await expect(
        authService.login(
          'localhost:3000',
          { email: 'nonexistent@smartcampus.gov.bd', password: 'AnyPassword123!' },
          '127.0.0.1',
        ),
      ).rejects.toThrowError(UnauthorizedException);
    });
  });

  describe('11. Passwordless Demo Sandbox Login Security & Isolation', () => {
    const DEMO_TENANT_ID = '33333333-3333-4333-8333-333333333333';

    beforeEach(async () => {
      const dummyHash = await passwordService.hashPassword('DemoPassword123!');
      tenantsStore.set(DEMO_TENANT_ID, {
        id: DEMO_TENANT_ID,
        slug: 'demo',
        status: 'ACTIVE',
        isDemo: true,
      });
      usersStore.set('demo-principal', {
        id: 'demo-principal',
        tenantId: DEMO_TENANT_ID,
        email: 'principal@demo.smartcampus.bd',
        fullName: 'Demo Principal',
        passwordHash: dummyHash,
        status: 'ACTIVE',
        twoFactorEnabled: false,
      });
      usersStore.set('demo-guardian', {
        id: 'demo-guardian',
        tenantId: DEMO_TENANT_ID,
        email: 'guardian@demo.softdhara.com',
        fullName: 'Demo Guardian',
        passwordHash: dummyHash,
        status: 'ACTIVE',
        twoFactorEnabled: false,
      });
    });

    it('authenticates allowlisted demo accounts on demo host without password and records audit log', async () => {
      const principalRes = await authService.demoLogin(
        'demo.localhost:3000',
        { role: 'PRINCIPAL' },
        '127.0.0.1',
      );
      expect(principalRes.tokens?.accessToken).toBeDefined();
      expect(principalRes.user.email).toBe('principal@demo.smartcampus.bd');
      expect(principalRes.user.role).toBe('ADMIN');
      expect(
        recordedAudits.some(
          (a) => a.action === AUTH_AUDIT_ACTIONS.LOGIN_SUCCESS && a.entityId === 'demo-principal',
        ),
      ).toBe(true);

      const guardianRes = await authService.demoLogin(
        'demo.localhost:3000',
        { role: 'GUARDIAN' },
        '127.0.0.1',
      );
      expect(guardianRes.tokens?.accessToken).toBeDefined();
      expect(guardianRes.user.email).toBe('guardian@demo.softdhara.com');
      expect(guardianRes.user.role).toBe('GUARDIAN');
    });

    it('rejects demo login on real non-demo tenant subdomains (cross-tenant protection)', async () => {
      await expect(
        authService.demoLogin('dhaka-school.localhost:3000', { role: 'PRINCIPAL' }, '127.0.0.1'),
      ).rejects.toThrowError(ForbiddenException);
    });

    it('rejects demo login on apex platform host (Super Admin protection)', async () => {
      await expect(
        authService.demoLogin('localhost:3000', { role: 'PRINCIPAL' }, '127.0.0.1'),
      ).rejects.toThrowError(ForbiddenException);
    });

    it('rejects demo login when tenant isDemo flag is false even if slug is demo', async () => {
      tenantsStore.set(DEMO_TENANT_ID, {
        id: DEMO_TENANT_ID,
        slug: 'demo',
        status: 'ACTIVE',
        isDemo: false,
      });

      await expect(
        authService.demoLogin('demo.localhost:3000', { role: 'PRINCIPAL' }, '127.0.0.1'),
      ).rejects.toThrowError(ForbiddenException);
    });

    it('rejects invalid roles, escalation attempts, and unknown fields via strict schema', () => {
      expect(demoLoginSchema.safeParse({ role: 'SUPER_ADMIN' }).success).toBe(false);
      expect(
        demoLoginSchema.safeParse({ role: 'PRINCIPAL', tenantId: TEST_TENANT_A.tenantId }).success,
      ).toBe(false);
      expect(demoLoginSchema.safeParse({ email: 'principal@demo.softdhara.com' }).success).toBe(
        false,
      );
    });
  });
});

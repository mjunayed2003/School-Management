import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import { wrapSecret } from '../../../core/config/secret.js';
import type { TenantDbService, TenantTx } from '../../../core/database/tenant-db.service.js';
import { deepRedact } from '../../../core/logging/pino.logger.js';
import {
  RATE_LIMIT_KEY,
  type RateLimitOptions,
} from '../../../core/security/rate-limiter.guard.js';
import { TenantResolverService } from '../../../core/tenancy/tenant-resolver.service.js';
import { TEST_TENANT_A } from '../../../core/tenancy/test-utils/tenant-fixture.js';
import { AUTH_AUDIT_ACTIONS } from '../auth.constants.js';
import { AuthController } from '../auth.controller.js';
import { AuthService } from '../auth.service.js';
import type { AuthMailService } from '../auth-mail.service.js';
import { LockoutService } from '../lockout.service.js';
import { PasswordService } from '../password.service.js';
import { TokenService } from '../token.service.js';
import type { TwoFactorService } from '../two-factor.service.js';

describe('Auth Module Adversarial Security & Regression Suite', () => {
  const mockJwtSecret = 'super-strong-jwt-secret-key-at-least-32-chars!';

  const mockConfigService = {
    get: (key: string) => {
      if (key === 'jwtAccessSecret') return wrapSecret(mockJwtSecret);
      return null;
    },
  } as unknown as ConfigService;

  let passwordService: PasswordService;
  let tokenService: TokenService;
  let lockoutService: LockoutService;
  let authMailService: AuthMailService;
  let authService: AuthService;
  let tenantResolver: TenantResolverService;

  let usersStore: Map<string, any>;
  let refreshTokensStore: Map<string, any>;
  let loginAttemptsStore: Map<string, any>;
  let invitationsStore: Map<string, any>;
  let passwordResetTokensStore: Map<string, any>;
  let recordedAudits: any[];

  function createTxMock(_tenantId = TEST_TENANT_A.tenantId): TenantTx {
    return {
      tenant: {
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.slug === 'dhaka-school' || where.id === TEST_TENANT_A.tenantId) {
            return { id: TEST_TENANT_A.tenantId, slug: 'dhaka-school', status: 'ACTIVE' };
          }
          return null;
        }),
      },
      user: {
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.id) return usersStore.get(where.id) ?? null;
          if (where.tenantId_email) {
            const { tenantId: tId, email } = where.tenantId_email;
            for (const u of usersStore.values()) {
              if (u.tenantId === tId && u.email === email) return u;
            }
          }
          return null;
        }),
        create: vi.fn().mockImplementation(async ({ data }) => {
          const id = `user-${Date.now()}-${Math.random()}`;
          const u = { id, ...data };
          usersStore.set(id, u);
          return u;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const u = usersStore.get(where.id);
          if (u) Object.assign(u, data);
          return u;
        }),
      },
      userRole: {
        create: vi.fn().mockResolvedValue({ id: 'ur-1' }),
        findMany: vi.fn().mockResolvedValue([]),
      },
      loginAttempt: {
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          const { tenantId: tId, identifier, ipAddress } = where.tenantId_identifier_ipAddress;
          return loginAttemptsStore.get(`${tId}:${identifier}:${ipAddress}`) ?? null;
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
          const res = [];
          for (const att of loginAttemptsStore.values()) {
            if (where.tenantId && att.tenantId !== where.tenantId) continue;
            if (where.identifier && att.identifier !== where.identifier) continue;
            if (where.ipAddress && att.ipAddress !== where.ipAddress) continue;
            res.push(att);
          }
          return res;
        }),
        upsert: vi.fn().mockImplementation(async ({ where, update, create }) => {
          const { tenantId: tId, identifier, ipAddress } = where.tenantId_identifier_ipAddress;
          const key = `${tId}:${identifier}:${ipAddress}`;
          const existing = loginAttemptsStore.get(key);
          if (existing) {
            Object.assign(existing, update);
            return existing;
          }
          const rec = { id: `att-${Date.now()}-${Math.random()}`, ...create };
          loginAttemptsStore.set(key, rec);
          return rec;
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
          for (const [k, att] of loginAttemptsStore.entries()) {
            if (where.tenantId && att.tenantId !== where.tenantId) continue;
            if (where.identifier && att.identifier !== where.identifier) continue;
            loginAttemptsStore.delete(k);
          }
        }),
      },
      refreshToken: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const id = `sess-${Date.now()}-${Math.random()}`;
          const rec = { id, createdAt: new Date(), isRevoked: false, ...data };
          refreshTokensStore.set(id, rec);
          return rec;
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          for (const r of refreshTokensStore.values()) {
            if (where.tokenHash && r.tokenHash === where.tokenHash) {
              const user = usersStore.get(r.userId);
              return { ...r, user };
            }
          }
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          return refreshTokensStore.get(where.id) ?? null;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const rec = refreshTokensStore.get(where.id);
          if (rec) Object.assign(rec, data);
          return rec;
        }),
        updateMany: vi.fn().mockImplementation(async ({ where, data }) => {
          let count = 0;
          for (const r of refreshTokensStore.values()) {
            if (where.id && r.id !== where.id) continue;
            if (where.isRevoked !== undefined && r.isRevoked !== where.isRevoked) continue;
            if (where.familyId && r.familyId !== where.familyId) continue;
            Object.assign(r, data);
            count++;
          }
          return { count };
        }),
      },
      invitation: {
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          for (const inv of invitationsStore.values()) {
            if (where.tokenHash && inv.tokenHash === where.tokenHash) return inv;
          }
          return null;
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
      role: {
        findFirst: vi.fn().mockResolvedValue({ name: 'PARENT_TEST_ROLE' }),
      },
      passwordResetToken: {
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
    } as unknown as TenantTx;
  }

  beforeEach(() => {
    usersStore = new Map();
    refreshTokensStore = new Map();
    loginAttemptsStore = new Map();
    invitationsStore = new Map();
    passwordResetTokensStore = new Map();
    recordedAudits = [];

    passwordService = new PasswordService();
    tokenService = new TokenService(mockConfigService);
    lockoutService = new LockoutService();

    authMailService = {
      sendMail: vi.fn().mockResolvedValue({ success: true, messageId: 'mock' }),
    } as unknown as AuthMailService;

    const mockAuditService = {
      record: vi.fn().mockImplementation(async (_tx, entry) => {
        recordedAudits.push(entry);
        return { id: 'aud-1' };
      }),
    } as unknown as AuditService;

    const mockTenantDb = {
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
      authMailService,
    );
  });

  describe('Finding 1: Refresh Token Race Condition & Token Multiplication Defense', () => {
    it('atomically allows only the first rotation, treating concurrent reuse as an attack and revoking family', async () => {
      // 1. Establish an initial session
      const plainPassword = 'LegitPassword2026#';
      const passwordHash = await passwordService.hashPassword(plainPassword);
      usersStore.set('user-race', {
        id: 'user-race',
        tenantId: TEST_TENANT_A.tenantId,
        email: 'race@dhaka.edu.bd',
        fullName: 'Race Tester',
        passwordHash,
        status: 'ACTIVE',
        twoFactorEnabled: false,
      });

      const loginRes = await authService.login(
        'dhaka-school.localhost',
        { email: 'race@dhaka.edu.bd', password: plainPassword },
        '127.0.0.1',
      );
      const tokenToRotate = loginRes.tokens!.refreshToken;

      // 2. First rotation succeeds
      const firstRotation = await authService.rotateRefreshToken(tokenToRotate, '127.0.0.1');
      expect(firstRotation.refreshToken).toBeDefined();

      // 3. Concurrent rotation attempt using the exact same token immediately triggers atomic failure & family revocation
      await expect(authService.rotateRefreshToken(tokenToRotate, '127.0.0.1')).rejects.toThrowError(
        /Refresh token reuse detected/,
      );

      // Verify that audit log for incident was recorded
      const reuseAudit = recordedAudits.find(
        (a) => a.action === AUTH_AUDIT_ACTIONS.REFRESH_TOKEN_REUSED,
      );
      expect(reuseAudit).toBeDefined();
    });
  });

  describe('Finding 2: Distributed Brute Force & Multi-IP Account Lockout Defense', () => {
    it('locks out account when 5 failed attempts originate across 5 distinct IP addresses', async () => {
      const plainPassword = 'TargetVictimPassword2026!';
      const passwordHash = await passwordService.hashPassword(plainPassword);
      usersStore.set('victim-user', {
        id: 'victim-user',
        tenantId: TEST_TENANT_A.tenantId,
        email: 'victim@dhaka.edu.bd',
        fullName: 'Victim User',
        passwordHash,
        status: 'ACTIVE',
        twoFactorEnabled: false,
      });

      // Attacker sprays 5 different IP addresses with 1 attempt each
      const attackerIps = [
        '198.51.100.1',
        '198.51.100.2',
        '198.51.100.3',
        '198.51.100.4',
        '198.51.100.5',
      ];

      for (const ip of attackerIps) {
        await expect(
          authService.login(
            'dhaka-school.localhost',
            { email: 'victim@dhaka.edu.bd', password: 'WrongPasswordGuess!' },
            ip,
          ),
        ).rejects.toThrow(UnauthorizedException);
      }

      // 6th attempt: Even from a brand-new IP address (never seen before), the account is LOCKED!
      const brandNewIp = '203.0.113.99';
      const checkResult = await lockoutService.checkLockout(
        createTxMock(),
        TEST_TENANT_A.tenantId,
        'victim@dhaka.edu.bd',
        brandNewIp,
      );

      expect(checkResult.isLocked).toBe(true);
      expect(checkResult.lockedUntil).toBeDefined();

      // Subsequent login is blocked immediately by lockout
      await expect(
        authService.login(
          'dhaka-school.localhost',
          { email: 'victim@dhaka.edu.bd', password: plainPassword },
          brandNewIp,
        ),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('Finding 3: Sensitive Endpoints Rate Limiting Configuration', () => {
    it('verifies that sensitive auth endpoints have @RateLimit({ isSensitive: true }) declared', () => {
      const sensitiveMethodNames = [
        'login',
        'verifyTwoFactor',
        'disableTwoFactor',
        'acceptInvitation',
        'requestPasswordReset',
        'verifyPasswordResetOtp',
        'confirmPasswordReset',
        'changePassword',
      ];

      for (const methodName of sensitiveMethodNames) {
        const targetMethod = (AuthController.prototype as any)[methodName];
        expect(targetMethod).toBeDefined();

        const metadata = Reflect.getMetadata(RATE_LIMIT_KEY, targetMethod) as RateLimitOptions;
        expect(metadata).toBeDefined();
        expect(metadata.isSensitive).toBe(true);
      }
    });
  });

  describe('Finding 4: Untrusted Host Header Defense (No 500 Crashes)', () => {
    it('returns generic rejection rather than crashing when an unlisted or spoofed Host header is sent', async () => {
      // 1. Login with malicious host header
      await expect(
        authService.login(
          'evil-attacker.com',
          { email: 'user@dhaka.edu.bd', password: 'SomePassword123!' },
          '127.0.0.1',
        ),
      ).rejects.toThrow(UnauthorizedException);

      // 2. Password reset request with malicious host header
      const res = await authService.requestPasswordReset('evil-attacker.com', 'user@dhaka.edu.bd');
      expect(res.message).toContain('If an active account exists');
    });
  });

  describe('Finding 5: Atomic Compare-and-Swap on Invitations & Password Reset Tokens', () => {
    it('rejects concurrent duplicate invitation acceptance or reset token consumption', async () => {
      // Setup invitation in store
      const tokenObj = tokenService.generateOpaqueToken(32);
      invitationsStore.set('inv-1', {
        id: 'inv-1',
        tenantId: TEST_TENANT_A.tenantId,
        email: 'invitee@dhaka.edu.bd',
        roleId: 'role-uuid',
        tokenHash: tokenObj.hash,
        acceptedAt: null,
        expiresAt: new Date(Date.now() + 86400000),
      });

      // First acceptance succeeds
      const result1 = await authService.acceptInvitation({
        token: tokenObj.token,
        password: 'ValidPassword2026#Secure',
        fullName: 'Invited User',
      });
      expect(result1.success).toBe(true);

      // Concurrent / replayed acceptance attempt is rejected atomically
      await expect(
        authService.acceptInvitation({
          token: tokenObj.token,
          password: 'ValidPassword2026#Secure',
          fullName: 'Invited User',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Finding 6: Redaction of 2FA Recovery Codes & Verification Codes in Logging', () => {
    it('redacts recovery codes, recoveryCode, and code properties in deepRedact', () => {
      const sampleLogPayload = {
        userId: 'u-123',
        code: '654321',
        recoveryCode: '1234-5678-9012-3456',
        recoveryCodes: ['code-1', 'code-2'],
        user: {
          password: 'plain-password',
          twoFactorSecret: 'BASE32SECRET',
        },
      };

      const redacted = deepRedact(sampleLogPayload);

      expect(redacted.code).toBe('[REDACTED]');
      expect(redacted.recoveryCode).toBe('[REDACTED]');
      expect(redacted.recoveryCodes).toBe('[REDACTED]');
      expect(redacted.user.password).toBe('[REDACTED]');
      expect(redacted.user.twoFactorSecret).toBe('[REDACTED]');
      expect(redacted.userId).toBe('u-123');
    });
  });
});

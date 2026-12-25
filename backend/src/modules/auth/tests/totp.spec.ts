import { type ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import { wrapSecret } from '../../../core/config/secret.js';
import type { TenantDbService, TenantTx } from '../../../core/database/tenant-db.service.js';
import { CipherService } from '../../../core/security/cipher.service.js';
import { TenantResolverService } from '../../../core/tenancy/tenant-resolver.service.js';
import { TEST_TENANT_A } from '../../../core/tenancy/test-utils/tenant-fixture.js';
import { AUTH_AUDIT_ACTIONS } from '../auth.constants.js';
import { AuthService } from '../auth.service.js';
import type { AuthMailService } from '../auth-mail.service.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { MfaGuard } from '../guards/mfa.guard.js';
import { TwoFactorSetupGuard } from '../guards/two-factor-setup.guard.js';
import { LockoutService } from '../lockout.service.js';
import { PasswordService } from '../password.service.js';
import { TokenService } from '../token.service.js';
import { TotpService } from '../totp.service.js';
import { TwoFactorService } from '../two-factor.service.js';

describe('TOTP Two-Factor Authentication (2FA) Security Test Suite', () => {
  const mockJwtSecret = 'mock-jwt-secret-key-at-least-32-chars-long!';
  // Valid 32-byte hex encryption key (64 hex characters)
  const mockEncryptionKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  const mockConfigService = {
    get: (key: string) => {
      if (key === 'jwtAccessSecret') return wrapSecret(mockJwtSecret);
      if (key === 'encryptionKey') return wrapSecret(mockEncryptionKey);
      return null;
    },
  } as unknown as ConfigService;

  let cipherService: CipherService;
  let totpService: TotpService;
  let tokenService: TokenService;
  let passwordService: PasswordService;
  let lockoutService: LockoutService;
  let authMailService: AuthMailService;
  let twoFactorService: TwoFactorService;
  let authService: AuthService;
  let jwtAuthGuard: JwtAuthGuard;
  let twoFactorSetupGuard: TwoFactorSetupGuard;

  // In-memory test state
  let usersStore: Map<string, any>;
  let recoveryCodesStore: Map<string, any>;
  let refreshTokensStore: Map<string, any>;
  let loginAttemptsStore: Map<string, any>;
  let userRolesStore: Map<string, any[]>;
  let recordedAudits: any[];
  let sentMails: any[];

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
      user: {
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.id) return usersStore.get(where.id) || null;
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
            if (where.email && u.email !== where.email) continue;
            return u;
          }
          return null;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const user = usersStore.get(where.id);
          if (user) {
            Object.assign(user, data);
            return { ...user };
          }
          return null;
        }),
      },
      userRole: {
        findMany: vi.fn().mockImplementation(async ({ where }) => {
          const roles = userRolesStore.get(where.userId) || [];
          return roles.map((r) => ({
            role: { name: r },
          }));
        }),
      },
      twoFactorRecoveryCode: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const id = `rc-${Date.now()}-${Math.random()}`;
          const record = { id, usedAt: null, ...data };
          recoveryCodesStore.set(id, record);
          return record;
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          for (const rc of recoveryCodesStore.values()) {
            if (where.tenantId && rc.tenantId !== where.tenantId) continue;
            if (where.userId && rc.userId !== where.userId) continue;
            if (where.codeHash && rc.codeHash !== where.codeHash) continue;
            if (where.usedAt === null && rc.usedAt !== null) continue;
            return rc;
          }
          return null;
        }),
        deleteMany: vi.fn().mockImplementation(async ({ where }) => {
          let count = 0;
          for (const [id, rc] of recoveryCodesStore.entries()) {
            if (where.tenantId && rc.tenantId !== where.tenantId) continue;
            if (where.userId && rc.userId !== where.userId) continue;
            recoveryCodesStore.delete(id);
            count++;
          }
          return { count };
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          const rc = recoveryCodesStore.get(where.id);
          if (rc) {
            Object.assign(rc, data);
            return { ...rc };
          }
          return null;
        }),
        updateMany: vi.fn().mockImplementation(async ({ where, data }) => {
          let count = 0;
          for (const rc of recoveryCodesStore.values()) {
            if (where.id && rc.id !== where.id) continue;
            if (where.usedAt === null && rc.usedAt !== null) continue;
            Object.assign(rc, data);
            count++;
          }
          return { count };
        }),
      },
      refreshToken: {
        create: vi.fn().mockImplementation(async ({ data }) => {
          const id = `session-${Date.now()}-${Math.random()}`;
          const rec = { id, isRevoked: false, ...data };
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
            Object.assign(r, data);
            count++;
          }
          return { count };
        }),
      },
    } as unknown as TenantTx;
  }

  beforeEach(() => {
    usersStore = new Map();
    recoveryCodesStore = new Map();
    refreshTokensStore = new Map();
    loginAttemptsStore = new Map();
    userRolesStore = new Map();
    recordedAudits = [];
    sentMails = [];

    cipherService = new CipherService(mockConfigService);
    totpService = new TotpService();
    tokenService = new TokenService(mockConfigService);
    passwordService = new PasswordService();
    lockoutService = new LockoutService();

    authMailService = {
      sendMail: vi.fn().mockImplementation(async (mail) => {
        sentMails.push(mail);
        return { success: true, messageId: 'msg-mock' };
      }),
    } as unknown as AuthMailService;

    const mockAuditService = {
      record: vi.fn().mockImplementation(async (_tx, entry) => {
        recordedAudits.push(entry);
        return { id: 'audit-id' };
      }),
    } as unknown as AuditService;

    const mockTenantDb = {
      run: vi.fn().mockImplementation(async (tenantId, fn) => fn(createTxMock(tenantId))),
      runPlatform: vi.fn().mockImplementation(async (_options, fn) => fn(createTxMock())),
    } as unknown as TenantDbService;

    twoFactorService = new TwoFactorService(
      mockTenantDb,
      totpService,
      cipherService,
      passwordService,
      lockoutService,
      mockAuditService,
      authMailService,
    );

    const tenantResolver = new TenantResolverService(mockTenantDb);
    tenantResolver.setAllowedBaseDomains(['smartcampus.edu.bd', 'localhost']);

    authService = new AuthService(
      mockTenantDb,
      tenantResolver,
      passwordService,
      tokenService,
      twoFactorService,
      lockoutService,
      mockAuditService,
      authMailService,
    );

    jwtAuthGuard = new JwtAuthGuard(tokenService);
    twoFactorSetupGuard = new TwoFactorSetupGuard(tokenService);
  });

  describe('1. Application-Level Encryption of TOTP Secret', () => {
    it('encrypts secret using AES-256-GCM before saving to database (never stores plain)', async () => {
      const plainPassword = 'StandardUser2026!Pass';
      const passwordHash = await passwordService.hashPassword(plainPassword);

      usersStore.set('user-1', {
        id: 'user-1',
        tenantId: TEST_TENANT_A.tenantId,
        email: 'user1@dhaka.edu.bd',
        fullName: 'Test User 1',
        passwordHash,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
        twoFactorTempSecret: null,
      });

      const enrollment = await twoFactorService.startEnrollment(
        TEST_TENANT_A.tenantId,
        'user-1',
        '127.0.0.1',
      );

      // Verify returned secret format
      expect(enrollment.secret).toMatch(/^[A-Z2-7]{32}$/);
      expect(enrollment.recoveryCodes.length).toBe(10);
      expect(enrollment.qrCodeDataUrl).toContain('data:image/png;base64,');

      // Verify database stored representation is strictly encrypted
      const userInDb = usersStore.get('user-1');
      expect(userInDb.twoFactorTempSecret).toBeDefined();
      expect(userInDb.twoFactorTempSecret).not.toBe(enrollment.secret);
      expect(userInDb.twoFactorTempSecret.startsWith('v1:')).toBe(true);

      // Decryption with the cipherService restores the exact plain secret
      const decrypted = cipherService.decrypt(userInDb.twoFactorTempSecret);
      expect(decrypted).toBe(enrollment.secret);
    });
  });

  describe('2. Mandatory 2FA Roles Blocked Until Enrolled', () => {
    beforeAll(() => {
      process.env.ENFORCE_MANDATORY_MFA = 'true';
    });

    afterAll(() => {
      delete process.env.ENFORCE_MANDATORY_MFA;
    });

    it.each(['ADMIN', 'PRINCIPAL', 'ACCOUNTANT', 'SUPER_ADMIN'])(
      'forces mandatory role %s to enroll 2FA before any system access when enforced in config',
      async (roleName) => {
        const plainPassword = 'StrongAdminPass2026!';
        const passwordHash = await passwordService.hashPassword(plainPassword);

        usersStore.set('admin-user', {
          id: 'admin-user',
          tenantId: TEST_TENANT_A.tenantId,
          email: 'admin@dhaka.edu.bd',
          fullName: 'Admin User',
          passwordHash,
          status: 'ACTIVE',
          twoFactorEnabled: false,
          twoFactorSecret: null,
        });
        userRolesStore.set('admin-user', [roleName]);

        // Login attempt
        const loginResult = await authService.login(
          'dhaka-school.localhost',
          { email: 'admin@dhaka.edu.bd', password: plainPassword },
          '127.0.0.1',
        );

        // Expect enrollment required with short-lived setupToken, NO session tokens
        expect(loginResult.requireTwoFactorEnrollment).toBe(true);
        expect(loginResult.setupToken).toBeDefined();
        expect(loginResult.tokens).toBeUndefined();

        // The setupToken payload contains twoFactorSetupRequired = true
        const decoded = tokenService.verifyAccessToken(loginResult.setupToken!);
        expect(decoded.twoFactorSetupRequired).toBe(true);

        // Verification: JwtAuthGuard rejects this setupToken on standard protected routes
        const mockContext = {
          switchToHttp: () => ({
            getRequest: () => ({
              headers: { authorization: `Bearer ${loginResult.setupToken}` },
            }),
          }),
        } as unknown as ExecutionContext;

        expect(() => jwtAuthGuard.canActivate(mockContext)).toThrowError(
          /Incomplete authentication: Two-factor verification is required/,
        );
      },
    );

    it('allows users and staff to login directly without 2FA by default when mandatory 2FA is off', async () => {
      const plainPassword = 'StandardUserPass2026!';
      const passwordHash = await passwordService.hashPassword(plainPassword);

      usersStore.set('staff-default', {
        id: 'staff-default',
        tenantId: TEST_TENANT_A.tenantId,
        email: 'staff@dhaka.edu.bd',
        fullName: 'Staff User',
        passwordHash,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
      });
      userRolesStore.set('staff-default', ['ADMIN']);

      // Login with ENFORCE_MANDATORY_MFA deleted / false (even when NODE_ENV=production)
      const prevNodeEnv = process.env.NODE_ENV;
      delete process.env.ENFORCE_MANDATORY_MFA;
      process.env.NODE_ENV = 'production';
      try {
        const loginResult = await authService.login(
          'dhaka-school.localhost',
          { email: 'staff@dhaka.edu.bd', password: plainPassword },
          '127.0.0.1',
        );

        // Successfully issues session tokens directly without 2FA challenge
        expect(loginResult.requireTwoFactor).toBeUndefined();
        expect(loginResult.requireTwoFactorEnrollment).toBeUndefined();
        expect(loginResult.tokens).toBeDefined();
        expect(loginResult.tokens?.accessToken).toBeDefined();
      } finally {
        process.env.NODE_ENV = prevNodeEnv;
      }
    });
  });

  describe('3. 2FA-Pending Token Cannot Call Any Other Route (Step Skipping Defense)', () => {
    it('prevents a twoFactorPending token from accessing standard protected endpoints', async () => {
      const pendingToken = tokenService.generateAccessToken(
        {
          userId: 'user-mfa',
          tenantId: TEST_TENANT_A.tenantId,
          userType: 'TEACHER',
          sessionId: 'mfa-verify-pending',
          twoFactorPending: true,
        },
        300,
      );

      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: { authorization: `Bearer ${pendingToken}` },
          }),
        }),
      } as unknown as ExecutionContext;

      // Must be rejected by standard JwtAuthGuard
      expect(() => jwtAuthGuard.canActivate(mockContext)).toThrow(UnauthorizedException);
      expect(() => jwtAuthGuard.canActivate(mockContext)).toThrowError(
        /Two-factor verification is required/,
      );

      // Must also be rejected by TwoFactorSetupGuard (cannot re-enroll while pending login verification)
      expect(() => twoFactorSetupGuard.canActivate(mockContext)).toThrow(UnauthorizedException);
      expect(() => twoFactorSetupGuard.canActivate(mockContext)).toThrowError(
        /Complete two-factor login verification before accessing this resource/,
      );
    });
  });

  describe('4. Reused TOTP Code Rejected (Replay Attack Prevention)', () => {
    it('rejects a code evaluated at step <= twoFactorLastStep within the same time window', async () => {
      const secret = totpService.generateSecret();
      const currentStep = totpService.getCurrentStep();

      // Generate valid current code
      const currentCode = totpService.generateTotp(secret, currentStep);

      // 1. Initial verification at current step succeeds
      const firstResult = totpService.verifyTotp(secret, currentCode, null, 1);
      expect(firstResult.valid).toBe(true);
      expect(firstResult.step).toBe(currentStep);

      // 2. Replay attack: Attacker submits the exact same code again within the same 30s window!
      // In the database, twoFactorLastStep was updated to currentStep.
      const replayedResult = totpService.verifyTotp(secret, currentCode, currentStep, 1);
      expect(replayedResult.valid).toBe(false);
      expect(replayedResult.step).toBeUndefined();
    });
  });

  describe('5. Brute Force Protection & Progressive Lockout on 2FA Codes', () => {
    it('locks out user after 5 consecutive failed 2FA verification attempts', async () => {
      const secret = totpService.generateSecret();
      const encryptedSecret = cipherService.encrypt(secret);

      usersStore.set('target-user', {
        id: 'target-user',
        tenantId: TEST_TENANT_A.tenantId,
        email: 'victim@dhaka.edu.bd',
        twoFactorEnabled: true,
        twoFactorSecret: encryptedSecret,
        twoFactorLastStep: null,
      });

      // Submit 5 wrong 6-digit codes
      for (let i = 1; i <= 5; i++) {
        await expect(
          twoFactorService.verifyTwoFactor(
            TEST_TENANT_A.tenantId,
            'target-user',
            '999999',
            '192.168.1.50',
          ),
        ).rejects.toThrow(UnauthorizedException);
      }

      // 6th attempt: Even if the attacker now guesses the correct code, the account is LOCKED!
      const correctCode = totpService.generateTotp(secret);
      await expect(
        twoFactorService.verifyTwoFactor(
          TEST_TENANT_A.tenantId,
          'target-user',
          correctCode,
          '192.168.1.50',
        ),
      ).rejects.toThrowError(/Account locked due to too many failed 2FA attempts/);

      // Lockout audit recorded
      const lockoutAudit = recordedAudits.find((a) => a.action === AUTH_AUDIT_ACTIONS.LOCKOUT);
      expect(lockoutAudit).toBeDefined();
      expect(lockoutAudit.userId).toBe('target-user');
    });
  });

  describe('6. Single-Use Recovery Codes & Security Alerting', () => {
    it('allows a recovery code once, marks it consumed, and sends an alert email', async () => {
      const secret = totpService.generateSecret();
      const encryptedSecret = cipherService.encrypt(secret);

      usersStore.set('recovery-user', {
        id: 'recovery-user',
        tenantId: TEST_TENANT_A.tenantId,
        email: 'user-rec@dhaka.edu.bd',
        twoFactorEnabled: true,
        twoFactorSecret: encryptedSecret,
        twoFactorLastStep: null,
      });

      const { plainCodes, hashedCodes } = totpService.generateRecoveryCodes(10);
      for (const hash of hashedCodes) {
        const id = `rc-${Math.random()}`;
        recoveryCodesStore.set(id, {
          id,
          tenantId: TEST_TENANT_A.tenantId,
          userId: 'recovery-user',
          codeHash: hash,
          usedAt: null,
        });
      }

      const testCode = plainCodes[0]!;

      // 1. First use: succeeds
      const result1 = await twoFactorService.verifyTwoFactor(
        TEST_TENANT_A.tenantId,
        'recovery-user',
        testCode,
        '127.0.0.1',
      );
      expect(result1.success).toBe(true);
      expect(result1.method).toBe('recovery_code');

      // Alert email must be dispatched immediately
      expect(sentMails.length).toBeGreaterThan(0);
      const alertMail = sentMails[sentMails.length - 1];
      expect(alertMail.subject).toContain('Security Alert');
      expect(alertMail.to).toBe('user-rec@dhaka.edu.bd');

      // 2. Second use of same code: rejected (single-use constraint)
      await expect(
        twoFactorService.verifyTwoFactor(
          TEST_TENANT_A.tenantId,
          'recovery-user',
          testCode,
          '127.0.0.1',
        ),
      ).rejects.toThrowError(/Invalid or already used recovery code/);
    });
  });

  describe('7. Secret Never Leaks After Enrollment', () => {
    it('ensures plain secret and recovery codes are never returned in verification or login responses', async () => {
      const plainPassword = 'SecretCheckPassword2026!';
      const passwordHash = await passwordService.hashPassword(plainPassword);

      usersStore.set('clean-user', {
        id: 'clean-user',
        tenantId: TEST_TENANT_A.tenantId,
        email: 'clean@dhaka.edu.bd',
        fullName: 'Clean User',
        passwordHash,
        status: 'ACTIVE',
        twoFactorEnabled: false,
        twoFactorSecret: null,
        twoFactorTempSecret: null,
      });

      // 1. Enrollment returns secret & codes ONCE to show QR code
      const enrollment = await twoFactorService.startEnrollment(
        TEST_TENANT_A.tenantId,
        'clean-user',
        '127.0.0.1',
      );
      expect(enrollment.secret).toBeDefined();

      // 2. Confirmation only returns success confirmation, NO secret
      const code = totpService.generateTotp(enrollment.secret);
      const confirmResult = await twoFactorService.confirmEnrollment(
        TEST_TENANT_A.tenantId,
        'clean-user',
        code,
        '127.0.0.1',
      );
      expect((confirmResult as any).secret).toBeUndefined();
      expect((confirmResult as any).recoveryCodes).toBeUndefined();

      // 3. Login challenge return: NO secret
      const loginRes = await authService.login(
        'dhaka-school.localhost',
        { email: 'clean@dhaka.edu.bd', password: plainPassword },
        '127.0.0.1',
      );
      expect(loginRes.requireTwoFactor).toBe(true);
      expect((loginRes as any).secret).toBeUndefined();

      // 4. Verification result: NO secret
      const newCode = totpService.generateTotp(
        enrollment.secret,
        totpService.getCurrentStep() + 1n,
      );
      const verifyRes = await authService.verifyTwoFactorLogin(
        loginRes.twoFactorToken!,
        newCode,
        '127.0.0.1',
      );
      expect(verifyRes.tokens).toBeDefined();
      expect((verifyRes.user as any).secret).toBeUndefined();
      expect((verifyRes.user as any).twoFactorSecret).toBeUndefined();
    });
  });

  describe('8. @RequireMfa() Guard Enforcement on Sensitive Routes', () => {
    it('blocks access when mfaVerified is false, and allows when mfaVerified is true', () => {
      const reflector = new Reflector();
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true); // Simulate @RequireMfa()
      const guard = new MfaGuard(reflector);

      // Request without MFA verification
      const unverifiedContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: {
              userId: 'u1',
              tenantId: TEST_TENANT_A.tenantId,
              role: 'TEACHER',
              mfaVerified: false,
            },
          }),
        }),
        getHandler: () => {},
        getClass: () => {},
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(unverifiedContext)).toThrow(ForbiddenException);
      expect(() => guard.canActivate(unverifiedContext)).toThrowError(
        /Two-factor authentication \(MFA\) verification is required/,
      );

      // Request with valid MFA verification
      const verifiedContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: {
              userId: 'u1',
              tenantId: TEST_TENANT_A.tenantId,
              role: 'TEACHER',
              mfaVerified: true,
            },
          }),
        }),
        getHandler: () => {},
        getClass: () => {},
      } as unknown as ExecutionContext;

      expect(guard.canActivate(verifiedContext)).toBe(true);
    });
  });

  describe('9. Two-Factor Disable Flow Requires Password + Valid Code', () => {
    it('successfully disables 2FA only when both password and code are verified', async () => {
      const plainPassword = 'MySecretPassword2026!';
      const passwordHash = await passwordService.hashPassword(plainPassword);
      const secret = totpService.generateSecret();
      const encryptedSecret = cipherService.encrypt(secret);

      usersStore.set('disable-user', {
        id: 'disable-user',
        tenantId: TEST_TENANT_A.tenantId,
        email: 'dis@dhaka.edu.bd',
        passwordHash,
        twoFactorEnabled: true,
        twoFactorSecret: encryptedSecret,
        twoFactorLastStep: null,
      });

      // Wrong password fails
      const validCode = totpService.generateTotp(secret);
      await expect(
        twoFactorService.disableTwoFactor(
          TEST_TENANT_A.tenantId,
          'disable-user',
          'WrongPassword!',
          validCode,
          '127.0.0.1',
        ),
      ).rejects.toThrowError(/Current password does not match/);

      // Correct password and code disables 2FA and wipes secrets
      const result = await twoFactorService.disableTwoFactor(
        TEST_TENANT_A.tenantId,
        'disable-user',
        plainPassword,
        validCode,
        '127.0.0.1',
      );
      expect(result.success).toBe(true);

      const user = usersStore.get('disable-user');
      expect(user.twoFactorEnabled).toBe(false);
      expect(user.twoFactorSecret).toBeNull();

      // Audit recorded
      const disableAudit = recordedAudits.find(
        (a) => a.action === AUTH_AUDIT_ACTIONS.TWO_FACTOR_DISABLED,
      );
      expect(disableAudit).toBeDefined();
    });
  });
});

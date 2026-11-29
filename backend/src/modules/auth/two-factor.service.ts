import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuditService } from '../../core/audit/audit.service.js';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { CipherService } from '../../core/security/cipher.service.js';
import { AUTH_AUDIT_ACTIONS, TWO_FACTOR_CONFIG } from './auth.constants.js';
import { FakeMailService } from './fake-mail.service.js';
import { LockoutService } from './lockout.service.js';
import { PasswordService } from './password.service.js';
import { TotpService } from './totp.service.js';

export interface EnrollmentResult {
  secret: string;
  otpauthUri: string;
  qrCodeDataUrl: string;
  recoveryCodes: string[];
}

export interface TwoFactorVerificationResult {
  success: boolean;
  method: 'totp' | 'recovery_code';
}

@Injectable()
export class TwoFactorService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(TotpService) private readonly totpService: TotpService,
    @Inject(CipherService) private readonly cipherService: CipherService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
    @Inject(LockoutService) private readonly lockoutService: LockoutService,
    @Inject(AuditService) private readonly auditService: AuditService,
    @Inject(FakeMailService) private readonly fakeMailService: FakeMailService,
  ) {}

  /**
   * Starts two-factor enrollment.
   * Generates a new Base32 secret, stores it encrypted as temporary secret,
   * generates 10 single-use recovery codes, and returns secret/QR/codes to be shown ONCE.
   */
  async startEnrollment(
    tenantId: string,
    userId: string,
    ipAddress?: string,
  ): Promise<EnrollmentResult> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        throw new NotFoundException('User account not found');
      }

      if (user.twoFactorEnabled) {
        throw new BadRequestException('Two-factor authentication is already enabled');
      }

      // 1. Generate Base32 secret
      const plainSecret = this.totpService.generateSecret();

      // 2. Encrypt at application level before storage
      const encryptedSecret = this.cipherService.encrypt(plainSecret);

      // 3. Generate 10 single-use recovery codes
      const { plainCodes, hashedCodes } = this.totpService.generateRecoveryCodes(
        TWO_FACTOR_CONFIG.RECOVERY_CODES_COUNT,
      );

      // 4. Save encrypted temp secret on user
      await tx.user.update({
        where: { id: userId },
        data: {
          twoFactorTempSecret: encryptedSecret,
        },
      });

      // 5. Store pending recovery codes (clear previous unused ones first)
      await tx.twoFactorRecoveryCode.deleteMany({
        where: { tenantId, userId },
      });

      for (const codeHash of hashedCodes) {
        await tx.twoFactorRecoveryCode.create({
          data: {
            tenantId,
            userId,
            codeHash,
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: AUTH_AUDIT_ACTIONS.TWO_FACTOR_ENROLLMENT_STARTED,
        entityType: 'User',
        entityId: userId,
        ipAddress: ipAddress ?? null,
      });

      // 6. Format URI and QR code
      const otpauthUri = this.totpService.getOtpauthUri(
        plainSecret,
        user.email || 'user',
        'SmartCampus',
      );

      const qrCodeDataUrl = await this.totpService.generateQrCodeDataUrl(otpauthUri);

      return {
        secret: plainSecret,
        otpauthUri,
        qrCodeDataUrl,
        recoveryCodes: plainCodes,
      };
    });
  }

  /**
   * Confirms two-factor enrollment by validating a TOTP code against the temporary secret.
   * Enables 2FA only after successful verification.
   */
  async confirmEnrollment(
    tenantId: string,
    userId: string,
    code: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user || !user.twoFactorTempSecret) {
        throw new BadRequestException('Two-factor enrollment has not been started');
      }

      // Decrypt temporary secret
      const plainSecret = this.cipherService.decrypt(user.twoFactorTempSecret);

      // Verify code with standard 30s drift window
      const verifyResult = this.totpService.verifyTotp(
        plainSecret,
        code,
        null,
        TWO_FACTOR_CONFIG.DRIFT_WINDOW_STEPS,
      );

      if (!verifyResult.valid || verifyResult.step === undefined) {
        throw new BadRequestException('Invalid two-factor authentication code');
      }

      // Enable 2FA permanently: move temp secret to permanent secret
      await tx.user.update({
        where: { id: userId },
        data: {
          twoFactorEnabled: true,
          twoFactorSecret: user.twoFactorTempSecret,
          twoFactorTempSecret: null,
          twoFactorLastStep: verifyResult.step,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: AUTH_AUDIT_ACTIONS.TWO_FACTOR_ENABLED,
        entityType: 'User',
        entityId: userId,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      });

      return {
        success: true,
        message: 'Two-factor authentication has been enabled successfully',
      };
    });
  }

  /**
   * Verifies a 2FA challenge during login or sensitive actions.
   * Accepts either a 6-digit TOTP code (with replay & drift protection)
   * OR a single-use recovery code.
   */
  async verifyTwoFactor(
    tenantId: string,
    userId: string,
    code: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<TwoFactorVerificationResult> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
        throw new UnauthorizedException('Two-factor authentication is not active on this account');
      }

      const lockoutKey = `${user.email ?? user.id}:2fa`;
      const lockout = await this.lockoutService.checkLockout(
        tx,
        tenantId,
        lockoutKey,
        ipAddress ?? '127.0.0.1',
      );

      if (lockout.isLocked) {
        await this.auditService.record(tx, {
          tenantId,
          userId,
          action: AUTH_AUDIT_ACTIONS.LOCKOUT,
          entityType: 'User',
          entityId: userId,
          ipAddress: ipAddress ?? null,
          metadata: { reason: 'Too many failed 2FA verification attempts' },
        });
        throw new UnauthorizedException(
          'Account locked due to too many failed 2FA attempts. Please try again later.',
        );
      }

      const cleanCode = code.trim();

      // Case A: 6-digit TOTP Code
      if (/^\d{6}$/.test(cleanCode)) {
        const plainSecret = this.cipherService.decrypt(user.twoFactorSecret);
        const verifyResult = this.totpService.verifyTotp(
          plainSecret,
          cleanCode,
          user.twoFactorLastStep,
          TWO_FACTOR_CONFIG.DRIFT_WINDOW_STEPS,
        );

        if (!verifyResult.valid || verifyResult.step === undefined) {
          const failure = await this.lockoutService.recordFailure(
            tx,
            tenantId,
            lockoutKey,
            ipAddress ?? '127.0.0.1',
          );

          await this.auditService.record(tx, {
            tenantId,
            userId,
            action: failure.wasJustLocked
              ? AUTH_AUDIT_ACTIONS.LOCKOUT
              : AUTH_AUDIT_ACTIONS.TWO_FACTOR_FAILED,
            entityType: 'User',
            entityId: userId,
            ipAddress: ipAddress ?? null,
            userAgent: userAgent ?? null,
            metadata: { failedCount: failure.failedCount, method: 'totp' },
          });

          throw new UnauthorizedException('Invalid two-factor authentication code');
        }

        // Replay protection: update last verified step
        await tx.user.update({
          where: { id: userId },
          data: {
            twoFactorLastStep: verifyResult.step,
          },
        });

        await this.lockoutService.clearAttempts(tx, tenantId, lockoutKey, ipAddress ?? '127.0.0.1');

        await this.auditService.record(tx, {
          tenantId,
          userId,
          action: AUTH_AUDIT_ACTIONS.TWO_FACTOR_VERIFIED,
          entityType: 'User',
          entityId: userId,
          ipAddress: ipAddress ?? null,
          userAgent: userAgent ?? null,
          metadata: { method: 'totp' },
        });

        return { success: true, method: 'totp' };
      }

      // Case B: Single-use Recovery Code
      const codeHash = this.totpService.hashRecoveryCode(cleanCode);
      const recoveryRecord = await tx.twoFactorRecoveryCode.findFirst({
        where: {
          tenantId,
          userId,
          codeHash,
          usedAt: null,
        },
      });

      if (!recoveryRecord) {
        const failure = await this.lockoutService.recordFailure(
          tx,
          tenantId,
          lockoutKey,
          ipAddress ?? '127.0.0.1',
        );

        await this.auditService.record(tx, {
          tenantId,
          userId,
          action: failure.wasJustLocked
            ? AUTH_AUDIT_ACTIONS.LOCKOUT
            : AUTH_AUDIT_ACTIONS.TWO_FACTOR_FAILED,
          entityType: 'User',
          entityId: userId,
          ipAddress: ipAddress ?? null,
          userAgent: userAgent ?? null,
          metadata: { failedCount: failure.failedCount, method: 'recovery_code' },
        });

        throw new UnauthorizedException('Invalid or already used recovery code');
      }

      // Mark single-use recovery code as consumed atomically
      const claimRecoveryCode = await tx.twoFactorRecoveryCode.updateMany({
        where: { id: recoveryRecord.id, usedAt: null },
        data: { usedAt: new Date() },
      });

      if (claimRecoveryCode.count === 0) {
        throw new UnauthorizedException('Invalid or already used recovery code');
      }

      await this.lockoutService.clearAttempts(tx, tenantId, lockoutKey, ipAddress ?? '127.0.0.1');

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: AUTH_AUDIT_ACTIONS.TWO_FACTOR_RECOVERY_CODE_USED,
        entityType: 'User',
        entityId: userId,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      });

      // Send critical security alert to user about recovery code consumption
      if (user.email) {
        await this.fakeMailService.sendMail({
          to: user.email,
          subject: 'Security Alert: Two-Factor Recovery Code Used',
          template: 'password-reset',
          data: {
            message: 'A single-use recovery code was just used to log into your account.',
            timestamp: new Date().toISOString(),
          },
        });
      }

      return { success: true, method: 'recovery_code' };
    });
  }

  /**
   * Disables two-factor authentication.
   * Requires current password verification plus a valid TOTP code or recovery code.
   */
  async disableTwoFactor(
    tenantId: string,
    userId: string,
    currentPassword: string,
    code: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user || !user.twoFactorEnabled) {
        throw new BadRequestException('Two-factor authentication is not currently enabled');
      }

      // 1. Verify current password
      const isPasswordValid = await this.passwordService.verifyPassword(
        user.passwordHash,
        currentPassword,
      );

      if (!isPasswordValid) {
        throw new BadRequestException('Current password does not match');
      }

      // 2. Verify code (TOTP or recovery code)
      await this.verifyTwoFactor(tenantId, userId, code, ipAddress, userAgent);

      // 3. Disable 2FA and remove recovery codes
      await tx.user.update({
        where: { id: userId },
        data: {
          twoFactorEnabled: false,
          twoFactorSecret: null,
          twoFactorTempSecret: null,
          twoFactorLastStep: null,
        },
      });

      await tx.twoFactorRecoveryCode.deleteMany({
        where: { tenantId, userId },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: AUTH_AUDIT_ACTIONS.TWO_FACTOR_DISABLED,
        entityType: 'User',
        entityId: userId,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      });

      return {
        success: true,
        message: 'Two-factor authentication has been disabled successfully',
      };
    });
  }

  /**
   * Admin-level toggle to enable or disable 2FA for a user account from the admin panel.
   */
  async adminSetUserTwoFactor(
    tenantId: string,
    targetUserId: string,
    enabled: boolean,
    adminUserId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ success: boolean; message: string; twoFactorEnabled: boolean }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: targetUserId },
      });

      if (!user) {
        throw new NotFoundException('User account not found');
      }

      await tx.user.update({
        where: { id: targetUserId },
        data: {
          twoFactorEnabled: enabled,
          ...(enabled
            ? {}
            : {
                twoFactorSecret: null,
                twoFactorTempSecret: null,
                twoFactorLastStep: null,
              }),
        },
      });

      if (!enabled) {
        await tx.twoFactorRecoveryCode.deleteMany({
          where: { tenantId, userId: targetUserId },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: adminUserId,
        action: enabled
          ? AUTH_AUDIT_ACTIONS.TWO_FACTOR_ENABLED
          : AUTH_AUDIT_ACTIONS.TWO_FACTOR_DISABLED,
        entityType: 'User',
        entityId: targetUserId,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
        metadata: {
          administeredBy: adminUserId,
          twoFactorEnabled: enabled,
        },
      });

      return {
        success: true,
        message: enabled
          ? 'Two-factor authentication has been enabled for this user'
          : 'Two-factor authentication has been disabled for this user',
        twoFactorEnabled: enabled,
      };
    });
  }
}

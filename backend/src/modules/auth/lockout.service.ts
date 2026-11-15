import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { LOCKOUT_CONFIG } from './auth.constants.js';

export interface LockoutStatus {
  isLocked: boolean;
  lockedUntil?: Date | undefined;
  failedCount: number;
  wasJustLocked: boolean;
}

@Injectable()
export class LockoutService {
  /**
   * Checks whether the current identifier and/or IP is currently locked out in the tenant.
   */
  async checkLockout(
    tx: Prisma.TransactionClient,
    tenantId: string,
    identifier: string,
    ipAddress: string,
  ): Promise<{ isLocked: boolean; lockedUntil?: Date }> {
    const normalizedIdentifier = identifier.toLowerCase().trim();
    const now = new Date();

    const attempt = await tx.loginAttempt.findUnique({
      where: {
        tenantId_identifier_ipAddress: {
          tenantId,
          identifier: normalizedIdentifier,
          ipAddress,
        },
      },
    });

    if (attempt?.lockedUntil && attempt.lockedUntil > now) {
      return {
        isLocked: true,
        lockedUntil: attempt.lockedUntil,
      };
    }

    // Defense against distributed brute-force: check if account is locked out under ANY IP
    const accountLockout = await tx.loginAttempt.findFirst({
      where: {
        tenantId,
        identifier: normalizedIdentifier,
        lockedUntil: { gt: now },
      },
      select: { lockedUntil: true },
    });

    if (accountLockout?.lockedUntil && accountLockout.lockedUntil > now) {
      return {
        isLocked: true,
        lockedUntil: accountLockout.lockedUntil,
      };
    }

    // Defense against single-IP password spraying: check if IP is locked out under ANY identifier
    const ipLockout = await tx.loginAttempt.findFirst({
      where: {
        tenantId,
        ipAddress,
        lockedUntil: { gt: now },
      },
      select: { lockedUntil: true },
    });

    if (ipLockout?.lockedUntil && ipLockout.lockedUntil > now) {
      return {
        isLocked: true,
        lockedUntil: ipLockout.lockedUntil,
      };
    }

    return { isLocked: false };
  }

  /**
   * Records a failed login attempt for (tenantId, identifier, ipAddress)
   * and escalates progressive lockout if the threshold is crossed.
   */
  async recordFailure(
    tx: Prisma.TransactionClient,
    tenantId: string,
    identifier: string,
    ipAddress: string,
  ): Promise<LockoutStatus> {
    const normalizedIdentifier = identifier.toLowerCase().trim();
    const now = new Date();

    const existing = await tx.loginAttempt.findUnique({
      where: {
        tenantId_identifier_ipAddress: {
          tenantId,
          identifier: normalizedIdentifier,
          ipAddress,
        },
      },
    });

    // Check if the previous attempt window has expired (> 30 mins ago) to reset counter
    const windowExpired =
      existing &&
      now.getTime() - existing.lastFailedAt.getTime() >
        LOCKOUT_CONFIG.ATTEMPT_WINDOW_MINUTES * 60 * 1000 &&
      (!existing.lockedUntil || existing.lockedUntil <= now);

    const newCount = existing && !windowExpired ? existing.failedCount + 1 : 1;
    let lockedUntil: Date | null = null;
    let wasJustLocked = false;

    // Check aggregated failures across all IPs for this identifier (distributed brute-force defense)
    const recentAttempts = await tx.loginAttempt.findMany({
      where: {
        tenantId,
        identifier: normalizedIdentifier,
        lastFailedAt: {
          gt: new Date(now.getTime() - LOCKOUT_CONFIG.ATTEMPT_WINDOW_MINUTES * 60 * 1000),
        },
      },
      select: { failedCount: true, ipAddress: true },
    });

    const otherIpsCount = recentAttempts
      .filter((a) => a.ipAddress !== ipAddress)
      .reduce((acc, cur) => acc + cur.failedCount, 0);
    const totalAccountFailures = otherIpsCount + newCount;

    if (totalAccountFailures >= 10) {
      lockedUntil = new Date(now.getTime() + LOCKOUT_CONFIG.EXTENDED_LOCKOUT_MINUTES * 60 * 1000);
      wasJustLocked = true;
    } else if (totalAccountFailures >= LOCKOUT_CONFIG.MAX_FAILED_ATTEMPTS) {
      lockedUntil = new Date(now.getTime() + LOCKOUT_CONFIG.INITIAL_LOCKOUT_MINUTES * 60 * 1000);
      wasJustLocked = true;
    }

    await tx.loginAttempt.upsert({
      where: {
        tenantId_identifier_ipAddress: {
          tenantId,
          identifier: normalizedIdentifier,
          ipAddress,
        },
      },
      update: {
        failedCount: newCount,
        lockedUntil,
        lastFailedAt: now,
      },
      create: {
        tenantId,
        identifier: normalizedIdentifier,
        ipAddress,
        failedCount: newCount,
        lockedUntil,
        lastFailedAt: now,
      },
    });

    // If account crossed the threshold, propagate lockout timestamp across all known IP attempts for this identifier
    if (wasJustLocked && lockedUntil) {
      await tx.loginAttempt.updateMany({
        where: {
          tenantId,
          identifier: normalizedIdentifier,
        },
        data: {
          lockedUntil,
        },
      });
    }

    return {
      isLocked: lockedUntil !== null && lockedUntil > now,
      lockedUntil: lockedUntil ?? undefined,
      failedCount: newCount,
      wasJustLocked,
    };
  }

  /**
   * Clears failed login counter upon successful authentication.
   */
  async clearAttempts(
    tx: Prisma.TransactionClient,
    tenantId: string,
    identifier: string,
    ipAddress?: string,
  ): Promise<void> {
    const normalizedIdentifier = identifier.toLowerCase().trim();
    await tx.loginAttempt.deleteMany({
      where: {
        tenantId,
        identifier: normalizedIdentifier,
      },
    });
  }
}

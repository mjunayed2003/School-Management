import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { RedisService } from '../../../core/security/redis.service.js';
import type { NotificationChannel } from '../notifications.types.js';
import {
  assertValidPhoneNumber,
  validateAndNormalizePhone,
} from '../utils/phone-validator.util.js';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

@Injectable()
export class NotificationAbuseService {
  // In-memory fallback buckets when Redis is not active/configured
  private readonly memoryBuckets = new Map<string, RateLimitBucket>();

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject(RedisService)
    private readonly redisService: RedisService,
  ) {}

  /**
   * Asserts recipient phone number is valid and not on the opt-out list.
   * Throws BadRequestException if invalid, or returns normalized phone.
   */
  async checkRecipientEligibility(
    tenantId: string,
    recipient: string,
    channel: NotificationChannel = 'SMS',
    options: { allowInternational?: boolean } = {},
  ): Promise<{ normalizedRecipient: string; isOptedOut: boolean }> {
    let normalized = recipient;
    if (channel === 'SMS') {
      normalized = assertValidPhoneNumber(recipient, options);
    } else {
      normalized = recipient.trim().toLowerCase();
    }

    const bidx = this.fieldEncryption.blindIndex(normalized, 'phone');

    // Check opt-out list
    const isOptedOut = await this.tenantDb.run(tenantId, async (tx) => {
      const match = await tx.notificationOptOut.findFirst({
        where: {
          tenantId,
          channel,
          recipientBidx: bidx,
        },
      });
      return !!match;
    });

    return {
      normalizedRecipient: normalized,
      isOptedOut,
    };
  }

  /**
   * Asserts rate limits for recipient, tenant daily cap, and OTP endpoints.
   */
  async assertRateLimits(
    tenantId: string,
    normalizedRecipient: string,
    options: {
      isOtp?: boolean | undefined;
      channel?: NotificationChannel | undefined;
      dailyCap?: number | undefined;
    } = {},
  ): Promise<void> {
    const now = Date.now();
    const isOtp = options.isOtp ?? false;
    const recipientBidx = this.fieldEncryption.blindIndex(normalizedRecipient, 'phone');

    // 1. Strict OTP Anti-Pumping Check: max 3 OTP attempts per 1 minute AND max 3 per 10 minutes per recipient
    if (isOtp) {
      const otpMinuteKey = `rl:otp:min:${tenantId}:${recipientBidx}`;
      await this.checkBucketLimit(
        otpMinuteKey,
        3,
        60 * 1000,
        now,
        'OTP rate limit exceeded: maximum 3 OTP requests per minute allowed',
      );
      const otpKey = `rl:otp:${tenantId}:${recipientBidx}`;
      await this.checkBucketLimit(otpKey, 3, 10 * 60 * 1000, now, 'OTP rate limit exceeded');
    }

    // 2. Recipient Rate Limit: max 10 messages per 1 hour per recipient (using blind index for PII protection)
    const recipientKey = `rl:recip:${tenantId}:${recipientBidx}`;
    await this.checkBucketLimit(
      recipientKey,
      10,
      60 * 60 * 1000,
      now,
      'Too many notifications sent to this recipient recently',
    );

    // 3. Tenant Daily Cap: default 5,000 SMS per calendar day
    const dailyCap = options.dailyCap ?? 5000;
    const dateStr = new Date().toISOString().split('T')[0]!;
    const tenantDailyKey = `rl:daily:${tenantId}:${dateStr}`;
    await this.checkBucketLimit(
      tenantDailyKey,
      dailyCap,
      24 * 60 * 60 * 1000,
      now,
      `Tenant daily notification cap of ${dailyCap} messages exceeded`,
    );
  }

  /**
   * Registers a recipient to the opt-out suppression list.
   */
  async addOptOut(
    tenantId: string,
    recipient: string,
    channel: NotificationChannel = 'SMS',
    reason?: string,
  ): Promise<void> {
    const { normalizedRecipient } = await this.checkRecipientEligibility(
      tenantId,
      recipient,
      channel,
      { allowInternational: true },
    );

    const bidx = this.fieldEncryption.blindIndex(normalizedRecipient, 'phone');

    await this.tenantDb.run(tenantId, async (tx) => {
      await tx.notificationOptOut.upsert({
        where: {
          tenantId_channel_recipientBidx: {
            tenantId,
            channel,
            recipientBidx: bidx,
          },
        },
        update: {
          reason: reason ?? null,
        },
        create: {
          tenantId,
          recipient: normalizedRecipient,
          recipientBidx: bidx,
          channel,
          reason: reason ?? null,
        },
      });
    });
  }

  /**
   * Removes a recipient from the opt-out list (resubscribes).
   */
  async removeOptOut(
    tenantId: string,
    recipient: string,
    channel: NotificationChannel = 'SMS',
  ): Promise<void> {
    const validation = validateAndNormalizePhone(recipient, { allowInternational: true });
    const normalized = validation.isValid ? validation.normalized : recipient.trim().toLowerCase();
    const bidx = this.fieldEncryption.blindIndex(normalized, 'phone');

    await this.tenantDb.run(tenantId, async (tx) => {
      await tx.notificationOptOut.deleteMany({
        where: {
          tenantId,
          channel,
          recipientBidx: bidx,
        },
      });
    });
  }

  /**
   * Helper that uses Redis (or in-memory fallback) to enforce rate limits.
   */
  private async checkBucketLimit(
    key: string,
    maxLimit: number,
    windowMs: number,
    now: number,
    errorMessage: string,
  ): Promise<void> {
    const redis = this.redisService.getClient();

    if (redis && redis.status === 'ready') {
      try {
        const count = await redis.incr(key);
        if (count === 1) {
          await redis.pexpire(key, windowMs);
        }
        if (count > maxLimit) {
          throw new HttpException(
            `Rate limit exceeded: ${errorMessage}. Please try again later.`,
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
        return;
      } catch (err: unknown) {
        if (err instanceof HttpException) throw err;
        // If Redis failed transiently, fall through to in-memory bucket
      }
    }

    // In-memory fallback
    const bucket = this.memoryBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return;
    }

    if (bucket.count >= maxLimit) {
      throw new HttpException(
        `Rate limit exceeded: ${errorMessage}. Please try again later.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    bucket.count += 1;
  }
}

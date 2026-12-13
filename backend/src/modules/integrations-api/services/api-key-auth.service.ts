import crypto from 'node:crypto';
import net from 'node:net';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import {
  DEFAULT_API_KEY_RATE_LIMIT_RPM,
  INTEGRATION_AUDIT_ACTIONS,
  type ApiKeyScope,
} from '../integrations-api.constants.js';
import type { CreateApiKeyDto, RevokeApiKeyDto, RotateApiKeyDto } from '../dto/api-key.dto.js';
import type {
  ApiKeyCreatedResult,
  ApiKeyPrincipal,
  ApiKeyRotateResult,
} from '../integrations-api.types.js';

interface RateLimitTracker {
  tokens: number;
  lastRefillTimestamp: number;
}

@Injectable()
export class ApiKeyAuthService {
  // In-memory token bucket for fast per-key rate limiting
  private readonly rateLimitBuckets = new Map<string, RateLimitTracker>();

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(ConfigService)
    private readonly config: ConfigService,
  ) {}

  /**
   * Helper to compute secure HMAC-SHA256 hash of plaintext API key.
   */
  private hashKey(rawKey: string): string {
    const rawKeySecret = this.config.get('encryptionKey');
    const pepper =
      rawKeySecret && typeof rawKeySecret === 'object' && 'unwrap' in rawKeySecret
        ? (rawKeySecret as { unwrap(): string }).unwrap()
        : 'smart-campus-api-key-master-pepper-32-chars';

    return crypto.createHmac('sha256', pepper).update(rawKey).digest('hex');
  }

  /**
   * Generates a new API key for a tenant.
   * The plaintext key is returned once upon creation and is NEVER stored in plaintext.
   */
  async createApiKey(
    tenantId: string,
    userId: string,
    dto: CreateApiKeyDto,
  ): Promise<ApiKeyCreatedResult> {
    const isSandbox = dto.isSandbox ?? false;
    const prefixType = isSandbox ? 'sc_test_' : 'sc_live_';
    const randomBytes = crypto.randomBytes(24).toString('hex'); // 48 chars
    const plaintextKey = `${prefixType}${randomBytes}`;
    const keyPrefix = plaintextKey.slice(0, 16); // e.g. sc_live_a1b2c3d4
    const keyHash = this.hashKey(plaintextKey);

    let expiresAt: Date | null = null;
    if (dto.expiresInDays) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + dto.expiresInDays);
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const apiKey = await tx.apiKey.create({
        data: {
          tenantId,
          branchId: dto.branchId ?? null,
          name: dto.name,
          keyPrefix,
          keyHash,
          scopes: dto.scopes as Prisma.InputJsonValue,
          ipAllowlist: (dto.ipAllowlist || []) as Prisma.InputJsonValue,
          isSandbox,
          rateLimitRpm: dto.rateLimitRpm ?? DEFAULT_API_KEY_RATE_LIMIT_RPM,
          monthlyQuota: dto.monthlyQuota ?? null,
          expiresAt,
          createdByUserId: userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: INTEGRATION_AUDIT_ACTIONS.API_KEY_CREATED,
        entityType: 'api_keys',
        entityId: apiKey.id,
        newValues: {
          name: apiKey.name,
          keyPrefix: apiKey.keyPrefix,
          scopes: dto.scopes,
          isSandbox,
          expiresAt,
        },
      });

      return {
        id: apiKey.id,
        tenantId: apiKey.tenantId,
        name: apiKey.name,
        keyPrefix: apiKey.keyPrefix,
        apiKey: plaintextKey,
        scopes: dto.scopes as ApiKeyScope[],
        ipAllowlist: (dto.ipAllowlist || []) as string[],
        isSandbox: apiKey.isSandbox,
        rateLimitRpm: apiKey.rateLimitRpm,
        monthlyQuota: apiKey.monthlyQuota,
        expiresAt: apiKey.expiresAt,
        createdAt: apiKey.createdAt,
      };
    });
  }

  /**
   * Rotates an existing API key, generating a fresh secret while preserving metadata.
   */
  async rotateApiKey(
    tenantId: string,
    userId: string,
    apiKeyId: string,
    dto: RotateApiKeyDto,
  ): Promise<ApiKeyRotateResult> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.apiKey.findUnique({
        where: { id: apiKeyId },
      });

      if (!existing || existing.tenantId !== tenantId) {
        throw new NotFoundException('API key not found');
      }

      if (existing.revokedAt) {
        throw new BadRequestException('Cannot rotate a revoked API key');
      }

      const prefixType = existing.isSandbox ? 'sc_test_' : 'sc_live_';
      const randomBytes = crypto.randomBytes(24).toString('hex');
      const newPlaintextKey = `${prefixType}${randomBytes}`;
      const newKeyPrefix = newPlaintextKey.slice(0, 16);
      const newKeyHash = this.hashKey(newPlaintextKey);

      let expiresAt = existing.expiresAt;
      if (dto.expiresInDays) {
        expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + dto.expiresInDays);
      }

      const updated = await tx.apiKey.update({
        where: { id: apiKeyId },
        data: {
          keyPrefix: newKeyPrefix,
          keyHash: newKeyHash,
          expiresAt,
        },
      });

      // Invalidate rate limit bucket
      this.rateLimitBuckets.delete(apiKeyId);

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: INTEGRATION_AUDIT_ACTIONS.API_KEY_ROTATED,
        entityType: 'api_keys',
        entityId: updated.id,
        newValues: {
          keyPrefix: newKeyPrefix,
          rotatedAt: new Date(),
        },
      });

      return {
        id: updated.id,
        name: updated.name,
        keyPrefix: newKeyPrefix,
        newApiKey: newPlaintextKey,
        rotatedAt: new Date(),
      };
    });
  }

  /**
   * Instantly revokes an API key. Revocation takes effect immediately on subsequent calls.
   */
  async revokeApiKey(tenantId: string, userId: string, apiKeyId: string, dto: RevokeApiKeyDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.apiKey.findUnique({
        where: { id: apiKeyId },
      });

      if (!existing || existing.tenantId !== tenantId) {
        throw new NotFoundException('API key not found');
      }

      if (existing.revokedAt) {
        throw new BadRequestException('API key is already revoked');
      }

      const revokedAt = new Date();
      const updated = await tx.apiKey.update({
        where: { id: apiKeyId },
        data: {
          revokedAt,
          revokedByUserId: userId,
          revocationReason: dto.reason || 'Revoked by tenant administrator',
        },
      });

      this.rateLimitBuckets.delete(apiKeyId);

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: INTEGRATION_AUDIT_ACTIONS.API_KEY_REVOKED,
        entityType: 'api_keys',
        entityId: updated.id,
        newValues: {
          revokedAt,
          reason: dto.reason,
        },
      });

      return {
        id: updated.id,
        name: updated.name,
        revokedAt,
        isRevoked: true,
      };
    });
  }

  /**
   * Lists all API keys for a tenant (without plaintext secret keys).
   */
  async listApiKeys(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.apiKey.findMany({
        where: { tenantId },
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          scopes: true,
          ipAllowlist: true,
          isSandbox: true,
          rateLimitRpm: true,
          monthlyQuota: true,
          expiresAt: true,
          revokedAt: true,
          lastUsedAt: true,
          lastUsedIp: true,
          createdAt: true,
          branchId: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 200, // hard cap: lists are never unbounded
      });
    });
  }

  /**
   * Authenticates an inbound API key request:
   * 1. Validates format (`sc_live_...` or `sc_test_...`).
   * 2. Finds active key by prefix.
   * 3. Verifies hash using constant-time comparison.
   * 4. Asserts not revoked and not expired.
   * 5. Checks IP allowlist (if configured).
   * 6. Enforces per-key token-bucket rate limiting.
   * 7. Updates usage timestamp and returns ApiKeyPrincipal.
   */
  async validateApiKey(rawKey: string, clientIp: string): Promise<ApiKeyPrincipal> {
    const trimmed = rawKey.trim();
    if (!trimmed.startsWith('sc_live_') && !trimmed.startsWith('sc_test_')) {
      throw new UnauthorizedException(
        'Invalid API key format. Expected sc_live_ or sc_test_ prefix.',
      );
    }

    const keyPrefix = trimmed.slice(0, 16);
    const providedHash = this.hashKey(trimmed);

    // Fetch key by prefix in platform context or unconstrained key table
    const apiKey = await this.tenantDb.runPlatform(
      { actorId: 'SYSTEM', reason: 'Authenticate inbound API key request' },
      async (tx) => {
        return tx.apiKey.findFirst({
          where: { keyPrefix, revokedAt: null },
        });
      },
    );

    if (!apiKey) {
      throw new UnauthorizedException('API key is invalid or has been revoked');
    }

    // Constant-time hash verification
    const expectedHashBuffer = Buffer.from(apiKey.keyHash, 'hex');
    const providedHashBuffer = Buffer.from(providedHash, 'hex');

    if (
      expectedHashBuffer.length !== providedHashBuffer.length ||
      !crypto.timingSafeEqual(expectedHashBuffer, providedHashBuffer)
    ) {
      throw new UnauthorizedException('API key is invalid or has been revoked');
    }

    // Expiry check
    if (apiKey.expiresAt && new Date() > apiKey.expiresAt) {
      throw new UnauthorizedException(
        `API key expired on ${apiKey.expiresAt.toISOString()}. Please rotate or create a new key.`,
      );
    }

    // IP Allowlist check
    const allowlist = (apiKey.ipAllowlist as string[]) || [];
    if (allowlist.length > 0) {
      const isAllowed = this.checkIpInAllowlist(clientIp, allowlist);
      if (!isAllowed) {
        throw new ForbiddenException(
          `Client IP address '${clientIp}' is not permitted by this API key allowlist.`,
        );
      }
    }

    // Rate Limit check (Token Bucket Algorithm)
    this.checkRateLimit(apiKey.id, apiKey.rateLimitRpm);

    // Update last used metadata asynchronously
    const runPromise = this.tenantDb.run(apiKey.tenantId, async (tx) => {
      await tx.apiKey.update({
        where: { id: apiKey.id },
        data: {
          lastUsedAt: new Date(),
          lastUsedIp: clientIp.slice(0, 45),
        },
      });
    });
    if (runPromise && typeof runPromise.catch === 'function') {
      runPromise.catch(() => {});
    }

    return {
      userId: apiKey.createdByUserId,
      tenantId: apiKey.tenantId,
      allowedBranchIds: apiKey.branchId ? [apiKey.branchId] : [],
      activeBranchId: apiKey.branchId ?? undefined,
      isOrgWide: !apiKey.branchId,
      role: 'API_INTEGRATION',
      permissions: [],
      type: 'API_KEY',
      apiKeyId: apiKey.id,
      keyPrefix: apiKey.keyPrefix,
      scopes: (apiKey.scopes as ApiKeyScope[]) || [],
      isSandbox: apiKey.isSandbox,
      branchId: apiKey.branchId,
    };
  }

  /**
   * Helper to verify if an IP address satisfies the configured allowlist (supports exact and CIDR).
   */
  private checkIpInAllowlist(clientIp: string, allowlist: string[]): boolean {
    const normalizedClient = clientIp.replace(/^::ffff:/, ''); // normalize IPv4-mapped IPv6

    for (const rule of allowlist) {
      const trimmed = rule.trim();
      if (trimmed === normalizedClient) {
        return true;
      }

      if (trimmed.includes('/')) {
        const [subnetIp, bitsStr] = trimmed.split('/');
        const bits = parseInt(bitsStr!, 10);
        if (net.isIPv4(subnetIp!) && net.isIPv4(normalizedClient)) {
          const clientBig = this.ipv4ToBigInt(normalizedClient);
          const subnetBig = this.ipv4ToBigInt(subnetIp!);
          const mask = ((1n << BigInt(bits)) - 1n) << BigInt(32 - bits);
          if ((clientBig & mask) === (subnetBig & mask)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  private ipv4ToBigInt(ip: string): bigint {
    return ip.split('.').reduce((acc, octet) => (acc << 8n) + BigInt(parseInt(octet, 10)), 0n);
  }

  /**
   * In-memory token bucket rate limiting per key.
   */
  private checkRateLimit(keyId: string, rateLimitRpm: number): void {
    const now = Date.now();
    let bucket = this.rateLimitBuckets.get(keyId);

    if (!bucket) {
      bucket = { tokens: rateLimitRpm, lastRefillTimestamp: now };
      this.rateLimitBuckets.set(keyId, bucket);
    }

    // Refill tokens proportionally
    const elapsedSeconds = (now - bucket.lastRefillTimestamp) / 1000;
    const refillTokens = elapsedSeconds * (rateLimitRpm / 60);
    bucket.tokens = Math.min(rateLimitRpm, bucket.tokens + refillTokens);
    bucket.lastRefillTimestamp = now;

    if (bucket.tokens < 1) {
      throw new HttpException(
        {
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: `Rate limit of ${rateLimitRpm} requests per minute exceeded for this API key.`,
          },
          timestamp: new Date().toISOString(),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    bucket.tokens -= 1;
  }

  /**
   * Records usage details in api_key_usage_logs.
   */
  async recordUsage(
    tenantId: string,
    apiKeyId: string,
    data: {
      endpoint: string;
      httpMethod: string;
      statusCode: number;
      ipAddress?: string | null;
      userAgent?: string | null;
      responseDurationMs: number;
      idempotencyKey?: string | null;
    },
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.apiKeyUsageLog.create({
        data: {
          tenantId,
          apiKeyId,
          endpoint: data.endpoint,
          httpMethod: data.httpMethod,
          statusCode: data.statusCode,
          ipAddress: data.ipAddress ?? null,
          userAgent: data.userAgent ?? null,
          responseDurationMs: data.responseDurationMs,
          idempotencyKey: data.idempotencyKey ?? null,
        },
      });
    });
  }
}

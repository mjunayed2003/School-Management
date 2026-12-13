import crypto from 'node:crypto';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { WebhookDeliveryStatus } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import {
  INTEGRATION_AUDIT_ACTIONS,
  INTEGRATION_HEADERS,
  MAX_WEBHOOK_FAILURES_BEFORE_DISABLE,
  RESTRICTED_FIELDS,
  WEBHOOK_REPLAY_WINDOW_SECONDS,
  type WebhookEventType,
} from '../integrations-api.constants.js';
import type { CreateWebhookDto, UpdateWebhookDto } from '../dto/webhook.dto.js';
import type { WebhookDeliveryPayload } from '../integrations-api.types.js';
import { SsrfProtectionService } from './ssrf-protection.service.js';

const RETRY_BACKOFF_MINUTES = [1, 5, 30, 120, 360]; // Exponential backoff in minutes

@Injectable()
export class WebhookDispatcherService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(SsrfProtectionService)
    private readonly ssrfService: SsrfProtectionService,
  ) {}

  /**
   * Sanitizes payload data by stripping sensitive and restricted-class fields.
   */
  sanitizePayload(data: Record<string, unknown>): Record<string, unknown> {
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      if ((RESTRICTED_FIELDS as readonly string[]).includes(key)) {
        continue;
      }
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        clean[key] = this.sanitizePayload(value as Record<string, unknown>);
      } else {
        clean[key] = value;
      }
    }
    return clean;
  }

  /**
   * Generates a tamper-evident HMAC-SHA256 signature header.
   */
  generateSignatureHeader(
    payloadJson: string,
    secret: string,
    timestamp?: number,
  ): {
    headerValue: string;
    timestamp: number;
    signature: string;
  } {
    const t = timestamp ?? Math.floor(Date.now() / 1000);
    const toSign = `${t}.${payloadJson}`;
    const signature = crypto.createHmac('sha256', secret).update(toSign).digest('hex');
    return {
      headerValue: `t=${t},v1=${signature}`,
      timestamp: t,
      signature,
    };
  }

  /**
   * Verifies an incoming webhook signature and enforces the replay window.
   */
  verifySignature(
    signatureHeader: string,
    payloadJson: string,
    secret: string,
    toleranceSeconds = WEBHOOK_REPLAY_WINDOW_SECONDS,
  ): boolean {
    if (!signatureHeader) return false;

    // Format: t=1700000000,v1=abc1234...
    const parts = signatureHeader.split(',');
    let timestampStr: string | null = null;
    let signatureStr: string | null = null;

    for (const part of parts) {
      const [k, v] = part.trim().split('=');
      if (k === 't') timestampStr = v || null;
      if (k === 'v1') signatureStr = v || null;
    }

    if (!timestampStr || !signatureStr) {
      return false;
    }

    // Ensure signature is a valid 64-character SHA-256 hex digest
    if (!/^[0-9a-fA-F]{64}$/.test(signatureStr)) {
      return false;
    }

    const timestamp = parseInt(timestampStr, 10);
    if (isNaN(timestamp)) {
      return false;
    }

    // Replay window enforcement
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > toleranceSeconds) {
      return false; // Replay attempt or stale clock
    }

    const { signature } = this.generateSignatureHeader(payloadJson, secret, timestamp);

    const expectedBuffer = Buffer.from(signature, 'hex');
    const providedBuffer = Buffer.from(signatureStr, 'hex');

    if (expectedBuffer.length !== providedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
  }

  /**
   * Registers a new webhook endpoint for a tenant.
   */
  async createEndpoint(tenantId: string, userId: string, dto: CreateWebhookDto) {
    // Validate target URL against SSRF
    const ssrfCheck = await this.ssrfService.validateUrl(dto.url, process.env.NODE_ENV === 'test');
    if (!ssrfCheck.isAllowed) {
      throw new BadRequestException(`SSRF Validation Failed: ${ssrfCheck.error}`);
    }

    const secret = `whsec_${crypto.randomBytes(24).toString('hex')}`;

    return this.tenantDb.run(tenantId, async (tx) => {
      const endpoint = await tx.webhookEndpoint.create({
        data: {
          tenantId,
          branchId: dto.branchId ?? null,
          url: dto.url,
          secret,
          events: dto.events as Prisma.InputJsonValue,
          description: dto.description ?? null,
          isSandbox: dto.isSandbox ?? false,
          createdByUserId: userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: INTEGRATION_AUDIT_ACTIONS.WEBHOOK_CREATED,
        entityType: 'webhook_endpoints',
        entityId: endpoint.id,
        newValues: { url: endpoint.url, events: dto.events },
      });

      return {
        id: endpoint.id,
        tenantId: endpoint.tenantId,
        url: endpoint.url,
        secret, // Plaintext secret returned ONCE
        events: endpoint.events,
        isActive: endpoint.isActive,
        isSandbox: endpoint.isSandbox,
        description: endpoint.description,
        createdAt: endpoint.createdAt,
      };
    });
  }

  /**
   * Rotates an endpoint signing secret.
   */
  async rotateSecret(tenantId: string, userId: string, endpointId: string) {
    const newSecret = `whsec_${crypto.randomBytes(24).toString('hex')}`;

    return this.tenantDb.run(tenantId, async (tx) => {
      const endpoint = await tx.webhookEndpoint.findUnique({
        where: { id: endpointId },
      });

      if (!endpoint || endpoint.tenantId !== tenantId) {
        throw new NotFoundException('Webhook endpoint not found');
      }

      await tx.webhookEndpoint.update({
        where: { id: endpointId },
        data: { secret: newSecret },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: INTEGRATION_AUDIT_ACTIONS.WEBHOOK_ROTATED,
        entityType: 'webhook_endpoints',
        entityId: endpointId,
        newValues: { rotatedAt: new Date() },
      });

      return {
        endpointId,
        newSecret,
        rotatedAt: new Date(),
      };
    });
  }

  /**
   * Updates an existing webhook endpoint.
   */
  async updateEndpoint(
    tenantId: string,
    userId: string,
    endpointId: string,
    dto: UpdateWebhookDto,
  ) {
    if (dto.url) {
      const check = await this.ssrfService.validateUrl(dto.url, process.env.NODE_ENV === 'test');
      if (!check.isAllowed) {
        throw new BadRequestException(`SSRF Validation Failed: ${check.error}`);
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const endpoint = await tx.webhookEndpoint.findUnique({
        where: { id: endpointId },
      });

      if (!endpoint || endpoint.tenantId !== tenantId) {
        throw new NotFoundException('Webhook endpoint not found');
      }

      const updated = await tx.webhookEndpoint.update({
        where: { id: endpointId },
        data: {
          url: dto.url ?? endpoint.url,
          events: dto.events
            ? (dto.events as Prisma.InputJsonValue)
            : (endpoint.events as Prisma.InputJsonValue),
          isActive: dto.isActive !== undefined ? dto.isActive : endpoint.isActive,
          description: dto.description !== undefined ? dto.description : endpoint.description,
          // If operator manually reactivates, reset failure counter
          failureCount: dto.isActive === true ? 0 : endpoint.failureCount,
          disabledAt: dto.isActive === true ? null : endpoint.disabledAt,
        },
        select: {
          id: true,
          url: true,
          events: true,
          isActive: true,
          isSandbox: true,
          description: true,
          failureCount: true,
          disabledAt: true,
          disabledReason: true,
          lastSuccessAt: true,
          lastFailureAt: true,
          createdAt: true,
          branchId: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: INTEGRATION_AUDIT_ACTIONS.WEBHOOK_UPDATED,
        entityType: 'webhook_endpoints',
        entityId: endpointId,
        newValues: { url: updated.url, isActive: updated.isActive },
      });

      return updated;
    });
  }

  /**
   * Lists endpoints for a tenant.
   */
  async listEndpoints(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.webhookEndpoint.findMany({
        where: { tenantId },
        select: {
          id: true,
          url: true,
          events: true,
          isActive: true,
          isSandbox: true,
          description: true,
          failureCount: true,
          disabledAt: true,
          disabledReason: true,
          lastSuccessAt: true,
          lastFailureAt: true,
          createdAt: true,
          branchId: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 200, // hard cap: lists are never unbounded
      });
    });
  }

  /**
   * Lists recent webhook delivery attempts for a tenant.
   */
  async listDeliveries(tenantId: string, limit = 50) {
    const safeLimit = Math.min(50, Math.max(1, limit));
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.webhookDelivery.findMany({
        where: { tenantId },
        include: {
          endpoint: { select: { url: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: safeLimit,
      });
    });
  }

  /**
   * Dispatches a domain event to all registered matching endpoints for a tenant.
   */
  async dispatchEvent(
    tenantId: string,
    eventType: WebhookEventType,
    rawData: Record<string, unknown>,
  ): Promise<number> {
    const cleanData = this.sanitizePayload(rawData);
    const eventId = crypto.randomUUID();
    const timestampStr = new Date().toISOString();

    const payload: WebhookDeliveryPayload = {
      id: eventId,
      event: eventType,
      tenantId,
      timestamp: timestampStr,
      data: cleanData,
    };

    const payloadJson = JSON.stringify(payload);

    return this.tenantDb.run(tenantId, async (tx) => {
      // Find matching active endpoints
      const endpoints = await tx.webhookEndpoint.findMany({
        where: {
          tenantId,
          isActive: true,
        },
      });

      const matchingEndpoints = endpoints.filter((ep) => {
        const events = (ep.events as string[]) || [];
        return events.includes(eventType);
      });

      if (matchingEndpoints.length === 0) {
        return 0;
      }

      for (const ep of matchingEndpoints) {
        // Record initial PENDING delivery
        const delivery = await tx.webhookDelivery.create({
          data: {
            tenantId,
            endpointId: ep.id,
            eventId,
            eventType,
            payload: payload as unknown as Prisma.InputJsonValue,
            attemptNumber: 1,
            status: WebhookDeliveryStatus.PENDING,
          },
        });

        // Execute dispatch with SSRF protections
        this.executeDelivery(tx, ep, delivery.id, payloadJson).catch((err) => {
          appLogger.error({ err, endpointId: ep.id }, 'Async webhook delivery error');
        });
      }

      return matchingEndpoints.length;
    });
  }

  /**
   * Dispatches a targeted test event to a single tenant-owned webhook endpoint.
   */
  async sendTestEvent(
    tenantId: string,
    endpointId: string,
    eventType: WebhookEventType,
  ): Promise<number> {
    const eventId = crypto.randomUUID();
    const timestampStr = new Date().toISOString();
    const payload: WebhookDeliveryPayload = {
      id: eventId,
      event: eventType,
      tenantId,
      timestamp: timestampStr,
      data: {
        testPing: true,
        endpointId,
        message: 'This is a test webhook delivery from Smart Campus Management Platform',
        timestamp: timestampStr,
      },
    };
    const payloadJson = JSON.stringify(payload);

    return this.tenantDb.run(tenantId, async (tx) => {
      const endpoint = await tx.webhookEndpoint.findUnique({
        where: { id: endpointId },
      });

      if (!endpoint || endpoint.tenantId !== tenantId) {
        throw new NotFoundException('Webhook endpoint not found');
      }

      if (!endpoint.isActive) {
        throw new BadRequestException('Cannot send a test event to a disabled webhook endpoint');
      }

      const delivery = await tx.webhookDelivery.create({
        data: {
          tenantId,
          endpointId: endpoint.id,
          eventId,
          eventType,
          payload: payload as unknown as Prisma.InputJsonValue,
          attemptNumber: 1,
          status: WebhookDeliveryStatus.PENDING,
        },
      });

      this.executeDelivery(tx, endpoint, delivery.id, payloadJson).catch((err) => {
        appLogger.error({ err, endpointId: endpoint.id }, 'Async test webhook delivery error');
      });

      return 1;
    });
  }

  /**
   * Helper executing the safe HTTP request, managing retry scheduling and auto-disable.
   */
  async executeDelivery(
    tx: Prisma.TransactionClient,
    endpoint: { id: string; tenantId: string; url: string; secret: string; failureCount: number },
    deliveryId: string,
    payloadJson: string,
    attemptNumber = 1,
  ): Promise<void> {
    const { headerValue } = this.generateSignatureHeader(payloadJson, endpoint.secret);
    const headers = {
      [INTEGRATION_HEADERS.SIGNATURE]: headerValue,
    };

    try {
      const res = await this.ssrfService.safePost(
        endpoint.url,
        headers,
        payloadJson,
        process.env.NODE_ENV === 'test',
      );

      const isSuccess = res.statusCode >= 200 && res.statusCode < 300;

      if (isSuccess) {
        await tx.webhookDelivery.update({
          where: { id: deliveryId },
          data: {
            status: WebhookDeliveryStatus.DELIVERED,
            statusCode: res.statusCode,
            requestDurationMs: res.responseDurationMs,
            errorMessage: null,
          },
        });

        await tx.webhookEndpoint.update({
          where: { id: endpoint.id },
          data: {
            failureCount: 0,
            lastSuccessAt: new Date(),
          },
        });
      } else {
        throw new Error(`Endpoint returned HTTP status ${res.statusCode}`);
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Webhook dispatch failed';
      const newFailureCount = endpoint.failureCount + 1;
      const shouldAutoDisable = newFailureCount >= MAX_WEBHOOK_FAILURES_BEFORE_DISABLE;

      const hasMoreRetries = attemptNumber < RETRY_BACKOFF_MINUTES.length;
      let nextRetryAt: Date | null = null;
      let newStatus: WebhookDeliveryStatus = WebhookDeliveryStatus.FAILED;

      if (hasMoreRetries && !shouldAutoDisable) {
        newStatus = WebhookDeliveryStatus.RETRYING;
        const delayMins = RETRY_BACKOFF_MINUTES[attemptNumber - 1]!;
        nextRetryAt = new Date();
        nextRetryAt.setMinutes(nextRetryAt.getMinutes() + delayMins);
      }

      await tx.webhookDelivery.update({
        where: { id: deliveryId },
        data: {
          status: newStatus,
          errorMessage: errorMsg,
          attemptNumber,
          nextRetryAt,
        },
      });

      await tx.webhookEndpoint.update({
        where: { id: endpoint.id },
        data: {
          failureCount: newFailureCount,
          lastFailureAt: new Date(),
          ...(shouldAutoDisable
            ? {
                isActive: false,
                disabledAt: new Date(),
                disabledReason: `Auto-disabled: ${MAX_WEBHOOK_FAILURES_BEFORE_DISABLE} consecutive delivery failures. Last error: ${errorMsg}`,
              }
            : {}),
        },
      });
    }
  }
}

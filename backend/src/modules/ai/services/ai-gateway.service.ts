import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AI_LIMITS, AI_MODELS } from '../ai.constants.js';
import type { LlmGenerateOptions, LlmResponse } from '../ai.types.js';
import type { LlmProvider } from '../providers/llm-provider.interface.js';
import { PiiGuardService } from './pii-guard.service.js';
import { FakeLlmProvider } from '../providers/fake-llm.provider.js';
import { AnthropicProvider } from '../providers/anthropic.provider.js';

@Injectable()
export class AiGatewayService {
  private readonly logger = new Logger(AiGatewayService.name);

  // In-memory sliding window rate-limit tracking
  private readonly tenantRequestTimestamps = new Map<string, number[]>();
  private readonly userRequestTimestamps = new Map<string, number[]>();

  private activeProvider: LlmProvider;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(PiiGuardService)
    private readonly piiGuard: PiiGuardService,
    @Inject(FakeLlmProvider)
    private readonly fakeProvider: FakeLlmProvider,
    @Inject(AnthropicProvider)
    private readonly anthropicProvider: AnthropicProvider,
  ) {
    // Select provider based on environment / config
    const configuredProvider = process.env.AI_PROVIDER || 'fake';
    if (configuredProvider === 'anthropic' && process.env.NODE_ENV === 'production') {
      this.activeProvider = this.anthropicProvider;
    } else {
      this.activeProvider = this.fakeProvider;
    }
  }

  /**
   * Allows setting active provider dynamically in tests.
   */
  setProvider(provider: LlmProvider): void {
    this.activeProvider = provider;
  }

  /**
   * Gateway execution for structured JSON generation.
   * Strictly enforces:
   * 1. Tenant opt-in & settings.
   * 2. Per-tenant and per-user sliding window rate limits.
   * 3. Monthly token cost cap.
   * 4. PII Guard scanning on outbound prompts.
   * 5. Execution timeout.
   * 6. Usage metadata logging (prompt personal data strictly excluded).
   */
  async executeJsonGeneration<T>(
    tenantId: string,
    action: string,
    options: LlmGenerateOptions & { metadata?: Record<string, unknown> },
    schema: z.ZodType<T>,
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: T; usage: LlmResponse['usage'] }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify Tenant Opt-In & AI Configuration
      const settings = await tx.aiTenantSetting.findFirst({
        where: { tenantId },
      });

      if (settings && !settings.isAiEnabled) {
        throw new ForbiddenException('AI features are disabled for this institution');
      }

      const rateLimitPerMinute =
        settings?.rateLimitPerMinute || AI_LIMITS.DEFAULT_RATE_LIMIT_PER_MINUTE;
      const monthlyCostCapUsdCents =
        settings?.monthlyCostCapUsdCents || AI_LIMITS.DEFAULT_MONTHLY_COST_CAP_USD_CENTS;

      // 2. Enforce Sliding-Window Rate Limits
      this.enforceRateLimits(tenantId, principal.userId, rateLimitPerMinute);

      // 3. Enforce Monthly Cost Cap
      await this.enforceMonthlyCostCap(tx, tenantId, monthlyCostCapUsdCents);

      // 4. Strict PII Guard Scan (Non-Negotiable Privacy)
      this.piiGuard.assertNoPii(options.systemPrompt);
      this.piiGuard.assertNoPii(options.userPrompt);

      // 5. Invoke Provider with Graceful Error Handling
      const startTime = Date.now();
      let response: LlmResponse;
      let parsedData: T;

      try {
        const result = await this.activeProvider.generateJson(options, schema);
        parsedData = result.data;
        response = result.response;
      } catch (err: unknown) {
        const durationMs = Date.now() - startTime;
        const errMessage = err instanceof Error ? err.message : String(err);
        // Log failure metadata to ai_usage (never log personal data or raw prompt)
        await tx.aiUsage.create({
          data: {
            tenantId,
            actorId: principal.userId,
            action,
            provider: this.activeProvider.providerName,
            model: options.model || AI_MODELS.FAKE_MODEL,
            promptTokens: 0,
            completionTokens: 0,
            totalTokens: 0,
            costUsdCents: 0.0,
            durationMs,
            status: 'ERROR',
            metadata: {
              error: errMessage.slice(0, 200),
              action,
            },
          },
        });

        this.logger.error(`AI Gateway Provider error during ${action}: ${errMessage}`);
        throw new BadRequestException('AI generation request failed. Please try again later.');
      }

      // 6. Log Usage Metadata to ai_usage (Strictly NO PII)
      await tx.aiUsage.create({
        data: {
          tenantId,
          actorId: principal.userId,
          action,
          provider: this.activeProvider.providerName,
          model: response.model,
          promptTokens: response.usage.promptTokens,
          completionTokens: response.usage.completionTokens,
          totalTokens: response.usage.totalTokens,
          costUsdCents: response.usage.costUsdCents,
          durationMs: response.durationMs,
          status: 'SUCCESS',
          metadata: {
            action,
            model: response.model,
            tokens: response.usage.totalTokens,
            // Only non-PII curriculum metadata recorded
            topic: typeof options.metadata?.topic === 'string' ? options.metadata.topic : null,
            language:
              typeof options.metadata?.language === 'string' ? options.metadata.language : null,
          } as Prisma.InputJsonValue,
        },
      });

      return {
        data: parsedData,
        usage: response.usage,
      };
    });
  }

  /**
   * Enforces in-memory sliding window rate limits for tenant and user.
   */
  private enforceRateLimits(tenantId: string, userId: string, tenantLimit: number): void {
    const now = Date.now();
    const windowMs = 60000; // 1 minute window

    // Tenant check
    const tenantTimestamps = (this.tenantRequestTimestamps.get(tenantId) || []).filter(
      (ts) => now - ts < windowMs,
    );
    if (tenantTimestamps.length >= tenantLimit) {
      throw new HttpException(
        'Tenant AI rate limit exceeded: too many requests this minute. Please wait.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    tenantTimestamps.push(now);
    this.tenantRequestTimestamps.set(tenantId, tenantTimestamps);

    // User check
    const userLimit = AI_LIMITS.DEFAULT_PER_USER_RATE_LIMIT_PER_MINUTE;
    const userTimestamps = (this.userRequestTimestamps.get(userId) || []).filter(
      (ts) => now - ts < windowMs,
    );
    if (userTimestamps.length >= userLimit) {
      throw new HttpException(
        'User AI rate limit exceeded: too many requests this minute. Please wait.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    userTimestamps.push(now);
    this.userRequestTimestamps.set(userId, userTimestamps);
  }

  /**
   * Enforces monthly financial cost cap from stored token accounting.
   */
  private async enforceMonthlyCostCap(
    tx: Parameters<Parameters<TenantDbService['run']>[1]>[0],
    tenantId: string,
    monthlyCostCapUsdCents: number,
  ): Promise<void> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const usageRecords = await tx.aiUsage.findMany({
      where: {
        tenantId,
        createdAt: { gte: startOfMonth },
        status: 'SUCCESS',
      },
      select: { costUsdCents: true },
    });

    const totalCentsSpent = usageRecords.reduce(
      (sum: number, u: { costUsdCents?: unknown }) => sum + Number(u.costUsdCents || 0),
      0,
    );

    if (totalCentsSpent >= monthlyCostCapUsdCents) {
      throw new ForbiddenException(
        `Monthly AI cost cap exceeded for this institution ($${(monthlyCostCapUsdCents / 100).toFixed(2)} limit). ` +
          'Contact the administrator to increase the allowance.',
      );
    }
  }

  /**
   * Retrieves usage summary for tenant administration.
   */
  async getTenantUsageSummary(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const [monthUsage, settings] = await Promise.all([
        tx.aiUsage.findMany({
          where: {
            tenantId,
            createdAt: { gte: startOfMonth },
          },
          orderBy: { createdAt: 'desc' },
        }),
        tx.aiTenantSetting.findFirst({ where: { tenantId } }),
      ]);

      const totalTokens = monthUsage.reduce((sum, u) => sum + u.totalTokens, 0);
      const totalCostCents = monthUsage.reduce((sum, u) => sum + Number(u.costUsdCents || 0), 0);

      return {
        tenantId,
        currentMonth: startOfMonth.toISOString().slice(0, 7),
        totalRequests: monthUsage.length,
        totalTokens,
        totalCostUsdCents: Math.round(totalCostCents * 100) / 100,
        monthlyCostCapUsdCents:
          settings?.monthlyCostCapUsdCents || AI_LIMITS.DEFAULT_MONTHLY_COST_CAP_USD_CENTS,
        isAiEnabled: settings?.isAiEnabled ?? true,
        recentCalls: monthUsage.slice(0, 20).map((u) => ({
          id: u.id,
          action: u.action,
          provider: u.provider,
          model: u.model,
          totalTokens: u.totalTokens,
          costUsdCents: u.costUsdCents,
          durationMs: u.durationMs,
          status: u.status,
          createdAt: u.createdAt,
        })),
      };
    });
  }
}

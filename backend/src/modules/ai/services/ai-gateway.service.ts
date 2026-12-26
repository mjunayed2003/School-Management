import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  Optional,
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
import { UniversalLlmProvider } from '../providers/universal-llm.provider.js';

const UNIVERSAL_PROVIDERS = new Set([
  'gemini',
  'openai',
  'openrouter',
  'groq',
  'deepseek',
  'custom',
]);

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
    @Optional()
    @Inject(UniversalLlmProvider)
    private readonly universalProvider?: UniversalLlmProvider,
  ) {
    // Select provider based on environment / config (never use real providers in test env)
    const configuredProvider = (process.env.AI_PROVIDER || 'fake').trim().toLowerCase();
    const nodeEnv = process.env.NODE_ENV || 'development';
    const allowRealInDev = process.env.ALLOW_REAL_AI_KEYS_IN_DEV === 'true';
    const canUseRealProvider =
      nodeEnv === 'production' || (nodeEnv === 'development' && allowRealInDev);
    const hasUniversalKey = Boolean(
      (process.env.AI_API_KEY || process.env.GEMINI_API_KEY || '').trim(),
    );

    if (canUseRealProvider && configuredProvider === 'anthropic') {
      this.activeProvider = this.anthropicProvider;
      this.logger.log('AI Gateway active provider: anthropic');
    } else if (
      canUseRealProvider &&
      UNIVERSAL_PROVIDERS.has(configuredProvider) &&
      this.universalProvider &&
      hasUniversalKey
    ) {
      this.activeProvider = this.universalProvider;
      this.logger.log(
        `AI Gateway active provider: ${this.universalProvider.providerName} (model: ${this.universalProvider.resolveModel()})`,
      );
    } else {
      this.activeProvider = this.fakeProvider;
      if (nodeEnv !== 'test') {
        this.logger.log('AI Gateway active provider: fake (deterministic local provider)');
      }
    }
  }

  getActiveProviderName(): string {
    return this.activeProvider.providerName;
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
    // Phase 1: Fast tenant-scoped DB check (opt-in, rate limits, monthly cost cap)
    // Keeping DB transaction short prevents holding a PostgreSQL connection open during LLM HTTP I/O.
    await this.tenantDb.run(tenantId, async (tx) => {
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

      this.enforceRateLimits(tenantId, principal.userId, rateLimitPerMinute);
      await this.enforceMonthlyCostCap(tx, tenantId, monthlyCostCapUsdCents);
    });

    // Phase 2: Strict PII Guard Scan (Non-Negotiable Privacy)
    this.piiGuard.assertNoPii(options.systemPrompt);
    this.piiGuard.assertNoPii(options.userPrompt);

    // Phase 3: External LLM Provider Invocation (outside DB transaction)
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

      // Phase 4a: Record error usage metadata (never log personal data or raw prompt)
      await this.tenantDb.run(tenantId, async (tx) => {
        await tx.aiUsage.create({
          data: {
            tenantId,
            actorId: principal.userId,
            action,
            provider: this.activeProvider.providerName,
            model: options.model || process.env.AI_MODEL || AI_MODELS.FAKE_MODEL,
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
      });

      this.logger.error(`AI Gateway Provider error during ${action}: ${errMessage}`);
      throw new BadRequestException('AI generation request failed. Please try again later.');
    }

    // Phase 4b: Record success usage metadata (Strictly NO PII)
    await this.tenantDb.run(tenantId, async (tx) => {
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
            topic: typeof options.metadata?.topic === 'string' ? options.metadata.topic : null,
            language:
              typeof options.metadata?.language === 'string' ? options.metadata.language : null,
          } as Prisma.InputJsonValue,
        },
      });
    });

    return {
      data: parsedData,
      usage: response.usage,
    };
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

      const monthUsage = await tx.aiUsage.findMany({
        where: {
          tenantId,
          createdAt: { gte: startOfMonth },
        },
        orderBy: { createdAt: 'desc' },
      });
      const settings = await tx.aiTenantSetting.findFirst({ where: { tenantId } });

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

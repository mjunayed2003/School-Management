import { Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod';
import type { LlmProvider } from './llm-provider.interface.js';
import type { LlmGenerateOptions, LlmResponse } from '../ai.types.js';
import { AI_LIMITS, AI_MODELS, TOKEN_COST_USD_CENTS } from '../ai.constants.js';

@Injectable()
export class AnthropicProvider implements LlmProvider {
  readonly providerName = 'anthropic';
  private readonly logger = new Logger(AnthropicProvider.name);

  constructor() {
    this.validateEnvironmentSafety();
  }

  /**
   * Refuses real API keys in development unless explicitly authorized.
   */
  private validateEnvironmentSafety(): void {
    const nodeEnv = process.env.NODE_ENV || 'development';
    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (nodeEnv !== 'production' && apiKey) {
      const isRealKey = apiKey.startsWith('sk-ant-') && apiKey.length > 30;
      const allowRealInDev = process.env.ALLOW_REAL_AI_KEYS_IN_DEV === 'true';

      if (isRealKey && !allowRealInDev) {
        throw new Error(
          'SECURITY VIOLATION: Real Anthropic API key detected in non-production environment. ' +
            'Real API keys are strictly forbidden in development to prevent data leakage and unexpected costs. ' +
            'Use FakeLlmProvider for development and tests.',
        );
      }
    }
  }

  async generateText(options: LlmGenerateOptions): Promise<LlmResponse> {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY is not configured in environment');
    }

    const model = options.model || AI_MODELS.ANTHROPIC_CLAUDE_3_5_SONNET;
    const timeoutMs = options.timeoutMs || AI_LIMITS.AI_GATEWAY_TIMEOUT_MS;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const startTime = Date.now();

    try {
      const res = (await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model,
          max_tokens: options.maxTokens || 4096,
          temperature: options.temperature ?? 0.2,
          system: options.systemPrompt,
          messages: [{ role: 'user', content: options.userPrompt }],
        }),
        signal: controller.signal,
      })) as unknown as {
        ok: boolean;
        status: number;
        text(): Promise<string>;
        json(): Promise<unknown>;
      };

      const durationMs = Date.now() - startTime;

      if (!res.ok) {
        const errorBody = await res.text().catch(() => '');
        throw new Error(`Anthropic API error (${res.status}): ${errorBody}`);
      }

      const body = (await res.json()) as {
        content: Array<{ type: string; text: string }>;
        usage: { input_tokens: number; output_tokens: number };
      };

      const text = body.content.map((c) => c.text).join('\n');
      const promptTokens = body.usage?.input_tokens || 0;
      const completionTokens = body.usage?.output_tokens || 0;
      const totalTokens = promptTokens + completionTokens;

      const pricing = TOKEN_COST_USD_CENTS[model as keyof typeof TOKEN_COST_USD_CENTS] || {
        promptPer1k: 0.3,
        completionPer1k: 1.5,
      };

      const costUsdCents =
        (promptTokens / 1000) * pricing.promptPer1k +
        (completionTokens / 1000) * pricing.completionPer1k;

      return {
        content: text,
        model,
        durationMs,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens,
          costUsdCents: Math.round(costUsdCents * 10000) / 10000,
        },
      };
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(`Anthropic request timed out after ${timeoutMs}ms`);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async generateJson<T>(
    options: LlmGenerateOptions,
    schema: z.ZodType<T>,
  ): Promise<{ data: T; response: LlmResponse }> {
    const jsonPrompt =
      `${options.userPrompt}\n\n` +
      'IMPORTANT: Respond ONLY with a valid JSON object matching the requested schema. ' +
      'Do not include markdown code block formatting, backticks, or explanatory prose.';

    const response = await this.generateText({
      ...options,
      userPrompt: jsonPrompt,
    });

    let rawJson = response.content.trim();

    // Strip markdown code fences if model returned them
    if (rawJson.startsWith('```json')) {
      rawJson = rawJson.replace(/^```json\s*/, '').replace(/```\s*$/, '');
    } else if (rawJson.startsWith('```')) {
      rawJson = rawJson.replace(/^```\s*/, '').replace(/```\s*$/, '');
    }

    const parsedJson = JSON.parse(rawJson);
    const validatedData = schema.parse(parsedJson);

    return {
      data: validatedData,
      response,
    };
  }
}

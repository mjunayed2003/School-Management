import { Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod';
import { AI_LIMITS, AI_MODELS, TOKEN_COST_USD_CENTS } from '../ai.constants.js';
import type { LlmGenerateOptions, LlmResponse } from '../ai.types.js';
import type { LlmProvider } from './llm-provider.interface.js';

export type SupportedUniversalProvider =
  'gemini' | 'openai' | 'openrouter' | 'groq' | 'deepseek' | 'custom';

const OPENAI_COMPATIBLE_BASE_URLS: Record<
  Exclude<SupportedUniversalProvider, 'gemini' | 'custom'>,
  string
> = {
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  deepseek: 'https://api.deepseek.com/v1',
};

const DEFAULT_MODELS: Record<SupportedUniversalProvider, string> = {
  gemini: AI_MODELS.GEMINI_3_5_FLASH_LITE,
  openai: 'gpt-4o-mini',
  openrouter: 'google/gemini-3.5-flash-lite',
  groq: 'llama-3.3-70b-versatile',
  deepseek: 'deepseek-chat',
  custom: 'llama3',
};

interface FetchResponseLike {
  ok: boolean;
  status: number;
  text(): Promise<string>;
  json(): Promise<unknown>;
}

/**
 * Universal LLM Provider supporting Google AI Studio (Gemini Flash) and
 * OpenAI-compatible APIs (OpenAI, OpenRouter, Groq, DeepSeek, Custom).
 *
 * Security controls:
 * - Never embeds API keys in URLs (uses x-goog-api-key / Authorization headers).
 * - Refuses real keys in non-production unless ALLOW_REAL_AI_KEYS_IN_DEV=true.
 * - Never runs live network calls in NODE_ENV=test.
 * - Strictly enforces AbortController timeout and Zod schema validation.
 */
@Injectable()
export class UniversalLlmProvider implements LlmProvider {
  private readonly logger = new Logger(UniversalLlmProvider.name);

  constructor() {
    this.validateEnvironmentSafety();
  }

  get providerName(): string {
    return this.resolveProviderKind();
  }

  private resolveProviderKind(): SupportedUniversalProvider {
    const raw = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();
    if (
      raw === 'gemini' ||
      raw === 'openai' ||
      raw === 'openrouter' ||
      raw === 'groq' ||
      raw === 'deepseek' ||
      raw === 'custom'
    ) {
      return raw;
    }
    return 'gemini';
  }

  resolveModel(requestedModel?: string): string {
    if (requestedModel && requestedModel.trim().length > 0) {
      return requestedModel.trim();
    }
    const envModel = (process.env.AI_MODEL || '').trim();
    if (envModel.length > 0) {
      return envModel;
    }
    return DEFAULT_MODELS[this.resolveProviderKind()];
  }

  private resolveApiKey(): string {
    return (process.env.AI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
  }

  /**
   * Refuses real API keys in non-production environments unless explicitly opted in.
   */
  private validateEnvironmentSafety(): void {
    const nodeEnv = process.env.NODE_ENV || 'development';
    if (nodeEnv === 'production' || nodeEnv === 'test') {
      return;
    }

    const apiKey = this.resolveApiKey();
    if (!apiKey) return;

    const looksLikeRealKey =
      apiKey.startsWith('AIza') ||
      apiKey.startsWith('sk-') ||
      apiKey.startsWith('gsk_') ||
      apiKey.startsWith('or-');
    const allowRealInDev = process.env.ALLOW_REAL_AI_KEYS_IN_DEV === 'true';

    if (looksLikeRealKey && !allowRealInDev) {
      throw new Error(
        'SECURITY VIOLATION: Real AI API key detected in non-production environment without ALLOW_REAL_AI_KEYS_IN_DEV=true. ' +
          'Set ALLOW_REAL_AI_KEYS_IN_DEV="true" explicitly for local testing or use AI_PROVIDER="fake".',
      );
    }
  }

  async generateText(options: LlmGenerateOptions): Promise<LlmResponse> {
    return this.invokeProvider(options, false);
  }

  async generateJson<T>(
    options: LlmGenerateOptions,
    schema: z.ZodType<T>,
  ): Promise<{ data: T; response: LlmResponse }> {
    const jsonPrompt =
      `${options.userPrompt}\n\n` +
      'IMPORTANT: Respond ONLY with a valid JSON object matching the requested schema. ' +
      'Do not include markdown code fences, backticks, or extra prose outside the JSON object.';

    const response = await this.invokeProvider(
      {
        ...options,
        userPrompt: jsonPrompt,
      },
      true,
    );

    const parsedJson = this.extractAndParseJson(response.content);
    const validatedData = schema.parse(parsedJson);

    return {
      data: validatedData,
      response,
    };
  }

  private async invokeProvider(
    options: LlmGenerateOptions,
    expectJson: boolean,
  ): Promise<LlmResponse> {
    const provider = this.resolveProviderKind();
    const apiKey = this.resolveApiKey();
    if (!apiKey) {
      throw new Error('AI_API_KEY is not configured in environment');
    }

    const model = this.resolveModel(options.model);
    const timeoutMs = options.timeoutMs || AI_LIMITS.AI_GATEWAY_TIMEOUT_MS;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const startTime = Date.now();

    try {
      if (provider === 'gemini') {
        return await this.callGeminiApi({
          apiKey,
          model,
          options,
          expectJson,
          signal: controller.signal,
          startTime,
        });
      }

      return await this.callOpenAiCompatibleApi({
        provider,
        apiKey,
        model,
        options,
        expectJson,
        signal: controller.signal,
        startTime,
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(`AI provider (${provider}) request timed out after ${timeoutMs}ms`);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async callGeminiApi(params: {
    apiKey: string;
    model: string;
    options: LlmGenerateOptions;
    expectJson: boolean;
    signal: AbortSignal;
    startTime: number;
  }): Promise<LlmResponse> {
    const { apiKey, model, options, expectJson, signal, startTime } = params;
    const baseUrl = (
      process.env.AI_BASE_URL?.trim() || 'https://generativelanguage.googleapis.com/v1beta'
    ).replace(/\/+$/, '');
    const normalizedModel = model.replace(/^models\//, '');

    const generationConfig: Record<string, unknown> = {
      temperature: options.temperature ?? 0.2,
      maxOutputTokens: options.maxTokens || 8192,
    };
    if (expectJson) {
      generationConfig.responseMimeType = 'application/json';
    }

    const executeRequest = async (targetModel: string): Promise<FetchResponseLike> => {
      const targetEndpoint = `${baseUrl}/models/${encodeURIComponent(targetModel)}:generateContent`;
      return (await fetch(targetEndpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: options.systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: options.userPrompt }],
            },
          ],
          generationConfig,
        }),
        signal,
      })) as unknown as FetchResponseLike;
    };

    let activeModel = normalizedModel;
    let res = await executeRequest(activeModel);

    // Graceful fallback to stable gemini-3.5-flash-lite if a configured Flash model returns 404 or 503
    if (
      !res.ok &&
      (res.status === 404 || res.status === 503) &&
      activeModel !== AI_MODELS.GEMINI_3_5_FLASH_LITE
    ) {
      this.logger.warn(
        `Gemini model '${activeModel}' returned HTTP ${res.status}; falling back to '${AI_MODELS.GEMINI_3_5_FLASH_LITE}'`,
      );
      activeModel = AI_MODELS.GEMINI_3_5_FLASH_LITE;
      res = await executeRequest(activeModel);
    }

    const durationMs = Date.now() - startTime;

    if (!res.ok) {
      const errorBody = await res.text().catch(() => '');
      this.logger.warn(`Gemini API returned HTTP ${res.status} for model ${activeModel}`);
      throw new Error(`Gemini API error (${res.status}): ${errorBody.slice(0, 300)}`);
    }

    const body = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        finishReason?: string;
      }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
        totalTokenCount?: number;
      };
    };

    const parts = body.candidates?.[0]?.content?.parts ?? [];
    // Exclude model internal thinking parts when assembling output text/JSON
    const text = parts
      .filter((p) => !p.thought && typeof p.text === 'string' && p.text.length > 0)
      .map((p) => p.text as string)
      .join('\n')
      .trim();

    if (!text) {
      const finishReason = body.candidates?.[0]?.finishReason || 'UNKNOWN';
      throw new Error(`Gemini API returned empty content (finishReason: ${finishReason})`);
    }

    const promptTokens = Number(body.usageMetadata?.promptTokenCount ?? 0);
    const completionTokens = Number(body.usageMetadata?.candidatesTokenCount ?? 0);
    const totalTokens = Number(
      body.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens,
    );

    return {
      content: text,
      model: activeModel,
      durationMs,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        costUsdCents: this.computeCostCents(activeModel, promptTokens, completionTokens),
      },
    };
  }

  private async callOpenAiCompatibleApi(params: {
    provider: Exclude<SupportedUniversalProvider, 'gemini'>;
    apiKey: string;
    model: string;
    options: LlmGenerateOptions;
    expectJson: boolean;
    signal: AbortSignal;
    startTime: number;
  }): Promise<LlmResponse> {
    const { provider, apiKey, model, options, expectJson, signal, startTime } = params;
    const rawBase =
      process.env.AI_BASE_URL?.trim() ||
      (provider !== 'custom' ? OPENAI_COMPATIBLE_BASE_URLS[provider] : '');
    if (!rawBase) {
      throw new Error('AI_BASE_URL is required when AI_PROVIDER=custom');
    }

    const endpoint = `${rawBase.replace(/\/+$/, '')}/chat/completions`;
    const payload: Record<string, unknown> = {
      model,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens || 4096,
      messages: [
        { role: 'system', content: options.systemPrompt },
        { role: 'user', content: options.userPrompt },
      ],
    };
    if (expectJson) {
      payload.response_format = { type: 'json_object' };
    }

    const res = (await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal,
    })) as unknown as FetchResponseLike;

    const durationMs = Date.now() - startTime;

    if (!res.ok) {
      const errorBody = await res.text().catch(() => '');
      throw new Error(`${provider} API error (${res.status}): ${errorBody.slice(0, 300)}`);
    }

    const body = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };

    const text = (body.choices?.[0]?.message?.content ?? '').trim();
    if (!text) {
      throw new Error(`${provider} API returned empty content`);
    }

    const promptTokens = Number(body.usage?.prompt_tokens ?? 0);
    const completionTokens = Number(body.usage?.completion_tokens ?? 0);
    const totalTokens = Number(body.usage?.total_tokens ?? promptTokens + completionTokens);

    return {
      content: text,
      model,
      durationMs,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        costUsdCents: this.computeCostCents(model, promptTokens, completionTokens),
      },
    };
  }

  private computeCostCents(model: string, promptTokens: number, completionTokens: number): number {
    const pricing = TOKEN_COST_USD_CENTS[model as keyof typeof TOKEN_COST_USD_CENTS] || {
      promptPer1k: 0.03,
      completionPer1k: 0.25,
    };
    const costUsdCents =
      (promptTokens / 1000) * pricing.promptPer1k +
      (completionTokens / 1000) * pricing.completionPer1k;
    return Math.round(costUsdCents * 10000) / 10000;
  }

  private extractAndParseJson(content: string): unknown {
    let rawJson = content.trim();
    if (rawJson.startsWith('```json')) {
      rawJson = rawJson.replace(/^```json\s*/i, '').replace(/```\s*$/, '');
    } else if (rawJson.startsWith('```')) {
      rawJson = rawJson.replace(/^```\s*/, '').replace(/```\s*$/, '');
    }

    try {
      return JSON.parse(rawJson);
    } catch {
      // Fallback: extract outermost JSON object if model wrapped JSON with brief text
      const firstBrace = rawJson.indexOf('{');
      const lastBrace = rawJson.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        return JSON.parse(rawJson.slice(firstBrace, lastBrace + 1));
      }
      throw new Error('Model response did not contain valid JSON');
    }
  }
}

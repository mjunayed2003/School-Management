import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AiGatewayService } from '../services/ai-gateway.service.js';
import { PiiGuardService } from '../services/pii-guard.service.js';
import { FakeLlmProvider } from '../providers/fake-llm.provider.js';
import { AnthropicProvider } from '../providers/anthropic.provider.js';
import { UniversalLlmProvider } from '../providers/universal-llm.provider.js';

describe('UniversalLlmProvider (Gemini Flash) & AiGateway Provider Selection', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  it('calls Gemini v1beta generateContent with x-goog-api-key header (never URL query param) and parses structured JSON', async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_PROVIDER = 'gemini';
    process.env.AI_API_KEY = 'dummy-test-key-12345';
    process.env.AI_MODEL = 'gemini-3.5-flash-lite';

    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, unknown> = {};

    globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: '```json\n{"questions":[{"questionText":"2+2=?"}]}\n```' }],
              },
            },
          ],
          usageMetadata: {
            promptTokenCount: 100,
            candidatesTokenCount: 50,
            totalTokenCount: 150,
          },
        }),
        text: async () => '',
      } as unknown as Response;
    });

    const provider = new UniversalLlmProvider();
    const schema = z.object({
      questions: z.array(z.object({ questionText: z.string() })).min(1),
    });

    const result = await provider.generateJson(
      {
        systemPrompt: 'Generate math question JSON',
        userPrompt: 'Topic: Addition',
      },
      schema,
    );

    // Security: API key must be sent in x-goog-api-key header, NEVER in URL query string
    expect(capturedUrl).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    );
    expect(capturedUrl).not.toContain('key=');
    expect(capturedHeaders['x-goog-api-key']).toBe('dummy-test-key-12345');
    expect((capturedBody.generationConfig as { responseMimeType?: string })?.responseMimeType).toBe(
      'application/json',
    );

    expect(result.data.questions[0]?.questionText).toBe('2+2=?');
    expect(result.response.model).toBe('gemini-3.5-flash-lite');
    expect(result.response.usage.totalTokens).toBe(150);
    expect(result.response.usage.costUsdCents).toBeGreaterThan(0);
  });

  it('NEGATIVE SECURITY: refuses real Gemini API key in development unless ALLOW_REAL_AI_KEYS_IN_DEV=true', () => {
    process.env.NODE_ENV = 'development';
    process.env.AI_PROVIDER = 'gemini';
    process.env.AI_API_KEY = 'AIzaDummyPlantedRealLookingKeyForSecurityTest000';
    process.env.ALLOW_REAL_AI_KEYS_IN_DEV = 'false';

    expect(() => new UniversalLlmProvider()).toThrow('SECURITY VIOLATION');
  });

  it('NEGATIVE SECURITY: AiGatewayService always uses FakeLlmProvider in NODE_ENV=test even with AI_PROVIDER=gemini', () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_PROVIDER = 'gemini';
    process.env.AI_API_KEY = 'AIzaDummyPlantedRealLookingKeyForSecurityTest000';
    process.env.ALLOW_REAL_AI_KEYS_IN_DEV = 'true';

    const gateway = new AiGatewayService(
      {} as never,
      new PiiGuardService(),
      new FakeLlmProvider(),
      new AnthropicProvider(),
      new UniversalLlmProvider(),
    );

    expect(gateway.getActiveProviderName()).toBe('fake');
  });

  it('activates UniversalLlmProvider (gemini) in development when ALLOW_REAL_AI_KEYS_IN_DEV=true', () => {
    process.env.NODE_ENV = 'development';
    process.env.AI_PROVIDER = 'gemini';
    process.env.AI_MODEL = 'gemini-3.5-flash-lite';
    process.env.AI_API_KEY = 'AIzaDummyPlantedRealLookingKeyForSecurityTest000';
    process.env.ALLOW_REAL_AI_KEYS_IN_DEV = 'true';

    const gateway = new AiGatewayService(
      {} as never,
      new PiiGuardService(),
      new FakeLlmProvider(),
      new AnthropicProvider(),
      new UniversalLlmProvider(),
    );

    expect(gateway.getActiveProviderName()).toBe('gemini');
  });
});

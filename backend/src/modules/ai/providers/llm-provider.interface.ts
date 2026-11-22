import type { z } from 'zod';
import type { LlmGenerateOptions, LlmResponse } from '../ai.types.js';

export interface LlmProvider {
  readonly providerName: string;

  /**
   * Generates freeform text using the underlying LLM.
   */
  generateText(options: LlmGenerateOptions): Promise<LlmResponse>;

  /**
   * Generates structured output validated against a Zod schema.
   */
  generateJson<T>(
    options: LlmGenerateOptions,
    schema: z.ZodType<T>,
  ): Promise<{ data: T; response: LlmResponse }>;
}

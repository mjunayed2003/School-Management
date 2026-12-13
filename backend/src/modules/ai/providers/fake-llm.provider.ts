import { Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod';
import type { LlmProvider } from './llm-provider.interface.js';
import type { LlmGenerateOptions, LlmResponse } from '../ai.types.js';
import { AI_MODELS } from '../ai.constants.js';

@Injectable()
export class FakeLlmProvider implements LlmProvider {
  readonly providerName = 'fake';
  private readonly logger = new Logger(FakeLlmProvider.name);

  // Hook for testing provider errors and invalid responses
  public simulateError = false;
  public simulateInvalidJson = false;

  async generateText(options: LlmGenerateOptions): Promise<LlmResponse> {
    if (this.simulateError) {
      throw new Error('Fake LLM Provider simulated failure');
    }

    const durationMs = 15;
    const content = `[FAKE_LLM_RESPONSE] Generated content for prompt: ${options.userPrompt.slice(0, 50)}...`;
    const promptTokens = Math.max(10, Math.floor(options.userPrompt.length / 4));
    const completionTokens = 40;
    const totalTokens = promptTokens + completionTokens;

    return {
      content,
      model: AI_MODELS.FAKE_MODEL,
      durationMs,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        costUsdCents: 0.0,
      },
    };
  }

  async generateJson<T>(
    options: LlmGenerateOptions,
    schema: z.ZodType<T>,
  ): Promise<{ data: T; response: LlmResponse }> {
    if (this.simulateError) {
      throw new Error('Fake LLM Provider simulated failure');
    }

    if (this.simulateInvalidJson) {
      const invalidResponse: LlmResponse = {
        content: '{ "malformed_json": true, missing_closing_brace: ',
        model: AI_MODELS.FAKE_MODEL,
        durationMs: 10,
        usage: { promptTokens: 20, completionTokens: 10, totalTokens: 30, costUsdCents: 0 },
      };
      // Parsing this will fail, allowing callers to test retry / rejection
      const parsed = schema.parse(JSON.parse(invalidResponse.content));
      return { data: parsed, response: invalidResponse };
    }

    // Generate realistic, deterministic JSON based on prompt context
    let generatedObject: unknown;

    if (
      options.userPrompt.includes('LESSON_PLAN') ||
      options.userPrompt.toLowerCase().includes('lesson plan')
    ) {
      generatedObject = {
        title: 'Structured Lesson Plan: Quadratic Equations',
        topic: 'Algebra and Equations',
        targetLevel: 'Class 9-10',
        durationMinutes: 45,
        learningObjectives: [
          'Understand the standard form ax^2 + bx + c = 0',
          'Solve quadratic equations using factorization',
        ],
        starterActivity: 'Quick recap of linear equations and binomial expansion (5 mins)',
        mainActivities: [
          {
            phase: 'Direct Instruction',
            durationMinutes: 15,
            description: 'Demonstrate factorization on blackboard',
          },
          {
            phase: 'Guided Practice',
            durationMinutes: 15,
            description: 'Students solve 3 sample problems in pairs',
          },
        ],
        plenary: 'Review common mistakes and exit ticket problem (10 mins)',
        assessmentMethod: 'Exit ticket problem and formative homework assignment',
        requiredMaterials: ['Textbook chapter 4', 'Whiteboard and markers', 'Graph paper'],
      };
    } else {
      // Default: Question Bank generator
      generatedObject = {
        questions: [
          {
            type: 'MCQ',
            difficulty: 'MEDIUM',
            questionText: 'What is the solution to the equation x^2 - 5x + 6 = 0?',
            options: [
              { id: 'opt-a', text: 'x = 2 or x = 3' },
              { id: 'opt-b', text: 'x = -2 or x = -3' },
              { id: 'opt-c', text: 'x = 1 or x = 6' },
              { id: 'opt-d', text: 'x = -1 or x = -6' },
            ],
            answerKey: {
              correctOptionIds: ['opt-a'],
              explanation: '(x - 2)(x - 3) = 0 gives solutions x = 2 and x = 3.',
            },
            points: 1.0,
            tags: ['algebra', 'equations'],
          },
          {
            type: 'TRUE_FALSE',
            difficulty: 'EASY',
            questionText:
              'The discriminant b^2 - 4ac determines the nature of the roots of a quadratic equation.',
            options: [
              { id: 'opt-true', text: 'True' },
              { id: 'opt-false', text: 'False' },
            ],
            answerKey: {
              correctOptionIds: ['opt-true'],
              explanation:
                'If discriminant > 0 roots are real and unequal, if = 0 equal, if < 0 complex.',
            },
            points: 1.0,
            tags: ['algebra'],
          },
        ],
      };
    }

    const jsonString = JSON.stringify(generatedObject, null, 2);
    const parsedData = schema.parse(generatedObject);

    const promptTokens = Math.max(20, Math.floor(options.userPrompt.length / 4));
    const completionTokens = Math.max(30, Math.floor(jsonString.length / 4));

    const response: LlmResponse = {
      content: jsonString,
      model: AI_MODELS.FAKE_MODEL,
      durationMs: 25,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        costUsdCents: 0.0,
      },
    };

    return { data: parsedData, response };
  }
}

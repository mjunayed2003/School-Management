import { z } from 'zod';

export const generateQuestionsRequestSchema = z
  .object({
    subjectId: z.string().uuid(),
    levelId: z.string().uuid(),
    topic: z.string().min(1).max(255),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
    count: z.number().int().min(1).max(20).default(5),
    language: z.enum(['BANGLA', 'ENGLISH']).default('BANGLA'),
    type: z.enum(['MCQ', 'TRUE_FALSE', 'MULTI_SELECT', 'SHORT_ANSWER']).default('MCQ'),
    syllabusExcerpt: z.string().max(5000).optional().nullable(),
  })
  .strict();

export const aiGeneratedOptionSchema = z.object({
  id: z.string().min(1).max(64),
  text: z.string().min(1).max(1000),
});

export const aiGeneratedQuestionItemSchema = z.object({
  type: z.enum(['MCQ', 'TRUE_FALSE', 'MULTI_SELECT', 'SHORT_ANSWER']),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
  questionText: z.string().min(1).max(5000),
  options: z.array(aiGeneratedOptionSchema).optional(),
  answerKey: z.object({
    correctOptionIds: z.array(z.string()).default([]),
    explanation: z.string().max(2000).optional().nullable(),
    sampleAnswer: z.string().max(4000).optional().nullable(),
  }),
  points: z.number().positive().max(100).default(1.0),
  tags: z.array(z.string().min(1).max(50)).default([]),
});

export const aiGeneratedQuestionsResponseSchema = z.object({
  questions: z.array(aiGeneratedQuestionItemSchema).min(1),
});

export type GenerateQuestionsRequestDto = z.infer<typeof generateQuestionsRequestSchema>;
export type AiGeneratedQuestionItemDto = z.infer<typeof aiGeneratedQuestionItemSchema>;
export type AiGeneratedQuestionsResponseDto = z.infer<typeof aiGeneratedQuestionsResponseSchema>;

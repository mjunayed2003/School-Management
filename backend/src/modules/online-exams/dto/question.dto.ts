import { z } from 'zod';

export const questionOptionSchema = z.object({
  id: z.string().min(1).max(64),
  text: z.string().min(1).max(2000),
  imageStorageKey: z.string().max(255).optional().nullable(),
});

export const questionAnswerKeyInputSchema = z.object({
  correctOptionIds: z.array(z.string().min(1).max(64)).default([]),
  sampleAnswer: z.string().max(5000).optional().nullable(),
  explanation: z.string().max(5000).optional().nullable(),
  rubric: z.record(z.string(), z.unknown()).optional().nullable(),
});

export const createQuestionBankItemSchema = z
  .object({
    subjectId: z.string().uuid(),
    levelId: z.string().uuid(),
    type: z.enum(['MCQ', 'MULTI_SELECT', 'TRUE_FALSE', 'SHORT_ANSWER']),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
    language: z.enum(['BN', 'EN']).default('BN'),
    tags: z.array(z.string().min(1).max(50)).default([]),
    questionText: z.string().min(1).max(10000),
    imageStorageKey: z.string().max(255).optional().nullable(),
    options: z.array(questionOptionSchema).optional().nullable(),
    defaultPoints: z.number().positive().max(100).default(1.0),
    answerKey: questionAnswerKeyInputSchema,
  })
  .strict();

export const updateQuestionBankItemSchema = z
  .object({
    type: z.enum(['MCQ', 'MULTI_SELECT', 'TRUE_FALSE', 'SHORT_ANSWER']).optional(),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
    language: z.enum(['BN', 'EN']).optional(),
    tags: z.array(z.string().min(1).max(50)).optional(),
    questionText: z.string().min(1).max(10000).optional(),
    imageStorageKey: z.string().max(255).optional().nullable(),
    options: z.array(questionOptionSchema).optional().nullable(),
    defaultPoints: z.number().positive().max(100).optional(),
    answerKey: questionAnswerKeyInputSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const questionBankQuerySchema = z.object({
  subjectId: z.string().uuid().optional(),
  levelId: z.string().uuid().optional(),
  type: z.enum(['MCQ', 'MULTI_SELECT', 'TRUE_FALSE', 'SHORT_ANSWER']).optional(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
  tag: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateQuestionBankItemDto = z.infer<typeof createQuestionBankItemSchema>;
export type UpdateQuestionBankItemDto = z.infer<typeof updateQuestionBankItemSchema>;
export type QuestionBankQueryDto = z.infer<typeof questionBankQuerySchema>;

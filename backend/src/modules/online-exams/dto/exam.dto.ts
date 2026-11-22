import { z } from 'zod';

export const createOnlineExamSchema = z
  .object({
    examScheduleId: z.string().uuid().optional().nullable(),
    subjectId: z.string().uuid(),
    levelId: z.string().uuid(),
    sectionId: z.string().uuid().optional().nullable(),
    title: z.string().min(1).max(255),
    description: z.string().max(5000).optional().nullable(),
    totalMarks: z.number().positive().max(1000).default(100.0),
    passMarks: z.number().positive().max(1000).default(40.0),
    negativeMarkingRate: z.number().min(0).max(1.0).default(0.0),
    durationMinutes: z.number().int().min(1).max(360),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
    attemptsAllowed: z.number().int().min(1).max(10).default(1),
    showResultsPolicy: z
      .enum(['IMMEDIATELY', 'AFTER_EXAM_END', 'MANUAL_RELEASE'])
      .default('AFTER_EXAM_END'),
    concurrencySetting: z
      .enum(['BLOCK_NEW', 'INVALIDATE_EXISTING'])
      .default('BLOCK_NEW'),
    questionIds: z.array(z.string().uuid()).optional(),
  })
  .strict();

export const updateOnlineExamSchema = z
  .object({
    title: z.string().min(1).max(255).optional(),
    description: z.string().max(5000).optional().nullable(),
    totalMarks: z.number().positive().max(1000).optional(),
    passMarks: z.number().positive().max(1000).optional(),
    negativeMarkingRate: z.number().min(0).max(1.0).optional(),
    durationMinutes: z.number().int().min(1).max(360).optional(),
    startTime: z.string().datetime().optional(),
    endTime: z.string().datetime().optional(),
    attemptsAllowed: z.number().int().min(1).max(10).optional(),
    showResultsPolicy: z.enum(['IMMEDIATELY', 'AFTER_EXAM_END', 'MANUAL_RELEASE']).optional(),
    concurrencySetting: z.enum(['BLOCK_NEW', 'INVALIDATE_EXISTING']).optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED']).optional(),
  })
  .strict();

export const addQuestionRuleSchema = z
  .object({
    tag: z.string().max(100).optional().nullable(),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional().nullable(),
    questionCount: z.number().int().min(1).max(200),
    pointsPerQuestion: z.number().positive().max(100).default(1.0),
  })
  .strict();

export const addExamQuestionsSchema = z
  .object({
    questions: z.array(
      z.object({
        questionId: z.string().uuid(),
        points: z.number().positive().max(100).default(1.0),
        orderIndex: z.number().int().min(0).default(0),
      }),
    ),
  })
  .strict();

export const onlineExamQuerySchema = z.object({
  subjectId: z.string().uuid().optional(),
  levelId: z.string().uuid().optional(),
  sectionId: z.string().uuid().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateOnlineExamDto = z.infer<typeof createOnlineExamSchema>;
export type UpdateOnlineExamDto = z.infer<typeof updateOnlineExamSchema>;
export type AddQuestionRuleDto = z.infer<typeof addQuestionRuleSchema>;
export type AddExamQuestionsDto = z.infer<typeof addExamQuestionsSchema>;
export type OnlineExamQueryDto = z.infer<typeof onlineExamQuerySchema>;

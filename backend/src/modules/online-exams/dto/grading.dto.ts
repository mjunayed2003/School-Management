import { z } from 'zod';

export const manualGradeSubmissionSchema = z
  .object({
    questionId: z.string().uuid(),
    score: z.number().min(0).max(100),
    feedback: z.string().max(2000).optional().nullable(),
  })
  .strict();

export const gradeShortAnswerSchema = z
  .object({
    score: z.number().min(0).max(100),
    feedback: z.string().max(2000).optional().nullable(),
  })
  .strict();

export const confirmResultsFeedSchema = z
  .object({
    examScheduleId: z.string().uuid().optional(),
    notes: z.string().max(1000).optional(),
  })
  .strict();

export type GradeShortAnswerDto = z.infer<typeof gradeShortAnswerSchema>;
export type ConfirmResultsFeedDto = z.infer<typeof confirmResultsFeedSchema>;

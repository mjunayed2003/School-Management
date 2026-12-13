import { z } from 'zod';
import { aiGeneratedQuestionsResponseSchema } from './generate-questions.dto.js';

export const reviewDraftSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED']),
    rejectionReason: z.string().trim().max(1000).optional().nullable(),
    editedContent: aiGeneratedQuestionsResponseSchema.optional(),
  })
  .strict();

export const approveDraftBodySchema = z
  .object({
    editedContent: aiGeneratedQuestionsResponseSchema.optional(),
  })
  .strict();

export const queryAiDraftsSchema = z
  .object({
    type: z.enum(['QUESTION', 'LESSON_PLAN']).optional(),
    status: z.enum(['PENDING_REVIEW', 'APPROVED', 'REJECTED']).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const updateAiTenantSettingsSchema = z
  .object({
    isAiEnabled: z.boolean().optional(),
    isRiskIndicatorEnabled: z.boolean().optional(),
    monthlyCostCapUsdCents: z.number().int().min(100).max(100000).optional(),
    rateLimitPerMinute: z.number().int().min(1).max(120).optional(),
  })
  .strict();

export const computeStudentRiskBodySchema = z
  .object({
    academicYearId: z.string().uuid().optional(),
    forceRecompute: z.boolean().optional(),
    attendanceDropPercent: z.number().min(0).max(100).optional(),
    academicDropPercent: z.number().min(0).max(100).optional(),
    overdueInvoicesCount: z.number().int().min(0).max(100).optional(),
    assignmentCompletionPercent: z.number().min(0).max(100).optional(),
  })
  .strict();

export const queryClassInsightsSchema = z
  .object({
    sectionId: z.string().uuid().optional(),
  })
  .strict();

export type ReviewDraftDto = z.infer<typeof reviewDraftSchema>;
export type ApproveDraftBodyDto = z.infer<typeof approveDraftBodySchema>;
export type QueryAiDraftsDto = z.infer<typeof queryAiDraftsSchema>;
export type UpdateAiTenantSettingsDto = z.infer<typeof updateAiTenantSettingsSchema>;

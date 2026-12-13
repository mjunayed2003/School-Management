import { z } from 'zod';
import { COUNSELING_SESSION_TYPES } from '@smart-campus/shared';

export const COUNSELING_ACCESS_REASON_CODES = [
  'CARE',
  'COUNSELING',
  'AUDIT',
  'LEGAL',
  'EMERGENCY',
  'ADMINISTRATIVE',
] as const;

export const CreateCounselingSessionSchema = z
  .object({
    studentId: z.string().uuid(),
    sessionDate: z
      .string()
      .datetime({ offset: true })
      .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
    sessionType: z.enum(COUNSELING_SESSION_TYPES),
    notes: z.string().trim().min(5, 'Session notes must be at least 5 characters'),
    actionPlan: z.string().trim().max(2000).optional(),
    sharedSummary: z.string().trim().max(1000).optional(),
    isSharedWithGuardian: z.boolean().optional().default(false),
    isSharedWithStudent: z.boolean().optional().default(false),
  })
  .strict();

export type CreateCounselingSessionInput = z.input<typeof CreateCounselingSessionSchema>;
export type CreateCounselingSessionDto = z.infer<typeof CreateCounselingSessionSchema>;
export const createCounselingSessionSchema = CreateCounselingSessionSchema;

export const UpdateCounselingSessionSchema = z
  .object({
    notes: z.string().trim().min(5).optional(),
    actionPlan: z.string().trim().max(2000).optional(),
    sharedSummary: z.string().trim().max(1000).optional(),
    isSharedWithGuardian: z.boolean().optional(),
    isSharedWithStudent: z.boolean().optional(),
  })
  .strict();

export type UpdateCounselingSessionDto = z.infer<typeof UpdateCounselingSessionSchema>;
export const updateCounselingSessionSchema = UpdateCounselingSessionSchema;

export const BreakGlassRequestSchema = z
  .object({
    studentId: z.string().uuid(),
    reason: z
      .string()
      .trim()
      .min(
        10,
        'A detailed written justification of at least 10 characters is mandatory for break-glass emergency access',
      ),
    durationMinutes: z.number().int().min(15).max(180).default(60),
  })
  .strict();

export type BreakGlassRequestDto = z.infer<typeof BreakGlassRequestSchema>;
export const breakGlassRequestSchema = BreakGlassRequestSchema;

export const QueryCounselingSessionsSchema = z
  .object({
    studentId: z.string().uuid().optional(),
    sessionType: z.enum(COUNSELING_SESSION_TYPES).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type QueryCounselingSessionsDto = z.infer<typeof QueryCounselingSessionsSchema>;
export const queryCounselingSessionsSchema = QueryCounselingSessionsSchema;

export const GetCounselingSessionQuerySchema = z
  .object({
    reasonCode: z.enum(COUNSELING_ACCESS_REASON_CODES).default('CARE'),
  })
  .strict();

export type GetCounselingSessionQueryDto = z.infer<typeof GetCounselingSessionQuerySchema>;
export const getCounselingSessionQuerySchema = GetCounselingSessionQuerySchema;

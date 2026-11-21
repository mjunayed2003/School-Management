import { z } from 'zod';

export const createReviewCycleSchema = z.object({
  title: z.string().min(1).max(150),
  cycleType: z.enum(['ANNUAL', 'MID_YEAR', 'PROBATION', 'SPECIAL']).default('ANNUAL'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be YYYY-MM-DD'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'endDate must be YYYY-MM-DD'),
  selfReviewDeadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  managerReviewDeadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  templateForm: z.record(z.string(), z.unknown()).optional(),
});

export type CreateReviewCycleDto = z.infer<typeof createReviewCycleSchema>;

export const updateReviewCycleSchema = z.object({
  title: z.string().min(1).max(150).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED']).optional(),
  selfReviewDeadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  managerReviewDeadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  templateForm: z.record(z.string(), z.unknown()).optional(),
});

export type UpdateReviewCycleDto = z.infer<typeof updateReviewCycleSchema>;

export const assignReviewPairSchema = z.object({
  staffProfileId: z.string().uuid(),
  reviewerStaffProfileId: z.string().uuid(),
});

export type AssignReviewPairDto = z.infer<typeof assignReviewPairSchema>;

export const submitSelfReviewSchema = z.object({
  selfReview: z.record(z.string(), z.unknown()),
});

export type SubmitSelfReviewDto = z.infer<typeof submitSelfReviewSchema>;

export const submitManagerReviewSchema = z.object({
  managerReview: z.record(z.string(), z.unknown()),
  overallScore: z.number().min(0).max(100).optional(),
  overallRating: z.string().max(50).optional(),
  recommendations: z.string().max(2000).optional(),
});

export type SubmitManagerReviewDto = z.infer<typeof submitManagerReviewSchema>;

export const finalizeReviewSchema = z.object({
  overallScore: z.number().min(0).max(100).optional(),
  overallRating: z.string().max(50).optional(),
  recommendations: z.string().max(2000).optional(),
});

export type FinalizeReviewDto = z.infer<typeof finalizeReviewSchema>;

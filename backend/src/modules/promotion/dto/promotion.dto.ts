import { z } from 'zod';
import {
  PROMOTION_ACTIONS,
  SECTION_ASSIGNMENT_RULES,
  UNPAID_DUES_ACTIONS,
} from '@smart-campus/shared';

export const SavePromotionRuleSchema = z.object({
  fromLevelId: z.string().uuid(),
  toLevelId: z.string().uuid().nullable().optional(),
  minAttendancePercentage: z.number().min(0).max(100).default(75),
  requirePassingResult: z.boolean().default(true),
  unpaidDuesAction: z.enum(UNPAID_DUES_ACTIONS).default('ALLOW_WITH_WARNING'),
  sectionAssignmentRule: z.enum(SECTION_ASSIGNMENT_RULES).default('KEEP_SECTION'),
  rollbackWindowDays: z.number().int().min(1).max(30).default(7),
  isActive: z.boolean().default(true),
});

export type SavePromotionRuleDto = z.infer<typeof SavePromotionRuleSchema>;

export const PromotionPreviewQuerySchema = z.object({
  fromAcademicYearId: z.string().uuid(),
  toAcademicYearId: z.string().uuid(),
  fromLevelId: z.string().uuid(),
  fromSectionId: z.string().uuid().optional(),
  targetSectionId: z.string().uuid().optional(),
  sectionAssignmentRule: z.enum(SECTION_ASSIGNMENT_RULES).optional(),
});

export type PromotionPreviewQueryDto = z.infer<typeof PromotionPreviewQuerySchema>;

export const PromotionOverrideActionSchema = z.object({
  studentId: z.string().uuid(),
  action: z.enum(PROMOTION_ACTIONS),
  targetLevelId: z.string().uuid().nullable().optional(),
  targetSectionId: z.string().uuid().nullable().optional(),
  targetRollNumber: z.string().max(50).nullable().optional(),
  reason: z.string().min(5, 'Override reason must be at least 5 characters').max(500),
});

export type PromotionOverrideActionDto = z.infer<typeof PromotionOverrideActionSchema>;

export const PromotionCommitSchema = z.object({
  batchId: z.string().uuid(),
  batchNumber: z.string().optional(),
});

export type PromotionCommitDto = z.infer<typeof PromotionCommitSchema>;

export const PromotionRollbackSchema = z.object({
  batchId: z.string().uuid(),
  reason: z.string().min(5, 'Rollback reason must be at least 5 characters').max(500),
});

export type PromotionRollbackDto = z.infer<typeof PromotionRollbackSchema>;

import { z } from 'zod';
import { ID_CARD_HOLDER_TYPES } from '@smart-campus/shared';

export const GenerateBatchStudentIdCardsSchema = z.object({
  sectionId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  validityMonths: z.number().int().min(1).max(36).default(12),
});

export type GenerateBatchStudentIdCardsDto = z.infer<typeof GenerateBatchStudentIdCardsSchema>;
export const generateBatchStudentIdCardsSchema = GenerateBatchStudentIdCardsSchema;

export const GenerateSingleIdCardSchema = z
  .object({
    holderType: z.enum(ID_CARD_HOLDER_TYPES),
    studentId: z.string().uuid().optional(),
    userId: z.string().uuid().optional(),
    academicYearId: z.string().uuid().optional(),
    sectionId: z.string().uuid().optional(),
    validityMonths: z.number().int().min(1).max(36).default(12),
  })
  .refine(
    (data) => {
      if (data.holderType === 'STUDENT' && !data.studentId) return false;
      if (data.holderType === 'STAFF' && !data.userId) return false;
      return true;
    },
    {
      message: 'studentId is required for STUDENT cards, userId is required for STAFF cards',
    },
  );

export type GenerateSingleIdCardDto = z.infer<typeof GenerateSingleIdCardSchema>;
export const generateSingleIdCardSchema = GenerateSingleIdCardSchema;

export const DeactivateIdCardSchema = z.object({
  reason: z.string().min(5, 'Deactivation reason must be at least 5 characters').max(500),
});

export type DeactivateIdCardDto = z.infer<typeof DeactivateIdCardSchema>;
export const deactivateIdCardSchema = DeactivateIdCardSchema;

export const ReissueIdCardSchema = z.object({
  previousCardId: z.string().uuid(),
  reason: z.string().min(5, 'Reissue reason must be at least 5 characters').max(500),
  validityMonths: z.number().int().min(1).max(36).default(12),
});

export type ReissueIdCardDto = z.infer<typeof ReissueIdCardSchema>;
export const reissueIdCardSchema = ReissueIdCardSchema;

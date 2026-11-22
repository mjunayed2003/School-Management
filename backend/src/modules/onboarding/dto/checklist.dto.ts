import { z } from 'zod';
import { OnboardingStep } from '@prisma/client';

export const updateStepSchema = z.object({
  step: z.nativeEnum(OnboardingStep),
  data: z.record(z.string(), z.any()).default({}),
  markCompleted: z.boolean().default(true).optional(),
});

export type UpdateStepDto = z.infer<typeof updateStepSchema>;

export const applyAcademicTemplateSchema = z.object({
  institutionType: z.string().trim().min(2).max(50),
});

export type ApplyAcademicTemplateDto = z.infer<typeof applyAcademicTemplateSchema>;

export const sendTestNotificationSchema = z.object({
  channel: z.enum(['SMS', 'EMAIL']).default('SMS'),
  recipientPhone: z
    .string()
    .trim()
    .regex(/^(\+?880|0)1[3-9]\d{8}$/, 'Valid Bangladeshi mobile number required')
    .optional(),
  recipientEmail: z.string().trim().email().optional(),
});

export type SendTestNotificationDto = z.infer<typeof sendTestNotificationSchema>;

export const submitGoLiveReviewSchema = z.object({
  notes: z.string().trim().max(1000).optional(),
});

export type SubmitGoLiveReviewDto = z.infer<typeof submitGoLiveReviewSchema>;

export const approveGoLiveSchema = z.object({
  approved: z.boolean(),
  rejectionReason: z.string().trim().max(1000).optional(),
});

export type ApproveGoLiveDto = z.infer<typeof approveGoLiveSchema>;

import { z } from 'zod';

export const reviewDraftSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED']),
    rejectionReason: z.string().max(1000).optional().nullable(),
    editedContent: z.record(z.string(), z.unknown()).optional(),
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

export type ReviewDraftDto = z.infer<typeof reviewDraftSchema>;
export type UpdateAiTenantSettingsDto = z.infer<typeof updateAiTenantSettingsSchema>;

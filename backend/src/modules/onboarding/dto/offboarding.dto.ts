import { z } from 'zod';

export const requestExportSchema = z.object({
  tenantId: z.string().uuid(),
  includeStorageFiles: z.boolean().default(true).optional(),
});

export type RequestExportDto = z.infer<typeof requestExportSchema>;

export const initiateOffboardingSchema = z.object({
  tenantId: z.string().uuid(),
  retentionDays: z.number().int().min(1).max(365).default(30).optional(),
  reason: z.string().trim().min(5).max(500),
});

export type InitiateOffboardingDto = z.infer<typeof initiateOffboardingSchema>;

export const executeVerifiedDeletionSchema = z.object({
  tenantId: z.string().uuid(),
  confirmationSlug: z.string().trim().min(3).max(100),
  reason: z.string().trim().min(5).max(500),
});

export type ExecuteVerifiedDeletionDto = z.infer<typeof executeVerifiedDeletionSchema>;

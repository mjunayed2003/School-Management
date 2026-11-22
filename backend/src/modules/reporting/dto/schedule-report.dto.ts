import { z } from 'zod';

export const CreateScheduledReportSchema = z.object({
  reportDefinitionId: z.string().uuid(),
  frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).default('WEEKLY'),
  format: z.enum(['CSV', 'XLSX', 'PDF']).default('CSV'),
  recipientUserIds: z.array(z.string().uuid()).max(50).optional().default([]),
  recipientEmails: z.array(z.string().email()).max(50).optional().default([]),
  branchId: z.string().uuid().optional(),
  includeSensitive: z.boolean().optional().default(false),
});

export const UpdateScheduledReportSchema = z.object({
  frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).optional(),
  format: z.enum(['CSV', 'XLSX', 'PDF']).optional(),
  recipientUserIds: z.array(z.string().uuid()).max(50).optional(),
  recipientEmails: z.array(z.string().email()).max(50).optional(),
  status: z.enum(['ACTIVE', 'PAUSED']).optional(),
  includeSensitive: z.boolean().optional(),
});

export type CreateScheduledReportDto = z.input<typeof CreateScheduledReportSchema>;
export type UpdateScheduledReportDto = z.input<typeof UpdateScheduledReportSchema>;

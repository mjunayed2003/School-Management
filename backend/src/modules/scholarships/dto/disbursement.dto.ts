import { z } from 'zod';

export const disburseScholarshipSchema = z.object({
  applicationId: z.string().uuid(),
  disbursementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'disbursementDate must be YYYY-MM-DD'),
  amountMinorUnits: z.string().regex(/^\d+$/, 'amountMinorUnits must be positive integer string'),
  method: z.enum(['FEE_DISCOUNT', 'CASH_STIPEND']),
  notes: z.string().max(255).optional(),
});

export type DisburseScholarshipDto = z.infer<typeof disburseScholarshipSchema>;

import { z } from 'zod';

export const runDepreciationJobSchema = z.object({
  periodDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'periodDate must be YYYY-MM-DD'),
  postToAccounting: z.boolean().default(true),
});

export type RunDepreciationJobDto = z.infer<typeof runDepreciationJobSchema>;

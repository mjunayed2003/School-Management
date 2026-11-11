import { z } from 'zod';

export const updateSettingSchema = z.object({
  value: z.record(z.string(), z.any()),
  category: z.string().optional(),
});

export type UpdateSettingDto = z.infer<typeof updateSettingSchema>;


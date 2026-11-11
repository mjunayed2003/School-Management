import { z } from 'zod';

export const updateSchoolSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  address: z.string().min(5).optional(),
  phone: z.string().min(10).optional(),
  email: z.string().email().optional(),
  website: z.string().url().optional(),
  customDomain: z.string().optional(),
  logo: z.string().url().optional(),
  isActive: z.boolean().optional(),
});

export type UpdateSchoolDto = z.infer<typeof updateSchoolSchema>;


import { z } from 'zod';

export const rechargeSmsSchema = z.object({
  credits: z.number().int().positive('SMS credits must be positive'),
  amountPaid: z.number().min(0).default(0),
  description: z.string().optional(),
  reference: z.string().optional(),
});

export type RechargeSmsDto = z.infer<typeof rechargeSmsSchema>;


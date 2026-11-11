import { z } from 'zod';

export const updateSubscriptionSchema = z.object({
  planId: z.string().uuid().optional(),
  status: z
    .enum(['TRIALING', 'ACTIVE', 'PAST_DUE', 'EXPIRED', 'CANCELLED'])
    .optional(),
  extendDays: z.number().int().min(1).max(365).optional(),
  graceDays: z.number().int().min(0).max(60).optional(),
  billingCycle: z.enum(['MONTHLY', 'ANNUAL']).optional(),
});

export type UpdateSubscriptionDto = z.infer<typeof updateSubscriptionSchema>;


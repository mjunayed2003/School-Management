import { z } from 'zod';
import { SubscriptionBillingCycle } from '@prisma/client';

export const createTenantSubscriptionSchema = z.object({
  tenantId: z.string().uuid(),
  planVersionId: z.string().uuid(),
  billingCycle: z.nativeEnum(SubscriptionBillingCycle).default(SubscriptionBillingCycle.MONTHLY),
  isTrial: z.boolean().default(true),
  startDate: z.string().datetime().optional(),
});

export type CreateTenantSubscriptionDto = z.infer<typeof createTenantSubscriptionSchema>;

export const upgradeSubscriptionSchema = z.object({
  targetPlanVersionId: z.string().uuid(),
  immediate: z.boolean().default(true),
});

export type UpgradeSubscriptionDto = z.infer<typeof upgradeSubscriptionSchema>;

export const scheduleDowngradeSchema = z.object({
  targetPlanVersionId: z.string().uuid(),
});

export type ScheduleDowngradeDto = z.infer<typeof scheduleDowngradeSchema>;

export const dunningOverrideSchema = z.object({
  reason: z.string().min(5).max(500),
  extensionDays: z.number().int().min(1).max(90),
});

export type DunningOverrideDto = z.infer<typeof dunningOverrideSchema>;

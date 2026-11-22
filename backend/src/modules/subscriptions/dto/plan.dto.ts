import { z } from 'zod';
import { PlanTier } from '@prisma/client';

export const createPlanSchema = z.object({
  tier: z.nativeEnum(PlanTier),
  name: z.string().min(2).max(100),
  nameBn: z.string().min(2).max(100),
  description: z.string().max(1000).optional(),
});

export type CreatePlanDto = z.infer<typeof createPlanSchema>;

export const createPlanVersionSchema = z.object({
  planId: z.string().uuid(),
  perStudentMonthlyPoisha: z.number().int().positive(),
  minimumMonthlyFeePoisha: z.number().int().nonnegative(),
  includedModules: z.array(z.string()).min(1),
  annualDiscountBasisPoints: z.number().int().min(0).max(10000).default(1500),
  oneTimeSetupFeePoisha: z.number().int().nonnegative().default(0),
  trialPeriodDays: z.number().int().min(0).max(90).default(14),
  effectiveFrom: z.string().datetime().optional(),
});

export type CreatePlanVersionDto = z.infer<typeof createPlanVersionSchema>;

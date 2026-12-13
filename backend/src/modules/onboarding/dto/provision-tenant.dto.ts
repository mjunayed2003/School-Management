import { z } from 'zod';
import { InstitutionType, PlanTier } from '@prisma/client';

export const provisionTenantSchema = z.object({
  name: z.string().trim().min(3).max(255),
  nameBn: z.string().trim().min(3).max(255).optional(),
  subdomain: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .toLowerCase()
    .regex(
      /^[a-z0-9-]+$/,
      'Subdomain may only contain lowercase alphanumeric characters and hyphens',
    ),
  type: z.nativeEnum(InstitutionType).default(InstitutionType.SCHOOL),
  plan: z.nativeEnum(PlanTier).default(PlanTier.STANDARD),
  contactEmail: z.string().trim().email(),
  contactPhone: z
    .string()
    .trim()
    .regex(/^(\+?880|0)1[3-9]\d{8}$/, 'Valid Bangladeshi mobile number required'),
  principalName: z.string().trim().min(3).max(100),
  principalEmail: z.string().trim().email(),
  principalPhone: z
    .string()
    .trim()
    .regex(/^(\+?880|0)1[3-9]\d{8}$/, 'Valid Bangladeshi mobile number required'),
  isDemo: z.boolean().default(false).optional(),
});

export type ProvisionTenantDto = z.infer<typeof provisionTenantSchema>;

import { z } from 'zod';
import { SUBDOMAIN_CHARS_REGEX } from '@smart-campus/shared';

export const institutionTypeEnum = z.enum(['KG', 'SCHOOL', 'COLLEGE', 'MADRASA', 'POLYTECHNIC']);

export const planTierEnum = z.enum(['BASIC', 'STANDARD', 'PREMIUM']);

export const tenantStatusEnum = z.enum(['ACTIVE', 'SUSPENDED', 'PENDING']);

export const createTenantSchema = z.object({
  name: z.string().trim().min(2).max(255),
  nameBn: z.string().trim().min(2).max(255).optional(),
  nameEn: z.string().trim().min(2).max(255).optional(),
  subdomain: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(63)
    .regex(
      SUBDOMAIN_CHARS_REGEX,
      'Subdomain must contain only lowercase letters, digits, and hyphens',
    ),
  institutionType: institutionTypeEnum.default('SCHOOL'),
  plan: planTierEnum.default('STANDARD'),
});

export type CreateTenantDto = z.infer<typeof createTenantSchema>;

export const updateTenantPlanAndTypeSchema = z.object({
  plan: planTierEnum,
  institutionType: institutionTypeEnum,
});

export type UpdateTenantPlanAndTypeDto = z.infer<typeof updateTenantPlanAndTypeSchema>;

export const tenantActionReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'A written reason of at least 5 characters is required')
    .max(500),
});

export type TenantActionReasonDto = z.infer<typeof tenantActionReasonSchema>;

export const featureFlagItemSchema = z.object({
  featureKey: z.string().trim().min(2).max(64),
  isEnabled: z.boolean(),
  quotaLimits: z.record(z.string(), z.unknown()).optional(),
});

export const setFeatureFlagsSchema = z.object({
  flags: z
    .array(featureFlagItemSchema)
    .min(1, 'At least one feature flag configuration must be provided'),
});

export type SetFeatureFlagsDto = z.infer<typeof setFeatureFlagsSchema>;

export const impersonateSchema = z.object({
  tenantId: z.string().uuid('Invalid tenantId UUID'),
  userId: z.string().uuid('Invalid userId UUID'),
  reason: z
    .string()
    .trim()
    .min(10, 'A detailed written reason of at least 10 characters is mandatory for impersonation')
    .max(500),
  durationMinutes: z
    .number()
    .int()
    .min(1)
    .max(30, 'Impersonation duration cannot exceed 30 minutes')
    .default(15),
  isReadOnly: z.boolean().default(true),
});

export type ImpersonateDto = z.infer<typeof impersonateSchema>;

export const platformLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  code: z.string().trim().length(6).optional(),
});

export type PlatformLoginDto = z.infer<typeof platformLoginSchema>;

export const reviewPlanRequestSchema = z.object({
  reviewNote: z.string().trim().max(500).optional().nullable(),
});

export type ReviewPlanRequestDto = z.infer<typeof reviewPlanRequestSchema>;


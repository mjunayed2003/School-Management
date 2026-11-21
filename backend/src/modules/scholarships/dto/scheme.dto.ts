import { z } from 'zod';

export const createScholarshipSchemeSchema = z.object({
  code: z.string().min(2).max(50),
  name: z.string().min(2).max(150),
  nameBn: z.string().max(150).optional(),
  description: z.string().max(1000).optional(),
  eligibilityRules: z.record(z.string(), z.unknown()).default({}),
  discountType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']),
  discountValue: z.string().regex(/^\d+$/, 'discountValue must be integer string'),
  fundId: z.string().uuid().optional(),
  maxBeneficiaries: z.number().int().min(0).default(0),
  renewalConditions: z.string().max(1000).optional(),
});

export type CreateScholarshipSchemeDto = z.infer<typeof createScholarshipSchemeSchema>;

export const updateScholarshipSchemeSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  nameBn: z.string().max(150).optional(),
  description: z.string().max(1000).optional(),
  eligibilityRules: z.record(z.string(), z.unknown()).optional(),
  discountType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']).optional(),
  discountValue: z.string().regex(/^\d+$/).optional(),
  fundId: z.string().uuid().nullable().optional(),
  maxBeneficiaries: z.number().int().min(0).optional(),
  renewalConditions: z.string().max(1000).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateScholarshipSchemeDto = z.infer<typeof updateScholarshipSchemeSchema>;

export const schemeQuerySchema = z.object({
  isActive: z.preprocess((val) => (val === 'true' ? true : val === 'false' ? false : val), z.boolean().optional()),
  search: z.string().optional(),
});

export type SchemeQueryDto = z.infer<typeof schemeQuerySchema>;

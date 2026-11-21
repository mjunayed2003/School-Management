import { z } from 'zod';

export const createAssetCategorySchema = z.object({
  code: z.string().min(2).max(50),
  name: z.string().min(2).max(150),
  nameBn: z.string().max(150).optional(),
  description: z.string().max(1000).optional(),
  depreciationMethod: z
    .enum(['STRAIGHT_LINE', 'REDUCING_BALANCE', 'NONE'])
    .default('STRAIGHT_LINE'),
  defaultUsefulLifeMonths: z.number().int().min(1).max(600).default(60),
  depreciationRateBasisPoints: z.number().int().min(0).max(10000).default(2000), // e.g. 2000 = 20%
  depreciationExpenseAccountId: z.string().uuid().optional(),
  accumulatedDepreciationAccountId: z.string().uuid().optional(),
  assetAccountId: z.string().uuid().optional(),
});

export type CreateAssetCategoryDto = z.infer<typeof createAssetCategorySchema>;

export const updateAssetCategorySchema = z.object({
  name: z.string().min(2).max(150).optional(),
  nameBn: z.string().max(150).optional(),
  description: z.string().max(1000).optional(),
  depreciationMethod: z.enum(['STRAIGHT_LINE', 'REDUCING_BALANCE', 'NONE']).optional(),
  defaultUsefulLifeMonths: z.number().int().min(1).max(600).optional(),
  depreciationRateBasisPoints: z.number().int().min(0).max(10000).optional(),
  depreciationExpenseAccountId: z.string().uuid().nullable().optional(),
  accumulatedDepreciationAccountId: z.string().uuid().nullable().optional(),
  assetAccountId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
});

export type UpdateAssetCategoryDto = z.infer<typeof updateAssetCategorySchema>;

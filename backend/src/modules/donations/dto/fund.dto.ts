import { z } from 'zod';

export const createDonationFundSchema = z.object({
  code: z.string().min(2).max(50),
  name: z.string().min(2).max(150),
  nameBn: z.string().max(150).optional(),
  fundType: z.enum(['GENERAL', 'ZAKAT', 'SADAQAH', 'BUILDING', 'SCHOLARSHIP', 'OTHER']),
  isRestricted: z.boolean().default(true),
  allowedPurpose: z.string().min(5).max(1000),
  targetAmountMinorUnits: z.string().regex(/^\d+$/).default('0'),
  accountId: z.string().uuid().optional(),
});

export type CreateDonationFundDto = z.infer<typeof createDonationFundSchema>;

export const updateDonationFundSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  nameBn: z.string().max(150).optional(),
  isRestricted: z.boolean().optional(),
  allowedPurpose: z.string().min(5).max(1000).optional(),
  targetAmountMinorUnits: z.string().regex(/^\d+$/).optional(),
  accountId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
});

export type UpdateDonationFundDto = z.infer<typeof updateDonationFundSchema>;

export const fundQuerySchema = z.object({
  fundType: z.enum(['GENERAL', 'ZAKAT', 'SADAQAH', 'BUILDING', 'SCHOLARSHIP', 'OTHER']).optional(),
  isActive: z.preprocess(
    (val) => (val === 'true' ? true : val === 'false' ? false : val),
    z.boolean().optional(),
  ),
});

export type FundQueryDto = z.infer<typeof fundQuerySchema>;

import { z } from 'zod';

export const requestAssetDisposalSchema = z.object({
  disposalMethod: z.enum(['SCRAP', 'SALE', 'DONATION', 'WRITE_OFF']),
  proceedsMinorUnits: z.string().regex(/^\d+$/).default('0'),
  reason: z.string().min(5).max(1000),
});

export type RequestAssetDisposalDto = z.infer<typeof requestAssetDisposalSchema>;

export const reviewAssetDisposalSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  rejectionReason: z.string().max(500).optional(),
});

export type ReviewAssetDisposalDto = z.infer<typeof reviewAssetDisposalSchema>;

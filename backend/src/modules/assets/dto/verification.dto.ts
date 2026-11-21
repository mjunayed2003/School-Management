import { z } from 'zod';

export const createVerificationSessionSchema = z.object({
  sessionCode: z.string().min(2).max(50),
  title: z.string().min(3).max(150),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be YYYY-MM-DD'),
  notes: z.string().max(1000).optional(),
});

export type CreateVerificationSessionDto = z.infer<typeof createVerificationSessionSchema>;

export const scanAssetVerificationSchema = z.object({
  assetTag: z.string().min(1),
  scannedLocationRoomId: z.string().uuid().optional(),
  scannedCustodianUserId: z.string().uuid().optional(),
  condition: z.enum(['GOOD', 'DAMAGED', 'NEEDS_REPAIR']).default('GOOD'),
  notes: z.string().max(500).optional(),
});

export type ScanAssetVerificationDto = z.infer<typeof scanAssetVerificationSchema>;

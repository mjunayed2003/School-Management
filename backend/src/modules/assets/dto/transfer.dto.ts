import { z } from 'zod';

export const transferAssetSchema = z.object({
  toCustodianUserId: z.string().uuid().optional(),
  toRoomId: z.string().uuid().optional(),
  toLocationDescription: z.string().max(255).optional(),
  reason: z.string().min(5).max(1000),
});

export type TransferAssetDto = z.infer<typeof transferAssetSchema>;

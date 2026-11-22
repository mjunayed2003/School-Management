import { z } from 'zod';

export const createCannedReplySchema = z.object({
  title: z.string().trim().min(2).max(150),
  content: z.string().trim().min(5).max(3000),
  category: z.string().trim().max(50).optional(),
  isActive: z.boolean().default(true).optional(),
});

export type CreateCannedReplyDto = z.infer<typeof createCannedReplySchema>;

export const updateCannedReplySchema = createCannedReplySchema.partial();
export type UpdateCannedReplyDto = z.infer<typeof updateCannedReplySchema>;

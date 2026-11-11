import { z } from 'zod';

export const createSessionSchema = z.object({
  name: z.string().min(2, 'Session name is required (e.g. 2026 or 2026-2027)').max(50),
  startDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  endDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  isCurrent: z.boolean().default(false),
});

export type CreateSessionDto = z.infer<typeof createSessionSchema>;

export const updateSessionSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  startDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
  endDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
  isCurrent: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export type UpdateSessionDto = z.infer<typeof updateSessionSchema>;


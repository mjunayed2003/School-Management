import { z } from 'zod';

export const submitSatisfactionRatingSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    feedback: z.string().trim().max(1000).optional(),
  })
  .strict();

export type SubmitSatisfactionRatingDto = z.infer<typeof submitSatisfactionRatingSchema>;

export const ticketImpersonateSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(10, 'A specific reason of at least 10 characters linking to ticket is required')
      .max(500),
    durationMinutes: z.number().int().min(1).max(30).default(15).optional(),
  })
  .strict();

export type TicketImpersonateDto = z.infer<typeof ticketImpersonateSchema>;

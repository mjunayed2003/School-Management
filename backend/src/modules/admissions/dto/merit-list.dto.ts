import { z } from 'zod';

export const quotaDefinitionSchema = z
  .object({
    quotaName: z.string().min(1).max(50),
    reservedSeats: z.number().int().nonnegative(),
    categoryId: z.string().uuid().optional(),
  })
  .strict();

export const generateMeritListSchema = z
  .object({
    cycleId: z.string().uuid('Invalid cycle ID'),
    listTitle: z.string().min(1, 'Title is required').max(150),
    testWeight: z.number().min(0).max(100).default(70),
    previousGpaWeight: z.number().min(0).max(100).default(30),
    quotas: z.array(quotaDefinitionSchema).optional().default([]),
    tieBreakers: z
      .array(z.enum(['TEST_MARKS', 'PREVIOUS_GPA', 'AGE_OLDER', 'AGE_YOUNGER']))
      .optional()
      .default(['TEST_MARKS', 'PREVIOUS_GPA', 'AGE_OLDER']),
  })
  .strict();

export type GenerateMeritListDto = z.input<typeof generateMeritListSchema>;

export const freezeMeritListSchema = z
  .object({
    listId: z.string().uuid('Invalid merit list ID'),
  })
  .strict();

export type FreezeMeritListDto = z.input<typeof freezeMeritListSchema>;

export const unfreezeMeritListSchema = z
  .object({
    listId: z.string().uuid('Invalid merit list ID'),
    reason: z
      .string()
      .min(10, 'A detailed explanation (min 10 characters) is required to unfreeze a merit list'),
  })
  .strict();

export type UnfreezeMeritListDto = z.input<typeof unfreezeMeritListSchema>;

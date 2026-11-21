import { z } from 'zod';

export const createDonorSchema = z.object({
  name: z.string().min(2).max(150),
  nameBn: z.string().max(150).optional(),
  phone: z.string().min(10).max(25),
  email: z.string().email().optional(),
  address: z.string().max(300).optional(),
  isAnonymous: z.boolean().default(false),
  taxId: z.string().max(50).optional(),
  notes: z.string().max(1000).optional(),
});

export type CreateDonorDto = z.infer<typeof createDonorSchema>;

export const updateDonorSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  nameBn: z.string().max(150).optional(),
  phone: z.string().min(10).max(25).optional(),
  email: z.string().email().optional(),
  address: z.string().max(300).optional(),
  isAnonymous: z.boolean().optional(),
  taxId: z.string().max(50).optional(),
  notes: z.string().max(1000).optional(),
});

export type UpdateDonorDto = z.infer<typeof updateDonorSchema>;

export const donorQuerySchema = z.object({
  phone: z.string().optional(),
  email: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type DonorQueryDto = z.infer<typeof donorQuerySchema>;

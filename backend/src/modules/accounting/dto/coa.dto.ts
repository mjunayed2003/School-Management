import { z } from 'zod';

export const createAccountChartSchema = z.object({
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(150),
  nameBn: z.string().max(150).optional(),
  type: z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE']),
  category: z.string().min(1).max(100),
  parentId: z.string().uuid().optional(),
  isHeader: z.boolean().default(false),
  isReconcilable: z.boolean().default(false),
  normalBalance: z.enum(['DEBIT', 'CREDIT']).default('DEBIT'),
  institutionTypes: z.array(z.string()).default(['SCHOOL']),
  description: z.string().max(1000).optional(),
});

export type CreateAccountChartDto = z.infer<typeof createAccountChartSchema>;

export const updateAccountChartSchema = z.object({
  name: z.string().min(1).max(150).optional(),
  nameBn: z.string().max(150).optional(),
  category: z.string().min(1).max(100).optional(),
  isReconcilable: z.boolean().optional(),
  isActive: z.boolean().optional(),
  description: z.string().max(1000).optional(),
});

export type UpdateAccountChartDto = z.infer<typeof updateAccountChartSchema>;

export const coaQuerySchema = z.object({
  type: z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE']).optional(),
  isActive: z.coerce.boolean().optional(),
  isReconcilable: z.coerce.boolean().optional(),
});

export type CoaQueryDto = z.infer<typeof coaQuerySchema>;

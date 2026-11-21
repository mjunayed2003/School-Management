import { z } from 'zod';

export const createDepartmentBudgetSchema = z.object({
  department: z.string().min(1).max(100),
  fiscalYear: z.number().int().min(2020).max(2100),
  periodId: z.string().uuid().optional(),
  accountId: z.string().uuid(),
  allocatedMinorUnits: z
    .string()
    .regex(/^\d+$/, 'allocatedMinorUnits must be positive integer string'),
  overspendAction: z.enum(['WARN', 'BLOCK']).default('WARN'),
});

export type CreateDepartmentBudgetDto = z.infer<typeof createDepartmentBudgetSchema>;

export const updateDepartmentBudgetSchema = z.object({
  allocatedMinorUnits: z.string().regex(/^\d+$/).optional(),
  overspendAction: z.enum(['WARN', 'BLOCK']).optional(),
});

export type UpdateDepartmentBudgetDto = z.infer<typeof updateDepartmentBudgetSchema>;

export const budgetQuerySchema = z.object({
  department: z.string().optional(),
  fiscalYear: z.coerce.number().int().optional(),
});

export type BudgetQueryDto = z.infer<typeof budgetQuerySchema>;

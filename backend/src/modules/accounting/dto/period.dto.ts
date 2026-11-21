import { z } from 'zod';

export const createFiscalYearPeriodsSchema = z.object({
  fiscalYear: z.number().int().min(2020).max(2100),
  startMonth: z.number().int().min(1).max(12).default(7), // Bangladeshi fiscal year typically starts in July (Month 7)
});

export type CreateFiscalYearPeriodsDto = z.infer<typeof createFiscalYearPeriodsSchema>;

export const closeAccountingPeriodSchema = z.object({
  periodId: z.string().uuid(),
});

export type CloseAccountingPeriodDto = z.infer<typeof closeAccountingPeriodSchema>;

export const reopenAccountingPeriodSchema = z.object({
  periodId: z.string().uuid(),
  reopenReason: z
    .string()
    .min(10)
    .max(1000, 'A valid business justification is mandatory to reopen a closed period'),
});

export type ReopenAccountingPeriodDto = z.infer<typeof reopenAccountingPeriodSchema>;

export const rolloverFiscalYearSchema = z.object({
  fromFiscalYear: z.number().int().min(2020).max(2100),
  toFiscalYear: z.number().int().min(2020).max(2100),
});

export type RolloverFiscalYearDto = z.infer<typeof rolloverFiscalYearSchema>;

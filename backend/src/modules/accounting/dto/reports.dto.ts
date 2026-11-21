import { z } from 'zod';

export const trialBalanceQuerySchema = z.object({
  fiscalYear: z.coerce.number().int().min(2020).max(2100),
  asOfDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export type TrialBalanceQueryDto = z.infer<typeof trialBalanceQuerySchema>;

export const incomeStatementQuerySchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export type IncomeStatementQueryDto = z.infer<typeof incomeStatementQuerySchema>;

export const balanceSheetQuerySchema = z.object({
  asOfDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export type BalanceSheetQueryDto = z.infer<typeof balanceSheetQuerySchema>;

export const accountLedgerQuerySchema = z.object({
  accountId: z.string().uuid(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type AccountLedgerQueryDto = z.infer<typeof accountLedgerQuerySchema>;

export const cashBookQuerySchema = z.object({
  accountId: z.string().uuid().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type CashBookQueryDto = z.infer<typeof cashBookQuerySchema>;

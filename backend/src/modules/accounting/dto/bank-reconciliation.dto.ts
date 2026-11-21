import { z } from 'zod';

export const importBankStatementSchema = z.object({
  accountId: z.string().uuid(),
  statementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'statementDate must be YYYY-MM-DD'),
  openingBalanceMinorUnits: z.string().regex(/^-?\d+$/, 'openingBalanceMinorUnits integer string'),
  closingBalanceMinorUnits: z.string().regex(/^-?\d+$/, 'closingBalanceMinorUnits integer string'),
  csvContent: z.string().min(5),
  fileName: z.string().max(255).optional(),
});

export type ImportBankStatementDto = z.infer<typeof importBankStatementSchema>;

export const reconcileBankLineSchema = z.object({
  statementLineId: z.string().uuid(),
  journalLineId: z.string().uuid(),
});

export type ReconcileBankLineDto = z.infer<typeof reconcileBankLineSchema>;

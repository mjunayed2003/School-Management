import { z } from 'zod';

export const journalLineInputSchema = z.object({
  accountId: z.string().uuid(),
  debitMinorUnits: z
    .string()
    .regex(/^\d+$/, 'debitMinorUnits must be positive integer string')
    .default('0'),
  creditMinorUnits: z
    .string()
    .regex(/^\d+$/, 'creditMinorUnits must be positive integer string')
    .default('0'),
  description: z.string().max(255).optional(),
  fundId: z.string().uuid().optional(),
  department: z.string().max(100).optional(),
});

export type JournalLineInputDto = z.infer<typeof journalLineInputSchema>;

export const voucherAttachmentInputSchema = z.object({
  fileName: z.string().min(1).max(255),
  fileContentBase64: z.string().min(1),
});

export type VoucherAttachmentInputDto = z.infer<typeof voucherAttachmentInputSchema>;

export const createJournalVoucherSchema = z.object({
  voucherType: z.enum(['RECEIPT', 'PAYMENT', 'JOURNAL', 'CONTRA']),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'entryDate must be YYYY-MM-DD'),
  description: z.string().min(3).max(1000),
  periodId: z.string().uuid().optional(),
  lines: z
    .array(journalLineInputSchema)
    .min(2, 'A double-entry voucher must have at least 2 lines'),
  attachments: z.array(voucherAttachmentInputSchema).optional(),
});

export type CreateJournalVoucherDto = z.infer<typeof createJournalVoucherSchema>;

export const reverseJournalVoucherSchema = z.object({
  reversalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'reversalDate must be YYYY-MM-DD'),
  reason: z.string().min(5).max(1000),
});

export type ReverseJournalVoucherDto = z.infer<typeof reverseJournalVoucherSchema>;

export const journalVoucherQuerySchema = z.object({
  voucherType: z.enum(['RECEIPT', 'PAYMENT', 'JOURNAL', 'CONTRA']).optional(),
  status: z.enum(['DRAFT', 'POSTED', 'REVERSED']).optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type JournalVoucherQueryDto = z.infer<typeof journalVoucherQuerySchema>;

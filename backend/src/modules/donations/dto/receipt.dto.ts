import { z } from 'zod';

export const createDonationReceiptSchema = z.object({
  fundId: z.string().uuid(),
  donorId: z.string().uuid(),
  amountMinorUnits: z.string().regex(/^\d+$/, 'amountMinorUnits must be positive integer string'),
  donationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'donationDate must be YYYY-MM-DD'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'BKASH', 'NAGAD']).default('CASH'),
  transactionRef: z.string().max(100).optional(),
  isAnonymous: z.boolean().default(false),
  remarks: z.string().max(500).optional(),
});

export type CreateDonationReceiptDto = z.infer<typeof createDonationReceiptSchema>;

export const receiptQuerySchema = z.object({
  fundId: z.string().uuid().optional(),
  donorId: z.string().uuid().optional(),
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

export type ReceiptQueryDto = z.infer<typeof receiptQuerySchema>;

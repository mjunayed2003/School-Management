import { z } from 'zod';

export const createInvoiceSchema = z.object({
  amount: z.number().positive('Invoice amount must be positive'),
  tax: z.number().min(0).default(0),
  dueDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  notes: z.string().optional(),
});

export type CreateInvoiceDto = z.infer<typeof createInvoiceSchema>;

export const payInvoiceSchema = z.object({
  paymentMethod: z.string().min(2, 'Payment method is required (e.g. bkash, bank, sslcommerz)'),
  paymentReference: z.string().min(2, 'Transaction ID / reference is required'),
});

export type PayInvoiceDto = z.infer<typeof payInvoiceSchema>;


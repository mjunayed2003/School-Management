import { z } from 'zod';

export const FeeFrequencyEnum = z.enum([
  'MONTHLY',
  'ONE_TIME',
  'PER_TERM',
  'ANNUAL',
]);

export const WaiverTypeEnum = z.enum(['PERCENTAGE', 'FLAT_AMOUNT']);

export const PaymentMethodEnum = z.enum([
  'CASH',
  'BKASH',
  'NAGAD',
  'BANK_TRANSFER',
  'ONLINE',
]);

export const AccountTypeEnum = z.enum([
  'ASSET',
  'LIABILITY',
  'EQUITY',
  'INCOME',
  'EXPENSE',
]);

export const VoucherTypeEnum = z.enum(['CREDIT', 'DEBIT', 'JOURNAL']);

// 1. Fee Head
export const createFeeHeadSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(50).toUpperCase(),
  description: z.string().max(255).optional(),
  isRecurring: z.boolean().default(true),
});
export type CreateFeeHeadDto = z.infer<typeof createFeeHeadSchema>;

// 2. Fee Structure
export const createFeeStructureSchema = z.object({
  classId: z.string().uuid(),
  feeHeadId: z.string().uuid(),
  amount: z.number().positive(),
  frequency: FeeFrequencyEnum.default('MONTHLY'),
  dueDateDay: z.number().int().min(1).max(31).default(10),
});
export type CreateFeeStructureDto = z.infer<typeof createFeeStructureSchema>;

// 3. Fee Waiver
export const createFeeWaiverSchema = z.object({
  studentId: z.string().uuid(),
  feeHeadId: z.string().uuid(),
  type: WaiverTypeEnum.default('PERCENTAGE'),
  value: z.number().positive(),
  reason: z.string().max(255).optional(),
});
export type CreateFeeWaiverDto = z.infer<typeof createFeeWaiverSchema>;

// 4. Generate Monthly Invoices
export const generateMonthlyInvoicesSchema = z.object({
  sessionId: z.string().uuid(),
  classId: z.string().uuid(),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2050),
});
export type GenerateMonthlyInvoicesDto = z.infer<typeof generateMonthlyInvoicesSchema>;

// 5. Apply Late Fine
export const applyLateFineSchema = z.object({
  sessionId: z.string().uuid(),
  classId: z.string().uuid(),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2050),
  fineAmount: z.number().positive().default(50),
});
export type ApplyLateFineDto = z.infer<typeof applyLateFineSchema>;

// 6. POS Cash Collection
export const collectFeePaymentSchema = z.object({
  invoiceId: z.string().uuid(),
  amount: z.number().positive(),
  paymentMethod: PaymentMethodEnum.optional().default('CASH'),
  transactionId: z.string().max(100).optional(),
  remarks: z.string().max(255).optional(),
});
export type CollectFeePaymentDto = z.infer<typeof collectFeePaymentSchema>;

// 7. Online Gateway Webhook
export const onlinePaymentWebhookSchema = z.object({
  invoiceId: z.string().uuid(),
  amount: z.number().positive(),
  transactionId: z.string().min(5),
  paymentMethod: PaymentMethodEnum.default('ONLINE'),
  signature: z.string().optional(),
});
export type OnlinePaymentWebhookDto = z.infer<typeof onlinePaymentWebhookSchema>;

// 8. Account Head
export const createAccountHeadSchema = z.object({
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(100),
  type: AccountTypeEnum,
});
export type CreateAccountHeadDto = z.infer<typeof createAccountHeadSchema>;

// 9. Accounting Voucher
export const createAccountingVoucherSchema = z.object({
  type: VoucherTypeEnum,
  date: z.string().min(10),
  narration: z.string().max(255).optional(),
  reference: z.string().max(100).optional(),
  entries: z
    .array(
      z.object({
        accountHeadId: z.string().uuid(),
        debitAmount: z.number().min(0).default(0),
        creditAmount: z.number().min(0).default(0),
        description: z.string().max(255).optional(),
      }),
    )
    .min(2, 'A double-entry voucher must contain at least 2 entries'),
});
export type CreateAccountingVoucherDto = z.infer<typeof createAccountingVoucherSchema>;

import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@smart-campus/shared';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// Integer minor units coercion for amounts in poisha (strictly positive integer)
const poishaAmountSchema = z.union([
  z.bigint().positive('Amount must be strictly positive'),
  z
    .string()
    .regex(/^\d+$/, 'Amount must be an integer poisha string')
    .transform((val) => BigInt(val)),
  z
    .number()
    .int('Amount must be an integer minor unit')
    .positive('Amount must be positive')
    .transform((val) => BigInt(val)),
]);

export const paymentMethodSchema = z.enum([
  'CASH',
  'BANK_TRANSFER',
  'BKASH_MANUAL',
  'NAGAD_MANUAL',
  'CARD',
  'OTHER',
]);

export const generateBulkInvoicesSchema = z
  .object({
    academicYearId: z.string().uuid('academicYearId must be a valid UUID'),
    feePlanId: z.string().uuid('feePlanId must be a valid UUID'),
    period: z
      .string()
      .min(2, 'Period name is required')
      .max(50)
      .regex(/^[A-Za-z0-9_-]+$/, 'Period contains invalid characters'),
    issueDate: z.string().regex(DATE_REGEX, 'issueDate must be in YYYY-MM-DD format'),
    dueDate: z.string().regex(DATE_REGEX, 'dueDate must be in YYYY-MM-DD format'),
    studentIds: z.array(z.string().uuid()).max(500).optional(),
    previewOnly: z.boolean().default(false).optional(),
  })
  .strict()
  .refine((data) => data.issueDate <= data.dueDate, {
    message: 'issueDate must be on or before dueDate',
    path: ['dueDate'],
  });

export type GenerateBulkInvoicesDto = z.infer<typeof generateBulkInvoicesSchema>;

export const paymentAllocationSchema = z
  .object({
    invoiceLineId: z.string().uuid('invoiceLineId must be a valid UUID'),
    amountPoisha: poishaAmountSchema,
  })
  .strict();

export const collectPaymentSchema = z
  .object({
    studentId: z.string().uuid('studentId must be a valid UUID'),
    invoiceId: z.string().uuid('invoiceId must be a valid UUID').optional(),
    amountPoisha: poishaAmountSchema,
    paymentMethod: paymentMethodSchema,
    referenceNumber: z.string().max(100).optional(),
    paidAt: z.string().datetime().optional(),
    idempotencyKey: z.string().min(8, 'idempotencyKey must be at least 8 characters').max(128),
    notes: z.string().max(255).optional(),
    allocations: z.array(paymentAllocationSchema).optional(),
  })
  .strict();

export type CollectPaymentDto = z.infer<typeof collectPaymentSchema>;

export const createAdjustmentRequestSchema = z
  .object({
    invoiceId: z.string().uuid('invoiceId must be a valid UUID'),
    studentId: z.string().uuid('studentId must be a valid UUID'),
    type: z.enum(['DISCOUNT_WAIVER', 'REFUND']),
    amountPoisha: poishaAmountSchema,
    reason: z.string().min(5, 'Reason must be at least 5 characters for audit compliance').max(500),
  })
  .strict();

export type CreateAdjustmentRequestDto = z.infer<typeof createAdjustmentRequestSchema>;

export const reviewAdjustmentRequestSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED']),
    reviewNote: z.string().max(500).optional(),
  })
  .strict();

export type ReviewAdjustmentRequestDto = z.infer<typeof reviewAdjustmentRequestSchema>;

export const closeCashBookSchema = z
  .object({
    date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format'),
    notes: z.string().max(255).optional(),
  })
  .strict();

export type CloseCashBookDto = z.infer<typeof closeCashBookSchema>;

export const dueListQuerySchema = z
  .object({
    academicYearId: z.string().uuid().optional(),
    period: z.string().optional(),
    studentId: z.string().uuid().optional(),
    sectionId: z.string().uuid().optional(),
    overdueOnly: z
      .union([z.boolean(), z.string().transform((v) => v === 'true')])
      .default(false)
      .optional(),
    page: z.coerce.number().int().min(1).default(1).optional(),
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE).optional(),
  })
  .strict();

export type DueListQueryDto = z.infer<typeof dueListQuerySchema>;

export const dailyCollectionQuerySchema = z
  .object({
    date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format'),
    accountantId: z.string().uuid().optional(),
  })
  .strict();

export type DailyCollectionQueryDto = z.infer<typeof dailyCollectionQuerySchema>;

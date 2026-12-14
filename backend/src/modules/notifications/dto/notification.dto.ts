import { z } from 'zod';

export const sendSmsSchema = z
  .object({
    recipient: z.string().min(10).max(20),
    message: z.string().min(1).max(1000),
    isMasking: z.boolean().optional().default(true),
    senderId: z.string().max(50).optional(),
    idempotencyKey: z.string().max(128).optional(),
    isOtp: z.boolean().optional().default(false),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export type SendSmsDto = z.infer<typeof sendSmsSchema>;

export const sendTemplatedSmsSchema = z
  .object({
    recipient: z.string().min(10).max(20),
    templateCode: z.string().min(1).max(100),
    language: z.string().max(10).optional().default('bn'),
    variables: z.record(z.string(), z.union([z.string(), z.number()])),
    isMasking: z.boolean().optional().default(true),
    senderId: z.string().max(50).optional(),
    idempotencyKey: z.string().max(128).optional(),
    isOtp: z.boolean().optional().default(false),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export type SendTemplatedSmsDto = z.infer<typeof sendTemplatedSmsSchema>;

export const sendEmailSchema = z
  .object({
    recipient: z.string().email(),
    subject: z.string().min(1).max(255),
    body: z.string().min(1).max(20000),
    isHtml: z.boolean().optional().default(false),
    idempotencyKey: z.string().max(128).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export type SendEmailDto = z.infer<typeof sendEmailSchema>;

export const createTemplateSchema = z
  .object({
    code: z.string().min(1).max(100),
    language: z.string().max(10).optional().default('bn'),
    channel: z.enum(['SMS', 'EMAIL']).optional().default('SMS'),
    title: z.string().max(255).optional(),
    body: z.string().min(1).max(2000),
    allowedVariables: z
      .array(z.string().regex(/^[a-zA-Z0-9_]+$/, 'Variable names must be alphanumeric/underscore'))
      .default([]),
  })
  .strict();

export type CreateTemplateDto = z.infer<typeof createTemplateSchema>;

export const topupWalletSchema = z
  .object({
    amountPoisha: z.number().int().positive('Amount in poisha must be positive'),
    idempotencyKey: z.string().min(8).max(128),
    description: z.string().min(1).max(255),
    referenceId: z.string().max(128).optional(),
  })
  .strict();

export type TopupWalletDto = z.infer<typeof topupWalletSchema>;

export const estimateCostSchema = z
  .object({
    text: z.string().min(1),
    isMasking: z.boolean().optional().default(true),
  })
  .strict();

export type EstimateCostDto = z.infer<typeof estimateCostSchema>;

export const optOutSchema = z
  .object({
    recipient: z.string().trim().min(5).max(120),
    reason: z.string().trim().max(255).optional(),
  })
  .strict();

export type OptOutDto = z.infer<typeof optOutSchema>;

export const createSmsTopupRequestSchema = z
  .object({
    amountPoisha: z
      .number()
      .int('Amount in poisha must be an integer')
      .min(1000, 'Minimum recharge amount is 10 BDT (1000 poisha)')
      .max(50000000, 'Maximum single recharge request is 500,000 BDT'),
    paymentMethod: z.enum(['BKASH', 'NAGAD', 'ROCKET', 'BANK']),
    transactionId: z
      .string()
      .trim()
      .min(4, 'Transaction ID must be at least 4 characters')
      .max(100, 'Transaction ID must be at most 100 characters')
      .regex(/^[A-Za-z0-9\-_./]+$/, 'Transaction ID contains invalid characters'),
    senderNumber: z
      .string()
      .trim()
      .min(6, 'Sender number / account must be at least 6 characters')
      .max(30, 'Sender number / account must be at most 30 characters')
      .optional(),
    paymentProofBase64: z
      .string()
      .trim()
      .min(32, 'Payment screenshot data is invalid')
      .max(7_000_000, 'Payment screenshot exceeds maximum allowed upload size (5 MB)')
      .optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export type CreateSmsTopupRequestDto = z.infer<typeof createSmsTopupRequestSchema>;

export const approveSmsTopupRequestSchema = z
  .object({
    reviewNote: z.string().trim().max(500).optional(),
  })
  .strict();

export type ApproveSmsTopupRequestDto = z.infer<typeof approveSmsTopupRequestSchema>;

export const rejectSmsTopupRequestSchema = z
  .object({
    reviewNote: z.string().trim().min(3, 'Rejection reason must be at least 3 characters').max(500),
  })
  .strict();

export type RejectSmsTopupRequestDto = z.infer<typeof rejectSmsTopupRequestSchema>;

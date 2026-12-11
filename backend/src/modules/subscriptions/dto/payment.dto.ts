import { z } from 'zod';
import { PlatformPaymentMethod } from '@prisma/client';

export const submitManualPaymentSchema = z.object({
  invoiceId: z.string().uuid(),
  amountPoisha: z.number().int().positive(),
  paymentMethod: z.nativeEnum(PlatformPaymentMethod),
  transactionReference: z.string().min(3).max(100),
  notes: z.string().max(500).optional(),
});

export type SubmitManualPaymentDto = z.infer<typeof submitManualPaymentSchema>;

export const sandboxPaymentSchema = z
  .object({
    invoiceId: z.string().uuid(),
    amountPoisha: z.number().int().positive(),
  })
  .strict();

export type SandboxPaymentDto = z.infer<typeof sandboxPaymentSchema>;

export const approvePaymentSchema = z.object({
  notes: z.string().max(500).optional(),
});

export type ApprovePaymentDto = z.infer<typeof approvePaymentSchema>;

export const rejectPaymentSchema = z.object({
  rejectionReason: z.string().min(3).max(500),
});

export type RejectPaymentDto = z.infer<typeof rejectPaymentSchema>;

export const paymentWebhookSchema = z.object({
  gatewayTransactionId: z.string().min(3).max(100),
  idempotencyKey: z.string().min(3).max(100),
  invoiceId: z.string().uuid(),
  amountPoisha: z.number().int().positive(),
  paymentMethod: z.nativeEnum(PlatformPaymentMethod),
  signature: z.string().min(10),
  timestamp: z.number().int(),
});

export type PaymentWebhookDto = z.infer<typeof paymentWebhookSchema>;

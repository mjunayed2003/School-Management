import { z } from 'zod';

export const createRefundRequestSchema = z.object({
  invoiceId: z.string().uuid(),
  paymentId: z.string().uuid().optional(),
  amountPoisha: z.number().int().positive(),
  reason: z.string().min(5).max(500),
});

export type CreateRefundRequestDto = z.infer<typeof createRefundRequestSchema>;

export const approveRefundSchema = z.object({
  notes: z.string().max(500).optional(),
});

export type ApproveRefundDto = z.infer<typeof approveRefundSchema>;

export const rejectRefundSchema = z.object({
  rejectionReason: z.string().min(3).max(500),
});

export type RejectRefundDto = z.infer<typeof rejectRefundSchema>;

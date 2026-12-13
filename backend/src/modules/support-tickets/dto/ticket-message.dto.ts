import { z } from 'zod';
import { attachmentInputSchema } from './create-ticket.dto.js';

export const createTicketMessageSchema = z
  .object({
    content: z.string().trim().min(1).max(5000),
    isInternalNote: z.boolean().default(false).optional(),
    attachments: z.array(attachmentInputSchema).max(3).default([]),
  })
  .strict();

export const tenantCreateTicketMessageSchema = z
  .object({
    content: z.string().trim().min(1).max(5000),
    attachments: z.array(attachmentInputSchema).max(3).default([]),
  })
  .strict();

export type CreateTicketMessageDto = z.infer<typeof createTicketMessageSchema>;
export type TenantCreateTicketMessageDto = z.infer<typeof tenantCreateTicketMessageSchema>;

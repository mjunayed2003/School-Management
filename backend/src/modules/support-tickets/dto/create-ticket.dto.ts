import { z } from 'zod';
import { TicketCategory, TicketPriority, TicketStatus } from '@prisma/client';

export const attachmentInputSchema = z
  .object({
    fileId: z.string().uuid(),
    originalName: z.string().min(1).max(255),
    mimeType: z.string().min(3).max(100),
    sizeBytes: z
      .number()
      .int()
      .positive()
      .max(5 * 1024 * 1024), // 5MB limit
    storagePath: z.string().min(1).max(500),
    checksumSha256: z.string().length(64),
  })
  .strict();

export const createTicketSchema = z
  .object({
    category: z.nativeEnum(TicketCategory),
    priority: z.nativeEnum(TicketPriority).default(TicketPriority.MEDIUM),
    subject: z.string().trim().min(3).max(255),
    description: z.string().trim().min(10).max(5000),
    relatedModule: z.string().trim().max(50).optional(),
    attachments: z.array(attachmentInputSchema).max(3).default([]),
  })
  .strict();

export const listTicketsQuerySchema = z
  .object({
    status: z.nativeEnum(TicketStatus).optional(),
    category: z.nativeEnum(TicketCategory).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  })
  .strict();

export type CreateTicketDto = z.infer<typeof createTicketSchema>;
export type ListTicketsQueryDto = z.infer<typeof listTicketsQuerySchema>;

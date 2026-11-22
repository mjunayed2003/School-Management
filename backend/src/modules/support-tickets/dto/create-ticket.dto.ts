import { z } from 'zod';
import { TicketCategory, TicketPriority } from '@prisma/client';

export const attachmentInputSchema = z.object({
  fileId: z.string().uuid(),
  originalName: z.string().min(1).max(255),
  mimeType: z.string().min(3).max(100),
  sizeBytes: z.number().int().positive().max(5 * 1024 * 1024), // 5MB limit
  storagePath: z.string().min(1).max(500),
  checksumSha256: z.string().length(64),
});

export const createTicketSchema = z.object({
  category: z.nativeEnum(TicketCategory),
  priority: z.nativeEnum(TicketPriority).default(TicketPriority.MEDIUM),
  subject: z.string().trim().min(3).max(255),
  description: z.string().trim().min(10).max(5000),
  relatedModule: z.string().trim().max(50).optional(),
  attachments: z.array(attachmentInputSchema).max(3).default([]),
});

export type CreateTicketDto = z.infer<typeof createTicketSchema>;

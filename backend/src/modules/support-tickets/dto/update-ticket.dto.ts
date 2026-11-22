import { z } from 'zod';
import { TicketPriority, TicketStatus } from '@prisma/client';

export const updateTicketSchema = z.object({
  status: z.nativeEnum(TicketStatus).optional(),
  priority: z.nativeEnum(TicketPriority).optional(),
  assignedAgentId: z.string().uuid().optional().nullable(),
});

export type UpdateTicketDto = z.infer<typeof updateTicketSchema>;

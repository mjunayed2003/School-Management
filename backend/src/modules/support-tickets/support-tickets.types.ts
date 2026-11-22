import type { Request } from 'express';
import type {
  TicketCategory,
  TicketPriority,
  TicketSenderType,
  TicketStatus,
} from '@prisma/client';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

export interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

export interface TicketAttachmentMeta {
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  checksumSha256: string;
}

export interface TicketSummary {
  id: string;
  tenantId: string;
  ticketNumber: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  subject: string;
  creatorUserId: string;
  assignedAgentId?: string | null;
  slaTargetFirstResponseAt: Date;
  slaTargetResolutionAt: Date;
  slaFirstResponseBreached: boolean;
  slaResolutionBreached: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SupportMetrics {
  totalTickets: number;
  openTickets: number;
  inProgressTickets: number;
  waitingOnCustomerTickets: number;
  resolvedTickets: number;
  closedTickets: number;
  firstResponseBreaches: number;
  resolutionBreaches: number;
  averageSatisfactionRating: number | null;
  totalRatingsCount: number;
  categoryDistribution: Record<string, number>;
  priorityDistribution: Record<string, number>;
}

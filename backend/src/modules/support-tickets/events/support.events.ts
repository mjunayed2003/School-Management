import type { TicketPriority, TicketStatus } from '@prisma/client';

export class SupportTicketCreatedEvent {
  constructor(
    public readonly ticketId: string,
    public readonly tenantId: string,
    public readonly ticketNumber: string,
    public readonly subject: string,
    public readonly priority: TicketPriority,
  ) {}
}

export class SupportTicketStatusChangedEvent {
  constructor(
    public readonly ticketId: string,
    public readonly tenantId: string,
    public readonly oldStatus: TicketStatus,
    public readonly newStatus: TicketStatus,
    public readonly updatedByUserId: string,
  ) {}
}

export class SupportTicketMessagePostedEvent {
  constructor(
    public readonly messageId: string,
    public readonly ticketId: string,
    public readonly tenantId: string,
    public readonly isInternalNote: boolean,
    public readonly senderUserId: string,
  ) {}
}

export class SupportSlaBreachEvent {
  constructor(
    public readonly ticketId: string,
    public readonly tenantId: string,
    public readonly ticketNumber: string,
    public readonly breachType: 'FIRST_RESPONSE' | 'RESOLUTION',
    public readonly targetDate: Date,
  ) {}
}

export class SupportImpersonationStartedEvent {
  constructor(
    public readonly sessionId: string,
    public readonly ticketId: string,
    public readonly tenantId: string,
    public readonly agentUserId: string,
    public readonly targetUserId: string,
    public readonly reason: string,
  ) {}
}

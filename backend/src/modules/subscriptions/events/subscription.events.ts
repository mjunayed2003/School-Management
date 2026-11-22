import type { DunningStage, SubscriptionStatus } from '@prisma/client';

export class PlatformInvoiceIssuedEvent {
  constructor(
    public readonly invoiceId: string,
    public readonly invoiceNumber: string,
    public readonly tenantId: string,
    public readonly totalNetAmountPoisha: number,
    public readonly dueDate: Date,
  ) {}
}

export class PlatformPaymentReceivedEvent {
  constructor(
    public readonly paymentId: string,
    public readonly invoiceId: string,
    public readonly tenantId: string,
    public readonly amountPoisha: number,
    public readonly transactionReference: string,
  ) {}
}

export class PlatformRefundProcessedEvent {
  constructor(
    public readonly refundId: string,
    public readonly invoiceId: string,
    public readonly tenantId: string,
    public readonly amountPoisha: number,
    public readonly reason: string,
  ) {}
}

export class SubscriptionStatusChangedEvent {
  constructor(
    public readonly subscriptionId: string,
    public readonly tenantId: string,
    public readonly oldStatus: SubscriptionStatus,
    public readonly newStatus: SubscriptionStatus,
  ) {}
}

export class DunningStageChangedEvent {
  constructor(
    public readonly subscriptionId: string,
    public readonly tenantId: string,
    public readonly oldStage: DunningStage,
    public readonly newStage: DunningStage,
    public readonly daysOverdue: number,
  ) {}
}

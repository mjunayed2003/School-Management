import { Inject, Injectable, Logger } from '@nestjs/common';
import type { PlanTier } from '@prisma/client';
import { TicketPriority, TicketStatus } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { SupportEventBusService } from '../events/support-event-bus.service.js';
import { SLA_POLICIES_HOURS, SUPPORT_AUDIT_ACTIONS } from '../support-tickets.constants.js';
import { SupportSlaBreachEvent } from '../events/support.events.js';

export interface SlaDeadlines {
  slaTargetFirstResponseAt: Date;
  slaTargetResolutionAt: Date;
}

@Injectable()
export class SupportSlaService {
  private readonly logger = new Logger(SupportSlaService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(SupportEventBusService)
    private readonly eventBus: SupportEventBusService,
  ) {}

  /**
   * Calculates SLA first response and resolution targets based on tenant plan and ticket priority.
   */
  calculateSlaDeadlines(
    planTier: PlanTier,
    priority: TicketPriority,
    createdAt: Date = new Date(),
  ): SlaDeadlines {
    const policy =
      SLA_POLICIES_HOURS[planTier]?.[priority] ?? SLA_POLICIES_HOURS.STANDARD[priority];

    const firstResponseMs = policy.firstResponseHours * 60 * 60 * 1000;
    const resolutionMs = policy.resolutionHours * 60 * 60 * 1000;

    return {
      slaTargetFirstResponseAt: new Date(createdAt.getTime() + firstResponseMs),
      slaTargetResolutionAt: new Date(createdAt.getTime() + resolutionMs),
    };
  }

  /**
   * Evaluates all open / in-progress tickets for SLA breaches.
   * Supports an explicit asOfDate parameter for time-travel fixture tests.
   */
  async checkAndFlagSlaBreaches(
    asOfDate: Date = new Date(),
    actorId = 'system-sla-worker',
  ): Promise<{ firstResponseBreaches: number; resolutionBreaches: number }> {
    return this.tenantDb.runPlatform(
      { reason: 'Check and flag support ticket SLA breaches', actorId },
      async (tx) => {
        let firstResponseBreaches = 0;
        let resolutionBreaches = 0;

        // 1. Check First Response Breaches
        const pendingResponseTickets = await tx.supportTicket.findMany({
          where: {
            status: { in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS] },
            firstRespondedAt: null,
            slaFirstResponseBreached: false,
            slaTargetFirstResponseAt: { lt: asOfDate },
          },
        });

        for (const ticket of pendingResponseTickets) {
          await tx.supportTicket.update({
            where: { id: ticket.id },
            data: { slaFirstResponseBreached: true, updatedAt: new Date() },
          });

          await this.auditService.record(tx, {
            tenantId: ticket.tenantId,
            userId: actorId,
            action: SUPPORT_AUDIT_ACTIONS.SLA_BREACH_DETECTED,
            entityType: 'support_tickets',
            entityId: ticket.id,
            newValues: {
              breachType: 'FIRST_RESPONSE',
              targetTime: ticket.slaTargetFirstResponseAt.toISOString(),
              asOfDate: asOfDate.toISOString(),
            },
          });

          await this.eventBus.emit(
            new SupportSlaBreachEvent(
              ticket.id,
              ticket.tenantId,
              ticket.ticketNumber,
              'FIRST_RESPONSE',
              ticket.slaTargetFirstResponseAt,
            ),
          );

          firstResponseBreaches++;
        }

        // 2. Check Resolution Breaches
        const unresolvedTickets = await tx.supportTicket.findMany({
          where: {
            status: {
              in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS, TicketStatus.WAITING_ON_CUSTOMER],
            },
            resolvedAt: null,
            slaResolutionBreached: false,
            slaTargetResolutionAt: { lt: asOfDate },
          },
        });

        for (const ticket of unresolvedTickets) {
          await tx.supportTicket.update({
            where: { id: ticket.id },
            data: { slaResolutionBreached: true, updatedAt: new Date() },
          });

          await this.auditService.record(tx, {
            tenantId: ticket.tenantId,
            userId: actorId,
            action: SUPPORT_AUDIT_ACTIONS.SLA_BREACH_DETECTED,
            entityType: 'support_tickets',
            entityId: ticket.id,
            newValues: {
              breachType: 'RESOLUTION',
              targetTime: ticket.slaTargetResolutionAt.toISOString(),
              asOfDate: asOfDate.toISOString(),
            },
          });

          await this.eventBus.emit(
            new SupportSlaBreachEvent(
              ticket.id,
              ticket.tenantId,
              ticket.ticketNumber,
              'RESOLUTION',
              ticket.slaTargetResolutionAt,
            ),
          );

          resolutionBreaches++;
        }

        return { firstResponseBreaches, resolutionBreaches };
      },
    );
  }
}

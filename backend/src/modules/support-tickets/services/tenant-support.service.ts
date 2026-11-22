import crypto from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PlanTier, TicketSenderType, TicketStatus } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { SupportEventBusService } from '../events/support-event-bus.service.js';
import { SupportSlaService } from './support-sla.service.js';
import { SupportAttachmentService } from './support-attachment.service.js';
import { SUPPORT_AUDIT_ACTIONS } from '../support-tickets.constants.js';
import {
  SupportTicketCreatedEvent,
  SupportTicketMessagePostedEvent,
} from '../events/support.events.js';
import type { CreateTicketDto } from '../dto/create-ticket.dto.js';
import type { CreateTicketMessageDto } from '../dto/ticket-message.dto.js';
import type { SubmitSatisfactionRatingDto } from '../dto/satisfaction-rating.dto.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';

@Injectable()
export class TenantSupportService {
  private readonly logger = new Logger(TenantSupportService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(SupportEventBusService)
    private readonly eventBus: SupportEventBusService,
    @Inject(SupportSlaService)
    private readonly slaService: SupportSlaService,
    @Inject(SupportAttachmentService)
    private readonly attachmentService: SupportAttachmentService,
    @Optional()
    @Inject('NotificationsPublicService')
    private readonly notificationsService?: NotificationsPublicService,
  ) {}

  /**
   * Generates a sequential support ticket number: TCK-YYYYMM-XXXXX
   */
  private generateTicketNumber(): string {
    const now = new Date();
    const yearMonth =
      now.getUTCFullYear().toString() +
      String(now.getUTCMonth() + 1).padStart(2, '0');
    const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `TCK-${yearMonth}-${randomHex}`;
  }

  /**
   * Tenant user creates a new platform support ticket.
   */
  async createTicket(
    tenantId: string,
    dto: CreateTicketDto,
    creatorUserId: string,
  ) {
    const ticketId = crypto.randomUUID();
    const ticketNumber = this.generateTicketNumber();

    // Validate attachments
    const sanitizedAttachments = this.attachmentService.validateAttachments(
      tenantId,
      ticketId,
      dto.attachments ?? [],
    );

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Fetch tenant plan tier to determine SLA target
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: {
          plan: true,
          subscription: {
            select: {
              planVersion: {
                select: {
                  plan: { select: { tier: true } },
                },
              },
            },
          },
        },
      });

      const planTier: PlanTier =
        tenant?.subscription?.planVersion?.plan?.tier ?? tenant?.plan ?? PlanTier.STANDARD;

      const slaDeadlines = this.slaService.calculateSlaDeadlines(
        planTier,
        dto.priority,
        new Date(),
      );

      // 2. Create Support Ticket
      const ticket = await tx.supportTicket.create({
        data: {
          id: ticketId,
          tenantId,
          ticketNumber,
          creatorUserId,
          category: dto.category,
          priority: dto.priority,
          status: TicketStatus.OPEN,
          subject: dto.subject,
          description: dto.description,
          relatedModule: dto.relatedModule ?? null,
          slaTargetFirstResponseAt: slaDeadlines.slaTargetFirstResponseAt,
          slaTargetResolutionAt: slaDeadlines.slaTargetResolutionAt,
        },
      });

      // 3. Create initial message
      const initialMessage = await tx.supportTicketMessage.create({
        data: {
          tenantId,
          ticketId: ticket.id,
          senderUserId: creatorUserId,
          senderType: TicketSenderType.TENANT_USER,
          content: dto.description,
          isInternalNote: false,
          attachments: sanitizedAttachments as unknown as Prisma.InputJsonValue,
        },
      });

      // 4. Record audit log
      await this.auditService.record(tx, {
        tenantId,
        userId: creatorUserId,
        action: SUPPORT_AUDIT_ACTIONS.TICKET_CREATED,
        entityType: 'support_tickets',
        entityId: ticket.id,
        newValues: {
          ticketNumber: ticket.ticketNumber,
          category: ticket.category,
          priority: ticket.priority,
          subject: ticket.subject,
          slaFirstResponse: slaDeadlines.slaTargetFirstResponseAt.toISOString(),
          slaResolution: slaDeadlines.slaTargetResolutionAt.toISOString(),
        },
      });

      // 5. Emit domain event
      await this.eventBus.emit(
        new SupportTicketCreatedEvent(
          ticket.id,
          tenantId,
          ticket.ticketNumber,
          ticket.subject,
          ticket.priority,
        ),
      );

      return {
        ...ticket,
        messages: [initialMessage],
      };
    });
  }

  /**
   * Lists tickets created by the tenant with pagination and filters.
   */
  async listTickets(
    tenantId: string,
    filters?: {
      status?: TicketStatus;
      category?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, filters?.page ?? 1);
    const limit = Math.min(50, Math.max(1, filters?.limit ?? 20));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.SupportTicketWhereInput = {
        tenantId,
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.category ? { category: filters.category as any } : {}),
      };

      const [total, items] = await Promise.all([
        tx.supportTicket.count({ where }),
        tx.supportTicket.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
          select: {
            id: true,
            tenantId: true,
            ticketNumber: true,
            creatorUserId: true,
            category: true,
            priority: true,
            status: true,
            subject: true,
            relatedModule: true,
            slaTargetFirstResponseAt: true,
            slaTargetResolutionAt: true,
            slaFirstResponseBreached: true,
            slaResolutionBreached: true,
            satisfactionRating: true,
            createdAt: true,
            updatedAt: true,
          },
        }),
      ]);

      return {
        items,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    });
  }

  /**
   * Retrieves ticket details for tenant user.
   * STRICT SECURITY GUARANTEE: Internal notes are completely filtered out (isInternalNote: false).
   */
  async getTicketDetails(tenantId: string, ticketId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const ticket = await tx.supportTicket.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: ticketId,
          },
        },
        include: {
          messages: {
            where: {
              isInternalNote: false, // NEVER expose internal notes to tenant
            },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!ticket) {
        throw new NotFoundException(`Support ticket '${ticketId}' not found for tenant`);
      }

      return ticket;
    });
  }

  /**
   * Tenant user posts a customer reply to the ticket.
   */
  async postMessage(
    tenantId: string,
    ticketId: string,
    dto: CreateTicketMessageDto,
    senderUserId: string,
  ) {
    // Validate attachments
    const sanitizedAttachments = this.attachmentService.validateAttachments(
      tenantId,
      ticketId,
      dto.attachments ?? [],
    );

    return this.tenantDb.run(tenantId, async (tx) => {
      const ticket = await tx.supportTicket.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: ticketId,
          },
        },
      });

      if (!ticket) {
        throw new NotFoundException(`Support ticket '${ticketId}' not found`);
      }

      if (ticket.status === TicketStatus.CLOSED) {
        throw new BadRequestException('Cannot reply to a closed ticket. Please open a new ticket.');
      }

      // 1. Create message (strictly isInternalNote = false for tenant users)
      const message = await tx.supportTicketMessage.create({
        data: {
          tenantId,
          ticketId,
          senderUserId,
          senderType: TicketSenderType.TENANT_USER,
          content: dto.content,
          isInternalNote: false,
          attachments: sanitizedAttachments as unknown as Prisma.InputJsonValue,
        },
      });

      // 2. If ticket was WAITING_ON_CUSTOMER or RESOLVED, move back to IN_PROGRESS
      let targetStatus = ticket.status;
      if (
        ticket.status === TicketStatus.WAITING_ON_CUSTOMER ||
        ticket.status === TicketStatus.RESOLVED
      ) {
        targetStatus = TicketStatus.IN_PROGRESS;
      }

      await tx.supportTicket.update({
        where: { id: ticket.id },
        data: {
          status: targetStatus,
          updatedAt: new Date(),
        },
      });

      // 3. Record audit
      await this.auditService.record(tx, {
        tenantId,
        userId: senderUserId,
        action: SUPPORT_AUDIT_ACTIONS.MESSAGE_POSTED,
        entityType: 'support_ticket_messages',
        entityId: message.id,
        newValues: {
          ticketId,
          ticketNumber: ticket.ticketNumber,
          senderType: TicketSenderType.TENANT_USER,
        },
      });

      // 4. Emit domain event
      await this.eventBus.emit(
        new SupportTicketMessagePostedEvent(
          message.id,
          ticketId,
          tenantId,
          false,
          senderUserId,
        ),
      );

      return message;
    });
  }

  /**
   * Tenant user submits satisfaction rating after resolution.
   */
  async rateSatisfaction(
    tenantId: string,
    ticketId: string,
    dto: SubmitSatisfactionRatingDto,
    userId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const ticket = await tx.supportTicket.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: ticketId,
          },
        },
      });

      if (!ticket) {
        throw new NotFoundException(`Support ticket '${ticketId}' not found`);
      }

      if (ticket.status !== TicketStatus.RESOLVED && ticket.status !== TicketStatus.CLOSED) {
        throw new BadRequestException(
          'Satisfaction rating can only be submitted after ticket resolution',
        );
      }

      if (ticket.satisfactionRating !== null) {
        throw new BadRequestException('A satisfaction rating has already been submitted for this ticket');
      }

      const updated = await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          satisfactionRating: dto.rating,
          satisfactionFeedback: dto.feedback ?? null,
          ratedAt: new Date(),
          updatedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: SUPPORT_AUDIT_ACTIONS.SATISFACTION_RATED,
        entityType: 'support_tickets',
        entityId: ticket.id,
        newValues: {
          rating: dto.rating,
          feedback: dto.feedback,
        },
      });

      return updated;
    });
  }
}

import crypto from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  TicketCategory,
  TicketPriority,
  TicketSenderType,
  TicketStatus,
} from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { SupportEventBusService } from '../events/support-event-bus.service.js';
import { SupportAttachmentService } from './support-attachment.service.js';
import { TokenService } from '../../auth/token.service.js';
import { SUPPORT_AUDIT_ACTIONS } from '../support-tickets.constants.js';
import {
  SupportImpersonationStartedEvent,
  SupportTicketMessagePostedEvent,
  SupportTicketStatusChangedEvent,
} from '../events/support.events.js';
import type {
  CreateTicketMessageDto,
} from '../dto/ticket-message.dto.js';
import type {
  TicketImpersonateDto,
} from '../dto/satisfaction-rating.dto.js';
import type { UpdateTicketDto } from '../dto/update-ticket.dto.js';
import type { SupportMetrics } from '../support-tickets.types.js';

@Injectable()
export class PlatformSupportService {
  private readonly logger = new Logger(PlatformSupportService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(SupportEventBusService)
    private readonly eventBus: SupportEventBusService,
    @Inject(SupportAttachmentService)
    private readonly attachmentService: SupportAttachmentService,
    @Inject(TokenService)
    private readonly tokenService: TokenService,
  ) {}

  /**
   * Platform support agents view ticket queues across all tenants with filters.
   */
  async listTicketQueue(filters?: {
    tenantId?: string;
    status?: TicketStatus;
    priority?: TicketPriority;
    category?: TicketCategory;
    assignedAgentId?: string;
    isBreached?: boolean;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, filters?.page ?? 1);
    const limit = Math.min(50, Math.max(1, filters?.limit ?? 20));
    const skip = (page - 1) * limit;

    return this.tenantDb.runPlatform(
      { reason: 'List cross-tenant support ticket queue', actorId: 'system' },
      async (tx) => {
        const where: Prisma.SupportTicketWhereInput = {
          ...(filters?.tenantId ? { tenantId: filters.tenantId } : {}),
          ...(filters?.status ? { status: filters.status } : {}),
          ...(filters?.priority ? { priority: filters.priority } : {}),
          ...(filters?.category ? { category: filters.category } : {}),
          ...(filters?.assignedAgentId ? { assignedAgentId: filters.assignedAgentId } : {}),
          ...(filters?.isBreached
            ? {
                OR: [
                  { slaFirstResponseBreached: true },
                  { slaResolutionBreached: true },
                ],
              }
            : {}),
        };

        const [total, items] = await Promise.all([
          tx.supportTicket.count({ where }),
          tx.supportTicket.findMany({
            where,
            orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
            skip,
            take: limit,
            include: {
              tenant: {
                select: { id: true, name: true, slug: true, type: true, plan: true },
              },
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
      },
    );
  }

  /**
   * Platform support agent views full ticket details INCLUDING internal notes.
   */
  async getTicketDetails(ticketId: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Platform agent inspect support ticket', actorId: 'support-agent' },
      async (tx) => {
        const ticket = await tx.supportTicket.findUnique({
          where: { id: ticketId },
          include: {
            tenant: {
              select: { id: true, name: true, slug: true, type: true, plan: true },
            },
            messages: {
              orderBy: { createdAt: 'asc' }, // Returns all messages including internal notes
            },
          },
        });

        if (!ticket) {
          throw new NotFoundException(`Support ticket '${ticketId}' not found`);
        }

        return ticket;
      },
    );
  }

  /**
   * Platform agent posts a response or an internal note to the ticket.
   */
  async postMessage(
    ticketId: string,
    dto: CreateTicketMessageDto,
    agentUserId: string,
  ) {
    return this.tenantDb.runPlatform(
      { reason: 'Platform agent post ticket message or internal note', actorId: agentUserId },
      async (tx) => {
        const ticket = await tx.supportTicket.findUnique({
          where: { id: ticketId },
        });

        if (!ticket) {
          throw new NotFoundException(`Support ticket '${ticketId}' not found`);
        }

        const isInternal = Boolean(dto.isInternalNote);

        const sanitizedAttachments = this.attachmentService.validateAttachments(
          ticket.tenantId,
          ticketId,
          dto.attachments ?? [],
        );

        // 1. Create message
        const message = await tx.supportTicketMessage.create({
          data: {
            tenantId: ticket.tenantId,
            ticketId: ticket.id,
            senderUserId: agentUserId,
            senderType: TicketSenderType.PLATFORM_AGENT,
            content: dto.content,
            isInternalNote: isInternal,
            attachments: sanitizedAttachments as unknown as Prisma.InputJsonValue,
          },
        });

        // 2. If customer-facing reply (not internal note), update ticket metadata
        const updates: Prisma.SupportTicketUpdateInput = {
          updatedAt: new Date(),
        };

        if (!isInternal) {
          if (ticket.firstRespondedAt === null) {
            updates.firstRespondedAt = new Date();
          }
          // Move from OPEN to IN_PROGRESS or WAITING_ON_CUSTOMER
          if (ticket.status === TicketStatus.OPEN) {
            updates.status = TicketStatus.IN_PROGRESS;
          }
        }

        await tx.supportTicket.update({
          where: { id: ticket.id },
          data: updates,
        });

        // 3. Record audit log
        const auditAction = isInternal
          ? SUPPORT_AUDIT_ACTIONS.INTERNAL_NOTE_POSTED
          : SUPPORT_AUDIT_ACTIONS.MESSAGE_POSTED;

        await this.auditService.record(tx, {
          tenantId: ticket.tenantId,
          userId: agentUserId,
          action: auditAction,
          entityType: 'support_ticket_messages',
          entityId: message.id,
          newValues: {
            ticketId: ticket.id,
            ticketNumber: ticket.ticketNumber,
            isInternalNote: isInternal,
          },
        });

        // 4. Emit domain event
        await this.eventBus.emit(
          new SupportTicketMessagePostedEvent(
            message.id,
            ticket.id,
            ticket.tenantId,
            isInternal,
            agentUserId,
          ),
        );

        return message;
      },
    );
  }

  /**
   * Platform agent updates ticket status, priority, or assigns agent.
   */
  async updateTicket(ticketId: string, dto: UpdateTicketDto, agentUserId: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Platform agent update support ticket', actorId: agentUserId },
      async (tx) => {
        const ticket = await tx.supportTicket.findUnique({
          where: { id: ticketId },
        });

        if (!ticket) {
          throw new NotFoundException(`Support ticket '${ticketId}' not found`);
        }

        const data: Prisma.SupportTicketUpdateInput = {
          updatedAt: new Date(),
        };

        if (dto.priority !== undefined) {
          data.priority = dto.priority;
        }

        if (dto.assignedAgentId !== undefined) {
          data.assignedAgentId = dto.assignedAgentId;
        }

        if (dto.status !== undefined && dto.status !== ticket.status) {
          data.status = dto.status;
          if (dto.status === TicketStatus.RESOLVED && ticket.resolvedAt === null) {
            data.resolvedAt = new Date();
          } else if (dto.status === TicketStatus.CLOSED && ticket.closedAt === null) {
            data.closedAt = new Date();
          }
        }

        const updated = await tx.supportTicket.update({
          where: { id: ticketId },
          data,
        });

        await this.auditService.record(tx, {
          tenantId: ticket.tenantId,
          userId: agentUserId,
          action: SUPPORT_AUDIT_ACTIONS.TICKET_UPDATED,
          entityType: 'support_tickets',
          entityId: ticket.id,
          newValues: {
            oldStatus: ticket.status,
            newStatus: updated.status,
            assignedAgentId: updated.assignedAgentId,
            priority: updated.priority,
          },
        });

        if (dto.status && dto.status !== ticket.status) {
          await this.eventBus.emit(
            new SupportTicketStatusChangedEvent(
              ticket.id,
              ticket.tenantId,
              ticket.status,
              updated.status,
              agentUserId,
            ),
          );
        }

        return updated;
      },
    );
  }

  /**
   * Platform support agent initiates a time-limited, reason-required, read-only
   * impersonation session linked to the support ticket.
   * STRICT SECURITY GUARANTEES:
   * 1. Requires specific ticketId.
   * 2. Mandatory reason >= 10 chars referencing ticket context.
   * 3. Max duration: 15-30 minutes.
   * 4. Enforces isReadOnly: true.
   * 5. Audited in both platform audit and tenant's immutable hash-chain audit log.
   */
  async startTicketImpersonation(
    ticketId: string,
    dto: TicketImpersonateDto,
    agentUserId: string,
    ipAddress = '127.0.0.1',
  ) {
    if (!dto.reason || dto.reason.trim().length < 10) {
      throw new BadRequestException('A specific reason of at least 10 characters linking to ticket is required');
    }
    const durationMinutes = Math.min(Math.max(1, dto.durationMinutes ?? 15), 30);
    const durationSeconds = durationMinutes * 60;
    const expiresAt = new Date(Date.now() + durationSeconds * 1000);

    return this.tenantDb.runPlatform(
      { reason: `Support agent ticket-linked impersonation: ${dto.reason}`, actorId: agentUserId },
      async (tx) => {
        // 1. Find ticket and tenant
        const ticket = await tx.supportTicket.findUnique({
          where: { id: ticketId },
          include: { tenant: true },
        });

        if (!ticket) {
          throw new NotFoundException(`Support ticket '${ticketId}' not found`);
        }

        if (ticket.status === TicketStatus.RESOLVED || ticket.status === TicketStatus.CLOSED) {
          throw new BadRequestException(
            `Cannot initiate support impersonation for a ticket with status '${ticket.status}'. Impersonation is strictly limited to active tickets (OPEN, IN_PROGRESS, WAITING_ON_CUSTOMER).`,
          );
        }

        if (ticket.tenant.status !== 'ACTIVE') {
          throw new ForbiddenException(
            `Cannot impersonate in tenant with status '${ticket.tenant.status}'`,
          );
        }

        // 2. Target user: either ticket creator or primary admin/principal
        let targetUser = await tx.user.findFirst({
          where: {
            tenantId: ticket.tenantId,
            id: ticket.creatorUserId,
            deletedAt: null,
          },
          include: {
            userRoles: { include: { role: true } },
          },
        });

        if (!targetUser) {
          // Fall back to tenant admin
          targetUser = await tx.user.findFirst({
            where: {
              tenantId: ticket.tenantId,
              deletedAt: null,
              userRoles: {
                some: { role: { name: { in: ['ADMIN', 'PRINCIPAL'] } } },
              },
            },
            include: {
              userRoles: { include: { role: true } },
            },
          });
        }

        if (!targetUser) {
          throw new NotFoundException('No active target user found in tenant for support impersonation');
        }

        const userRole = targetUser.userRoles[0]?.role?.name ?? 'ADMIN';

        // 3. Create ticket-linked impersonation session record
        const session = await tx.impersonationSession.create({
          data: {
            superAdminId: agentUserId,
            tenantId: ticket.tenantId,
            targetUserId: targetUser.id,
            reason: `[Ticket ${ticket.ticketNumber}] ${dto.reason}`,
            isReadOnly: true,
            expiresAt,
            ticketId: ticket.id,
          },
        });

        // 4. Generate read-only impersonation JWT token
        const accessToken = this.tokenService.generateAccessToken(
          {
            userId: targetUser.id,
            tenantId: ticket.tenantId,
            userType: userRole,
            sessionId: `support-impersonation-${session.id}`,
            mfaVerified: true,
            isImpersonating: true,
            impersonatedBy: agentUserId,
            impersonationReason: `[Ticket ${ticket.ticketNumber}] ${dto.reason}`,
            impersonationSessionId: session.id,
            isReadOnly: true,
          },
          durationSeconds,
        );

        // 5. Record in tenant's immutable hash-chain audit log
        await this.auditService.record(tx, {
          tenantId: ticket.tenantId,
          userId: targetUser.id,
          actorRole: 'PLATFORM_SUPPORT_AGENT',
          action: SUPPORT_AUDIT_ACTIONS.IMPERSONATION_STARTED,
          entityType: 'impersonation_sessions',
          entityId: session.id,
          newValues: {
            impersonationSessionId: session.id,
            impersonatedBy: agentUserId,
            ticketId: ticket.id,
            ticketNumber: ticket.ticketNumber,
            reason: dto.reason,
            durationMinutes,
            isReadOnly: true,
            ipAddress,
          },
        });

        // 6. Emit event
        await this.eventBus.emit(
          new SupportImpersonationStartedEvent(
            session.id,
            ticket.id,
            ticket.tenantId,
            agentUserId,
            targetUser.id,
            dto.reason,
          ),
        );

        return {
          sessionId: session.id,
          ticketId: ticket.id,
          ticketNumber: ticket.ticketNumber,
          accessToken,
          expiresAt,
          durationMinutes,
          isReadOnly: true,
        };
      },
    );
  }

  /**
   * Retrieves high-level support metrics for Super Admin.
   */
  async getSupportMetrics(): Promise<SupportMetrics> {
    return this.tenantDb.runPlatform(
      { reason: 'Compute platform support metrics', actorId: 'system' },
      async (tx) => {
        const [
          totalTickets,
          openTickets,
          inProgressTickets,
          waitingOnCustomerTickets,
          resolvedTickets,
          closedTickets,
          firstResponseBreaches,
          resolutionBreaches,
          ratingAggregates,
          categoryGroups,
          priorityGroups,
        ] = await Promise.all([
          tx.supportTicket.count(),
          tx.supportTicket.count({ where: { status: TicketStatus.OPEN } }),
          tx.supportTicket.count({ where: { status: TicketStatus.IN_PROGRESS } }),
          tx.supportTicket.count({ where: { status: TicketStatus.WAITING_ON_CUSTOMER } }),
          tx.supportTicket.count({ where: { status: TicketStatus.RESOLVED } }),
          tx.supportTicket.count({ where: { status: TicketStatus.CLOSED } }),
          tx.supportTicket.count({ where: { slaFirstResponseBreached: true } }),
          tx.supportTicket.count({ where: { slaResolutionBreached: true } }),
          tx.supportTicket.aggregate({
            _avg: { satisfactionRating: true },
            _count: { satisfactionRating: true },
            where: { satisfactionRating: { not: null } },
          }),
          tx.supportTicket.groupBy({
            by: ['category'],
            _count: { id: true },
          }),
          tx.supportTicket.groupBy({
            by: ['priority'],
            _count: { id: true },
          }),
        ]);

        const categoryDistribution: Record<string, number> = {};
        for (const g of categoryGroups) {
          categoryDistribution[g.category] = g._count.id;
        }

        const priorityDistribution: Record<string, number> = {};
        for (const g of priorityGroups) {
          priorityDistribution[g.priority] = g._count.id;
        }

        return {
          totalTickets,
          openTickets,
          inProgressTickets,
          waitingOnCustomerTickets,
          resolvedTickets,
          closedTickets,
          firstResponseBreaches,
          resolutionBreaches,
          averageSatisfactionRating: ratingAggregates._avg.satisfactionRating
            ? Math.round(ratingAggregates._avg.satisfactionRating * 10) / 10
            : null,
          totalRatingsCount: ratingAggregates._count.satisfactionRating,
          categoryDistribution,
          priorityDistribution,
        };
      },
    );
  }
}

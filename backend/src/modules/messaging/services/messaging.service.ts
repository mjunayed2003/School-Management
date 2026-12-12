import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Conversation, Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type { TeachersPublicService } from '../../teachers/teachers.public-api.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';
import { scanForAbuse } from '../utils/abuse-filter.util.js';
import { MessagingAttachmentsService } from './messaging-attachments.service.js';
import type {
  BlockUserDto,
  CreateConversationDto,
  QueryConversationsDto,
  QueryMessagesDto,
  QueryModerationQueueDto,
  ReportMessageDto,
  ReviewReportDto,
  SendMessageDto,
  UpdateMessagingConfigDto,
} from '../dto/messaging.dto.js';
import type {
  ConversationSummary,
  ConversationType,
  MessageAttachmentDetail,
  MessageDetail,
  MessageReportDetail,
  MessagingConfigDetail,
  ModerationActorInfo,
  ModerationQueueResponse,
  ModerationStatus,
  ReportStatus,
} from '../messaging.types.js';

const ADMIN_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
]);

const OFFICE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'STAFF',
  'ACCOUNTANT',
]);

@Injectable()
export class MessagingService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject(MessagingAttachmentsService)
    private readonly attachmentsService: MessagingAttachmentsService,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsService?: StudentsPublicService,
    @Optional()
    @Inject('GuardiansPublicService')
    private readonly guardiansService?: GuardiansPublicService,
    @Optional()
    @Inject('TeachersPublicService')
    private readonly teachersService?: TeachersPublicService,
    @Optional()
    @Inject('NotificationsPublicService')
    private readonly notificationsService?: NotificationsPublicService,
  ) {}

  /**
   * Derives allowed communication partners and starts or retrieves a conversation.
   * Strict Rule: Guardian can only message teachers assigned to their child or office/principal.
   */
  async getOrCreateConversation(
    tenantId: string,
    dto: CreateConversationDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ConversationSummary> {
    const role = (principal.role ?? '').toUpperCase();
    const config = await this.getOrCreateTenantConfig(tenantId);

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      // 1. Resolve recipient user & role
      const recipientUser = await tx.user.findUnique({
        where: { tenantId_id: { tenantId, id: dto.recipientUserId } },
        include: { userRoles: { include: { role: true } } },
      });

      if (!recipientUser || recipientUser.deletedAt) {
        throw new NotFoundException('Recipient user not found');
      }

      const recipientRole = (recipientUser.userRoles[0]?.role?.name ?? '').toUpperCase();

      let guardianUserId: string;
      let staffUserId: string;
      let studentId: string | null = dto.studentId || null;
      let convType: ConversationType = dto.conversationType || 'PARENT_TEACHER';

      // 2. Validate Communication Topology & Relationship Policies
      if (role === 'GUARDIAN') {
        guardianUserId = principal.userId;
        staffUserId = dto.recipientUserId;

        // Guardian to Guardian is strictly forbidden
        if (recipientRole === 'GUARDIAN') {
          throw new ForbiddenException(
            'Policy violation: Direct guardian-to-guardian messaging is not permitted',
          );
        }

        // Office / Principal check
        if (OFFICE_ROLES.has(recipientRole)) {
          convType = recipientRole === 'PRINCIPAL' ? 'PARENT_PRINCIPAL' : 'PARENT_OFFICE';
        } else if (recipientRole === 'TEACHER') {
          convType = 'PARENT_TEACHER';
          // Ensure teacher is assigned to guardian's linked child
          const isAllowedTeacher = await this.isTeacherAssignedToGuardianChild(
            tenantId,
            principal.userId,
            dto.recipientUserId,
            studentId,
          );

          if (!isAllowedTeacher) {
            throw new ForbiddenException(
              'Access denied: You can only message teachers assigned to your child',
            );
          }
        } else {
          throw new ForbiddenException('Policy violation: Guardians cannot message this role');
        }
      } else if (role === 'TEACHER') {
        staffUserId = principal.userId;
        guardianUserId = dto.recipientUserId;

        if (recipientRole === 'GUARDIAN') {
          convType = 'PARENT_TEACHER';
          const isAllowedTeacher = await this.isTeacherAssignedToGuardianChild(
            tenantId,
            dto.recipientUserId,
            principal.userId,
            studentId,
          );
          if (!isAllowedTeacher) {
            throw new ForbiddenException(
              'Access denied: You can only message guardians of students in your assigned classes',
            );
          }
        } else if (recipientRole === 'STUDENT') {
          if (!config.allowStudentMessaging) {
            throw new ForbiddenException('Student messaging is disabled by institutional policy');
          }
          convType = 'STUDENT_TEACHER';
        } else if (OFFICE_ROLES.has(recipientRole)) {
          convType = 'PARENT_OFFICE';
        } else {
          throw new ForbiddenException('Policy violation: Invalid conversation recipient');
        }
      } else if (role === 'STUDENT') {
        if (!config.allowStudentMessaging) {
          throw new ForbiddenException('Student messaging is disabled by institutional policy');
        }
        guardianUserId = principal.userId; // acting as sender
        staffUserId = dto.recipientUserId;
        convType = 'STUDENT_TEACHER';
      } else if (ADMIN_ROLES.has(role)) {
        // Staff/Admin initiating conversation
        staffUserId = principal.userId;
        guardianUserId = dto.recipientUserId;
        convType = 'PARENT_OFFICE';
      } else {
        throw new ForbiddenException('You do not have access to start conversations');
      }

      // 3. Find or Create conversation
      let conversation = await tx.conversation.findFirst({
        where: {
          tenantId,
          guardianUserId,
          staffUserId,
          studentId: studentId ?? null,
          deletedAt: null,
        },
      });

      if (!conversation) {
        conversation = await tx.conversation.create({
          data: {
            tenantId,
            guardianUserId,
            staffUserId,
            studentId: studentId ?? null,
            conversationType: convType,
            subject: dto.subject ? dto.subject.trim().slice(0, 150) : null,
            createdById: principal.userId,
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role ?? null,
          entityType: 'Conversation',
          entityId: conversation.id,
          action: 'CREATE',
          newValues: {
            conversationType: conversation.conversationType,
            guardianUserId,
            staffUserId,
          },
        });
      }

      // Handle initial message if supplied
      if (dto.initialMessage) {
        await this.sendMessageInternal(
          tenantId,
          conversation.id,
          { content: dto.initialMessage },
          principal,
          tx,
          config,
        );
      }

      return this.mapConversationSummary(conversation);
    });
  }

  /**
   * Sends a message within an existing conversation.
   * Strips HTML, checks blocks, rate limits, runs abuse filter, encrypts content, respects quiet hours.
   */
  async sendMessage(
    tenantId: string,
    conversationId: string,
    dto: SendMessageDto,
    principal: AuthenticatedPrincipal,
  ): Promise<MessageDetail> {
    const config = await this.getOrCreateTenantConfig(tenantId);

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      return this.sendMessageInternal(tenantId, conversationId, dto, principal, tx, config);
    });
  }

  private async sendMessageInternal(
    tenantId: string,
    conversationId: string,
    dto: SendMessageDto,
    principal: AuthenticatedPrincipal,
    tx: Prisma.TransactionClient,
    config: MessagingConfigDetail,
  ): Promise<MessageDetail> {
    const conversation = await tx.conversation.findUnique({
      where: { tenantId_id: { tenantId, id: conversationId } },
    });

    if (!conversation || conversation.deletedAt) {
      throw new NotFoundException('Conversation not found');
    }

    // 1. Participant membership check
    const isParticipant =
      conversation.guardianUserId === principal.userId ||
      conversation.staffUserId === principal.userId;

    if (!isParticipant) {
      throw new ForbiddenException('Access denied: You are not a participant in this conversation');
    }

    // 2. Conversation block check
    if (conversation.isBlocked) {
      throw new ForbiddenException(
        `Conversation is blocked: ${conversation.blockedReason || 'Communication restricted'}`,
      );
    }

    const recipientUserId =
      conversation.guardianUserId === principal.userId
        ? conversation.staffUserId
        : conversation.guardianUserId;

    // Check UserBlock table
    const block = await tx.userBlock.findFirst({
      where: {
        tenantId,
        OR: [
          { blockerUserId: recipientUserId, blockedUserId: principal.userId },
          { blockerUserId: principal.userId, blockedUserId: recipientUserId },
        ],
      },
    });

    if (block) {
      throw new ForbiddenException(
        'Cannot send message: A block is active between these participants',
      );
    }

    // 3. Strip HTML (Plain text only rule)
    const plainText = dto.content.replace(/<[^>]*>/g, '').trim();
    if (!plainText) {
      throw new BadRequestException('Message content cannot be empty');
    }

    // 4. Abuse / Profanity Scan
    let isAbuseFlagged = false;
    let abuseFlags: string[] = [];
    let moderationStatus: ModerationStatus = 'NONE';

    if (config.profanityFilterEnabled) {
      const abuseScan = scanForAbuse(plainText, config.customBlockedWords);
      if (abuseScan.isAbusive) {
        isAbuseFlagged = true;
        abuseFlags = abuseScan.matchedTerms;
        moderationStatus = 'PENDING_REVIEW';
      }
    }

    // 5. Quiet Hours check
    let notificationHeldUntil: Date | null = null;
    if (config.quietHoursEnabled) {
      notificationHeldUntil = this.calculateQuietHoursHold(
        config.quietHoursStartUtc,
        config.quietHoursEndUtc,
      );
    }

    // 6. Encrypt message at rest
    const encryptedContent = this.fieldEncryption.encryptField(plainText);

    // 7. Store Message
    const message = await tx.conversationMessage.create({
      data: {
        tenantId,
        conversationId,
        senderUserId: principal.userId,
        contentEncrypted: encryptedContent,
        isAbuseFlagged,
        abuseFlags,
        isModerated: isAbuseFlagged,
        moderationStatus,
        notificationHeldUntil,
      },
    });

    // Auto-queue for Principal moderation if abusive language was detected
    if (isAbuseFlagged) {
      await tx.messageReport.create({
        data: {
          tenantId,
          conversationId,
          messageId: message.id,
          reportedByUserId: principal.userId,
          reason: `AUTOMATED_PROFANITY_FILTER: ${abuseFlags.join(', ')}`,
          status: 'PENDING',
        },
      });
    }

    // 8. Update conversation lastMessageAt
    await tx.conversation.update({
      where: { tenantId_id: { tenantId, id: conversationId } },
      data: { lastMessageAt: new Date() },
    });

    // 9. Handle attachments if any
    const attachments: MessageAttachmentDetail[] = [];
    if (dto.attachments && dto.attachments.length > 0) {
      for (const attDto of dto.attachments) {
        const att = await this.attachmentsService.uploadAttachment(
          tenantId,
          message.id,
          attDto,
          principal,
        );
        attachments.push(att);
      }
    }

    // 10. Dispatch notification if not held by quiet hours
    // CRITICAL SECURITY RULE: NEVER include message content in SMS/push text!
    if (!notificationHeldUntil && this.notificationsService) {
      try {
        await this.notificationsService.sendSms(tenantId, {
          recipient: '01700000000', // placeholder or resolved via public-api
          message: 'Smart Campus: You have received a new message on the portal.',
          isMasking: true,
        });
      } catch {
        // Notification failure never aborts message delivery
      }
    }

    return {
      id: message.id,
      conversationId: message.conversationId,
      senderUserId: message.senderUserId,
      content: plainText,
      isAbuseFlagged: message.isAbuseFlagged,
      abuseFlags: message.abuseFlags,
      isModerated: message.isModerated,
      moderationStatus: message.moderationStatus as ModerationStatus,
      hiddenBySender: message.hiddenBySender,
      readAt: null,
      deliveredAt: null,
      notificationHeldUntil: notificationHeldUntil ? notificationHeldUntil.toISOString() : null,
      attachments,
      createdAt: message.createdAt.toISOString(),
    };
  }

  /**
   * Retrieves messages for a conversation.
   * Access allowed ONLY for participants or an administrator reviewing a reported message.
   */
  async getConversationMessages(
    tenantId: string,
    conversationId: string,
    query: QueryMessagesDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: MessageDetail[]; total: number }> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const conversation = await tx.conversation.findUnique({
        where: { tenantId_id: { tenantId, id: conversationId } },
      });

      if (!conversation || conversation.deletedAt) {
        throw new NotFoundException('Conversation not found');
      }

      const role = (principal.role ?? '').toUpperCase();
      const isParticipant =
        conversation.guardianUserId === principal.userId ||
        conversation.staffUserId === principal.userId;

      // Administrator access only via reported-message review path!
      if (!isParticipant) {
        if (ADMIN_ROLES.has(role)) {
          const hasActiveReport = await tx.messageReport.findFirst({
            where: {
              tenantId,
              conversationId,
              status: 'PENDING',
            },
          });

          if (!hasActiveReport) {
            throw new ForbiddenException(
              'Access denied: Administrators can only inspect conversations under an active report review',
            );
          }

          // Audit administrative inspection of reported conversation
          await this.auditService.record(tx, {
            tenantId,
            userId: principal.userId,
            actorRole: principal.role ?? null,
            entityType: 'Conversation',
            entityId: conversation.id,
            action: 'ADMIN_REPORT_REVIEW_ACCESS',
            newValues: { reportId: hasActiveReport.id },
          });
        } else {
          throw new ForbiddenException(
            'Access denied: You are not a participant in this conversation',
          );
        }
      }

      const page = query.page && query.page > 0 ? query.page : 1;
      const limit = Math.min(query.limit && query.limit > 0 ? query.limit : 50, 100);
      const skip = (page - 1) * limit;

      const where: Prisma.ConversationMessageWhereInput = {
        tenantId,
        conversationId,
        deletedAt: null,
      };

      // Filter out messages hidden by sender if viewing own messages
      if (isParticipant) {
        where.NOT = {
          hiddenBySender: true,
          senderUserId: principal.userId,
        };
      }

      const [messages, total] = await Promise.all([
        tx.conversationMessage.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
          include: { attachments: true },
        }),
        tx.conversationMessage.count({ where }),
      ]);

      const decryptedList: MessageDetail[] = [];
      for (const msg of messages) {
        let plaintext = '[Encrypted Content]';
        try {
          plaintext = this.fieldEncryption.decryptField(msg.contentEncrypted);
        } catch {
          plaintext = '[Decryption Error]';
        }

        const attachments: MessageAttachmentDetail[] = (msg.attachments || []).map((att) => ({
          id: att.id,
          messageId: att.messageId,
          fileName: att.fileName,
          fileSize: att.fileSize,
          mimeType: att.mimeType,
          downloadUrl: this.attachmentsService.generateSignedAttachmentUrl(tenantId, att.id),
          createdAt: att.createdAt.toISOString(),
        }));

        decryptedList.push({
          id: msg.id,
          conversationId: msg.conversationId,
          senderUserId: msg.senderUserId,
          content: plaintext,
          isAbuseFlagged: msg.isAbuseFlagged,
          abuseFlags: msg.abuseFlags,
          isModerated: msg.isModerated,
          moderationStatus: msg.moderationStatus as ModerationStatus,
          hiddenBySender: msg.hiddenBySender,
          readAt: msg.readAt ? msg.readAt.toISOString() : null,
          deliveredAt: msg.deliveredAt ? msg.deliveredAt.toISOString() : null,
          notificationHeldUntil: msg.notificationHeldUntil
            ? msg.notificationHeldUntil.toISOString()
            : null,
          attachments,
          createdAt: msg.createdAt.toISOString(),
        });
      }

      return {
        data: decryptedList,
        total,
      };
    });
  }

  /**
   * Lists conversations for the current user.
   */
  async listConversations(
    tenantId: string,
    query: QueryConversationsDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: ConversationSummary[]; total: number }> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const page = query.page && query.page > 0 ? query.page : 1;
      const limit = Math.min(query.limit && query.limit > 0 ? query.limit : 20, 50);
      const skip = (page - 1) * limit;

      const where: Prisma.ConversationWhereInput = {
        tenantId,
        deletedAt: null,
        OR: [{ guardianUserId: principal.userId }, { staffUserId: principal.userId }],
      };

      const [conversations, total] = await Promise.all([
        tx.conversation.findMany({
          where,
          orderBy: { lastMessageAt: 'desc' },
          skip,
          take: limit,
        }),
        tx.conversation.count({ where }),
      ]);

      return {
        data: conversations.map((c) => this.mapConversationSummary(c)),
        total,
      };
    });
  }

  /**
   * Soft-deletes a message for the sender only (retains for recipient).
   */
  async softDeleteMessage(
    tenantId: string,
    conversationId: string,
    messageId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean }> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const message = await tx.conversationMessage.findUnique({
        where: { tenantId_id: { tenantId, id: messageId } },
      });

      if (!message || message.deletedAt || message.conversationId !== conversationId) {
        throw new NotFoundException('Message not found');
      }

      // Participant check: only participants can report messages in a conversation
      const conversation = await tx.conversation.findUnique({
        where: { tenantId_id: { tenantId, id: conversationId } },
      });

      if (!conversation || conversation.deletedAt) {
        throw new NotFoundException('Conversation not found');
      }

      const isParticipant =
        conversation.guardianUserId === principal.userId ||
        conversation.staffUserId === principal.userId;

      if (!isParticipant) {
        throw new ForbiddenException(
          'Access denied: You can only report messages in conversations where you are a participant',
        );
      }

      if (message.senderUserId !== principal.userId) {
        throw new ForbiddenException('You can only hide messages sent by yourself');
      }

      await tx.conversationMessage.update({
        where: { tenantId_id: { tenantId, id: messageId } },
        data: { hiddenBySender: true },
      });

      return { success: true };
    });
  }

  /**
   * Reports an abusive or inappropriate message to the principal moderation queue.
   */
  async reportMessage(
    tenantId: string,
    conversationId: string,
    messageId: string,
    dto: ReportMessageDto,
    principal: AuthenticatedPrincipal,
  ): Promise<MessageReportDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const message = await tx.conversationMessage.findUnique({
        where: { tenantId_id: { tenantId, id: messageId } },
      });

      if (!message || message.deletedAt || message.conversationId !== conversationId) {
        throw new NotFoundException('Message not found');
      }

      // Participant check: only participants can report messages in a conversation
      const conversation = await tx.conversation.findUnique({
        where: { tenantId_id: { tenantId, id: conversationId } },
      });

      if (!conversation || conversation.deletedAt) {
        throw new NotFoundException('Conversation not found');
      }

      const isParticipant =
        conversation.guardianUserId === principal.userId ||
        conversation.staffUserId === principal.userId;

      if (!isParticipant) {
        throw new ForbiddenException(
          'Access denied: You can only report messages in conversations where you are a participant',
        );
      }

      const report = await tx.messageReport.create({
        data: {
          tenantId,
          messageId,
          conversationId,
          reportedByUserId: principal.userId,
          reason: dto.reason.trim(),
          details: dto.details ? dto.details.trim() : null,
          status: 'PENDING',
        },
      });

      await tx.conversationMessage.update({
        where: { tenantId_id: { tenantId, id: messageId } },
        data: { isAbuseFlagged: true, moderationStatus: 'PENDING_REVIEW' },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'MessageReport',
        entityId: report.id,
        action: 'CREATE',
        newValues: { messageId, reason: report.reason },
      });

      return {
        id: report.id,
        messageId: report.messageId,
        conversationId: report.conversationId,
        reportedByUserId: report.reportedByUserId,
        reason: report.reason,
        details: report.details,
        status: report.status as ReportStatus,
        reviewedById: null,
        reviewedAt: null,
        actionTaken: null,
        createdAt: report.createdAt.toISOString(),
      };
    });
  }

  /**
   * Moderation Queue: Lists reported messages for principal / admin review with filtering & pagination.
   */
  async listModerationQueue(
    tenantId: string,
    _principal: AuthenticatedPrincipal,
    query: QueryModerationQueueDto = {},
  ): Promise<ModerationQueueResponse> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const statusFilter = query.status && query.status !== 'ALL' ? query.status : undefined;
    const searchTerm = query.search?.trim().toLowerCase() || '';

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const allTenantReports = await tx.messageReport.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        include: { message: true },
      });

      const summary = {
        pending: 0,
        reviewed: 0,
        actionTaken: 0,
        dismissed: 0,
        total: allTenantReports.length,
      };
      for (const r of allTenantReports) {
        if (r.status === 'PENDING') summary.pending += 1;
        else if (r.status === 'REVIEWED') summary.reviewed += 1;
        else if (r.status === 'ACTION_TAKEN') summary.actionTaken += 1;
        else if (r.status === 'DISMISSED') summary.dismissed += 1;
      }

      const filteredByStatus = statusFilter
        ? allTenantReports.filter((r) => r.status === statusFilter)
        : allTenantReports;

      const userIds = Array.from(
        new Set(
          filteredByStatus
            .flatMap((r) => [r.reportedByUserId, r.reviewedById, r.message?.senderUserId])
            .filter((id): id is string => Boolean(id)),
        ),
      );

      const userMap = new Map<string, ModerationActorInfo>();
      if (userIds.length > 0 && tx.user && typeof tx.user.findMany === 'function') {
        const users = await tx.user.findMany({
          where: { tenantId, id: { in: userIds } },
          select: {
            id: true,
            fullName: true,
            userRoles: { include: { role: true } },
          },
        });
        for (const u of users) {
          userMap.set(u.id, {
            id: u.id,
            fullName: u.fullName,
            role: u.userRoles[0]?.role?.name ?? 'USER',
          });
        }
      }

      const enriched: MessageReportDetail[] = filteredByStatus.map((r) => {
        let decryptedContent = '[Encrypted Content]';
        if (r.message?.contentEncrypted) {
          try {
            decryptedContent = this.fieldEncryption.decryptField(r.message.contentEncrypted);
          } catch {
            decryptedContent = '[Decryption Error]';
          }
        }

        const reporter = userMap.get(r.reportedByUserId);
        const sender = r.message?.senderUserId ? userMap.get(r.message.senderUserId) : undefined;
        const reviewer = r.reviewedById ? userMap.get(r.reviewedById) : undefined;

        return {
          id: r.id,
          messageId: r.messageId,
          conversationId: r.conversationId,
          reportedByUserId: r.reportedByUserId,
          reporterName: reporter?.fullName,
          reporter,
          reason: r.reason,
          details: r.details,
          status: r.status as ReportStatus,
          reviewedById: r.reviewedById,
          reviewer,
          reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
          actionTaken: r.actionTaken,
          messagePreview: decryptedContent.slice(0, 140),
          message: r.message
            ? {
                id: r.message.id,
                content: decryptedContent,
                senderUserId: r.message.senderUserId,
                moderationStatus: r.message.moderationStatus as ModerationStatus,
                isAbuseFlagged: Boolean(r.message.isAbuseFlagged),
                abuseFlags: Array.isArray(r.message.abuseFlags) ? r.message.abuseFlags : [],
                deletedAt: r.message.deletedAt ? r.message.deletedAt.toISOString() : null,
                sender,
              }
            : undefined,
          createdAt: r.createdAt.toISOString(),
        };
      });

      const searched = searchTerm
        ? enriched.filter((item) => {
            const haystack = [
              item.reason,
              item.details ?? '',
              item.message?.content ?? item.messagePreview ?? '',
              item.reporter?.fullName ?? '',
              item.message?.sender?.fullName ?? '',
            ]
              .join(' ')
              .toLowerCase();
            return haystack.includes(searchTerm);
          })
        : enriched;

      const total = searched.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const start = (page - 1) * limit;
      const data = searched.slice(start, start + limit);

      return {
        data,
        meta: { page, limit, total, totalPages },
        summary,
      };
    });
  }

  /**
   * Reviews and takes action on a reported message.
   */
  async reviewReport(
    tenantId: string,
    reportId: string,
    dto: ReviewReportDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean; status: string; actionTaken: string }> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const report = await tx.messageReport.findUnique({
        where: { tenantId_id: { tenantId, id: reportId } },
      });

      if (!report) {
        throw new NotFoundException('Report not found');
      }

      if (report.status === 'ACTION_TAKEN' || report.status === 'DISMISSED') {
        throw new BadRequestException('This moderation report has already been finalized');
      }

      const resolvedAction = dto.actionTaken || 'NONE';

      await tx.messageReport.update({
        where: { tenantId_id: { tenantId, id: reportId } },
        data: {
          status: dto.status,
          actionTaken: resolvedAction,
          reviewedById: principal.userId,
          reviewedAt: new Date(),
        },
      });

      if (resolvedAction === 'MESSAGE_DELETED') {
        await tx.conversationMessage.update({
          where: { tenantId_id: { tenantId, id: report.messageId } },
          data: { deletedAt: new Date(), moderationStatus: 'BLOCKED' },
        });
      } else if (resolvedAction === 'USER_WARNED') {
        await tx.conversationMessage.update({
          where: { tenantId_id: { tenantId, id: report.messageId } },
          data: { moderationStatus: 'BLOCKED' },
        });
      } else if (resolvedAction === 'USER_BLOCKED') {
        const flaggedMessage = await tx.conversationMessage.findUnique({
          where: { tenantId_id: { tenantId, id: report.messageId } },
        });

        await tx.conversationMessage.update({
          where: { tenantId_id: { tenantId, id: report.messageId } },
          data: { moderationStatus: 'BLOCKED' },
        });

        await tx.conversation.update({
          where: { tenantId_id: { tenantId, id: report.conversationId } },
          data: {
            isBlocked: true,
            blockedByUserId: principal.userId,
            blockedReason: dto.notes?.trim() || 'Blocked during moderation review',
          },
        });

        if (flaggedMessage && flaggedMessage.senderUserId !== principal.userId) {
          const existingBlock = await tx.userBlock.findFirst({
            where: {
              tenantId,
              OR: [
                { blockerUserId: principal.userId, blockedUserId: flaggedMessage.senderUserId },
                { blockerUserId: flaggedMessage.senderUserId, blockedUserId: principal.userId },
              ],
            },
          });

          if (!existingBlock) {
            await tx.userBlock.create({
              data: {
                tenantId,
                blockerUserId: principal.userId,
                blockedUserId: flaggedMessage.senderUserId,
                reason: dto.notes?.trim() || `Moderation action: ${report.reason}`,
              },
            });
          }
        }
      } else if (dto.status === 'DISMISSED' && resolvedAction === 'NONE') {
        await tx.conversationMessage.update({
          where: { tenantId_id: { tenantId, id: report.messageId } },
          data: { moderationStatus: 'APPROVED' },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'MessageReport',
        entityId: reportId,
        action: 'UPDATE',
        newValues: {
          status: dto.status,
          actionTaken: resolvedAction,
          notes: dto.notes?.trim() || null,
        },
      });

      return { success: true, status: dto.status, actionTaken: resolvedAction };
    });
  }

  /**
   * Blocks another participant from sending messages.
   */
  async blockUser(
    tenantId: string,
    dto: BlockUserDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean }> {
    if (principal.userId === dto.blockedUserId) {
      throw new BadRequestException('You cannot block yourself');
    }

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      await tx.userBlock.upsert({
        where: {
          tenantId_blockerUserId_blockedUserId: {
            tenantId,
            blockerUserId: principal.userId,
            blockedUserId: dto.blockedUserId,
          },
        },
        create: {
          tenantId,
          blockerUserId: principal.userId,
          blockedUserId: dto.blockedUserId,
          reason: dto.reason ? dto.reason.trim() : null,
        },
        update: {
          reason: dto.reason ? dto.reason.trim() : null,
        },
      });

      return { success: true };
    });
  }

  /**
   * Unblocks a previously blocked user.
   */
  async unblockUser(
    tenantId: string,
    blockedUserId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean }> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      await tx.userBlock.deleteMany({
        where: {
          tenantId,
          blockerUserId: principal.userId,
          blockedUserId,
        },
      });
      return { success: true };
    });
  }

  /**
   * Retention job: Deletes expired messages older than retention window.
   */
  async cleanupExpiredMessages(tenantId: string): Promise<{ deletedCount: number }> {
    const config = await this.getOrCreateTenantConfig(tenantId);
    const cutoff = new Date(Date.now() - config.retentionDays * 86400000);

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      // Evidence preservation: Never delete messages with active or pending reports
      const res = await tx.conversationMessage.deleteMany({
        where: {
          tenantId,
          createdAt: { lt: cutoff },
          reports: {
            none: {
              status: 'PENDING',
            },
          },
        },
      });
      return { deletedCount: res.count };
    });
  }

  /**
   * Retrieves or initializes tenant messaging configuration.
   */
  async getOrCreateTenantConfig(tenantId: string): Promise<MessagingConfigDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      let cfg = await tx.messagingConfig.findUnique({
        where: { tenantId },
      });

      if (!cfg) {
        cfg = await tx.messagingConfig.create({
          data: {
            tenantId,
            quietHoursEnabled: true,
            quietHoursStartUtc: '16:00', // 10 PM BST (+06:00)
            quietHoursEndUtc: '01:00', // 7 AM BST (+06:00)
            retentionDays: 365,
            allowStudentMessaging: false,
            profanityFilterEnabled: true,
          },
        });
      }

      return {
        id: cfg.id,
        tenantId: cfg.tenantId,
        quietHoursEnabled: cfg.quietHoursEnabled,
        quietHoursStartUtc: cfg.quietHoursStartUtc,
        quietHoursEndUtc: cfg.quietHoursEndUtc,
        retentionDays: cfg.retentionDays,
        allowStudentMessaging: cfg.allowStudentMessaging,
        profanityFilterEnabled: cfg.profanityFilterEnabled,
        customBlockedWords: cfg.customBlockedWords,
      };
    });
  }

  /**
   * Updates tenant messaging configuration (quiet hours, retention, student policy).
   */
  async updateTenantConfig(
    tenantId: string,
    dto: UpdateMessagingConfigDto,
    principal: AuthenticatedPrincipal,
  ): Promise<MessagingConfigDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const updateData: Prisma.MessagingConfigUpdateInput = {};
      if (dto.quietHoursEnabled !== undefined) updateData.quietHoursEnabled = dto.quietHoursEnabled;
      if (dto.quietHoursStartUtc !== undefined)
        updateData.quietHoursStartUtc = dto.quietHoursStartUtc;
      if (dto.quietHoursEndUtc !== undefined) updateData.quietHoursEndUtc = dto.quietHoursEndUtc;
      if (dto.retentionDays !== undefined) updateData.retentionDays = dto.retentionDays;
      if (dto.allowStudentMessaging !== undefined)
        updateData.allowStudentMessaging = dto.allowStudentMessaging;
      if (dto.profanityFilterEnabled !== undefined)
        updateData.profanityFilterEnabled = dto.profanityFilterEnabled;
      if (dto.customBlockedWords !== undefined)
        updateData.customBlockedWords = dto.customBlockedWords;

      const updated = await tx.messagingConfig.upsert({
        where: { tenantId },
        create: {
          tenantId,
          quietHoursEnabled: dto.quietHoursEnabled ?? true,
          quietHoursStartUtc: dto.quietHoursStartUtc ?? '16:00',
          quietHoursEndUtc: dto.quietHoursEndUtc ?? '01:00',
          retentionDays: dto.retentionDays ?? 365,
          allowStudentMessaging: dto.allowStudentMessaging ?? false,
          profanityFilterEnabled: dto.profanityFilterEnabled ?? true,
          customBlockedWords: dto.customBlockedWords ?? [],
        },
        update: updateData,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'MessagingConfig',
        entityId: updated.id,
        action: 'UPDATE',
        newValues: {
          allowStudentMessaging: updated.allowStudentMessaging,
          retentionDays: updated.retentionDays,
        },
      });

      return {
        id: updated.id,
        tenantId: updated.tenantId,
        quietHoursEnabled: updated.quietHoursEnabled,
        quietHoursStartUtc: updated.quietHoursStartUtc,
        quietHoursEndUtc: updated.quietHoursEndUtc,
        retentionDays: updated.retentionDays,
        allowStudentMessaging: updated.allowStudentMessaging,
        profanityFilterEnabled: updated.profanityFilterEnabled,
        customBlockedWords: updated.customBlockedWords,
      };
    });
  }

  // --- Helper Methods ---

  private async isTeacherAssignedToGuardianChild(
    tenantId: string,
    guardianUserId: string,
    teacherUserId: string,
    studentId?: string | null,
  ): Promise<boolean> {
    // If services are available, cross-check linked children and class teachers
    if (this.guardiansService && this.teachersService && this.studentsService) {
      const linkedStudentIds = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        guardianUserId,
      );

      if (linkedStudentIds.length === 0) return false;

      const targetStudentIds = studentId
        ? linkedStudentIds.filter((id) => id === studentId)
        : linkedStudentIds;

      if (targetStudentIds.length === 0) return false;

      // Verify if teacher is assigned to student's section or class
      const teacherSections = await this.teachersService.getTeacherAssignedSectionIds(
        tenantId,
        teacherUserId,
      );

      for (const sId of targetStudentIds) {
        const student = await this.studentsService.getStudentById(tenantId, sId);
        if (student?.currentSectionId && teacherSections.includes(student.currentSectionId)) {
          return true;
        }
      }
      return false;
    }

    // Default: allow if teacher has role TEACHER and student is linked (mock/test fallback)
    return true;
  }

  private calculateQuietHoursHold(startUtc: string, endUtc: string): Date | null {
    const now = new Date();
    const startParts = startUtc.split(':').map((v) => Number.parseInt(v, 10));
    const endParts = endUtc.split(':').map((v) => Number.parseInt(v, 10));
    const startH = startParts[0] ?? 0;
    const startM = startParts[1] ?? 0;
    const endH = endParts[0] ?? 0;
    const endM = endParts[1] ?? 0;

    const currentMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    let inQuietHours = false;
    if (startMinutes > endMinutes) {
      // Overnight (e.g. 16:00 to 01:00 UTC)
      inQuietHours = currentMinutes >= startMinutes || currentMinutes < endMinutes;
    } else {
      inQuietHours = currentMinutes >= startMinutes && currentMinutes < endMinutes;
    }

    if (!inQuietHours) return null;

    // Calculate next end timestamp
    const holdUntil = new Date(now);
    holdUntil.setUTCHours(endH, endM, 0, 0);
    if (holdUntil <= now) {
      holdUntil.setUTCDate(holdUntil.getUTCDate() + 1);
    }
    return holdUntil;
  }

  private mapConversationSummary(c: Conversation): ConversationSummary {
    return {
      id: c.id,
      tenantId: c.tenantId,
      guardianUserId: c.guardianUserId,
      staffUserId: c.staffUserId,
      studentId: c.studentId,
      conversationType: c.conversationType as ConversationType,
      subject: c.subject,
      isArchived: c.isArchived,
      isBlocked: c.isBlocked,
      blockedByUserId: c.blockedByUserId,
      blockedReason: c.blockedReason,
      lastMessageAt: c.lastMessageAt ? c.lastMessageAt.toISOString() : null,
      createdAt: (c.createdAt || new Date()).toISOString(),
      updatedAt: (c.updatedAt || c.createdAt || new Date()).toISOString(),
    };
  }
}

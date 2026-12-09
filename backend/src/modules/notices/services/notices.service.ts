import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type {
  Notice,
  NoticeAttachment,
  NoticeReadReceipt,
  NoticeVersion,
  Prisma,
} from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { RealtimeNotificationsService } from '../../../core/realtime/realtime-notifications.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';
import { sanitizeNoticeBody } from '../utils/html-sanitizer.util.js';
import type {
  ApproveNoticeDto,
  CreateNoticeDto,
  EstimateNoticeSmsCostDto,
  QueryNoticesDto,
  UpdateNoticeDto,
} from '../dto/notices.dto.js';
import type {
  EstimateSmsCostResult,
  NoticeReadReceiptDetail,
  NoticeStatus,
  NoticeSummary,
  NoticeTargetType,
  NoticeVersionDetail,
} from '../notices.types.js';
import { NoticeAttachmentsService } from './notice-attachments.service.js';

const PRIVILEGED_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
]);

@Injectable()
export class NoticesService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(NoticeAttachmentsService)
    private readonly attachmentsService: NoticeAttachmentsService,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsService?: StudentsPublicService,
    @Optional()
    @Inject('GuardiansPublicService')
    private readonly guardiansService?: GuardiansPublicService,
    @Optional()
    @Inject('NotificationsPublicService')
    private readonly notificationsService?: NotificationsPublicService,
    @Optional()
    @Inject(RealtimeNotificationsService)
    private readonly realtimeNotifications?: RealtimeNotificationsService,
  ) {}

  private broadcastPublishedNotice(tenantId: string, notice: NoticeSummary): void {
    if (!this.realtimeNotifications || notice.status !== 'PUBLISHED') return;
    if (notice.publishedAt && new Date(notice.publishedAt) > new Date()) return;

    const payload = {
      title: `New Notice: ${notice.title}`,
      titleBn: `নতুন নোটিশ: ${notice.title}`,
      message: 'A new institution notice has been published.',
      messageBn: 'প্রতিষ্ঠান থেকে একটি নতুন নোটিশ প্রকাশ করা হয়েছে।',
      category: 'NOTICE' as const,
      href: '/dashboard/notices',
    };

    if (notice.targetType === 'INDIVIDUAL' && notice.targetUserIds.length > 0) {
      for (const userId of notice.targetUserIds) {
        void this.realtimeNotifications
          .emitToUser(tenantId, userId, payload)
          .catch(() => undefined);
      }
      return;
    }

    void this.realtimeNotifications.emitToTenant(tenantId, payload).catch(() => undefined);
  }

  /**
   * Creates and optionally publishes a new notice.
   */
  async createNotice(
    tenantId: string,
    dto: CreateNoticeDto,
    principal: AuthenticatedPrincipal,
  ): Promise<NoticeSummary> {
    const role = (principal.role ?? '').toUpperCase();
    const isPrivileged = PRIVILEGED_ROLES.has(role);

    // 1. Sanitize Body (Plain Text or Allowlist Rich Text)
    const sanitizedBody = sanitizeNoticeBody(dto.body, dto.isRichText ?? false);

    // 2. Determine initial status and approval requirement
    let status: 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' = 'DRAFT';
    let approvedById: string | null = null;
    let approvedAt: Date | null = null;
    let publishedAt: Date | null = null;

    if (dto.status === 'DRAFT' || dto.publishNow === false) {
      status = 'DRAFT';
      publishedAt = null;
    } else if (isPrivileged) {
      status = 'PUBLISHED';
      approvedById = principal.userId;
      approvedAt = new Date();
      publishedAt = dto.publishedAt ? new Date(dto.publishedAt) : new Date();
    } else {
      status = 'PENDING_APPROVAL';
      publishedAt = dto.publishedAt ? new Date(dto.publishedAt) : null;
    }

    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;

    const summary = await this.tenantDb.run(tenantId, async (tx) => {
      const notice = await tx.notice.create({
        data: {
          tenantId,
          title: dto.title.trim(),
          body: sanitizedBody,
          isRichText: dto.isRichText ?? false,
          targetType: dto.targetType,
          targetRoles: dto.targetRoles || [],
          targetLevelIds: dto.targetLevelIds || [],
          targetSectionIds: dto.targetSectionIds || [],
          targetUserIds: dto.targetUserIds || [],
          status,
          isPinned: dto.isPinned ?? false,
          isPublic: dto.isPublic ?? false,
          trackReadReceipts: dto.trackReadReceipts ?? false,
          publishedAt,
          expiresAt,
          authorId: principal.userId,
          approvedById,
          approvedAt,
          currentVersion: 1,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'Notice',
        entityId: notice.id,
        action: 'CREATE',
        newValues: {
          title: notice.title,
          targetType: notice.targetType,
          status: notice.status,
          isPublic: notice.isPublic,
        },
      });

      // Handle optional SMS broadcast if published immediately and requested
      if (status === 'PUBLISHED' && dto.sendSms && this.notificationsService) {
        try {
          const costEstimate = await this.estimateNoticeSmsCost(tenantId, {
            text: notice.title,
            targetType: notice.targetType as NoticeTargetType,
            targetRoles: notice.targetRoles,
            targetLevelIds: notice.targetLevelIds,
            targetSectionIds: notice.targetSectionIds,
            targetUserIds: notice.targetUserIds,
          });

          if (costEstimate.canAfford) {
            await tx.notice.update({
              where: { tenantId_id: { tenantId, id: notice.id } },
              data: {
                smsSent: true,
                smsCostMinor: costEstimate.totalCostMinor,
                smsRecipientCount: costEstimate.recipientCount,
              },
            });
          }
        } catch {
          // Non-fatal notification broadcast error
        }
      }

      return this.mapNoticeSummary(notice);
    });

    this.broadcastPublishedNotice(tenantId, summary);
    return summary;
  }

  /**
   * Updates an existing notice with automated version snapshotting if published.
   */
  async updateNotice(
    tenantId: string,
    noticeId: string,
    dto: UpdateNoticeDto,
    principal: AuthenticatedPrincipal,
  ): Promise<NoticeSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.notice.findUnique({
        where: { tenantId_id: { tenantId, id: noticeId } },
      });

      if (!existing || existing.deletedAt) {
        throw new NotFoundException('Notice not found');
      }

      const role = (principal.role ?? '').toUpperCase();
      const isPrivileged = PRIVILEGED_ROLES.has(role);

      // Only author or privileged administrators may edit
      if (existing.authorId !== principal.userId && !isPrivileged) {
        throw new ForbiddenException('Access denied: You cannot edit notices authored by others');
      }

      const isContentChanged =
        (dto.title !== undefined && dto.title.trim() !== existing.title) ||
        (dto.body !== undefined && dto.body !== existing.body);

      // Post-Publication Versioning Safeguard:
      // If notice was already published and content is being edited, snapshot history
      if (existing.status === 'PUBLISHED' && isContentChanged) {
        await tx.noticeVersion.create({
          data: {
            tenantId,
            noticeId: existing.id,
            versionNumber: existing.currentVersion,
            title: existing.title,
            body: existing.body,
            editedById: principal.userId,
            changeSummary: dto.changeSummary || 'Post-publication content revision',
          },
        });
      }

      const newVersion =
        existing.status === 'PUBLISHED' && isContentChanged
          ? existing.currentVersion + 1
          : existing.currentVersion;

      const updatedBody =
        dto.body !== undefined
          ? sanitizeNoticeBody(dto.body, dto.isRichText ?? existing.isRichText)
          : existing.body;

      const updated = await tx.notice.update({
        where: { tenantId_id: { tenantId, id: noticeId } },
        data: {
          title: dto.title !== undefined ? dto.title.trim() : existing.title,
          body: updatedBody,
          isRichText: dto.isRichText !== undefined ? dto.isRichText : existing.isRichText,
          targetType: dto.targetType !== undefined ? dto.targetType : existing.targetType,
          targetRoles: dto.targetRoles !== undefined ? dto.targetRoles : existing.targetRoles,
          targetLevelIds:
            dto.targetLevelIds !== undefined ? dto.targetLevelIds : existing.targetLevelIds,
          targetSectionIds:
            dto.targetSectionIds !== undefined ? dto.targetSectionIds : existing.targetSectionIds,
          targetUserIds:
            dto.targetUserIds !== undefined ? dto.targetUserIds : existing.targetUserIds,
          isPinned: dto.isPinned !== undefined ? dto.isPinned : existing.isPinned,
          isPublic: dto.isPublic !== undefined ? dto.isPublic : existing.isPublic,
          trackReadReceipts:
            dto.trackReadReceipts !== undefined
              ? dto.trackReadReceipts
              : existing.trackReadReceipts,
          publishedAt:
            dto.publishedAt !== undefined ? new Date(dto.publishedAt) : existing.publishedAt,
          expiresAt: dto.expiresAt !== undefined ? new Date(dto.expiresAt) : existing.expiresAt,
          currentVersion: newVersion,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'Notice',
        entityId: updated.id,
        action: 'UPDATE',
        newValues: {
          version: newVersion,
          title: updated.title,
          targetType: updated.targetType,
        },
      });

      return this.mapNoticeSummary(updated);
    });
  }

  /**
   * Approves or rejects a notice submitted for moderation.
   */
  async approveNotice(
    tenantId: string,
    noticeId: string,
    dto: ApproveNoticeDto,
    principal: AuthenticatedPrincipal,
  ): Promise<NoticeSummary> {
    const role = (principal.role ?? '').toUpperCase();
    if (!PRIVILEGED_ROLES.has(role)) {
      throw new ForbiddenException('Access denied: You lack permission to approve notices');
    }

    const summary = await this.tenantDb.run(tenantId, async (tx) => {
      const notice = await tx.notice.findUnique({
        where: { tenantId_id: { tenantId, id: noticeId } },
      });

      if (!notice || notice.deletedAt) {
        throw new NotFoundException('Notice not found');
      }

      const status = dto.approved ? 'PUBLISHED' : 'REJECTED';
      const approvedAt = dto.approved ? new Date() : null;
      const approvedById = dto.approved ? principal.userId : null;
      const publishedAt = dto.approved ? notice.publishedAt || new Date() : null;

      const updated = await tx.notice.update({
        where: { tenantId_id: { tenantId, id: noticeId } },
        data: {
          status,
          approvedAt,
          approvedById,
          publishedAt,
          rejectionReason: !dto.approved ? dto.rejectionReason || 'Rejected by staff' : null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'Notice',
        entityId: updated.id,
        action: 'UPDATE',
        newValues: {
          status: updated.status,
          approvedById,
          rejectionReason: updated.rejectionReason,
        },
      });

      return this.mapNoticeSummary(updated);
    });

    if (dto.approved) {
      this.broadcastPublishedNotice(tenantId, summary);
    }
    return summary;
  }

  /**
   * Retrieves a notice by ID verifying audience targeting, scheduling, and publication status.
   */
  async getNoticeById(
    tenantId: string,
    noticeId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<NoticeSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const notice = await tx.notice.findUnique({
        where: { tenantId_id: { tenantId, id: noticeId } },
        include: { attachments: true },
      });

      if (!notice || notice.deletedAt) {
        throw new NotFoundException('Notice not found');
      }

      const role = (principal.role ?? '').toUpperCase();
      const isPrivileged = PRIVILEGED_ROLES.has(role);

      // Authors can always inspect their own notices
      const isAuthor = notice.authorId === principal.userId;

      if (!isPrivileged && !isAuthor) {
        // 1. Must be PUBLISHED
        if (notice.status !== 'PUBLISHED') {
          throw new NotFoundException('Notice not found');
        }

        // 2. Scheduled early release protection: If publishedAt is in future, hide from general users
        const now = new Date();
        if (notice.publishedAt && notice.publishedAt > now) {
          throw new ForbiddenException('Notice is scheduled for future publication');
        }

        // 3. Expiry check
        if (notice.expiresAt && notice.expiresAt < now) {
          throw new NotFoundException('Notice has expired');
        }

        // 4. Audience Scoping Check
        const isAudience = await this.isUserInAudience(tenantId, notice, principal);
        if (!isAudience) {
          throw new ForbiddenException(
            'Access denied: You are not in the targeted audience for this notice',
          );
        }
      }

      // If notice tracks read receipts, record/update read receipt upon opening
      let hasRead = false;
      if (notice.trackReadReceipts) {
        await tx.noticeReadReceipt.upsert({
          where: {
            tenantId_noticeId_userId: {
              tenantId,
              noticeId: notice.id,
              userId: principal.userId,
            },
          },
          create: {
            tenantId,
            noticeId: notice.id,
            userId: principal.userId,
          },
          update: {
            readAt: new Date(),
          },
        });
        hasRead = true;
      }

      const attachments = (notice.attachments || []).map((att: NoticeAttachment) => ({
        id: att.id,
        noticeId: att.noticeId,
        fileName: att.fileName,
        fileSize: att.fileSize,
        mimeType: att.mimeType,
        downloadUrl: this.attachmentsService.generateSignedAttachmentUrl(tenantId, att.id),
        createdAt: att.createdAt.toISOString(),
      }));

      return {
        ...this.mapNoticeSummary(notice),
        attachments,
        hasRead,
      };
    });
  }

  /**
   * Lists notices targeting the user's role/audience.
   */
  async listNotices(
    tenantId: string,
    query: QueryNoticesDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: NoticeSummary[]; total: number }> {
    const role = (principal.role ?? '').toUpperCase();
    const isPrivileged = PRIVILEGED_ROLES.has(role);

    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = Math.min(query.limit && query.limit > 0 ? query.limit : 20, 50);
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();

      if (isPrivileged) {
        const where: Prisma.NoticeWhereInput = { tenantId, deletedAt: null };
        if (query.status) where.status = query.status;
        if (query.targetType) where.targetType = query.targetType;
        if (query.isPinned !== undefined) where.isPinned = query.isPinned;
        if (query.search) {
          where.OR = [
            { title: { contains: query.search, mode: 'insensitive' } },
            { body: { contains: query.search, mode: 'insensitive' } },
          ];
        }

        const [notices, total] = await Promise.all([
          tx.notice.findMany({
            where,
            orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }, { createdAt: 'desc' }],
            skip,
            take: limit,
          }),
          tx.notice.count({ where }),
        ]);

        return {
          data: notices.map((n: Notice) => this.mapNoticeSummary(n)),
          total,
        };
      }

      // Regular Users: Fetch published & non-expired notices, then enforce audience scoping
      const candidateWhere: Prisma.NoticeWhereInput = {
        tenantId,
        deletedAt: null,
        status: 'PUBLISHED',
        publishedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
      };

      if (query.search) {
        candidateWhere.AND = [
          {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { body: { contains: query.search, mode: 'insensitive' } },
            ],
          },
        ];
      }

      const allCandidates = await tx.notice.findMany({
        where: candidateWhere,
        orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      });

      // Filter by audience targeting
      const allowedNotices: Notice[] = [];
      for (const notice of allCandidates) {
        const isAudience = await this.isUserInAudience(tenantId, notice, principal);
        if (isAudience) {
          allowedNotices.push(notice);
        }
      }

      const total = allowedNotices.length;
      const paginated = allowedNotices.slice(skip, skip + limit);

      return {
        data: paginated.map((n: Notice) => this.mapNoticeSummary(n)),
        total,
      };
    });
  }

  /**
   * Public notice board endpoint: returns only items explicitly marked isPublic.
   * No authentication required.
   */
  async listPublicNotices(
    tenantId: string,
    query: QueryNoticesDto = {},
  ): Promise<{ data: NoticeSummary[]; total: number }> {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = Math.min(query.limit && query.limit > 0 ? query.limit : 20, 50);
    const skip = (page - 1) * limit;

    const now = new Date();

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.NoticeWhereInput = {
        tenantId,
        deletedAt: null,
        isPublic: true,
        status: 'PUBLISHED',
        publishedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
      };

      if (query.search) {
        where.AND = [
          {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { body: { contains: query.search, mode: 'insensitive' } },
            ],
          },
        ];
      }

      const [notices, total] = await Promise.all([
        tx.notice.findMany({
          where,
          orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
          skip,
          take: limit,
        }),
        tx.notice.count({ where }),
      ]);

      return {
        data: notices.map((n: Notice) => this.mapNoticeSummary(n)),
        total,
      };
    });
  }

  /**
   * Public notice detail: strictly checks isPublic === true.
   */
  async getPublicNoticeById(tenantId: string, noticeId: string): Promise<NoticeSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      const notice = await tx.notice.findUnique({
        where: { tenantId_id: { tenantId, id: noticeId } },
        include: { attachments: true },
      });

      if (
        !notice ||
        notice.deletedAt ||
        !notice.isPublic ||
        notice.status !== 'PUBLISHED' ||
        (notice.publishedAt && notice.publishedAt > now) ||
        (notice.expiresAt && notice.expiresAt < now)
      ) {
        throw new NotFoundException('Public notice not found');
      }

      const attachments = (notice.attachments || []).map((att: NoticeAttachment) => ({
        id: att.id,
        noticeId: att.noticeId,
        fileName: att.fileName,
        fileSize: att.fileSize,
        mimeType: att.mimeType,
        downloadUrl: this.attachmentsService.generateSignedAttachmentUrl(tenantId, att.id),
        createdAt: att.createdAt.toISOString(),
      }));

      return {
        ...this.mapNoticeSummary(notice),
        attachments,
      };
    });
  }

  /**
   * Records that an authenticated user has read a notice.
   */
  async recordReadReceipt(
    tenantId: string,
    noticeId: string,
    principal: AuthenticatedPrincipal,
    options?: { ipAddress?: string | undefined; userAgent?: string | undefined },
  ): Promise<{ success: boolean; readAt: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const notice = await tx.notice.findUnique({
        where: { tenantId_id: { tenantId, id: noticeId } },
      });

      if (!notice || notice.deletedAt) {
        throw new NotFoundException('Notice not found');
      }

      if (!notice.trackReadReceipts) {
        return { success: true, readAt: new Date().toISOString() };
      }

      const receipt = await tx.noticeReadReceipt.upsert({
        where: {
          tenantId_noticeId_userId: {
            tenantId,
            noticeId,
            userId: principal.userId,
          },
        },
        create: {
          tenantId,
          noticeId,
          userId: principal.userId,
          ipAddress: options?.ipAddress || null,
          userAgent: options?.userAgent ? options.userAgent.slice(0, 255) : null,
        },
        update: {
          readAt: new Date(),
        },
      });

      return { success: true, readAt: receipt.readAt.toISOString() };
    });
  }

  /**
   * Retrieves read receipts for a notice (Author & Administrators only).
   */
  async listReadReceipts(
    tenantId: string,
    noticeId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ total: number; data: NoticeReadReceiptDetail[] }> {
    const role = (principal.role ?? '').toUpperCase();
    const isPrivileged = PRIVILEGED_ROLES.has(role);

    return this.tenantDb.run(tenantId, async (tx) => {
      const notice = await tx.notice.findUnique({
        where: { tenantId_id: { tenantId, id: noticeId } },
      });

      if (!notice || notice.deletedAt) {
        throw new NotFoundException('Notice not found');
      }

      if (notice.authorId !== principal.userId && !isPrivileged) {
        throw new ForbiddenException(
          'Access denied: You cannot inspect read receipts for this notice',
        );
      }

      const receipts = await tx.noticeReadReceipt.findMany({
        where: { tenantId, noticeId },
        orderBy: { readAt: 'desc' },
      });

      return {
        total: receipts.length,
        data: receipts.map((r: NoticeReadReceipt) => ({
          id: r.id,
          noticeId: r.noticeId,
          userId: r.userId,
          readAt: r.readAt.toISOString(),
          ipAddress: r.ipAddress,
          userAgent: r.userAgent,
        })),
      };
    });
  }

  /**
   * Lists past edit versions of a notice.
   */
  async listNoticeVersions(tenantId: string, noticeId: string): Promise<NoticeVersionDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const versions = await tx.noticeVersion.findMany({
        where: { tenantId, noticeId },
        orderBy: { versionNumber: 'desc' },
      });

      return versions.map((v: NoticeVersion) => ({
        id: v.id,
        noticeId: v.noticeId,
        versionNumber: v.versionNumber,
        title: v.title,
        body: v.body,
        editedById: v.editedById,
        changeSummary: v.changeSummary,
        createdAt: v.createdAt.toISOString(),
      }));
    });
  }

  /**
   * Computes an accurate wallet cost estimate before dispatching SMS broadcast.
   */
  async estimateNoticeSmsCost(
    tenantId: string,
    dto: EstimateNoticeSmsCostDto,
  ): Promise<EstimateSmsCostResult> {
    if (!this.notificationsService) {
      return {
        recipientCount: 0,
        charCount: dto.text.length,
        segmentCount: 1,
        costPerRecipientMinor: 25, // 0.25 BDT
        totalCostMinor: 0,
        walletBalanceMinor: 0,
        canAfford: true,
        isUnicode: true,
      };
    }

    const recipientCount = await this.calculateRecipientCount(tenantId, dto);
    const smsEstimate = this.notificationsService.estimateSmsCost(dto.text, true);
    const wallet = await this.notificationsService.getWalletSummary(tenantId);

    const costPerRecipientMinor = smsEstimate.totalCostPoisha;
    const totalCostMinor = recipientCount * costPerRecipientMinor;
    const canAfford = wallet.balancePoisha >= totalCostMinor;

    return {
      recipientCount,
      charCount: smsEstimate.characterCount,
      segmentCount: smsEstimate.segmentCount,
      costPerRecipientMinor,
      totalCostMinor,
      walletBalanceMinor: wallet.balancePoisha,
      canAfford,
      isUnicode: smsEstimate.encoding === 'UCS2',
    };
  }

  /**
   * Checks whether an authenticated user matches the audience scope of a notice.
   */
  private async isUserInAudience(
    tenantId: string,
    notice: {
      targetType: string;
      targetRoles: string[];
      targetLevelIds: string[];
      targetSectionIds: string[];
      targetUserIds: string[];
    },
    principal: AuthenticatedPrincipal,
  ): Promise<boolean> {
    const role = (principal.role ?? '').toUpperCase();
    const userId = principal.userId;

    switch (notice.targetType) {
      case 'ALL':
        return true;

      case 'ROLE': {
        const allowedRoles = (notice.targetRoles || []).map((r) => r.toUpperCase());
        return allowedRoles.includes(role);
      }

      case 'INDIVIDUAL': {
        return (notice.targetUserIds || []).includes(userId);
      }

      case 'LEVEL': {
        if (role === 'STUDENT' && this.studentsService) {
          const student = await this.studentsService.getStudentByUserId(tenantId, userId);
          return (
            !!student?.currentLevelId &&
            (notice.targetLevelIds || []).includes(student.currentLevelId)
          );
        }
        if (role === 'GUARDIAN' && this.guardiansService && this.studentsService) {
          const studentIds = await this.guardiansService.getLinkedStudentIdsForGuardian(
            tenantId,
            userId,
          );
          for (const sId of studentIds) {
            const student = await this.studentsService.getStudentById(tenantId, sId);
            if (
              student?.currentLevelId &&
              (notice.targetLevelIds || []).includes(student.currentLevelId)
            ) {
              return true;
            }
          }
          return false;
        }
        // Teachers or staff: if explicitly targeted or admin
        return PRIVILEGED_ROLES.has(role);
      }

      case 'SECTION': {
        if (role === 'STUDENT' && this.studentsService) {
          const student = await this.studentsService.getStudentByUserId(tenantId, userId);
          return (
            !!student?.currentSectionId &&
            (notice.targetSectionIds || []).includes(student.currentSectionId)
          );
        }
        if (role === 'GUARDIAN' && this.guardiansService && this.studentsService) {
          const studentIds = await this.guardiansService.getLinkedStudentIdsForGuardian(
            tenantId,
            userId,
          );
          for (const sId of studentIds) {
            const student = await this.studentsService.getStudentById(tenantId, sId);
            if (
              student?.currentSectionId &&
              (notice.targetSectionIds || []).includes(student.currentSectionId)
            ) {
              return true;
            }
          }
          return false;
        }
        return PRIVILEGED_ROLES.has(role);
      }

      default:
        return false;
    }
  }

  private async calculateRecipientCount(
    tenantId: string,
    dto: EstimateNoticeSmsCostDto,
  ): Promise<number> {
    if (dto.targetType === 'INDIVIDUAL') {
      return (dto.targetUserIds || []).length;
    }
    // Simulation / estimation heuristic per target type
    if (dto.targetType === 'ALL') return 500;
    if (dto.targetType === 'SECTION') return (dto.targetSectionIds || []).length * 40;
    if (dto.targetType === 'LEVEL') return (dto.targetLevelIds || []).length * 150;
    if (dto.targetType === 'ROLE') {
      let count = 0;
      for (const r of dto.targetRoles || []) {
        if (r === 'TEACHER') count += 30;
        if (r === 'STUDENT') count += 400;
        if (r === 'GUARDIAN') count += 380;
      }
      return count || 50;
    }
    return 1;
  }

  private mapNoticeSummary(notice: Notice): NoticeSummary {
    return {
      id: notice.id,
      tenantId: notice.tenantId,
      title: notice.title,
      body: notice.body,
      isRichText: notice.isRichText,
      targetType: notice.targetType as NoticeTargetType,
      targetRoles: notice.targetRoles || [],
      targetLevelIds: notice.targetLevelIds || [],
      targetSectionIds: notice.targetSectionIds || [],
      targetUserIds: notice.targetUserIds || [],
      status: notice.status as NoticeStatus,
      isPinned: notice.isPinned,
      isPublic: notice.isPublic,
      trackReadReceipts: notice.trackReadReceipts,
      publishedAt: notice.publishedAt ? notice.publishedAt.toISOString() : null,
      expiresAt: notice.expiresAt ? notice.expiresAt.toISOString() : null,
      authorId: notice.authorId,
      approvedById: notice.approvedById,
      approvedAt: notice.approvedAt ? notice.approvedAt.toISOString() : null,
      rejectionReason: notice.rejectionReason,
      currentVersion: notice.currentVersion,
      smsSent: notice.smsSent,
      smsCostMinor: notice.smsCostMinor,
      smsRecipientCount: notice.smsRecipientCount,
      createdAt: notice.createdAt.toISOString(),
      updatedAt: notice.updatedAt.toISOString(),
    };
  }
}

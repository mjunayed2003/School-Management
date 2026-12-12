import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  AddComplaintNoteDto,
  CreateComplaintDto,
  QueryComplaintsDto,
  UpdateComplaintStatusDto,
} from '../dto/complaints.dto.js';
import type {
  ComplaintCategory,
  ComplaintDetail,
  ComplaintListResponse,
  ComplaintNoteDetail,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintSummary,
  ComplaintType,
  PublicComplaintStatus,
} from '../complaints.types.js';

const MANAGE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'DISCIPLINE_COMMITTEE',
]);

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class ComplaintsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Submits a complaint or suggestion. Supports authenticated and fully anonymous submissions.
   */
  async submitComplaint(
    tenantId: string,
    dto: CreateComplaintDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<{ id: string; trackingCode: string; status: ComplaintStatus }> {
    if (!UUID_REGEX.test(tenantId)) {
      throw new BadRequestException('Invalid tenant ID format');
    }

    const isAnonymous = dto.isAnonymous ?? false;

    // Anonymous complaint guarantees zero user identity stored in database
    const submitterUserId = isAnonymous ? null : (principal?.userId ?? null);
    const submitterRole = isAnonymous ? null : (principal?.role ?? null);

    const trackingCode = `CMP-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    const priority = dto.priority || 'MEDIUM';
    const dueDate = this.calculateDueDate(priority);

    // Validate and process attachments if provided
    const validatedAttachments: {
      fileName: string;
      storageKey: string;
      fileSize: number;
      mimeType: string;
    }[] = [];

    if (dto.attachments && dto.attachments.length > 0) {
      for (const att of dto.attachments) {
        if (!ALLOWED_MIME_TYPES.has(att.mimeType)) {
          throw new BadRequestException(
            `Invalid attachment type: ${att.mimeType}. Allowed: PDF, JPEG, PNG, DOCX, XLSX.`,
          );
        }

        if (att.fileSizeBytes > MAX_ATTACHMENT_SIZE_BYTES) {
          throw new BadRequestException('Attachment size exceeds 10MB limit');
        }

        let buffer: Buffer;
        try {
          const base64Data = att.base64Payload.replace(/^data:[^;]+;base64,/, '');
          buffer = Buffer.from(base64Data, 'base64');
        } catch {
          throw new BadRequestException('Invalid base64 payload in attachment');
        }

        if (buffer.length > MAX_ATTACHMENT_SIZE_BYTES) {
          throw new BadRequestException('Decoded attachment exceeds 10MB limit');
        }

        if (!this.verifyMagicBytes(buffer, att.mimeType)) {
          throw new BadRequestException('Attachment contents do not match declared MIME type');
        }

        // Strip executable extensions
        const cleanName = att.fileName
          .replace(/[/\\?%*:|"<>]/g, '_')
          .trim()
          .slice(0, 255);
        if (/\.(exe|bat|cmd|sh|php|phtml|js|vbs|jar)$/i.test(cleanName)) {
          throw new BadRequestException('Executable or script files are strictly forbidden');
        }

        validatedAttachments.push({
          fileName: cleanName,
          storageKey: `complaints/${tenantId}/${crypto.randomUUID()}`,
          fileSize: buffer.length,
          mimeType: att.mimeType,
        });
      }
    }

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const complaint = await tx.complaint.create({
        data: {
          tenantId,
          trackingCode,
          isAnonymous,
          submitterUserId,
          submitterRole,
          category: dto.category,
          type: dto.type || 'COMPLAINT',
          priority,
          status: 'OPEN',
          assignedRole: dto.assignedRole || 'PRINCIPAL',
          title: dto.title.trim().slice(0, 200),
          description: dto.description.trim(),
          dueDate,
        },
      });

      for (const att of validatedAttachments) {
        await tx.complaintAttachment.create({
          data: {
            tenantId,
            complaintId: complaint.id,
            fileName: att.fileName,
            storageKey: att.storageKey,
            fileSize: att.fileSize,
            mimeType: att.mimeType,
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: submitterUserId,
        actorRole: submitterRole,
        entityType: 'Complaint',
        entityId: complaint.id,
        action: 'CREATE',
        newValues: {
          trackingCode,
          category: complaint.category,
          isAnonymous,
        },
      });

      return {
        id: complaint.id,
        trackingCode: complaint.trackingCode,
        status: complaint.status as ComplaintStatus,
      };
    });
  }

  /**
   * Allows anonymous and authenticated users to check resolution status via tracking receipt.
   * Strictly omits submitter details and internal notes.
   */
  async getPublicStatus(tenantId: string, trackingCode: string): Promise<PublicComplaintStatus> {
    if (!UUID_REGEX.test(tenantId)) {
      throw new BadRequestException('Invalid tenant ID format');
    }
    if (!trackingCode || trackingCode.length < 8) {
      throw new BadRequestException('Invalid complaint tracking code');
    }

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const complaint = await tx.complaint.findUnique({
        where: { tenantId_trackingCode: { tenantId, trackingCode } },
      });

      if (!complaint || complaint.deletedAt) {
        throw new NotFoundException('Complaint not found with this tracking code');
      }

      return {
        trackingCode: complaint.trackingCode,
        category: complaint.category as ComplaintCategory,
        type: complaint.type as ComplaintType,
        status: complaint.status as ComplaintStatus,
        title: complaint.title,
        resolutionSummary: complaint.resolutionSummary,
        createdAt: complaint.createdAt.toISOString(),
        resolvedAt: complaint.resolvedAt ? complaint.resolvedAt.toISOString() : null,
      };
    });
  }

  /**
   * Retrieves complaint detail.
   * Submitter sees their own complaint with internal notes HIDDEN.
   * Staff with complaint.manage sees internal investigation notes.
   */
  async getComplaintById(
    tenantId: string,
    complaintId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<ComplaintDetail> {
    const role = (principal.role ?? '').toUpperCase();
    const canManage = MANAGE_ROLES.has(role);

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const complaint = await tx.complaint.findUnique({
        where: { tenantId_id: { tenantId, id: complaintId } },
        include: {
          notes: { orderBy: { createdAt: 'asc' } },
          attachments: true,
        },
      });

      if (!complaint || complaint.deletedAt) {
        throw new NotFoundException('Complaint not found');
      }

      const isSubmitter =
        complaint.submitterUserId && complaint.submitterUserId === principal.userId;

      if (!isSubmitter && !canManage) {
        throw new ForbiddenException(
          'Access denied: You are not authorized to view this complaint',
        );
      }

      const userIdsToResolve = [
        !complaint.isAnonymous && canManage ? complaint.submitterUserId : null,
        canManage ? complaint.assignedUserId : null,
      ].filter((id): id is string => Boolean(id));

      const userNameMap = new Map<string, string>();
      if (userIdsToResolve.length > 0 && tx.user && typeof tx.user.findMany === 'function') {
        const users = await tx.user.findMany({
          where: { tenantId, id: { in: Array.from(new Set(userIdsToResolve)) } },
          select: { id: true, fullName: true },
        });
        for (const u of users) {
          userNameMap.set(u.id, u.fullName);
        }
      }

      // Internal notes are strictly hidden from the submitter
      const notes: ComplaintNoteDetail[] = canManage
        ? complaint.notes.map((n) => ({
            id: n.id,
            complaintId: n.complaintId,
            authorId: n.authorId,
            authorName: n.authorName,
            note: n.note,
            isInternal: n.isInternal,
            createdAt: n.createdAt.toISOString(),
          }))
        : [];

      return {
        id: complaint.id,
        tenantId: complaint.tenantId,
        trackingCode: complaint.trackingCode,
        isAnonymous: complaint.isAnonymous,
        submitterUserId: canManage && !complaint.isAnonymous ? complaint.submitterUserId : null,
        submitterRole: canManage && !complaint.isAnonymous ? complaint.submitterRole : null,
        submitterName:
          canManage && !complaint.isAnonymous && complaint.submitterUserId
            ? (userNameMap.get(complaint.submitterUserId) ?? null)
            : null,
        category: complaint.category as ComplaintCategory,
        type: complaint.type as ComplaintType,
        priority: complaint.priority as ComplaintPriority,
        status: complaint.status as ComplaintStatus,
        assignedRole: complaint.assignedRole,
        assignedUserId: complaint.assignedUserId,
        assignedUserName:
          canManage && complaint.assignedUserId
            ? (userNameMap.get(complaint.assignedUserId) ?? null)
            : null,
        title: complaint.title,
        description: complaint.description,
        resolutionSummary: complaint.resolutionSummary,
        dueDate: complaint.dueDate ? complaint.dueDate.toISOString() : null,
        resolvedAt: complaint.resolvedAt ? complaint.resolvedAt.toISOString() : null,
        notes,
        attachments: complaint.attachments.map((att) => ({
          id: att.id,
          complaintId: att.complaintId,
          fileName: att.fileName,
          fileSize: att.fileSize,
          mimeType: att.mimeType,
          createdAt: att.createdAt.toISOString(),
        })),
        createdAt: complaint.createdAt.toISOString(),
        updatedAt: complaint.updatedAt.toISOString(),
      };
    });
  }

  /**
   * Lists complaints.
   * Staff with complaint.manage can view all/assigned.
   * Regular users view only their own authenticated submissions.
   */
  async listComplaints(
    tenantId: string,
    query: QueryComplaintsDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ComplaintListResponse> {
    const role = (principal.role ?? '').toUpperCase();
    const canManage = MANAGE_ROLES.has(role);

    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = Math.min(query.limit && query.limit > 0 ? query.limit : 20, 100);
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const baseScopeWhere: Prisma.ComplaintWhereInput = {
        tenantId,
        deletedAt: null,
      };

      if (!canManage) {
        // Non-management submitter sees only their own non-anonymous complaints
        baseScopeWhere.submitterUserId = principal.userId;
        baseScopeWhere.isAnonymous = false;
      }

      const where: Prisma.ComplaintWhereInput = { ...baseScopeWhere };

      if (query.status) where.status = query.status;
      if (query.category) where.category = query.category;
      if (query.priority) where.priority = query.priority;
      if (query.type) where.type = query.type;
      if (canManage) {
        if (query.assignedRole) where.assignedRole = query.assignedRole;
        if (query.assignedUserId) where.assignedUserId = query.assignedUserId;
      }

      if (query.search) {
        where.OR = [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { trackingCode: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      const [complaints, total, summaryRows] = await Promise.all([
        tx.complaint.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }],
          skip,
          take: limit,
          include: {
            notes: { orderBy: { createdAt: 'asc' } },
            attachments: true,
          },
        }),
        tx.complaint.count({ where }),
        tx.complaint.findMany({
          where: baseScopeWhere,
          select: { status: true, dueDate: true },
        }),
      ]);

      const now = new Date();
      const summary: ComplaintSummary = {
        open: 0,
        inProgress: 0,
        resolved: 0,
        closed: 0,
        overdue: 0,
        total: summaryRows.length,
      };
      for (const row of summaryRows) {
        if (row.status === 'OPEN') summary.open += 1;
        else if (row.status === 'IN_PROGRESS') summary.inProgress += 1;
        else if (row.status === 'RESOLVED') summary.resolved += 1;
        else if (row.status === 'CLOSED') summary.closed += 1;

        if (
          row.dueDate &&
          row.dueDate < now &&
          row.status !== 'RESOLVED' &&
          row.status !== 'CLOSED'
        ) {
          summary.overdue += 1;
        }
      }

      const userNameMap = new Map<string, string>();
      if (canManage && tx.user && typeof tx.user.findMany === 'function') {
        const userIds = Array.from(
          new Set(
            complaints
              .flatMap((c) => [!c.isAnonymous ? c.submitterUserId : null, c.assignedUserId])
              .filter((id): id is string => Boolean(id)),
          ),
        );
        if (userIds.length > 0) {
          const users = await tx.user.findMany({
            where: { tenantId, id: { in: userIds } },
            select: { id: true, fullName: true },
          });
          for (const u of users) {
            userNameMap.set(u.id, u.fullName);
          }
        }
      }

      const totalPages = Math.max(1, Math.ceil(total / limit));

      return {
        data: complaints.map((c) => ({
          id: c.id,
          tenantId: c.tenantId,
          trackingCode: c.trackingCode,
          isAnonymous: c.isAnonymous,
          submitterUserId: canManage && !c.isAnonymous ? c.submitterUserId : null,
          submitterRole: canManage && !c.isAnonymous ? c.submitterRole : null,
          submitterName:
            canManage && !c.isAnonymous && c.submitterUserId
              ? (userNameMap.get(c.submitterUserId) ?? null)
              : null,
          category: c.category as ComplaintCategory,
          type: c.type as ComplaintType,
          priority: c.priority as ComplaintPriority,
          status: c.status as ComplaintStatus,
          assignedRole: c.assignedRole,
          assignedUserId: c.assignedUserId,
          assignedUserName:
            canManage && c.assignedUserId ? (userNameMap.get(c.assignedUserId) ?? null) : null,
          title: c.title,
          description: c.description,
          resolutionSummary: c.resolutionSummary,
          dueDate: c.dueDate ? c.dueDate.toISOString() : null,
          resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
          notes: canManage
            ? c.notes.map((n) => ({
                id: n.id,
                complaintId: n.complaintId,
                authorId: n.authorId,
                authorName: n.authorName,
                note: n.note,
                isInternal: n.isInternal,
                createdAt: n.createdAt.toISOString(),
              }))
            : [],
          attachments: c.attachments.map((att) => ({
            id: att.id,
            complaintId: att.complaintId,
            fileName: att.fileName,
            fileSize: att.fileSize,
            mimeType: att.mimeType,
            createdAt: att.createdAt.toISOString(),
          })),
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
        })),
        total,
        meta: { page, limit, total, totalPages },
        summary,
      };
    });
  }

  /**
   * Updates complaint status, assigned officer, resolution summary.
   */
  async updateComplaintStatus(
    tenantId: string,
    complaintId: string,
    dto: UpdateComplaintStatusDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ComplaintDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const existing = await tx.complaint.findUnique({
        where: { tenantId_id: { tenantId, id: complaintId } },
      });

      if (!existing || existing.deletedAt) {
        throw new NotFoundException('Complaint not found');
      }

      if (dto.assignedUserId && tx.user && typeof tx.user.findUnique === 'function') {
        const assignee = await tx.user.findUnique({
          where: { tenantId_id: { tenantId, id: dto.assignedUserId } },
          select: { id: true, deletedAt: true },
        });
        if (!assignee || assignee.deletedAt) {
          throw new NotFoundException('Assigned staff member not found in tenant');
        }
      }

      const isResolving = dto.status === 'RESOLVED' || dto.status === 'CLOSED';
      const resolvedAt = isResolving ? existing.resolvedAt || new Date() : null;

      const updated = await tx.complaint.update({
        where: { tenantId_id: { tenantId, id: complaintId } },
        data: {
          status: dto.status,
          resolutionSummary: dto.resolutionSummary ?? existing.resolutionSummary,
          assignedUserId: dto.assignedUserId ?? existing.assignedUserId,
          assignedRole: dto.assignedRole ?? existing.assignedRole,
          resolvedAt,
        },
        include: { notes: true, attachments: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'Complaint',
        entityId: updated.id,
        action: 'UPDATE',
        newValues: {
          status: updated.status,
          assignedRole: updated.assignedRole,
          assignedUserId: updated.assignedUserId,
          resolutionSummary: updated.resolutionSummary,
        },
      });

      return {
        id: updated.id,
        tenantId: updated.tenantId,
        trackingCode: updated.trackingCode,
        isAnonymous: updated.isAnonymous,
        submitterUserId: updated.submitterUserId,
        submitterRole: updated.submitterRole,
        category: updated.category as ComplaintCategory,
        type: updated.type as ComplaintType,
        priority: updated.priority as ComplaintPriority,
        status: updated.status as ComplaintStatus,
        assignedRole: updated.assignedRole,
        assignedUserId: updated.assignedUserId,
        title: updated.title,
        description: updated.description,
        resolutionSummary: updated.resolutionSummary,
        dueDate: updated.dueDate ? updated.dueDate.toISOString() : null,
        resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
        notes: updated.notes.map((n) => ({
          id: n.id,
          complaintId: n.complaintId,
          authorId: n.authorId,
          authorName: n.authorName,
          note: n.note,
          isInternal: n.isInternal,
          createdAt: n.createdAt.toISOString(),
        })),
        attachments: updated.attachments.map((att) => ({
          id: att.id,
          complaintId: att.complaintId,
          fileName: att.fileName,
          fileSize: att.fileSize,
          mimeType: att.mimeType,
          createdAt: att.createdAt.toISOString(),
        })),
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      };
    });
  }

  /**
   * Adds an internal staff investigation note. Strictly hidden from submitter.
   */
  async addInternalNote(
    tenantId: string,
    complaintId: string,
    dto: AddComplaintNoteDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ComplaintNoteDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const complaint = await tx.complaint.findUnique({
        where: { tenantId_id: { tenantId, id: complaintId } },
      });

      if (!complaint || complaint.deletedAt) {
        throw new NotFoundException('Complaint not found');
      }

      let resolvedAuthorName = 'Staff';
      if (tx.user && typeof tx.user.findUnique === 'function') {
        const author = await tx.user.findUnique({
          where: { tenantId_id: { tenantId, id: principal.userId } },
          select: { fullName: true },
        });
        if (author?.fullName) {
          resolvedAuthorName = author.fullName;
        }
      }

      const note = await tx.complaintNote.create({
        data: {
          tenantId,
          complaintId,
          authorId: principal.userId,
          authorName: resolvedAuthorName,
          note: dto.note.trim(),
          isInternal: dto.isInternal ?? true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'ComplaintNote',
        entityId: note.id,
        action: 'CREATE',
        newValues: { complaintId, isInternal: note.isInternal },
      });

      return {
        id: note.id,
        complaintId: note.complaintId,
        authorId: note.authorId,
        authorName: note.authorName,
        note: note.note,
        isInternal: note.isInternal,
        createdAt: note.createdAt.toISOString(),
      };
    });
  }

  private calculateDueDate(priority: ComplaintPriority): Date {
    const now = new Date();
    switch (priority) {
      case 'URGENT':
        return new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours
      case 'HIGH':
        return new Date(now.getTime() + 72 * 60 * 60 * 1000); // 3 days
      case 'LOW':
        return new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000); // 14 days
      case 'MEDIUM':
      default:
        return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days
    }
  }

  private verifyMagicBytes(buffer: Buffer, mimeType: string): boolean {
    if (buffer.length < 4) return false;

    // PDF: %PDF (0x25 0x50 0x44 0x46)
    if (mimeType === 'application/pdf') {
      return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
    }

    // JPEG: 0xFF 0xD8 0xFF
    if (mimeType === 'image/jpeg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }

    // PNG: 0x89 0x50 0x4E 0x47
    if (mimeType === 'image/png') {
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    }

    // DOCX / XLSX (ZIP-based): 0x50 0x4B 0x03 0x04
    if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) {
      return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
    }

    return false;
  }
}

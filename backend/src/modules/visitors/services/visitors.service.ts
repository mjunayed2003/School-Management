import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import crypto from 'node:crypto';
import type { Prisma, VisitorBlacklist, VisitorLog } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';
import type {
  CheckInVisitorDto,
  CheckOutVisitorDto,
  CreateBlacklistEntryDto,
  PreRegisterVisitorDto,
  QueryVisitorsDto,
} from '../dto/visitors.dto.js';
import type {
  DailyVisitorReport,
  VisitorBadgeDetail,
  VisitorBlacklistDetail,
  VisitorIdType,
  VisitorLogDetail,
  VisitorStatus,
} from '../visitors.types.js';

@Injectable()
export class VisitorsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Optional()
    @Inject('NotificationsPublicService')
    private readonly notificationsService?: NotificationsPublicService,
  ) {}

  /**
   * Pre-registers a visitor. Validates against blacklist and encrypts sensitive ID numbers.
   */
  async preRegisterVisitor(
    tenantId: string,
    dto: PreRegisterVisitorDto,
    principal: AuthenticatedPrincipal,
  ): Promise<VisitorLogDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      // 1. Blacklist check
      const blacklisted = await this.checkBlacklistMatch(
        tx,
        tenantId,
        dto.phone,
        dto.idNumber,
        dto.visitorName,
      );

      if (blacklisted) {
        throw new BadRequestException(
          `SECURITY ALERT: Visitor is on the institutional security blacklist: ${blacklisted.reason}`,
        );
      }

      // 2. Encrypt ID number & compute blind index
      let idNumberEncrypted: string | null = null;
      let idNumberBlindIndex: string | null = null;

      if (dto.idNumber) {
        idNumberEncrypted = this.fieldEncryption.encryptField(dto.idNumber.trim());
        idNumberBlindIndex = this.fieldEncryption.blindIndex(dto.idNumber.trim());
      }

      // 3. Resolve host name if possible
      const hostUserId = dto.hostUserId || principal.userId;
      const hostUser = await tx.user.findUnique({
        where: { tenantId_id: { tenantId, id: hostUserId } },
      });

      const hostName = hostUser?.fullName || 'Staff Member';

      // 4. Create visitor record
      const visitor = await tx.visitorLog.create({
        data: {
          tenantId,
          visitorName: dto.visitorName.trim(),
          phone: dto.phone.trim(),
          idType: dto.idType || null,
          idNumberEncrypted,
          idNumberBlindIndex,
          purpose: dto.purpose.trim(),
          hostUserId,
          hostName,
          hostDepartment: dto.hostDepartment ? dto.hostDepartment.trim() : null,
          status: 'PRE_REGISTERED',
          scheduledArrival: dto.scheduledArrival ? new Date(dto.scheduledArrival) : null,
          notes: dto.notes ? dto.notes.trim() : null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'VisitorLog',
        entityId: visitor.id,
        action: 'CREATE',
        newValues: {
          visitorName: visitor.visitorName,
          phone: visitor.phone,
          purpose: visitor.purpose,
        },
      });

      return this.mapVisitorDetail(visitor, dto.idNumber);
    });
  }

  /**
   * Gate Check-in: Checks blacklist, assigns badge number, records gate officer, notifies host.
   */
  async checkInVisitor(
    tenantId: string,
    visitorId: string,
    dto: CheckInVisitorDto,
    principal: AuthenticatedPrincipal,
  ): Promise<VisitorLogDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const visitor = await tx.visitorLog.findUnique({
        where: { tenantId_id: { tenantId, id: visitorId } },
      });

      if (!visitor || visitor.deletedAt) {
        throw new NotFoundException('Visitor log not found');
      }

      if (visitor.status === 'CHECKED_OUT' || visitor.status === 'CANCELLED') {
        throw new BadRequestException(`Cannot check in visitor with status ${visitor.status}`);
      }

      // Check blacklist again at the gate (including NID blind index)
      const blacklisted = await this.checkBlacklistMatch(
        tx,
        tenantId,
        visitor.phone,
        undefined,
        visitor.visitorName,
        visitor.idNumberBlindIndex,
      );

      if (blacklisted) {
        await tx.visitorLog.update({
          where: { tenantId_id: { tenantId, id: visitorId } },
          data: { status: 'DENIED', notes: `Entry denied: ${blacklisted.reason}` },
        });

        throw new BadRequestException(
          `SECURITY ALERT: Visitor is on the institutional blacklist. Entry denied! Reason: ${blacklisted.reason}`,
        );
      }

      const badgeNumber =
        dto.badgeNumber ||
        `V-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const updated = await tx.visitorLog.update({
        where: { tenantId_id: { tenantId, id: visitorId } },
        data: {
          status: 'CHECKED_IN',
          checkedInAt: new Date(),
          gateOfficerId: principal.userId,
          badgeNumber,
          hasPhotoConsent: dto.hasPhotoConsent ?? false,
          notes: dto.notes ? dto.notes.trim() : visitor.notes,
        },
      });

      // Host notification (only notify when a real host phone or email exists)
      if (this.notificationsService && updated.hostUserId) {
        try {
          const hostUser = await tx.user.findUnique({
            where: { tenantId_id: { tenantId, id: updated.hostUserId } },
            select: { phone: true, email: true },
          });
          let hostPhone: string | null = null;
          if (hostUser?.phone) {
            try {
              hostPhone = this.fieldEncryption.decryptField(hostUser.phone);
            } catch {
              hostPhone = hostUser.phone;
            }
          }
          if (hostPhone) {
            await this.notificationsService.sendSms(tenantId, {
              recipient: hostPhone,
              message: `Smart Campus: Your visitor ${updated.visitorName} has checked in at the campus gate (Badge: ${badgeNumber}).`,
              isMasking: true,
            });
          } else if (hostUser?.email) {
            await this.notificationsService.sendEmail(tenantId, {
              recipient: hostUser.email,
              subject: `Visitor Checked In: ${updated.visitorName}`,
              body: `Smart Campus: Your visitor ${updated.visitorName} has checked in at the campus gate (Badge: ${badgeNumber}).`,
            });
          }
        } catch {
          // notification non-blocking
        }
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'VisitorLog',
        entityId: visitorId,
        action: 'UPDATE',
        newValues: { status: 'CHECKED_IN', badgeNumber },
      });

      return this.mapVisitorDetail(updated);
    });
  }

  /**
   * Gate Check-out: Records check-out timestamp and closes visitor stay.
   */
  async checkOutVisitor(
    tenantId: string,
    visitorId: string,
    dto: CheckOutVisitorDto,
    principal: AuthenticatedPrincipal,
  ): Promise<VisitorLogDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const visitor = await tx.visitorLog.findUnique({
        where: { tenantId_id: { tenantId, id: visitorId } },
      });

      if (!visitor || visitor.deletedAt) {
        throw new NotFoundException('Visitor log not found');
      }

      if (visitor.status !== 'CHECKED_IN') {
        throw new BadRequestException('Only currently checked-in visitors can be checked out');
      }

      const updated = await tx.visitorLog.update({
        where: { tenantId_id: { tenantId, id: visitorId } },
        data: {
          status: 'CHECKED_OUT',
          checkedOutAt: new Date(),
          notes: dto.notes ? `${visitor.notes || ''} | ${dto.notes}` : visitor.notes,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'VisitorLog',
        entityId: visitorId,
        action: 'UPDATE',
        newValues: { status: 'CHECKED_OUT', checkedOutAt: updated.checkedOutAt },
      });

      return this.mapVisitorDetail(updated);
    });
  }

  /**
   * Cancels a pre-registered visitor before gate check-in.
   */
  async cancelVisitor(
    tenantId: string,
    visitorId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<VisitorLogDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const visitor = await tx.visitorLog.findUnique({
        where: { tenantId_id: { tenantId, id: visitorId } },
      });

      if (!visitor || visitor.deletedAt) {
        throw new NotFoundException('Visitor log not found');
      }

      if (visitor.status !== 'PRE_REGISTERED') {
        throw new BadRequestException('Only pre-registered visits can be cancelled');
      }

      const updated = await tx.visitorLog.update({
        where: { tenantId_id: { tenantId, id: visitorId } },
        data: { status: 'CANCELLED' },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'VisitorLog',
        entityId: visitorId,
        action: 'UPDATE',
        oldValues: { status: visitor.status },
        newValues: { status: 'CANCELLED' },
      });

      return this.mapVisitorDetail(updated);
    });
  }

  /**
   * Retrieves visitor log by ID with masked ID numbers.
   */
  async getVisitorById(
    tenantId: string,
    visitorId: string,
    _principal: AuthenticatedPrincipal,
  ): Promise<VisitorLogDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const visitor = await tx.visitorLog.findUnique({
        where: { tenantId_id: { tenantId, id: visitorId } },
      });

      if (!visitor || visitor.deletedAt) {
        throw new NotFoundException('Visitor log not found');
      }

      return this.mapVisitorDetail(visitor);
    });
  }

  /**
   * Generates printable visitor badge data with verification token.
   */
  async getVisitorBadge(
    tenantId: string,
    visitorId: string,
    _principal: AuthenticatedPrincipal,
  ): Promise<VisitorBadgeDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const visitor = await tx.visitorLog.findUnique({
        where: { tenantId_id: { tenantId, id: visitorId } },
      });

      if (!visitor || visitor.deletedAt) {
        throw new NotFoundException('Visitor log not found');
      }

      if (!visitor.badgeNumber) {
        throw new BadRequestException('Visitor has not been checked in or assigned a badge');
      }

      const todayStr = (visitor.checkedInAt || new Date()).toISOString().slice(0, 10);
      const expiresAt = new Date(`${todayStr}T18:00:00+06:00`).toISOString();

      const badgeToken = crypto
        .createHash('sha256')
        .update(`${tenantId}:${visitor.id}:${visitor.badgeNumber}`)
        .digest('hex')
        .slice(0, 32);

      return {
        badgeNumber: visitor.badgeNumber,
        visitorName: visitor.visitorName,
        purpose: visitor.purpose,
        hostName: visitor.hostName,
        validDate: todayStr,
        checkedInAt: visitor.checkedInAt ? visitor.checkedInAt.toISOString() : null,
        expiresAt,
        badgeToken,
      };
    });
  }

  /**
   * Lists visitors with pagination and filters.
   */
  async listVisitors(
    tenantId: string,
    query: QueryVisitorsDto,
    _principal: AuthenticatedPrincipal,
  ): Promise<{ data: VisitorLogDetail[]; total: number }> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const page = query.page && query.page > 0 ? query.page : 1;
      const limit = Math.min(query.limit && query.limit > 0 ? query.limit : 20, 100);
      const skip = (page - 1) * limit;

      const where: Prisma.VisitorLogWhereInput = {
        tenantId,
        deletedAt: null,
      };

      if (query.status) where.status = query.status;
      if (query.search) {
        where.OR = [
          { visitorName: { contains: query.search, mode: 'insensitive' } },
          { phone: { contains: query.search } },
          { badgeNumber: { contains: query.search, mode: 'insensitive' } },
          { purpose: { contains: query.search, mode: 'insensitive' } },
          { hostName: { contains: query.search, mode: 'insensitive' } },
          { hostDepartment: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      if (query.date) {
        const startOfDay = new Date(`${query.date}T00:00:00.000Z`);
        const endOfDay = new Date(`${query.date}T23:59:59.999Z`);
        where.createdAt = { gte: startOfDay, lte: endOfDay };
      }

      const [visitors, total] = await Promise.all([
        tx.visitorLog.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        tx.visitorLog.count({ where }),
      ]);

      return {
        data: visitors.map((v) => this.mapVisitorDetail(v)),
        total,
      };
    });
  }

  /**
   * Daily visitor report: counts and overstay monitoring.
   */
  async getDailyReport(
    tenantId: string,
    dateStr: string,
    _principal: AuthenticatedPrincipal,
  ): Promise<DailyVisitorReport> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const targetDate = dateStr || new Date().toISOString().slice(0, 10);
      const startOfDay = new Date(`${targetDate}T00:00:00.000Z`);
      const endOfDay = new Date(`${targetDate}T23:59:59.999Z`);

      const [visitorsToday, activeCheckedIn] = await Promise.all([
        tx.visitorLog.findMany({
          where: {
            tenantId,
            deletedAt: null,
            createdAt: { gte: startOfDay, lte: endOfDay },
          },
        }),
        tx.visitorLog.findMany({
          where: {
            tenantId,
            deletedAt: null,
            status: 'CHECKED_IN',
          },
        }),
      ]);

      const totalVisitorsToday = visitorsToday.length;
      const currentlyOnCampus = activeCheckedIn.filter(
        (v) => v.status === 'CHECKED_IN' && !v.checkedOutAt,
      );
      const checkedOutCount = visitorsToday.filter((v) => v.status === 'CHECKED_OUT').length;
      const deniedCount = visitorsToday.filter((v) => v.status === 'DENIED').length;

      // Overstay criteria: Checked in more than 8 hours ago without checkout
      const now = new Date();
      const eightHoursMs = 8 * 60 * 60 * 1000;
      const overstay = currentlyOnCampus.filter((v) => {
        if (!v.checkedInAt) return false;
        return now.getTime() - v.checkedInAt.getTime() > eightHoursMs;
      });

      return {
        date: targetDate,
        totalVisitorsToday,
        currentlyOnCampusCount: currentlyOnCampus.length,
        checkedOutCount,
        deniedCount,
        overstayVisitors: overstay.map((v) => this.mapVisitorDetail(v)),
      };
    });
  }

  /**
   * Adds an individual to the institutional visitor blacklist.
   */
  async addToBlacklist(
    tenantId: string,
    dto: CreateBlacklistEntryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<VisitorBlacklistDetail> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      let idNumberBlindIndex: string | null = null;
      if (dto.idNumber) {
        idNumberBlindIndex = this.fieldEncryption.blindIndex(dto.idNumber.trim());
      }

      const entry = await tx.visitorBlacklist.create({
        data: {
          tenantId,
          visitorName: dto.visitorName.trim(),
          phone: dto.phone ? dto.phone.trim() : null,
          idNumberBlindIndex,
          reason: dto.reason.trim(),
          isActive: true,
          createdById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'VisitorBlacklist',
        entityId: entry.id,
        action: 'CREATE',
        newValues: { visitorName: entry.visitorName, reason: entry.reason },
      });

      return {
        id: entry.id,
        tenantId: entry.tenantId,
        visitorName: entry.visitorName,
        phone: entry.phone,
        reason: entry.reason,
        isActive: entry.isActive,
        createdById: entry.createdById,
        createdAt: entry.createdAt.toISOString(),
      };
    });
  }

  /**
   * Lists active blacklist entries.
   */
  async listBlacklist(
    tenantId: string,
    _principal: AuthenticatedPrincipal,
  ): Promise<VisitorBlacklistDetail[]> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const list = await tx.visitorBlacklist.findMany({
        where: { tenantId, isActive: true },
        orderBy: { createdAt: 'desc' },
      });

      return list.map((b) => ({
        id: b.id,
        tenantId: b.tenantId,
        visitorName: b.visitorName,
        phone: b.phone,
        reason: b.reason,
        isActive: b.isActive,
        createdById: b.createdById,
        createdAt: b.createdAt.toISOString(),
      }));
    });
  }

  /**
   * Deactivates a blacklist record.
   */
  async removeFromBlacklist(
    tenantId: string,
    blacklistId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean }> {
    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      await tx.visitorBlacklist.update({
        where: { tenantId_id: { tenantId, id: blacklistId } },
        data: { isActive: false },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role ?? null,
        entityType: 'VisitorBlacklist',
        entityId: blacklistId,
        action: 'UPDATE',
        newValues: { isActive: false },
      });

      return { success: true };
    });
  }

  /**
   * Retention job: Purges visitor logs older than retention period (default 180 days).
   */
  async cleanupExpiredVisitorLogs(
    tenantId: string,
    retentionDays = 180,
  ): Promise<{ deletedCount: number }> {
    const cutoff = new Date(Date.now() - retentionDays * 86400000);

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const res = await tx.visitorLog.deleteMany({
        where: {
          tenantId,
          createdAt: { lt: cutoff },
        },
      });
      return { deletedCount: res.count };
    });
  }

  // --- Helper Methods ---

  private normalizePhone(phone: string): string {
    const cleaned = phone.replace(/[\s\-()]/g, '');
    if (cleaned.startsWith('+88')) return cleaned.slice(3);
    if (cleaned.startsWith('88') && cleaned.length === 13) return cleaned.slice(2);
    return cleaned;
  }

  private async checkBlacklistMatch(
    tx: Prisma.TransactionClient,
    tenantId: string,
    phone?: string,
    idNumber?: string,
    visitorName?: string,
    existingIdBlindIndex?: string | null,
  ): Promise<VisitorBlacklist | null> {
    const conditions: Prisma.VisitorBlacklistWhereInput[] = [];

    if (phone) {
      const cleanPhone = this.normalizePhone(phone);
      conditions.push({ phone });
      conditions.push({ phone: cleanPhone });
      conditions.push({ phone: `+88${cleanPhone}` });
    }

    if (idNumber) {
      const blindIndex = this.fieldEncryption.blindIndex(idNumber.trim());
      conditions.push({ idNumberBlindIndex: blindIndex });
    } else if (existingIdBlindIndex) {
      conditions.push({ idNumberBlindIndex: existingIdBlindIndex });
    }

    if (visitorName) {
      conditions.push({ visitorName: { equals: visitorName.trim(), mode: 'insensitive' } });
    }

    if (conditions.length === 0) return null;

    return tx.visitorBlacklist.findFirst({
      where: {
        tenantId,
        isActive: true,
        OR: conditions,
      },
    });
  }

  private mapVisitorDetail(v: VisitorLog, rawIdNumber?: string): VisitorLogDetail {
    let maskedId: string | null = null;
    if (rawIdNumber) {
      maskedId =
        rawIdNumber.length > 4
          ? '*'.repeat(rawIdNumber.length - 4) + rawIdNumber.slice(-4)
          : '****';
    } else if (v.idNumberEncrypted) {
      try {
        const decrypted = this.fieldEncryption.decryptField(v.idNumberEncrypted);
        maskedId =
          decrypted.length > 4 ? '*'.repeat(decrypted.length - 4) + decrypted.slice(-4) : '****';
      } catch {
        maskedId = '[Masked ID]';
      }
    }

    return {
      id: v.id,
      tenantId: v.tenantId,
      visitorName: v.visitorName,
      phone: v.phone,
      idType: v.idType as VisitorIdType | null,
      maskedIdNumber: maskedId,
      purpose: v.purpose,
      hostUserId: v.hostUserId,
      hostName: v.hostName,
      hostDepartment: v.hostDepartment,
      badgeNumber: v.badgeNumber,
      status: v.status as VisitorStatus,
      scheduledArrival: v.scheduledArrival ? v.scheduledArrival.toISOString() : null,
      checkedInAt: v.checkedInAt ? v.checkedInAt.toISOString() : null,
      checkedOutAt: v.checkedOutAt ? v.checkedOutAt.toISOString() : null,
      gateOfficerId: v.gateOfficerId,
      hasPhotoConsent: v.hasPhotoConsent,
      notes: v.notes,
      createdAt: (v.createdAt || new Date()).toISOString(),
      updatedAt: (v.updatedAt || v.createdAt || new Date()).toISOString(),
    };
  }
}

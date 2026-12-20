import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  DeactivateCardDto,
  EnrollCardDto,
  ReportLostCardDto,
} from '../dto/card-enrollment.dto.js';
import type { CardEnrollmentStatus, DeviceCardEnrollment } from '@prisma/client';

export interface CardHashResult {
  cardHash: string;
  cardLastFour: string;
}

@Injectable()
export class DeviceCardService {
  private readonly pepper: string;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {
    const key = this.configService.get('blindIndexKey');
    const unwrapped = key?.unwrap().trim();
    if (!unwrapped || unwrapped.length < 32) {
      throw new Error(
        'FATAL CONFIGURATION ERROR: BLIND_INDEX_KEY (min 32 chars) is required for RFID card hashing',
      );
    }
    this.pepper = unwrapped;
  }

  /**
   * Computes a keyed HMAC-SHA256 hash of the RFID UID.
   * Raw UID is NEVER stored in database, preventing card cloning leaks.
   */
  calculateCardHash(rawUid: string): CardHashResult {
    const normalized = rawUid
      .trim()
      .toUpperCase()
      .replace(/[^A-F0-9]/g, '');
    if (!normalized || normalized.length < 4) {
      throw new BadRequestException('Invalid RFID UID (minimum 4 hex characters required)');
    }

    const cardHash = crypto
      .createHmac('sha256', this.pepper)
      .update(`RFID_CARD_PEPPER:${normalized}`)
      .digest('hex');

    const cardLastFour = normalized.slice(-4);
    return { cardHash, cardLastFour };
  }

  /**
   * Enrolls an RFID card for a student or teacher.
   */
  async enrollCard(
    tenantId: string,
    dto: EnrollCardDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DeviceCardEnrollment> {
    if (dto.targetType === 'STUDENT' && !dto.studentId) {
      throw new BadRequestException('studentId is required when targetType is STUDENT');
    }
    if (dto.targetType === 'TEACHER' && !dto.teacherId) {
      throw new BadRequestException('teacherId is required when targetType is TEACHER');
    }

    const { cardHash, cardLastFour } = this.calculateCardHash(dto.rawCardUid);

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify entity exists in tenant
      if (dto.targetType === 'STUDENT' && dto.studentId) {
        const student = await tx.student.findFirst({
          where: { tenantId, id: dto.studentId },
        });
        if (!student) {
          throw new NotFoundException(`Student ${dto.studentId} not found`);
        }
      } else if (dto.targetType === 'TEACHER' && dto.teacherId) {
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, id: dto.teacherId },
        });
        if (!teacher) {
          throw new NotFoundException(`Teacher ${dto.teacherId} not found`);
        }
      }

      // 2. Check if this card hash is already active
      const existingCard = await tx.deviceCardEnrollment.findFirst({
        where: { tenantId, cardHash, status: 'ACTIVE' },
      });
      if (existingCard) {
        throw new ConflictException(
          `Card ending with ${cardLastFour} is already assigned and active in this institution`,
        );
      }

      // 3. Deactivate any prior active cards for the same person
      if (dto.targetType === 'STUDENT' && dto.studentId) {
        await tx.deviceCardEnrollment.updateMany({
          where: { tenantId, studentId: dto.studentId, status: 'ACTIVE' },
          data: {
            status: 'DEACTIVATED',
            deactivatedAt: new Date(),
            deactivationReason: 'Auto-replaced by new card enrollment',
          },
        });
      } else if (dto.targetType === 'TEACHER' && dto.teacherId) {
        await tx.deviceCardEnrollment.updateMany({
          where: { tenantId, teacherId: dto.teacherId, status: 'ACTIVE' },
          data: {
            status: 'DEACTIVATED',
            deactivatedAt: new Date(),
            deactivationReason: 'Auto-replaced by new card enrollment',
          },
        });
      }

      // 4. Enroll new card
      const enrollment = await tx.deviceCardEnrollment.create({
        data: {
          tenantId,
          cardHash,
          cardLastFour,
          targetType: dto.targetType,
          studentId: dto.targetType === 'STUDENT' && dto.studentId ? dto.studentId : null,
          teacherId: dto.targetType === 'TEACHER' && dto.teacherId ? dto.teacherId : null,
          status: 'ACTIVE',
        },
      });

      // 5. Audit log
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'CARD_ENROLLED',
        entityType: 'CARD_ENROLLMENT',
        entityId: enrollment.id,
        newValues: {
          targetType: dto.targetType,
          targetId: dto.studentId || dto.teacherId,
          cardLastFour,
        },
      });

      return enrollment;
    });
  }

  /**
   * Deactivates a card immediately.
   */
  async deactivateCard(
    tenantId: string,
    cardId: string,
    dto: DeactivateCardDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DeviceCardEnrollment> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const card = await tx.deviceCardEnrollment.findFirst({
        where: { tenantId, id: cardId },
      });

      if (!card) {
        throw new NotFoundException(`Card enrollment ${cardId} not found`);
      }

      const updated = await tx.deviceCardEnrollment.update({
        where: { tenantId_id: { tenantId, id: cardId } },
        data: {
          status: 'DEACTIVATED',
          deactivatedAt: new Date(),
          deactivationReason: dto.reason,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'CARD_DEACTIVATED',
        entityType: 'CARD_ENROLLMENT',
        entityId: cardId,
        newValues: {
          cardLastFour: card.cardLastFour,
          reason: dto.reason,
          status: 'DEACTIVATED',
        },
      });

      return updated;
    });
  }

  /**
   * Reports a card as lost, immediately revokes it, and optionally enrolls a replacement card.
   */
  async reportLostCard(
    tenantId: string,
    cardId: string,
    dto: ReportLostCardDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DeviceCardEnrollment & { replacementCard?: DeviceCardEnrollment }> {
    const replacementHashResult = dto.replacementRawCardUid?.trim()
      ? this.calculateCardHash(dto.replacementRawCardUid)
      : null;

    return this.tenantDb.run(tenantId, async (tx) => {
      const card = await tx.deviceCardEnrollment.findFirst({
        where: { tenantId, id: cardId },
      });

      if (!card) {
        throw new NotFoundException(`Card enrollment ${cardId} not found`);
      }

      if (replacementHashResult) {
        const collision = await tx.deviceCardEnrollment.findFirst({
          where: { tenantId, cardHash: replacementHashResult.cardHash },
        });
        if (collision) {
          throw new ConflictException(
            `Replacement card ending with ${replacementHashResult.cardLastFour} is already registered in this institution`,
          );
        }
      }

      const updated = await tx.deviceCardEnrollment.update({
        where: { tenantId_id: { tenantId, id: cardId } },
        data: {
          status: 'LOST',
          deactivatedAt: new Date(),
          deactivationReason: dto.reason ?? 'Reported lost',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'CARD_REPORTED_LOST',
        entityType: 'CARD_ENROLLMENT',
        entityId: cardId,
        newValues: {
          cardLastFour: card.cardLastFour,
          reason: dto.reason ?? 'Reported lost',
          status: 'LOST',
        },
      });

      if (!replacementHashResult) {
        return updated;
      }

      const replacementCard = await tx.deviceCardEnrollment.create({
        data: {
          tenantId,
          cardHash: replacementHashResult.cardHash,
          cardLastFour: replacementHashResult.cardLastFour,
          targetType: card.targetType,
          studentId: card.studentId,
          teacherId: card.teacherId,
          status: 'ACTIVE',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'CARD_ENROLLED',
        entityType: 'CARD_ENROLLMENT',
        entityId: replacementCard.id,
        newValues: {
          targetType: card.targetType,
          targetId: card.studentId || card.teacherId,
          cardLastFour: replacementHashResult.cardLastFour,
          replacedCardId: cardId,
        },
      });

      return { ...updated, replacementCard };
    });
  }

  /**
   * Resolves raw card UID to student or teacher if an active card exists.
   */
  async resolveCard(
    tenantId: string,
    rawUid: string,
  ): Promise<{
    targetType: 'STUDENT' | 'TEACHER';
    studentId?: string;
    teacherId?: string;
    enrollmentId: string;
  } | null> {
    const { cardHash } = this.calculateCardHash(rawUid);

    return this.tenantDb.run(tenantId, async (tx) => {
      const card = await tx.deviceCardEnrollment.findFirst({
        where: { tenantId, cardHash, status: 'ACTIVE' },
      });

      if (!card) {
        return null;
      }

      return {
        targetType: card.targetType as 'STUDENT' | 'TEACHER',
        ...(card.studentId ? { studentId: card.studentId } : {}),
        ...(card.teacherId ? { teacherId: card.teacherId } : {}),
        enrollmentId: card.id,
      };
    });
  }

  /**
   * Lists cards with student/teacher names, pagination, and search filtering.
   */
  async listCards(
    tenantId: string,
    query?: {
      page?: number;
      limit?: number;
      q?: string;
      studentId?: string;
      teacherId?: string;
      status?: CardEnrollmentStatus | string;
    },
  ): Promise<{ data: DeviceCardEnrollment[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const q = query?.q?.trim();

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query?.studentId) where.studentId = query.studentId;
      if (query?.teacherId) where.teacherId = query.teacherId;
      if (query?.status) where.status = query.status;
      if (q) {
        where.OR = [
          { cardLastFour: { contains: q, mode: 'insensitive' } },
          { student: { nameEn: { contains: q, mode: 'insensitive' } } },
          { student: { nameBn: { contains: q, mode: 'insensitive' } } },
          { student: { studentCode: { contains: q, mode: 'insensitive' } } },
          { teacher: { nameEn: { contains: q, mode: 'insensitive' } } },
          { teacher: { nameBn: { contains: q, mode: 'insensitive' } } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.deviceCardEnrollment.findMany({
          where,
          include: {
            student: { select: { id: true, nameEn: true, nameBn: true, studentCode: true } },
            teacher: { select: { id: true, nameEn: true, nameBn: true, designation: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.deviceCardEnrollment.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }
}

import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import crypto from 'node:crypto';
import type { IdCardHolderType, IdCardStatus, Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import { IdCardTokenService } from './id-card-token.service.js';
import { IdCardPdfService } from './id-card-pdf.service.js';
import type {
  DeactivateIdCardDto,
  GenerateBatchStudentIdCardsDto,
  GenerateSingleIdCardDto,
  ReissueIdCardDto,
} from '../dto/id-card.dto.js';
import type { IdCardRenderData, VerifyIdCardResult } from '../id-card.types.js';

@Injectable()
export class IdCardsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(IdCardTokenService)
    private readonly tokenService: IdCardTokenService,
    @Inject(IdCardPdfService)
    private readonly pdfService: IdCardPdfService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
  ) {}

  /**
   * Generates student ID cards in batch for a specific section.
   */
  async generateSectionBatch(
    tenantId: string,
    dto: GenerateBatchStudentIdCardsDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const section = await tx.section.findUnique({
        where: { tenantId_id: { tenantId, id: dto.sectionId } },
      });
      if (!section) throw new NotFoundException('Section not found');

      const students = await this.studentsService.listStudentsBySection(
        tenantId,
        dto.academicYearId,
        section.levelId,
        dto.sectionId,
      );

      if (students.length === 0) {
        throw new BadRequestException('No enrolled students found in this section');
      }

      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, name: true, nameEn: true, subdomain: true },
      });

      if (!tenant) throw new NotFoundException('Tenant not found');

      const now = new Date();
      const expiryDate = new Date();
      expiryDate.setMonth(expiryDate.getMonth() + dto.validityMonths);

      const yearString = now.getFullYear().toString();
      const createdCards = [];

      for (const enrolled of students) {
        // Deactivate previous active card if re-generating
        const existingActive = await tx.idCardRecord.findFirst({
          where: {
            tenantId,
            studentId: enrolled.id,
            status: 'ACTIVE',
          },
        });

        if (existingActive) {
          await tx.idCardRecord.update({
            where: { tenantId_id: { tenantId, id: existingActive.id } },
            data: {
              status: 'REPLACED',
              deactivationReason: 'Superceded by batch generation',
              deactivatedAt: now,
              deactivatedById: principal.userId,
            },
          });
        }

        const cardId = crypto.randomUUID();
        const randSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
        const cardNumber = `IDC-${yearString}-STU-${randSuffix}`;
        const opaqueSignedToken = this.tokenService.generateOpaqueToken(
          cardId,
          tenantId,
          expiryDate,
        );

        const card = await tx.idCardRecord.create({
          data: {
            id: cardId,
            tenantId,
            cardNumber,
            cardHolderType: 'STUDENT',
            studentId: enrolled.id,
            academicYearId: dto.academicYearId,
            sectionId: dto.sectionId,
            opaqueSignedToken,
            status: 'ACTIVE',
            issueDate: now,
            expiryDate,
            reissuedCount: existingActive ? existingActive.reissuedCount + 1 : 0,
            previousCardId: existingActive?.id ?? null,
            generatedById: principal.userId,
          },
        });

        createdCards.push(card);
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'IdCardRecord',
        entityId: createdCards[0]?.id || 'batch',
        action: 'CREATE',
        oldValues: null,
        newValues: {
          batchCount: createdCards.length,
          sectionId: dto.sectionId,
          academicYearId: dto.academicYearId,
        },
      });

      return {
        message: `Successfully generated ${createdCards.length} ID cards`,
        count: createdCards.length,
        cards: createdCards,
      };
    });
  }

  /**
   * Generates a single ID card for a student or staff member.
   */
  async generateSingleCard(
    tenantId: string,
    dto: GenerateSingleIdCardDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      const expiryDate = new Date();
      expiryDate.setMonth(expiryDate.getMonth() + dto.validityMonths);

      const yearString = now.getFullYear().toString();
      const holderPrefix = dto.holderType === 'STUDENT' ? 'STU' : 'STF';
      const randSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const cardNumber = `IDC-${yearString}-${holderPrefix}-${randSuffix}`;

      // Check existing active card
      const existing = await tx.idCardRecord.findFirst({
        where: dto.studentId
          ? { tenantId, studentId: dto.studentId, status: 'ACTIVE' }
          : { tenantId, userId: dto.userId!, status: 'ACTIVE' },
      });

      if (existing) {
        await tx.idCardRecord.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            status: 'REPLACED',
            deactivationReason: 'Superceded by single card generation',
            deactivatedAt: now,
            deactivatedById: principal.userId,
          },
        });
      }

      const cardId = crypto.randomUUID();
      const opaqueSignedToken = this.tokenService.generateOpaqueToken(cardId, tenantId, expiryDate);

      const card = await tx.idCardRecord.create({
        data: {
          id: cardId,
          tenantId,
          cardNumber,
          cardHolderType: dto.holderType,
          studentId: dto.studentId ?? null,
          userId: dto.userId ?? null,
          academicYearId: dto.academicYearId ?? null,
          sectionId: dto.sectionId ?? null,
          opaqueSignedToken,
          status: 'ACTIVE',
          issueDate: now,
          expiryDate,
          reissuedCount: existing ? existing.reissuedCount + 1 : 0,
          previousCardId: existing?.id ?? null,
          generatedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'IdCardRecord',
        entityId: card.id,
        action: 'CREATE',
        oldValues: null,
        newValues: {
          cardNumber: card.cardNumber,
          holderType: dto.holderType,
          studentId: dto.studentId,
          userId: dto.userId,
        },
      });

      return card;
    });
  }

  /**
   * Deactivates a card (lost, damaged, or left institution).
   * Once deactivated, the opaque token stops working immediately.
   */
  async deactivateCard(
    tenantId: string,
    cardId: string,
    dto: DeactivateIdCardDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const card = await tx.idCardRecord.findUnique({
        where: { tenantId_id: { tenantId, id: cardId } },
      });

      if (!card) {
        throw new NotFoundException('ID card not found');
      }

      if (card.status === 'DEACTIVATED') {
        throw new BadRequestException('Card is already deactivated');
      }

      const updated = await tx.idCardRecord.update({
        where: { tenantId_id: { tenantId, id: card.id } },
        data: {
          status: 'DEACTIVATED',
          deactivationReason: dto.reason,
          deactivatedAt: new Date(),
          deactivatedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'IdCardRecord',
        entityId: card.id,
        action: 'UPDATE',
        oldValues: { status: card.status },
        newValues: { status: 'DEACTIVATED', reason: dto.reason },
      });

      return updated;
    });
  }

  /**
   * Reissues an ID card (marks old as REPLACED and creates a new one).
   */
  async reissueCard(
    tenantId: string,
    cardId: string,
    dto: ReissueIdCardDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const previous = await tx.idCardRecord.findUnique({
        where: { tenantId_id: { tenantId, id: cardId } },
      });

      if (!previous) {
        throw new NotFoundException('Previous ID card not found');
      }

      const now = new Date();
      const expiryDate = new Date();
      expiryDate.setMonth(expiryDate.getMonth() + dto.validityMonths);

      // 1. Mark previous card as REPLACED
      await tx.idCardRecord.update({
        where: { tenantId_id: { tenantId, id: previous.id } },
        data: {
          status: 'REPLACED',
          deactivationReason: `Reissued: ${dto.reason}`,
          deactivatedAt: now,
          deactivatedById: principal.userId,
        },
      });

      // 2. Generate new card
      const newCardId = crypto.randomUUID();
      const yearString = now.getFullYear().toString();
      const holderPrefix = previous.cardHolderType === 'STUDENT' ? 'STU' : 'STF';
      const randSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const cardNumber = `IDC-${yearString}-${holderPrefix}-${randSuffix}`;

      const opaqueSignedToken = this.tokenService.generateOpaqueToken(
        newCardId,
        tenantId,
        expiryDate,
      );

      const newCard = await tx.idCardRecord.create({
        data: {
          id: newCardId,
          tenantId,
          cardNumber,
          cardHolderType: previous.cardHolderType,
          studentId: previous.studentId,
          userId: previous.userId,
          academicYearId: previous.academicYearId,
          sectionId: previous.sectionId,
          opaqueSignedToken,
          status: 'ACTIVE',
          issueDate: now,
          expiryDate,
          reissuedCount: previous.reissuedCount + 1,
          previousCardId: previous.id,
          generatedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'IdCardRecord',
        entityId: newCard.id,
        action: 'CREATE',
        oldValues: { previousCardId: previous.id, status: previous.status },
        newValues: {
          cardNumber: newCard.cardNumber,
          reissuedCount: newCard.reissuedCount,
          reason: dto.reason,
        },
      });

      return newCard;
    });
  }

  /**
   * PUBLIC, RATE-LIMITED Verification Endpoint.
   * Scanned from QR code on physical ID card.
   * Validates cryptographic signature and checks database status.
   * If deactivated, returns rejected status.
   */
  async verifyOpaqueTokenPublic(tenantId: string, token: string): Promise<VerifyIdCardResult> {
    const payload = this.tokenService.verifyOpaqueToken(token);
    if (!payload) {
      return {
        isValid: false,
        status: 'INVALID_TOKEN',
        message: 'Invalid or forged security token',
      };
    }

    if (payload.tenantId !== tenantId) {
      return {
        isValid: false,
        status: 'INVALID_TOKEN',
        message: 'Token does not match tenant',
      };
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const card = await tx.idCardRecord.findUnique({
        where: { tenantId_id: { tenantId, id: payload.cardId } },
        include: {
          student: true,
          user: true,
          tenant: true,
        },
      });

      if (!card) {
        return {
          isValid: false,
          status: 'NOT_FOUND',
          message: 'Card record not found in system',
        };
      }

      // Check if token in database matches exactly (prevents replay of replaced tokens)
      if (card.opaqueSignedToken !== token) {
        return {
          isValid: false,
          status: 'INVALID_TOKEN',
          message: 'Token has been revoked or invalidated',
        };
      }

      // Deactivated or Replaced Check
      if (card.status === 'DEACTIVATED') {
        return {
          isValid: false,
          status: 'DEACTIVATED',
          cardNumber: card.cardNumber,
          cardHolderType: card.cardHolderType,
          deactivationReason: card.deactivationReason,
          message: 'This ID card has been reported LOST or DEACTIVATED and is no longer valid.',
        };
      }

      if (card.status === 'REPLACED') {
        return {
          isValid: false,
          status: 'REPLACED',
          cardNumber: card.cardNumber,
          message: 'This card was replaced by a newly reissued card and is no longer valid.',
        };
      }

      if (card.status !== 'ACTIVE') {
        return {
          isValid: false,
          status: card.status,
          cardNumber: card.cardNumber,
          message: 'This ID card is not active and cannot be verified.',
        };
      }

      if (new Date() > card.expiryDate) {
        return {
          isValid: false,
          status: 'EXPIRED',
          cardNumber: card.cardNumber,
          expiryDate: card.expiryDate.toISOString().split('T')[0],
          message: 'This ID card has expired.',
        };
      }

      const rawHolderName =
        card.cardHolderType === 'STUDENT'
          ? card.student?.nameBn || card.student?.nameEn
          : card.user?.fullName || 'Staff Member';

      // Mask holder name for public endpoint to prevent student scraping
      const holderName = rawHolderName
        ? rawHolderName
            .split(/\s+/)
            .map((p) => (p.length <= 2 ? p[0] + '*' : p[0] + '*'.repeat(Math.min(p.length - 1, 4))))
            .join(' ')
        : '***';

      return {
        isValid: true,
        status: 'ACTIVE',
        cardNumber: card.cardNumber,
        cardHolderType: card.cardHolderType,
        holderName,
        institutionName: card.tenant.nameBn || card.tenant.name,
        issueDate: card.issueDate.toISOString().split('T')[0],
        expiryDate: card.expiryDate.toISOString().split('T')[0],
      };
    });
  }

  /**
   * Generates single ID card PDF.
   */
  async getIdCardPdf(tenantId: string, cardId: string): Promise<Buffer> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const card = await tx.idCardRecord.findUnique({
        where: { tenantId_id: { tenantId, id: cardId } },
        include: {
          student: true,
          user: true,
          tenant: true,
          section: { include: { level: true } },
        },
      });

      if (!card) {
        throw new NotFoundException('ID card not found');
      }

      if (card.status !== 'ACTIVE') {
        throw new BadRequestException(
          `Cannot download PDF for ID card with status ${card.status}. Reissue or use an ACTIVE card.`,
        );
      }

      const renderData = this.buildRenderData(card);
      return this.pdfService.generateSingleIdCardPdf(renderData);
    });
  }

  /**
   * Generates batch ID cards PDF for an entire section.
   */
  async getSectionBatchPdf(
    tenantId: string,
    sectionId: string,
    academicYearId: string,
  ): Promise<Buffer> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cards = await tx.idCardRecord.findMany({
        where: {
          tenantId,
          sectionId,
          academicYearId,
          status: 'ACTIVE',
        },
        include: {
          student: true,
          user: true,
          tenant: true,
          section: { include: { level: true } },
        },
        orderBy: { cardNumber: 'asc' },
      });

      if (cards.length === 0) {
        throw new NotFoundException('No active ID cards found for this section');
      }

      const renderDataList = cards.map((c) => this.buildRenderData(c));
      return this.pdfService.generateBatchIdCardsPdf(renderDataList);
    });
  }

  /**
   * Lists ID cards with pagination and filtering.
   */
  async listCards(
    tenantId: string,
    query: {
      sectionId?: string | undefined;
      studentId?: string | undefined;
      userId?: string | undefined;
      status?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const whereClause: Prisma.IdCardRecordWhereInput = {
        tenantId,
      };

      if (query.sectionId) whereClause.sectionId = query.sectionId;
      if (query.studentId) whereClause.studentId = query.studentId;
      if (query.userId) whereClause.userId = query.userId;
      if (query.status) whereClause.status = query.status as IdCardStatus;

      const [total, data] = await Promise.all([
        tx.idCardRecord.count({ where: whereClause }),
        tx.idCardRecord.findMany({
          where: whereClause,
          include: {
            student: { select: { studentCode: true, nameBn: true, nameEn: true } },
            user: { select: { fullName: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
      ]);

      return {
        data,
        meta: {
          page,
          limit,
          totalItems: total,
          totalPages: Math.ceil(total / limit),
          hasNextPage: page * limit < total,
          hasPreviousPage: page > 1,
        },
      };
    });
  }

  private buildRenderData(card: {
    cardNumber: string;
    cardHolderType: IdCardHolderType;
    opaqueSignedToken: string;
    issueDate: Date;
    expiryDate: Date;
    status: IdCardStatus;
    tenant: {
      subdomain: string;
      name: string;
      nameBn?: string | null;
      nameEn?: string | null;
    };
    student?: {
      nameBn?: string | null;
      nameEn?: string | null;
      studentCode?: string | null;
      rollNumber?: number | null;
      bloodGroup?: string | null;
      emergencyContactPhone?: string | null;
      photoUrl?: string | null;
    } | null;
    user?: {
      fullName?: string | null;
    } | null;
    section?: {
      name?: string | null;
      level?: {
        nameEn?: string | null;
        nameBn?: string | null;
      } | null;
    } | null;
  }): IdCardRenderData {
    const isStudent = card.cardHolderType === 'STUDENT';
    const verificationUrl = `https://${card.tenant.subdomain}.campus.bd/verify/idcard?token=${encodeURIComponent(card.opaqueSignedToken)}`;

    return {
      cardNumber: card.cardNumber,
      cardHolderType: card.cardHolderType,
      holderNameBn: isStudent
        ? card.student?.nameBn || card.student?.nameEn || 'শিক্ষার্থী'
        : card.user?.fullName || 'স্টাফ',
      holderNameEn: isStudent
        ? card.student?.nameEn || card.student?.nameBn || 'STUDENT'
        : card.user?.fullName || 'STAFF',
      codeOrDesignation: isStudent ? card.student?.studentCode || '' : 'STAFF',
      classLevelEn: card.section?.level?.nameEn,
      classLevelBn: card.section?.level?.nameBn,
      sectionName: card.section?.name,
      rollNumber: card.student?.rollNumber ?? null,
      bloodGroup: isStudent ? card.student?.bloodGroup : null,
      emergencyContact: isStudent ? card.student?.emergencyContactPhone : null,
      photoUrl: isStudent ? card.student?.photoUrl : null,
      institutionNameBn: card.tenant.nameBn || card.tenant.name,
      institutionNameEn: card.tenant.nameEn || card.tenant.name,
      issueDate: card.issueDate.toISOString().slice(0, 10),
      expiryDate: card.expiryDate.toISOString().slice(0, 10),
      opaqueSignedToken: card.opaqueSignedToken,
      verificationUrl,
      status: card.status,
    };
  }
}

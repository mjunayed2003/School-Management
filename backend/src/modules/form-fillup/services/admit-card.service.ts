import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { Prisma } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { getPlatformPublicOrigin } from '../../../core/tenancy/tenant-resolver.service.js';
import { AdmitCardPdfService } from './admit-card-pdf.service.js';
import type { IssueAdmitCardDto, ReissueAdmitCardDto } from '../dto/admit-card.dto.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { AdmitCardVerificationResult } from '../form-fillup.types.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';

@Injectable()
export class AdmitCardService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AdmitCardPdfService)
    private readonly admitCardPdfService: AdmitCardPdfService,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsService?: StudentsPublicService,
  ) {}

  async issueAdmitCard(
    tenantId: string,
    dto: IssueAdmitCardDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const form = await tx.examFormFillup.findFirst({
        where: { tenantId, id: dto.formFillupId },
        include: {
          window: true,
          combination: true,
          subjectChoice: true,
        },
      });

      if (!form) {
        throw new NotFoundException(`Exam form fill-up '${dto.formFillupId}' not found`);
      }

      // Check payment and approval status
      const isPaid = form.paymentStatus === 'PAID';
      const isFree = form.feeAmountPoisha === 0n;
      if (!isPaid && !isFree) {
        throw new BadRequestException('Cannot issue admit card: exam form fill-up fee is unpaid');
      }

      if (form.status === 'REJECTED') {
        throw new BadRequestException('Cannot issue admit card for a rejected form fill-up');
      }

      // Check if already issued
      const existing = await tx.admitCard.findFirst({
        where: { tenantId, formFillupId: form.id },
      });
      if (existing) {
        throw new ConflictException(
          `Admit card has already been issued for this form fill-up: ${existing.admitCardNumber}`,
        );
      }

      // 1. Gap-free sequential numbering per year
      const year = new Date().getFullYear();
      let lastNumber = 1;

      const rawRows = await tx.$queryRaw<Array<{ last_number: number }>>(
        Prisma.sql`
          INSERT INTO "admit_card_sequences" ("tenant_id", "year", "last_number")
          VALUES (${tenantId}::uuid, ${year}, 1)
          ON CONFLICT ("tenant_id", "year")
          DO UPDATE SET "last_number" = "admit_card_sequences"."last_number" + 1
          RETURNING "last_number"
        `,
      );

      if (rawRows && rawRows.length > 0 && rawRows[0]?.last_number !== undefined) {
        lastNumber = Number(rawRows[0].last_number);
      }

      const seqStr = String(lastNumber).padStart(6, '0');
      const admitCardNumber = `ADM-${year}-${seqStr}`;

      // 2. Cryptographically unguessable verification token
      const verificationToken = randomBytes(32).toString('hex');
      const verificationUrl = `${getPlatformPublicOrigin()}/verify/admit-card?token=${verificationToken}`;

      // 3. Create AdmitCard record
      const admitCard = await tx.admitCard.create({
        data: {
          tenantId,
          formFillupId: form.id,
          studentId: form.studentId,
          admitCardNumber,
          verificationToken,
          qrPayload: verificationUrl,
          centerName: dto.centerName ?? null,
          centerCode: dto.centerCode ?? null,
          issuedById: principal.userId,
          reissueCount: 0,
          isValid: true,
        },
      });

      // 4. Update form status
      await tx.examFormFillup.update({
        where: { tenantId_id: { tenantId, id: form.id } },
        data: {
          status: 'ADMIT_ISSUED',
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'ADMIT_CARD_ISSUED',
          entityType: 'AdmitCard',
          entityId: admitCard.id,
          newValues: {
            formFillupId: form.id,
            admitCardNumber,
            centerName: dto.centerName ?? null,
            centerCode: dto.centerCode ?? null,
          },
        },
      });

      return admitCard;
    });
  }

  async reissueAdmitCard(
    tenantId: string,
    admitCardId: string,
    dto: ReissueAdmitCardDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const card = await tx.admitCard.findFirst({
        where: { tenantId, id: admitCardId },
      });
      if (!card) {
        throw new NotFoundException(`Admit card '${admitCardId}' not found`);
      }

      const previousToken = card.verificationToken;
      const newToken = randomBytes(32).toString('hex');
      const newVerificationUrl = `${getPlatformPublicOrigin()}/verify/admit-card?token=${newToken}`;

      // Log reissue
      await tx.admitCardReissueLog.create({
        data: {
          tenantId,
          admitCardId: card.id,
          reissuedById: principal.userId,
          reason: dto.reason,
          previousVerificationToken: previousToken,
          newVerificationToken: newToken,
        },
      });

      // Update admit card
      const updatedCard = await tx.admitCard.update({
        where: { tenantId_id: { tenantId, id: card.id } },
        data: {
          verificationToken: newToken,
          qrPayload: newVerificationUrl,
          reissueCount: card.reissueCount + 1,
          lastReissueReason: dto.reason,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'ADMIT_CARD_REISSUED',
          entityType: 'AdmitCard',
          entityId: card.id,
          newValues: {
            admitCardNumber: card.admitCardNumber,
            reissueCount: updatedCard.reissueCount,
            reason: dto.reason,
          },
        },
      });

      return updatedCard;
    });
  }

  async verifyAdmitCardToken(
    tenantId: string,
    token: string,
  ): Promise<AdmitCardVerificationResult> {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const card = await tx.admitCard.findFirst({
        where: { tenantId, verificationToken: token },
        include: {
          formFillup: {
            include: {
              window: true,
            },
          },
        },
      });

      if (!card || !card.isValid) {
        return { isValid: false };
      }

      let studentName = 'Student';
      let studentCode = 'STU';
      if (this.studentsService) {
        const student = await this.studentsService.getStudentById(tenantId, card.studentId);
        if (student) {
          studentName = student.nameEn;
          studentCode = student.studentCode;
        }
      }

      return {
        isValid: true,
        admitCardNumber: card.admitCardNumber,
        studentCode,
        studentName,
        examType: card.formFillup.window.examType,
        session: new Date(card.formFillup.window.startDate).getFullYear().toString(),
        centerName: card.centerName ?? undefined,
        centerCode: card.centerCode ?? undefined,
        issueDate: card.issuedAt.toISOString(),
        reissueCount: card.reissueCount,
      };
    });
  }

  async generateAdmitCardPdf(
    tenantId: string,
    admitCardId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<Buffer> {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const card = await tx.admitCard.findFirst({
        where: { tenantId, id: admitCardId },
        include: {
          formFillup: {
            include: {
              window: true,
              combination: true,
              subjectChoice: true,
            },
          },
        },
      });

      if (!card) {
        throw new NotFoundException(`Admit card '${admitCardId}' not found`);
      }

      // Security check: Student or guardian can only access own child's admit card
      const role = (principal.role ?? '').toUpperCase();
      if (role === 'STUDENT') {
        if (this.studentsService && typeof this.studentsService.getStudentByUserId === 'function') {
          const profile = await this.studentsService.getStudentByUserId(tenantId, principal.userId);
          if (!profile || card.studentId !== profile.id) {
            throw new ForbiddenException('You are not authorized to download this admit card');
          }
        } else if (card.studentId !== principal.userId) {
          throw new ForbiddenException('You are not authorized to download this admit card');
        }
      } else if (role === 'GUARDIAN') {
        if (
          this.studentsService &&
          typeof this.studentsService.getLinkedGuardianIdsForStudent === 'function'
        ) {
          const linkedGuardians = await this.studentsService.getLinkedGuardianIdsForStudent(
            tenantId,
            card.studentId,
          );
          if (!linkedGuardians.includes(principal.userId)) {
            throw new ForbiddenException('You are not authorized to download this admit card');
          }
        }
      } else {
        const staffAllowed = new Set([
          'SUPER_ADMIN',
          'OWNER',
          'PRINCIPAL',
          'ADMIN',
          'TEACHER',
          'STAFF',
        ]);
        if (!staffAllowed.has(role)) {
          throw new ForbiddenException('You are not authorized to download this admit card');
        }
      }

      let studentNameEn = 'Student Name';
      let studentNameBn = 'শিক্ষার্থীর নাম';
      let studentCode = 'STU';
      let rollNumber = 'N/A';

      if (this.studentsService) {
        const student = await this.studentsService.getStudentById(tenantId, card.studentId);
        if (student) {
          studentNameEn = student.nameEn;
          studentNameBn = student.nameBn;
          studentCode = student.studentCode;
          rollNumber = student.currentRollNumber ?? 'N/A';
        }
      }

      // Fetch board reg
      const reg = await tx.boardRegistration.findFirst({
        where: { tenantId, studentId: card.studentId, examType: card.formFillup.window.examType },
      });

      const subjects: { code: string; nameEn: string; nameBn?: string; type: string }[] = [];
      if (card.formFillup.combination) {
        const comp =
          (card.formFillup.combination.compulsorySubjects as Array<{
            code: string;
            nameEn: string;
            nameBn?: string;
          }>) || [];
        for (const c of comp) {
          subjects.push({
            code: c.code,
            nameEn: c.nameEn,
            ...(c.nameBn ? { nameBn: c.nameBn } : {}),
            type: 'COMPULSORY',
          });
        }
      }
      if (card.formFillup.subjectChoice) {
        const electives = (card.formFillup.subjectChoice.selectedElectives as string[]) || [];
        for (const el of electives) {
          subjects.push({ code: el, nameEn: `Elective (${el})`, type: 'ELECTIVE' });
        }
        if (card.formFillup.subjectChoice.fourthSubject) {
          subjects.push({
            code: card.formFillup.subjectChoice.fourthSubject,
            nameEn: `4th Subject (${card.formFillup.subjectChoice.fourthSubject})`,
            type: '4TH_SUBJECT',
          });
        }
      }

      return this.admitCardPdfService.generateAdmitCardPdf({
        admitCardNumber: card.admitCardNumber,
        verificationToken: card.verificationToken,
        verificationUrl: card.qrPayload,
        studentCode,
        studentNameEn,
        studentNameBn,
        rollNumber,
        registrationNumber: reg ? 'REG-' + reg.session : 'N/A',
        examType: card.formFillup.window.examType,
        session: reg?.session ?? String(new Date().getFullYear()),
        stream: card.formFillup.combination?.stream ?? 'GENERAL',
        centerName: card.centerName,
        centerCode: card.centerCode,
        subjects,
        institutionNameEn: 'Smart Campus Academy',
        institutionNameBn: 'স্মার্ট ক্যাম্পাস একাডেমি',
        reissueCount: card.reissueCount,
      });
    });
  }
}

import * as crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { FeeStructurePublicApi } from '../../fee-structure/fee-structure.public-api.js';
import {
  ALLOWED_STATUS_TRANSITIONS,
  type MinimalPublicStatusResponse,
  type PublicApplicationSubmissionResult,
} from '../admissions.types.js';
import type {
  CreateAdmissionCycleDto,
  UpdateAdmissionCycleDto,
} from '../dto/admission-cycle.dto.js';
import type {
  EnrollApplicantDto,
  EnterTestMarksDto,
  PublicApplyDto,
  StatusCheckDto,
  UpdateApplicationStatusDto,
} from '../dto/admission-application.dto.js';
import type { GenerateMeritListDto, UnfreezeMeritListDto } from '../dto/merit-list.dto.js';
import { AdmissionFileService } from './admission-file.service.js';
import { AntiBotService } from './anti-bot.service.js';
import { MeritEngineService, type CandidateMeritInput } from './merit-engine.service.js';

@Injectable()
export class AdmissionsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AntiBotService)
    private readonly antiBotService: AntiBotService,
    @Inject(AdmissionFileService)
    private readonly fileService: AdmissionFileService,
    @Inject(MeritEngineService)
    private readonly meritEngine: MeritEngineService,
    @Inject('StudentsPublicService')
    private readonly studentsPublicService: StudentsPublicService,
    @Inject('GuardiansPublicService')
    private readonly guardiansPublicService: GuardiansPublicService,
    @Optional()
    @Inject('FeeStructurePublicApi')
    private readonly feeStructurePublicApi?: FeeStructurePublicApi,
  ) {}

  private readonly statusCheckFailures = new Map<string, { count: number; lockedUntil: number }>();

  // ============================================================================
  // 1. ADMISSION CYCLES (Staff & Public Discovery)
  // ============================================================================

  async createCycle(
    tenantId: string,
    dto: CreateAdmissionCycleDto,
    principal: AuthenticatedPrincipal,
  ) {
    const openDate = new Date(dto.openDate);
    const closeDate = new Date(dto.closeDate);

    if (closeDate <= openDate) {
      throw new BadRequestException('Cycle close date must be after open date');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // Validate academic year & level exist in tenant
      const [year, level] = await Promise.all([
        tx.academicYear.findFirst({
          where: { tenantId, id: dto.academicYearId, deletedAt: null },
        }),
        tx.level.findFirst({
          where: { tenantId, id: dto.levelId, deletedAt: null },
        }),
      ]);

      if (!year) throw new NotFoundException('Academic year not found');
      if (!level) throw new NotFoundException('Level not found');

      const cycle = await tx.admissionCycle.create({
        data: {
          tenantId,
          academicYearId: dto.academicYearId,
          levelId: dto.levelId,
          name: dto.name,
          nameBn: dto.nameBn ?? null,
          openDate,
          closeDate,
          seatCount: dto.seatCount,
          applicationFee: BigInt(dto.applicationFee ?? 0),
          feePlanId: dto.feePlanId ?? null,
          requiredDocuments: (dto.requiredDocuments ?? []) as unknown as Prisma.InputJsonValue,
          eligibilityRules: (dto.eligibilityRules ?? {}) as unknown as Prisma.InputJsonValue,
          status: dto.status ?? 'DRAFT',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADMISSION_CYCLE_CREATED',
        entityType: 'AdmissionCycle',
        entityId: cycle.id,
        oldValues: null,
        newValues: {
          name: cycle.name,
          openDate: cycle.openDate.toISOString(),
          closeDate: cycle.closeDate.toISOString(),
          seatCount: cycle.seatCount,
        },
      });

      return {
        ...cycle,
        applicationFee: Number(cycle.applicationFee),
      };
    });
  }

  async getCycles(tenantId: string, status?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.AdmissionCycleWhereInput = {
        tenantId,
        deletedAt: null,
      };
      if (status) {
        where.status = status as Prisma.EnumAdmissionCycleStatusFilter;
      }

      const cycles = await tx.admissionCycle.findMany({
        where,
        include: {
          academicYear: { select: { id: true, name: true } },
          level: { select: { id: true, name: true, nameBn: true } },
        },
        orderBy: { openDate: 'desc' },
      });

      return cycles.map((c) => ({
        ...c,
        applicationFee: Number(c.applicationFee),
      }));
    });
  }

  async getPublicOpenCycles(tenantId: string) {
    const now = new Date();
    return this.tenantDb.run(tenantId, async (tx) => {
      const cycles = await tx.admissionCycle.findMany({
        where: {
          tenantId,
          status: 'OPEN',
          deletedAt: null,
          openDate: { lte: now },
          closeDate: { gte: now },
        },
        select: {
          id: true,
          name: true,
          nameBn: true,
          openDate: true,
          closeDate: true,
          seatCount: true,
          applicationFee: true,
          requiredDocuments: true,
          eligibilityRules: true,
          level: { select: { id: true, name: true, nameBn: true } },
          academicYear: { select: { id: true, name: true } },
        },
        orderBy: { closeDate: 'asc' },
      });

      return cycles.map((c) => ({
        ...c,
        applicationFee: Number(c.applicationFee),
        applicationFeePoisha: Number(c.applicationFee),
      }));
    });
  }

  async updateCycle(
    tenantId: string,
    cycleId: string,
    dto: UpdateAdmissionCycleDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.admissionCycle.findFirst({
        where: { tenantId, id: cycleId, deletedAt: null },
      });
      if (!existing) throw new NotFoundException('Admission cycle not found');

      const data: Prisma.AdmissionCycleUpdateInput = {};
      if (dto.name !== undefined) data.name = dto.name;
      if (dto.nameBn !== undefined) data.nameBn = dto.nameBn;
      if (dto.openDate !== undefined) data.openDate = new Date(dto.openDate);
      if (dto.closeDate !== undefined) data.closeDate = new Date(dto.closeDate);
      if (dto.seatCount !== undefined) data.seatCount = dto.seatCount;
      if (dto.applicationFee !== undefined) data.applicationFee = BigInt(dto.applicationFee);
      if (dto.requiredDocuments !== undefined) data.requiredDocuments = dto.requiredDocuments;
      if (dto.eligibilityRules !== undefined) data.eligibilityRules = dto.eligibilityRules;
      if (dto.status !== undefined) data.status = dto.status;

      const updated = await tx.admissionCycle.update({
        where: { tenantId_id: { tenantId, id: cycleId } },
        data,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADMISSION_CYCLE_UPDATED',
        entityType: 'AdmissionCycle',
        entityId: cycleId,
        oldValues: { status: existing.status, seatCount: existing.seatCount },
        newValues: { status: updated.status, seatCount: updated.seatCount },
      });

      return {
        ...updated,
        applicationFee: Number(updated.applicationFee),
      };
    });
  }

  // ============================================================================
  // 2. PUBLIC APPLICATION FORM & STATUS CHECK
  // ============================================================================

  /**
   * Generates a cryptographically secure, unguessable tracking code.
   * Format: ADM-<YEAR>-<8-HEX> (e.g. ADM-2026-F9A2B81C)
   * 32 bits = >4.2 billion combinations per year per tenant.
   */
  generateTrackingCode(year = new Date().getFullYear()): string {
    const entropy = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `ADM-${year}-${entropy}`;
  }

  async publicApply(
    tenantId: string,
    dto: PublicApplyDto,
    clientIp?: string,
  ): Promise<PublicApplicationSubmissionResult> {
    // 1. Anti-bot & honeypot defense
    await this.antiBotService.verifySubmission({
      hpWebsite: dto.hpWebsite ?? undefined,
      botToken: dto.botToken ?? undefined,
      clientIp,
    });

    const now = new Date();

    return this.tenantDb.run(tenantId, async (tx) => {
      // 2. Verify cycle is open and active
      const cycle = await tx.admissionCycle.findFirst({
        where: {
          tenantId,
          id: dto.cycleId,
          deletedAt: null,
        },
        include: {
          level: { select: { id: true, name: true } },
        },
      });

      if (!cycle) {
        throw new NotFoundException('Admission cycle not found');
      }

      if (cycle.status !== 'OPEN') {
        throw new BadRequestException('Admission cycle is not currently open for submissions');
      }

      if (now < cycle.openDate || now > cycle.closeDate) {
        throw new BadRequestException('Application deadline has passed or cycle is not yet active');
      }

      // 3. Process, optimize, and store uploaded documents (Cloudflare R2 or local fallback)
      const storedDocuments: Array<ReturnType<AdmissionFileService['processAndStoreDocument']>> =
        [];
      if (dto.documents && dto.documents.length > 0) {
        for (const doc of dto.documents) {
          const stored = await this.fileService.processAndStoreDocumentAsync(
            tenantId,
            doc.documentType,
            doc.fileName,
            doc.contentBase64,
          );
          storedDocuments.push(stored);
        }
      }

      // 4. Generate unique tracking code
      let trackingCode = this.generateTrackingCode();
      let exists = await tx.admissionApplication.findFirst({
        where: { tenantId, trackingCode },
      });
      while (exists) {
        trackingCode = this.generateTrackingCode();
        exists = await tx.admissionApplication.findFirst({
          where: { tenantId, trackingCode },
        });
      }

      // 5. Encrypt sensitive PII fields (Application-level AES-256-GCM + Blind Index)
      const encryptedBirthRegNo = this.fieldEncryption.encryptField(dto.birthRegNo);
      const birthRegNoBidx = this.fieldEncryption.blindIndex(dto.birthRegNo, 'birth_reg_no');

      const encryptedPhone = this.fieldEncryption.encryptField(dto.guardianPhone);
      const phoneBidx = this.fieldEncryption.blindIndex(dto.guardianPhone, 'phone');

      // Extract last 4 digits for 2nd factor verification
      const normalizedDigits = dto.guardianPhone.replace(/\D/g, '');
      const guardianPhoneLast4 = normalizedDigits.slice(-4);

      let encryptedNid: string | null = null;
      let nidBidx: string | null = null;
      if (dto.guardianNid) {
        encryptedNid = this.fieldEncryption.encryptField(dto.guardianNid);
        nidBidx = this.fieldEncryption.blindIndex(dto.guardianNid, 'nid');
      }

      // 6. Create application record
      const application = await tx.admissionApplication.create({
        data: {
          tenantId,
          cycleId: cycle.id,
          trackingCode,
          status: 'SUBMITTED',
          nameEn: dto.nameEn,
          nameBn: dto.nameBn,
          nameAr: dto.nameAr ?? null,
          dateOfBirth: new Date(dto.dateOfBirth),
          gender: dto.gender,
          religion: dto.religion ?? null,
          bloodGroup: dto.bloodGroup ?? null,
          birthRegNo: encryptedBirthRegNo,
          birthRegNoBidx,
          address: dto.address ? (dto.address as Prisma.InputJsonValue) : Prisma.JsonNull,
          previousSchool: dto.previousSchool ?? null,
          previousGpa:
            dto.previousGpa !== undefined && dto.previousGpa !== null ? dto.previousGpa : null,
          categoryId: dto.categoryId ?? null,
          guardianNameEn: dto.guardianNameEn,
          guardianNameBn: dto.guardianNameBn ?? null,
          guardianRelationship: dto.guardianRelationship ?? 'FATHER',
          guardianPhone: encryptedPhone,
          guardianPhoneBidx: phoneBidx,
          guardianPhoneLast4,
          guardianNid: encryptedNid,
          guardianNidBidx: nidBidx,
        },
      });

      // 7. Store attached documents
      for (const doc of storedDocuments) {
        await tx.admissionDocument.create({
          data: {
            tenantId,
            applicationId: application.id,
            documentType: doc.documentType,
            fileName: doc.fileName,
            fileSize: doc.fileSize,
            mimeType: doc.mimeType,
            storagePath: doc.storagePath,
          },
        });
      }

      // 8. Record initial workflow log entry
      await tx.admissionWorkflowLog.create({
        data: {
          tenantId,
          applicationId: application.id,
          fromStatus: 'SUBMITTED',
          toStatus: 'SUBMITTED',
          actorId: 'PUBLIC_APPLICANT',
          actorType: 'PUBLIC',
          note: 'Online application submitted via public portal',
        },
      });

      // 9. Append-only audit record
      await this.auditService.record(tx, {
        tenantId,
        userId: null,
        actorRole: 'ANONYMOUS_PUBLIC',
        action: 'ADMISSION_APPLICATION_SUBMITTED',
        entityType: 'AdmissionApplication',
        entityId: application.id,
        oldValues: null,
        newValues: {
          trackingCode,
          cycleId: cycle.id,
          applicantNameEn: application.nameEn,
          documentsCount: storedDocuments.length,
        },
      });

      return {
        trackingCode,
        status: application.status,
        appliedAt: application.createdAt.toISOString(),
        applicantNameEn: application.nameEn,
        cycleName: cycle.name,
        message:
          'Your application has been received successfully. Keep your tracking code safe for status inquiries.',
      };
    });
  }

  /**
   * Status check requiring tracking code AND 2nd factor (guardian phone last 4 digits).
   * Returns minimal non-sensitive data (no phone, no NID, no birth certificate number).
   */
  async publicStatusCheck(
    tenantId: string,
    dto: StatusCheckDto,
  ): Promise<MinimalPublicStatusResponse> {
    const lockKey = `${tenantId}:${dto.trackingCode.toUpperCase()}`;
    const now = Date.now();
    const existingLock = this.statusCheckFailures.get(lockKey);

    if (existingLock && existingLock.lockedUntil > now) {
      throw new HttpException(
        'Too many failed verification attempts for this application tracking code. Please try again in 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const application = await tx.admissionApplication.findFirst({
        where: {
          tenantId,
          trackingCode: dto.trackingCode,
          deletedAt: null,
        },
        include: {
          cycle: { select: { name: true } },
          workflowLogs: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { note: true },
          },
        },
      });

      // Equalized rejection if not found or if 2nd factor phone digits mismatch
      if (!application || application.guardianPhoneLast4 !== dto.phoneLast4) {
        const current = this.statusCheckFailures.get(lockKey) ?? { count: 0, lockedUntil: 0 };
        const newCount = current.count + 1;
        if (newCount >= 5) {
          this.statusCheckFailures.set(lockKey, {
            count: newCount,
            lockedUntil: now + 15 * 60 * 1000,
          });
        } else {
          this.statusCheckFailures.set(lockKey, { count: newCount, lockedUntil: 0 });
        }
        throw new NotFoundException('Application not found or verification details incorrect');
      }

      // Successful verification resets failed counter
      this.statusCheckFailures.delete(lockKey);

      return {
        trackingCode: application.trackingCode,
        status: application.status,
        applicantNameEn: application.nameEn,
        cycleName: application.cycle.name,
        appliedAt: application.createdAt.toISOString(),
        testScheduledAt: application.testScheduledAt
          ? application.testScheduledAt.toISOString()
          : null,
        testVenue: application.testVenue,
        testRollNumber: application.testRollNumber,
        note: application.workflowLogs[0]?.note ?? null,
      };
    });
  }

  // ============================================================================
  // 3. WORKFLOW STATE TRANSITIONS & TEST MARKS ENTRY
  // ============================================================================

  async updateApplicationStatus(
    tenantId: string,
    applicationId: string,
    dto: UpdateApplicationStatusDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const application = await tx.admissionApplication.findFirst({
        where: { tenantId, id: applicationId, deletedAt: null },
      });

      if (!application) {
        throw new NotFoundException('Application not found');
      }

      const currentStatus = application.status;
      const targetStatus = dto.toStatus;

      // Validate allowed transition
      const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus];
      if (!allowed || !allowed.includes(targetStatus)) {
        throw new BadRequestException(
          `Invalid workflow transition from ${currentStatus} to ${targetStatus}`,
        );
      }

      // Update application
      const updated = await tx.admissionApplication.update({
        where: { tenantId_id: { tenantId, id: applicationId } },
        data: { status: targetStatus },
      });

      // Write workflow history log
      await tx.admissionWorkflowLog.create({
        data: {
          tenantId,
          applicationId,
          fromStatus: currentStatus,
          toStatus: targetStatus,
          actorId: principal.userId,
          actorType: 'STAFF',
          note: dto.note ?? null,
        },
      });

      // Audit log
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADMISSION_STATUS_UPDATED',
        entityType: 'AdmissionApplication',
        entityId: applicationId,
        oldValues: { status: currentStatus },
        newValues: { status: targetStatus, note: dto.note },
      });

      return updated;
    });
  }

  async updateApplicationDetails(
    tenantId: string,
    applicationId: string,
    dto: import('../dto/admission-application.dto.js').UpdateApplicationDetailsDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const application = await tx.admissionApplication.findFirst({
        where: { tenantId, id: applicationId, deletedAt: null },
      });

      if (!application) {
        throw new NotFoundException('Application not found');
      }

      if (application.status === 'ENROLLED') {
        throw new BadRequestException('Cannot edit details of an already enrolled applicant');
      }

      const updateData: Prisma.AdmissionApplicationUpdateInput = {};

      if (dto.nameEn !== undefined) updateData.nameEn = dto.nameEn;
      if (dto.nameBn !== undefined) updateData.nameBn = dto.nameBn;
      if (dto.nameAr !== undefined) updateData.nameAr = dto.nameAr;
      if (dto.dateOfBirth !== undefined) updateData.dateOfBirth = new Date(dto.dateOfBirth);
      if (dto.gender !== undefined) updateData.gender = dto.gender;
      if (dto.religion !== undefined) updateData.religion = dto.religion;
      if (dto.bloodGroup !== undefined) updateData.bloodGroup = dto.bloodGroup;
      if (dto.previousSchool !== undefined) updateData.previousSchool = dto.previousSchool;
      if (dto.previousGpa !== undefined) updateData.previousGpa = dto.previousGpa;
      if (dto.guardianNameEn !== undefined) updateData.guardianNameEn = dto.guardianNameEn;
      if (dto.guardianNameBn !== undefined) updateData.guardianNameBn = dto.guardianNameBn;
      if (dto.guardianRelationship !== undefined)
        updateData.guardianRelationship = dto.guardianRelationship;
      if (dto.quotaApplied !== undefined) updateData.quotaApplied = dto.quotaApplied;

      if (dto.birthRegNo !== undefined) {
        updateData.birthRegNo = this.fieldEncryption.encryptField(dto.birthRegNo);
        updateData.birthRegNoBidx = this.fieldEncryption.blindIndex(dto.birthRegNo, 'birth_reg_no');
      }

      if (dto.guardianPhone !== undefined) {
        const cleanPhone = dto.guardianPhone.replace(/\D/g, '');
        updateData.guardianPhone = this.fieldEncryption.encryptField(dto.guardianPhone);
        updateData.guardianPhoneBidx = this.fieldEncryption.blindIndex(dto.guardianPhone, 'phone');
        updateData.guardianPhoneLast4 = cleanPhone.slice(-4);
      }

      if (dto.guardianNid !== undefined) {
        if (dto.guardianNid) {
          updateData.guardianNid = this.fieldEncryption.encryptField(dto.guardianNid);
          updateData.guardianNidBidx = this.fieldEncryption.blindIndex(dto.guardianNid, 'nid');
        } else {
          updateData.guardianNid = null;
          updateData.guardianNidBidx = '';
        }
      }

      const updated = await tx.admissionApplication.update({
        where: { tenantId_id: { tenantId, id: applicationId } },
        data: updateData,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADMISSION_APPLICATION_UPDATED',
        entityType: 'AdmissionApplication',
        entityId: applicationId,
        oldValues: { nameBn: application.nameBn, status: application.status },
        newValues: { nameBn: updated.nameBn, status: updated.status },
      });

      return updated;
    });
  }

  async enterTestMarks(
    tenantId: string,
    applicationId: string,
    dto: EnterTestMarksDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const application = await tx.admissionApplication.findFirst({
        where: { tenantId, id: applicationId, deletedAt: null },
      });

      if (!application) {
        throw new NotFoundException('Application not found');
      }

      // Update marks
      const updateData: Prisma.AdmissionApplicationUpdateInput = {
        testMarks: dto.testMarks,
      };

      if (dto.testVenue !== undefined) updateData.testVenue = dto.testVenue;
      if (dto.testRollNumber !== undefined) updateData.testRollNumber = dto.testRollNumber;
      if (dto.testMarksBreakdown !== undefined) {
        updateData.testMarksBreakdown = dto.testMarksBreakdown
          ? (dto.testMarksBreakdown as Prisma.InputJsonValue)
          : Prisma.JsonNull;
      }

      // Transition status to TEST_RESULT_ENTERED if currently TEST_SCHEDULED or UNDER_REVIEW
      const previousStatus = application.status;
      let newStatus = previousStatus;
      if (previousStatus === 'TEST_SCHEDULED' || previousStatus === 'UNDER_REVIEW') {
        newStatus = 'TEST_RESULT_ENTERED';
        updateData.status = newStatus;
      }

      const updated = await tx.admissionApplication.update({
        where: { tenantId_id: { tenantId, id: applicationId } },
        data: updateData,
      });

      if (newStatus !== previousStatus) {
        await tx.admissionWorkflowLog.create({
          data: {
            tenantId,
            applicationId,
            fromStatus: previousStatus,
            toStatus: newStatus,
            actorId: principal.userId,
            actorType: 'STAFF',
            note: dto.note ?? 'Admission test marks entered by examiner',
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADMISSION_TEST_MARKS_ENTERED',
        entityType: 'AdmissionApplication',
        entityId: applicationId,
        oldValues: { testMarks: application.testMarks },
        newValues: { testMarks: dto.testMarks, status: newStatus },
      });

      return updated;
    });
  }

  // ============================================================================
  // 4. MERIT LIST GENERATION & FREEZING
  // ============================================================================

  async getMeritLists(tenantId: string, cycleId?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.admissionMeritList.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(cycleId ? { cycleId } : {}),
        },
        include: {
          cycle: {
            select: {
              id: true,
              name: true,
              level: { select: { id: true, name: true, nameBn: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
    });
  }

  async generateMeritList(
    tenantId: string,
    dto: GenerateMeritListDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cycle = await tx.admissionCycle.findFirst({
        where: { tenantId, id: dto.cycleId, deletedAt: null },
      });
      if (!cycle) throw new NotFoundException('Admission cycle not found');

      // Fetch candidates in cycle
      const applications = await tx.admissionApplication.findMany({
        where: {
          tenantId,
          cycleId: cycle.id,
          status: { notIn: ['WITHDRAWN', 'REJECTED'] },
          deletedAt: null,
        },
      });

      const candidates: CandidateMeritInput[] = applications.map((app) => ({
        applicationId: app.id,
        trackingCode: app.trackingCode,
        applicantNameEn: app.nameEn,
        testMarks: app.testMarks ? Number(app.testMarks) : 0,
        previousGpa: app.previousGpa ? Number(app.previousGpa) : 0,
        dateOfBirth: app.dateOfBirth,
        categoryId: app.categoryId,
      }));

      const rankings = this.meritEngine.calculateMeritRankings(candidates, {
        testWeight: dto.testWeight ?? 70,
        previousGpaWeight: dto.previousGpaWeight ?? 30,
        seatCount: cycle.seatCount,
        quotas: dto.quotas?.map((q) => ({
          quotaName: q.quotaName,
          reservedSeats: q.reservedSeats,
          ...(q.categoryId ? { categoryId: q.categoryId } : {}),
        })),
        tieBreakers: dto.tieBreakers,
      });

      // Save merit list as preview (not frozen)
      const meritList = await tx.admissionMeritList.create({
        data: {
          tenantId,
          cycleId: cycle.id,
          listTitle: dto.listTitle,
          criteria: dto as unknown as Prisma.InputJsonValue,
          rankings: rankings as unknown as Prisma.InputJsonValue,
          isFrozen: false,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADMISSION_MERIT_LIST_GENERATED',
        entityType: 'AdmissionMeritList',
        entityId: meritList.id,
        oldValues: null,
        newValues: {
          listTitle: meritList.listTitle,
          rankedCount: rankings.length,
          selectedCount: rankings.filter((r) => r.selectionStatus === 'SELECTED').length,
        },
      });

      return meritList;
    });
  }

  async freezeMeritList(tenantId: string, listId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const list = await tx.admissionMeritList.findFirst({
        where: { tenantId, id: listId, deletedAt: null },
      });
      if (!list) throw new NotFoundException('Merit list not found');

      if (list.isFrozen) {
        throw new ConflictException('Merit list is already frozen');
      }

      const frozen = await tx.admissionMeritList.update({
        where: { tenantId_id: { tenantId, id: listId } },
        data: {
          isFrozen: true,
          frozenAt: new Date(),
          frozenById: principal.userId,
        },
      });

      // Apply selection status updates to individual candidates
      const rankings =
        (frozen.rankings as unknown as Array<{
          applicationId: string;
          selectionStatus: string;
          calculatedScore: number;
          rank: number;
          quotaApplied?: string | null;
        }>) || [];

      for (const item of rankings) {
        if (item.selectionStatus === 'SELECTED') {
          await tx.admissionApplication.update({
            where: { tenantId_id: { tenantId, id: item.applicationId } },
            data: {
              status: 'SELECTED',
              meritScore: item.calculatedScore,
              meritRank: item.rank,
              quotaApplied: item.quotaApplied ?? null,
            },
          });
        } else if (item.selectionStatus === 'WAITLISTED') {
          await tx.admissionApplication.update({
            where: { tenantId_id: { tenantId, id: item.applicationId } },
            data: {
              status: 'WAITLISTED',
              meritScore: item.calculatedScore,
              meritRank: item.rank,
              quotaApplied: item.quotaApplied ?? null,
            },
          });
        }
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADMISSION_MERIT_LIST_FROZEN',
        entityType: 'AdmissionMeritList',
        entityId: listId,
        oldValues: { isFrozen: false },
        newValues: { isFrozen: true, frozenAt: frozen.frozenAt },
      });

      return frozen;
    });
  }

  async unfreezeMeritList(
    tenantId: string,
    dto: UnfreezeMeritListDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const list = await tx.admissionMeritList.findFirst({
        where: { tenantId, id: dto.listId, deletedAt: null },
      });
      if (!list) throw new NotFoundException('Merit list not found');

      if (!list.isFrozen) {
        throw new BadRequestException('Merit list is not currently frozen');
      }

      if (!dto.reason || dto.reason.trim().length < 10) {
        throw new BadRequestException(
          'A detailed reason (min 10 characters) is required to unfreeze a merit list',
        );
      }

      const unfrozen = await tx.admissionMeritList.update({
        where: { tenantId_id: { tenantId, id: dto.listId } },
        data: {
          isFrozen: false,
          unfrozenReason: dto.reason,
          unfrozenAt: new Date(),
          unfrozenById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADMISSION_MERIT_LIST_UNFROZEN',
        entityType: 'AdmissionMeritList',
        entityId: dto.listId,
        oldValues: { isFrozen: true },
        newValues: { isFrozen: false, reason: dto.reason },
      });

      return unfrozen;
    });
  }

  // ============================================================================
  // 5. ENROLLMENT & DOMAIN SERVICE INTEGRATION (All or Nothing)
  // ============================================================================

  async enrollApplicant(
    tenantId: string,
    applicationId: string,
    dto: EnrollApplicantDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const application = await tx.admissionApplication.findFirst({
        where: { tenantId, id: applicationId, deletedAt: null },
        include: {
          cycle: {
            select: {
              academicYearId: true,
              levelId: true,
              feePlanId: true,
            },
          },
        },
      });

      if (!application) {
        throw new NotFoundException('Application not found');
      }

      if (application.status === 'ENROLLED') {
        throw new ConflictException('Applicant has already been enrolled');
      }

      if (application.status === 'REJECTED' || application.status === 'WITHDRAWN') {
        throw new BadRequestException(
          `Candidate cannot be enrolled from terminal status '${application.status}'. Re-open to 'UNDER_REVIEW' first.`,
        );
      }

      const isStandardEnrollable =
        application.status === 'SELECTED' || application.status === 'ACCEPTED';
      if (!isStandardEnrollable && !dto.allowDirectEnroll) {
        throw new BadRequestException(
          `Candidate cannot be enrolled from status '${application.status}'. Candidate must be in 'SELECTED' or 'ACCEPTED' status, or enable direct enrollment.`,
        );
      }

      // 1. Verify target section exists
      const section = await tx.section.findFirst({
        where: {
          tenantId,
          id: dto.sectionId,
          levelId: application.cycle.levelId,
          deletedAt: null,
        },
      });
      if (!section) {
        throw new NotFoundException(
          'Target section not found or does not belong to the cycle level',
        );
      }

      // 2. Atomically claim the candidate status to prevent concurrent duplicate enrollment
      const claimResult = await tx.admissionApplication.updateMany({
        where: {
          tenantId,
          id: applicationId,
          status: { in: ['SELECTED', 'ACCEPTED'] },
        },
        data: {
          status: 'ENROLLED',
        },
      });

      if (claimResult.count === 0) {
        throw new ConflictException(
          'Concurrent enrollment detected; candidate has already been enrolled',
        );
      }

      // 3. Decrypt guardian phone and applicant birth registration number
      const plainBirthRegNo = this.fieldEncryption.decryptField(application.birthRegNo);
      const plainGuardianPhone = this.fieldEncryption.decryptField(application.guardianPhone);
      const plainGuardianNid = application.guardianNid
        ? this.fieldEncryption.decryptField(application.guardianNid)
        : undefined;

      // 3. Create or link guardian through GuardiansPublicService
      const guardian = await this.guardiansPublicService.createGuardian(
        tenantId,
        {
          nameEn: application.guardianNameEn,
          nameBn: application.guardianNameBn ?? undefined,
          relationshipType: application.guardianRelationship,
          phone: plainGuardianPhone,
          nid: plainGuardianNid,
        },
        principal,
      );

      // 4. Resolve Roll Number
      let rollNumber = dto.rollNumber;
      if (!rollNumber) {
        const count = await tx.studentEnrollment.count({
          where: {
            tenantId,
            academicYearId: application.cycle.academicYearId,
            sectionId: section.id,
            status: 'ACTIVE',
          },
        });
        rollNumber = String(count + 1);
      }

      // 5. Create student through StudentsPublicService
      const student = await this.studentsPublicService.createStudent(
        tenantId,
        {
          nameEn: application.nameEn,
          nameBn: application.nameBn,
          nameAr: application.nameAr ?? undefined,
          dateOfBirth: application.dateOfBirth.toISOString().split('T')[0]!,
          gender: application.gender,
          religion: application.religion ?? undefined,
          bloodGroup: application.bloodGroup ?? undefined,
          birthRegNo: plainBirthRegNo,
          studentCode: dto.studentCode ?? undefined,
          academicYearId: application.cycle.academicYearId,
          levelId: application.cycle.levelId,
          sectionId: section.id,
          rollNumber,
          guardianId: guardian.id,
          categoryId: application.categoryId ?? undefined,
          previousInstitution: application.previousSchool ?? undefined,
          allowDuplicate: true, // Admitted candidate confirmed by staff
        },
        principal,
      );

      // 6. Optional: Trigger fee structure lookup (record only)
      let feeBreakdown: unknown = null;
      if (dto.calculateFeeBreakdown && application.cycle.feePlanId && this.feeStructurePublicApi) {
        try {
          feeBreakdown = await this.feeStructurePublicApi.calculateStudentFees(tenantId, {
            feePlanId: application.cycle.feePlanId,
            studentId: student.id,
            levelId: application.cycle.levelId,
            studentCategoryId: application.categoryId ?? undefined,
            siblingCount: 0,
            roundingRule: 'HALF_UP',
          });
        } catch {
          // If fee calculation cannot find matching items, record empty breakdown
          feeBreakdown = { note: 'Fee calculation skipped or no active items found' };
        }
      }

      // 7. Update application state to ENROLLED
      const enrolledAt = new Date();
      const updatedApplication = await tx.admissionApplication.update({
        where: { tenantId_id: { tenantId, id: applicationId } },
        data: {
          status: 'ENROLLED',
          enrolledStudentId: student.id,
          enrolledAt,
          metadata: feeBreakdown ? ({ feeBreakdown } as Prisma.InputJsonValue) : Prisma.JsonNull,
        },
      });

      // 8. Workflow history log
      await tx.admissionWorkflowLog.create({
        data: {
          tenantId,
          applicationId,
          fromStatus: application.status,
          toStatus: 'ENROLLED',
          actorId: principal.userId,
          actorType: 'STAFF',
          note: `Student officially enrolled with Student Code ${student.studentCode}, Section ${section.name}, Roll ${rollNumber}`,
        },
      });

      // 9. Audit log
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADMISSION_APPLICANT_ENROLLED',
        entityType: 'AdmissionApplication',
        entityId: applicationId,
        oldValues: { status: application.status },
        newValues: {
          status: 'ENROLLED',
          studentId: student.id,
          studentCode: student.studentCode,
          sectionId: section.id,
          rollNumber,
        },
      });

      return {
        application: updatedApplication,
        student,
        guardian,
        feeBreakdown,
      };
    });
  }

  // ============================================================================
  // 6. STAFF QUERYING & DOCUMENT INSPECTION
  // ============================================================================

  async getApplications(tenantId: string, cycleId?: string, status?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.AdmissionApplicationWhereInput = {
        tenantId,
        deletedAt: null,
      };
      if (cycleId) {
        where.cycleId = cycleId;
      }
      if (status) {
        where.status = status as Prisma.EnumAdmissionApplicationStatusFilter;
      }

      const list = await tx.admissionApplication.findMany({
        where,
        include: {
          cycle: {
            include: {
              level: { select: { id: true, name: true, nameBn: true } },
            },
          },
          documents: true,
          workflowLogs: {
            orderBy: { createdAt: 'desc' },
            take: 3,
          },
        },
        orderBy: [{ meritRank: 'asc' }, { createdAt: 'desc' }],
      });

      return list.map((app) => {
        const {
          birthRegNoBidx: _brnBidx,
          guardianPhoneBidx: _phoneBidx,
          guardianNidBidx: _nidBidx,
          guardianPhoneLast4: _phoneLast4,
          ...safeApp
        } = app;

        return {
          ...safeApp,
          birthRegNo: this.fieldEncryption.maskField(
            this.fieldEncryption.decryptField(app.birthRegNo),
            'birth_reg_no',
          ),
          guardianPhone: this.fieldEncryption.maskField(
            this.fieldEncryption.decryptField(app.guardianPhone),
            'phone',
          ),
          guardianNid: app.guardianNid
            ? this.fieldEncryption.maskField(
                this.fieldEncryption.decryptField(app.guardianNid),
                'nid',
              )
            : null,
        };
      });
    });
  }

  async getApplicationById(tenantId: string, applicationId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const app = await tx.admissionApplication.findFirst({
        where: { tenantId, id: applicationId, deletedAt: null },
        include: {
          cycle: true,
          documents: true,
          workflowLogs: {
            orderBy: { createdAt: 'desc' },
          },
        },
      });

      if (!app) throw new NotFoundException('Application not found');

      const {
        birthRegNoBidx: _brnBidx,
        guardianPhoneBidx: _phoneBidx,
        guardianNidBidx: _nidBidx,
        guardianPhoneLast4: _phoneLast4,
        ...safeApp
      } = app;

      return {
        ...safeApp,
        birthRegNo: this.fieldEncryption.maskField(
          this.fieldEncryption.decryptField(app.birthRegNo),
          'birth_reg_no',
        ),
        guardianPhone: this.fieldEncryption.maskField(
          this.fieldEncryption.decryptField(app.guardianPhone),
          'phone',
        ),
        guardianNid: app.guardianNid
          ? this.fieldEncryption.maskField(
              this.fieldEncryption.decryptField(app.guardianNid),
              'nid',
            )
          : null,
      };
    });
  }

  async getSignedDocumentDownloadUrl(tenantId: string, documentId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const doc = await tx.admissionDocument.findFirst({
        where: { tenantId, id: documentId, deletedAt: null },
      });
      if (!doc) throw new NotFoundException('Document not found');

      const signedUrl = this.fileService.generateSignedDocumentUrl(tenantId, doc.storagePath);

      return {
        documentId: doc.id,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        signedUrl,
      };
    });
  }
}

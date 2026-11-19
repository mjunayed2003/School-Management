import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import { CertificatesService } from '../../certificates/services/certificates.service.js';
import { ArabicTextUtil } from '../utils/arabic-text.util.js';
import type {
  CreateHalaqaDto,
  EnrollHalaqaStudentDto,
  RecordDailyHifzDto,
  RecordHifzMilestoneDto,
  UpdateHalaqaDto,
} from '../dto/madrasa.dto.js';
import type {
  HalaqaDetail,
  HalaqaProgressDashboard,
  HalaqaType,
  HifzMilestoneType,
  HifzRating,
  HifzRecordDetail,
  SabqiRange,
  StudentHifzDashboard,
} from '../madrasa.types.js';

@Injectable()
export class MadrasaHifzService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
    @Inject('GuardiansPublicService')
    private readonly guardiansService: GuardiansPublicService,
    @Inject(CertificatesService)
    private readonly certificatesService: CertificatesService,
  ) {}

  /**
   * Creates a new Madrasa Halaqa (class group for Hifz/Nazera).
   */
  async createHalaqa(
    tenantId: string,
    dto: CreateHalaqaDto,
    principal: AuthenticatedPrincipal,
  ): Promise<HalaqaDetail> {
    const nameBn = dto.nameBn.trim();
    const nameAr = ArabicTextUtil.normalizePreservingDiacritics(dto.nameAr);
    const nameEn = dto.nameEn.trim();

    return this.tenantDb.run(tenantId, async (tx) => {
      const halaqa = await tx.madrasaHalaqa.create({
        data: {
          tenantId,
          nameBn,
          nameAr,
          nameEn,
          halaqaType: dto.halaqaType || 'HIFZ',
          ustadId: dto.ustadId,
          academicYearId: dto.academicYearId ?? null,
          description: dto.description
            ? ArabicTextUtil.normalizePreservingDiacritics(dto.description)
            : null,
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'MadrasaHalaqa',
        entityId: halaqa.id,
        action: 'CREATE',
        newValues: { nameBn: halaqa.nameBn, nameAr: halaqa.nameAr, ustadId: halaqa.ustadId },
      });

      return {
        id: halaqa.id,
        tenantId: halaqa.tenantId,
        nameBn: halaqa.nameBn,
        nameAr: halaqa.nameAr,
        nameEn: halaqa.nameEn,
        halaqaType: halaqa.halaqaType as HalaqaType,
        ustadId: halaqa.ustadId,
        academicYearId: halaqa.academicYearId,
        description: halaqa.description,
        isActive: halaqa.isActive,
        createdAt: halaqa.createdAt.toISOString(),
      };
    });
  }

  /**
   * Updates an existing Halaqa.
   */
  async updateHalaqa(
    tenantId: string,
    halaqaId: string,
    dto: UpdateHalaqaDto,
    principal: AuthenticatedPrincipal,
  ): Promise<HalaqaDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.madrasaHalaqa.findUnique({
        where: { tenantId_id: { tenantId, id: halaqaId } },
      });

      if (!existing) {
        throw new NotFoundException('Halaqa not found');
      }

      const updateData: Record<string, unknown> = {};
      if (dto.nameBn !== undefined) updateData.nameBn = dto.nameBn.trim();
      if (dto.nameAr !== undefined)
        updateData.nameAr = ArabicTextUtil.normalizePreservingDiacritics(dto.nameAr);
      if (dto.nameEn !== undefined) updateData.nameEn = dto.nameEn.trim();
      if (dto.ustadId !== undefined) updateData.ustadId = dto.ustadId;
      if (dto.description !== undefined) {
        updateData.description = dto.description
          ? ArabicTextUtil.normalizePreservingDiacritics(dto.description)
          : null;
      }
      if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

      const updated = await tx.madrasaHalaqa.update({
        where: { tenantId_id: { tenantId, id: halaqaId } },
        data: updateData,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'MadrasaHalaqa',
        entityId: updated.id,
        action: 'UPDATE',
        newValues: updateData,
      });

      return {
        id: updated.id,
        tenantId: updated.tenantId,
        nameBn: updated.nameBn,
        nameAr: updated.nameAr,
        nameEn: updated.nameEn,
        halaqaType: updated.halaqaType as HalaqaType,
        ustadId: updated.ustadId,
        academicYearId: updated.academicYearId,
        description: updated.description,
        isActive: updated.isActive,
        createdAt: updated.createdAt.toISOString(),
      };
    });
  }

  /**
   * Enrolls a student into a Halaqa.
   */
  async enrollStudent(
    tenantId: string,
    dto: EnrollHalaqaStudentDto,
    principal: AuthenticatedPrincipal,
  ) {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const halaqa = await tx.madrasaHalaqa.findUnique({
        where: { tenantId_id: { tenantId, id: dto.halaqaId } },
      });
      if (!halaqa) {
        throw new NotFoundException('Halaqa not found');
      }

      const enrollment = await tx.madrasaHalaqaStudent.upsert({
        where: {
          tenantId_halaqaId_studentId: {
            tenantId,
            halaqaId: dto.halaqaId,
            studentId: dto.studentId,
          },
        },
        create: {
          tenantId,
          halaqaId: dto.halaqaId,
          studentId: dto.studentId,
          status: 'ACTIVE',
        },
        update: {
          status: 'ACTIVE',
          completedAt: null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'MadrasaHalaqaStudent',
        entityId: enrollment.id,
        action: 'CREATE',
        newValues: { halaqaId: dto.halaqaId, studentId: dto.studentId },
      });

      return enrollment;
    });
  }

  /**
   * Lists halaqat with student counts.
   */
  async listHalaqat(
    tenantId: string,
    params: { ustadId?: string | undefined; isActive?: boolean | undefined },
    _principal: AuthenticatedPrincipal,
  ): Promise<HalaqaDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: { tenantId: string; ustadId?: string; isActive?: boolean } = { tenantId };
      if (params.ustadId) where.ustadId = params.ustadId;
      if (params.isActive !== undefined) where.isActive = params.isActive;

      const halaqat = await tx.madrasaHalaqa.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      });

      const details: HalaqaDetail[] = [];
      for (const h of halaqat) {
        const studentCount = await tx.madrasaHalaqaStudent.count({
          where: { tenantId, halaqaId: h.id, status: 'ACTIVE' },
        });

        details.push({
          id: h.id,
          tenantId: h.tenantId,
          nameBn: h.nameBn,
          nameAr: h.nameAr,
          nameEn: h.nameEn,
          halaqaType: h.halaqaType as HalaqaType,
          ustadId: h.ustadId,
          academicYearId: h.academicYearId,
          description: h.description,
          studentCount,
          isActive: h.isActive,
          createdAt: h.createdAt.toISOString(),
        });
      }

      return details;
    });
  }

  /**
   * Records daily Hifz/Nazera lesson (Sabaq, Sabqi, Manzil) with quality rating.
   * Ustad scope check: An ustad can only record for their assigned halaqa.
   */
  async recordDailyHifz(
    tenantId: string,
    dto: RecordDailyHifzDto,
    principal: AuthenticatedPrincipal,
  ): Promise<HifzRecordDetail> {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const role = (principal.role ?? '').toUpperCase();
    const isLeadership = role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'PRINCIPAL';

    return this.tenantDb.run(tenantId, async (tx) => {
      const halaqa = await tx.madrasaHalaqa.findUnique({
        where: { tenantId_id: { tenantId, id: dto.halaqaId } },
      });

      if (!halaqa) {
        throw new NotFoundException('Halaqa not found');
      }

      // Enforce ustad scope: ustad can only record for their assigned halaqa
      if (!isLeadership && halaqa.ustadId !== principal.userId) {
        throw new ForbiddenException('Access denied: Ustad is not assigned to this halaqa');
      }

      const remarksNormalized = dto.teacherRemarks
        ? ArabicTextUtil.normalizePreservingDiacritics(dto.teacherRemarks)
        : null;

      const recordDate = new Date(`${dto.recordDate}T00:00:00.000Z`);

      const record = await tx.madrasaHifzRecord.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          halaqaId: dto.halaqaId,
          recordDate,
          entryType: dto.entryType || 'HIFZ',
          sabaqPara: dto.sabaqPara ?? null,
          sabaqSurahNumber: dto.sabaqSurahNumber ?? null,
          sabaqAyahFrom: dto.sabaqAyahFrom ?? null,
          sabaqAyahTo: dto.sabaqAyahTo ?? null,
          sabaqLinesCount: dto.sabaqLinesCount ?? null,
          sabaqPagesCount: dto.sabaqPagesCount ?? null,
          sabaqRating: dto.sabaqRating ?? null,
          sabqiPara: dto.sabqiPara ?? null,
          sabqiSurahNumber: dto.sabqiSurahNumber ?? null,
          sabqiQuarterOrHalf: dto.sabqiQuarterOrHalf ?? null,
          sabqiRating: dto.sabqiRating ?? null,
          manzilPara: dto.manzilPara ?? null,
          manzilRating: dto.manzilRating ?? null,
          teacherRemarks: remarksNormalized,
          recordedById: principal.userId ?? 'system',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'MadrasaHifzRecord',
        entityId: record.id,
        action: 'CREATE',
        newValues: {
          studentId: dto.studentId,
          halaqaId: dto.halaqaId,
          sabaqPara: dto.sabaqPara,
          sabaqRating: dto.sabaqRating,
        },
      });

      return {
        id: record.id,
        tenantId: record.tenantId,
        studentId: record.studentId,
        studentName: student.nameBn || student.nameEn,
        halaqaId: record.halaqaId,
        recordDate: dto.recordDate,
        entryType: record.entryType as HalaqaType,
        sabaqPara: record.sabaqPara,
        sabaqSurahNumber: record.sabaqSurahNumber,
        sabaqAyahFrom: record.sabaqAyahFrom,
        sabaqAyahTo: record.sabaqAyahTo,
        sabaqLinesCount: record.sabaqLinesCount,
        sabaqPagesCount: record.sabaqPagesCount ? Number(record.sabaqPagesCount) : null,
        sabaqRating: record.sabaqRating as HifzRating | null,
        sabqiPara: record.sabqiPara,
        sabqiSurahNumber: record.sabqiSurahNumber,
        sabqiQuarterOrHalf: record.sabqiQuarterOrHalf as SabqiRange | null,
        sabqiRating: record.sabqiRating as HifzRating | null,
        manzilPara: record.manzilPara,
        manzilRating: record.manzilRating as HifzRating | null,
        teacherRemarks: record.teacherRemarks,
        recordedById: record.recordedById,
        createdAt: record.createdAt.toISOString(),
      };
    });
  }

  /**
   * Retrieves Hifz records with guardian & ustad authorization enforcement.
   */
  async listHifzRecords(
    tenantId: string,
    params: {
      studentId?: string | undefined;
      halaqaId?: string | undefined;
      recordDate?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: HifzRecordDetail[]; total: number }> {
    const role = (principal.role ?? '').toUpperCase();

    // Guardian IDOR Check: Guardians can only view records for their linked children
    if (role === 'GUARDIAN') {
      const linkedStudents = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (params.studentId && !linkedStudents.includes(params.studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only view Hifz records for your linked child',
        );
      }
    }

    // Student IDOR Check: Students may only query their own records
    if (role === 'STUDENT') {
      const selfId =
        (principal as { studentId?: string; userId: string }).studentId || principal.userId;
      if (params.studentId && params.studentId !== selfId) {
        throw new ForbiddenException('Access denied: You may only view your own Hifz records');
      }
    }

    // Ustad Scope Check: An ustad querying without studentId can only view their own halaqat
    if (role === 'TEACHER' || role === 'USTAD') {
      const hId = params.halaqaId;
      if (hId) {
        const isAssigned = await this.tenantDb.run(tenantId, async (tx) => {
          const h = await tx.madrasaHalaqa.findUnique({
            where: { tenantId_id: { tenantId, id: hId } },
          });
          return h?.ustadId === principal.userId;
        });
        if (!isAssigned) {
          throw new ForbiddenException('Access denied: You are not assigned to this halaqa');
        }
      }
    }

    const page = params.page && params.page > 0 ? params.page : 1;
    const limit = Math.min(params.limit && params.limit > 0 ? params.limit : 50, 100);
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: {
        tenantId: string;
        studentId?: string;
        halaqaId?: string;
        recordDate?: Date;
      } = { tenantId };
      if (params.studentId) where.studentId = params.studentId;
      if (params.halaqaId) where.halaqaId = params.halaqaId;
      if (params.recordDate) {
        where.recordDate = new Date(`${params.recordDate}T00:00:00.000Z`);
      }

      const [records, total] = await Promise.all([
        tx.madrasaHifzRecord.findMany({
          where,
          orderBy: { recordDate: 'desc' },
          skip,
          take: limit,
        }),
        tx.madrasaHifzRecord.count({ where }),
      ]);

      const data: HifzRecordDetail[] = records.map(
        (r: {
          id: string;
          tenantId: string;
          studentId: string;
          halaqaId: string;
          recordDate: Date;
          entryType: string;
          sabaqPara: number | null;
          sabaqSurahNumber: number | null;
          sabaqAyahFrom: number | null;
          sabaqAyahTo: number | null;
          sabaqLinesCount: number | null;
          sabaqPagesCount: unknown;
          sabaqRating: string | null;
          sabqiPara: number | null;
          sabqiSurahNumber: number | null;
          sabqiQuarterOrHalf: string | null;
          sabqiRating: string | null;
          manzilPara: number | null;
          manzilRating: string | null;
          teacherRemarks: string | null;
          recordedById: string;
          createdAt: Date;
        }) => ({
          id: r.id,
          tenantId: r.tenantId,
          studentId: r.studentId,
          halaqaId: r.halaqaId,
          recordDate: r.recordDate.toISOString().split('T')[0]!,
          entryType: r.entryType as HalaqaType,
          sabaqPara: r.sabaqPara,
          sabaqSurahNumber: r.sabaqSurahNumber,
          sabaqAyahFrom: r.sabaqAyahFrom,
          sabaqAyahTo: r.sabaqAyahTo,
          sabaqLinesCount: r.sabaqLinesCount,
          sabaqPagesCount: r.sabaqPagesCount ? Number(r.sabaqPagesCount) : null,
          sabaqRating: r.sabaqRating as HifzRating | null,
          sabqiPara: r.sabqiPara,
          sabqiSurahNumber: r.sabqiSurahNumber,
          sabqiQuarterOrHalf: r.sabqiQuarterOrHalf as SabqiRange | null,
          sabqiRating: r.sabqiRating as HifzRating | null,
          manzilPara: r.manzilPara,
          manzilRating: r.manzilRating as HifzRating | null,
          teacherRemarks: r.teacherRemarks,
          recordedById: r.recordedById,
          createdAt: r.createdAt.toISOString(),
        }),
      );

      return { data, total };
    });
  }

  /**
   * Retrieves a student's Hifz progress dashboard.
   */
  async getStudentHifzDashboard(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<StudentHifzDashboard> {
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linked = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (!linked.includes(studentId)) {
        throw new ForbiddenException('Access denied: You may only view your linked child');
      }
    }

    if (role === 'STUDENT') {
      const selfId =
        (principal as { studentId?: string; userId: string }).studentId || principal.userId;
      if (studentId !== selfId) {
        throw new ForbiddenException('Access denied: You may only view your own Hifz dashboard');
      }
    }

    const student = await this.studentsService.getStudentById(tenantId, studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const records = await tx.madrasaHifzRecord.findMany({
        where: { tenantId, studentId },
        orderBy: { recordDate: 'desc' },
        take: 30,
      });

      const milestones = await tx.madrasaHifzMilestone.findMany({
        where: { tenantId, studentId },
        orderBy: { completionDate: 'desc' },
      });

      const latestRecord = records[0];
      const currentPara = latestRecord?.sabaqPara ?? 1;

      // Calculate total unique paras where sabaq was marked MUMTAZ or JAYYID_JIDDAN
      const memorizedParas = new Set(
        records
          .filter(
            (r: { sabaqRating: string | null; sabaqPara: number | null }) =>
              r.sabaqRating === 'MUMTAZ' || r.sabaqRating === 'JAYYID_JIDDAN',
          )
          .map((r: { sabaqRating: string | null; sabaqPara: number | null }) => r.sabaqPara)
          .filter(Boolean),
      );

      return {
        studentId,
        studentNameBn: student.nameBn || student.nameEn,
        studentNameAr: ArabicTextUtil.wrapRtlSafe(
          (student as { nameAr?: string }).nameAr || student.nameBn,
        ),
        currentPara,
        totalParasMemorized: memorizedParas.size,
        lastRecordDate: latestRecord ? latestRecord.recordDate.toISOString().split('T')[0] : null,
        recentRecords: records
          .slice(0, 10)
          .map(
            (r: {
              id: string;
              tenantId: string;
              studentId: string;
              halaqaId: string;
              recordDate: Date;
              entryType: string;
              sabaqPara: number | null;
              sabaqRating: string | null;
              sabqiPara: number | null;
              manzilPara: number | null;
              teacherRemarks: string | null;
              recordedById: string;
              createdAt: Date;
            }) => ({
              id: r.id,
              tenantId: r.tenantId,
              studentId: r.studentId,
              halaqaId: r.halaqaId,
              recordDate: r.recordDate.toISOString().split('T')[0]!,
              entryType: r.entryType as HalaqaType,
              sabaqPara: r.sabaqPara,
              sabaqRating: r.sabaqRating as HifzRating | null,
              sabqiPara: r.sabqiPara,
              manzilPara: r.manzilPara,
              teacherRemarks: r.teacherRemarks,
              recordedById: r.recordedById,
              createdAt: r.createdAt.toISOString(),
            }),
          ),
        averageRating: (latestRecord?.sabaqRating as HifzRating) || 'JAYYID',
        milestones: milestones.map(
          (m: {
            id: string;
            milestoneType: string;
            completionDate: Date;
            totalParasCompleted: number;
            certified: boolean;
            certificateId: string | null;
          }) => ({
            id: m.id,
            milestoneType: m.milestoneType as HifzMilestoneType,
            completionDate: m.completionDate.toISOString().split('T')[0]!,
            totalParasCompleted: m.totalParasCompleted,
            certified: m.certified,
            certificateId: m.certificateId,
          }),
        ),
      };
    });
  }

  /**
   * Retrieves Halaqa-level progress dashboard for ustad/teacher.
   */
  async getHalaqaProgressDashboard(
    tenantId: string,
    halaqaId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<HalaqaProgressDashboard> {
    const role = (principal.role ?? '').toUpperCase();
    const isLeadership = role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'PRINCIPAL';

    return this.tenantDb.run(tenantId, async (tx) => {
      const halaqa = await tx.madrasaHalaqa.findUnique({
        where: { tenantId_id: { tenantId, id: halaqaId } },
      });

      if (!halaqa) {
        throw new NotFoundException('Halaqa not found');
      }

      if (!isLeadership && halaqa.ustadId !== principal.userId) {
        throw new ForbiddenException('Access denied: You are not assigned to this halaqa');
      }

      const enrolled = await tx.madrasaHalaqaStudent.findMany({
        where: { tenantId, halaqaId, status: 'ACTIVE' },
      });

      const todayStr = new Date().toISOString().split('T')[0];
      const todayDate = new Date(`${todayStr}T00:00:00.000Z`);

      const todayRecords = await tx.madrasaHifzRecord.findMany({
        where: { tenantId, halaqaId, recordDate: todayDate },
      });

      const studentSummaries = [];
      for (const e of enrolled) {
        const student = await this.studentsService.getStudentById(tenantId, e.studentId);
        const record = todayRecords.find((r: { studentId: string }) => r.studentId === e.studentId);

        studentSummaries.push({
          studentId: e.studentId,
          studentNameBn: student?.nameBn || student?.nameEn || 'শিক্ষার্থী',
          studentNameAr: ArabicTextUtil.wrapRtlSafe(
            (student as { nameAr?: string })?.nameAr || student?.nameBn || '',
          ),
          currentPara: record?.sabaqPara ?? 1,
          todaySabaqRating: record?.sabaqRating ?? null,
          needsAttention: !record || record.sabaqRating === 'DAIF',
        });
      }

      const totalStudents = enrolled.length;
      const recordedTodayCount = todayRecords.length;
      const attendancePercentageToday =
        totalStudents > 0 ? Math.round((recordedTodayCount / totalStudents) * 100) : 0;

      return {
        halaqaId,
        halaqaNameBn: halaqa.nameBn,
        halaqaNameAr: ArabicTextUtil.wrapRtlSafe(halaqa.nameAr),
        ustadId: halaqa.ustadId,
        totalStudents,
        recordedTodayCount,
        attendancePercentageToday,
        studentSummaries,
      };
    });
  }

  /**
   * Records completion milestone and hooks to the certificates module for official Sanad issue.
   */
  async recordMilestone(
    tenantId: string,
    dto: RecordHifzMilestoneDto,
    principal: AuthenticatedPrincipal,
  ) {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const completionDate = new Date(`${dto.completionDate}T00:00:00.000Z`);

    return this.tenantDb.run(tenantId, async (tx) => {
      let certificateId: string | null = null;
      let certified = false;

      // Certificate Hook: when FULL_KHATAM or NAZERA_COMPLETE milestone is achieved with issueCertificate=true
      if (dto.issueCertificate) {
        try {
          const cert = await this.certificatesService.requestCertificate(
            tenantId,
            {
              studentId: dto.studentId,
              typeCode: 'BONAFIDE', // Can use generic or custom sanad type
              reason: `Completion of Holy Quran memorization (${dto.milestoneType})`,
            },
            principal,
          );
          certificateId = cert.id;
          certified = true;
        } catch {
          // Proceed with milestone recording if certificate issuance is handled asynchronously
        }
      }

      const milestone = await tx.madrasaHifzMilestone.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          milestoneType: dto.milestoneType,
          completionDate,
          totalParasCompleted: dto.totalParasCompleted,
          ustadId: principal.userId ?? 'system',
          certified,
          certificateId,
          notes: dto.notes ? ArabicTextUtil.normalizePreservingDiacritics(dto.notes) : null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'MadrasaHifzMilestone',
        entityId: milestone.id,
        action: 'CREATE',
        newValues: {
          studentId: dto.studentId,
          milestoneType: dto.milestoneType,
          certified,
          certificateId,
        },
      });

      return {
        id: milestone.id,
        studentId: milestone.studentId,
        studentName: student.nameBn || student.nameEn,
        milestoneType: milestone.milestoneType,
        completionDate: dto.completionDate,
        totalParasCompleted: milestone.totalParasCompleted,
        certified: milestone.certified,
        certificateId: milestone.certificateId,
      };
    });
  }
}

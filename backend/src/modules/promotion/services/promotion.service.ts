import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { AttendancePublicService } from '../../attendance/attendance.public-api.js';
import { ExamsPublicApi } from '../../exams/exams.public-api.js';
import type { FinancePublicApi } from '../../finance/finance.public-api.js';
import type {
  PromotionCommitDto,
  PromotionOverrideActionDto,
  PromotionPreviewQueryDto,
  PromotionRollbackDto,
  SavePromotionRuleDto,
} from '../dto/promotion.dto.js';
import type { PromotionPreviewResult, StudentPromotionProposal } from '../promotion.types.js';

@Injectable()
export class PromotionService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
    @Inject('AttendancePublicService')
    private readonly attendanceService: AttendancePublicService,
    @Inject(ExamsPublicApi)
    private readonly examsApi: ExamsPublicApi,
    @Inject('FINANCE_PUBLIC_API')
    private readonly financeApi: FinancePublicApi,
  ) {}

  /**
   * Saves or updates promotion rule for a level.
   */
  async saveRule(tenantId: string, dto: SavePromotionRuleDto, principal?: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const rule = await tx.promotionRule.upsert({
        where: {
          tenantId_fromLevelId: {
            tenantId,
            fromLevelId: dto.fromLevelId,
          },
        },
        create: {
          tenantId,
          fromLevelId: dto.fromLevelId,
          toLevelId: dto.toLevelId ?? null,
          minAttendancePercentage: dto.minAttendancePercentage,
          requirePassingResult: dto.requirePassingResult,
          unpaidDuesAction: dto.unpaidDuesAction,
          sectionAssignmentRule: dto.sectionAssignmentRule,
          rollbackWindowDays: dto.rollbackWindowDays,
          isActive: dto.isActive,
        },
        update: {
          toLevelId: dto.toLevelId ?? null,
          minAttendancePercentage: dto.minAttendancePercentage,
          requirePassingResult: dto.requirePassingResult,
          unpaidDuesAction: dto.unpaidDuesAction,
          sectionAssignmentRule: dto.sectionAssignmentRule,
          rollbackWindowDays: dto.rollbackWindowDays,
          isActive: dto.isActive,
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId ?? null,
          actorRole: principal.role ?? null,
          entityType: 'PromotionRule',
          entityId: rule.id,
          action: 'UPDATE',
          oldValues: null,
          newValues: { ...dto },
        });
      }

      return rule;
    });
  }

  /**
   * Gets promotion rule for a specific level.
   */
  async getRule(tenantId: string, fromLevelId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.promotionRule.findUnique({
        where: {
          tenantId_fromLevelId: {
            tenantId,
            fromLevelId,
          },
        },
      });
    });
  }

  /**
   * Previews promotion proposals for students in a level/section.
   */
  async previewPromotion(
    tenantId: string,
    dto: PromotionPreviewQueryDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<PromotionPreviewResult> {
    // 1. Fetch promotion rule for fromLevelId
    const rule = await this.getRule(tenantId, dto.fromLevelId);
    const minAttendance = rule?.minAttendancePercentage ?? 75.0;
    const requirePass = rule?.requirePassingResult ?? true;
    const unpaidDuesAction = rule?.unpaidDuesAction ?? 'ALLOW_WITH_WARNING';
    const assignmentRule =
      dto.sectionAssignmentRule ?? rule?.sectionAssignmentRule ?? 'KEEP_SECTION';

    // 2. Fetch students currently enrolled in the specified section or level
    const students = await this.studentsService.listStudentsBySection(
      tenantId,
      dto.fromAcademicYearId,
      dto.fromLevelId,
      dto.fromSectionId,
    );

    if (students.length === 0) {
      throw new NotFoundException('No active students found in the specified level/section.');
    }

    // 3. For each student, evaluate results, attendance, and dues
    const evaluatedList: StudentPromotionProposal[] = [];

    for (const student of students) {
      // Attendance summary
      let attendancePct = 100;
      try {
        const att = await this.attendanceService.getStudentAttendanceSummary(tenantId, student.id);
        attendancePct = att.attendancePercentage;
      } catch {
        // Default to 100% if attendance not tracked
      }

      // Exam results
      let isExamPass = true;
      let examGpa: number | null = null;
      try {
        const results = await this.examsApi.listStudentExamResults(tenantId, student.id);
        if (results.length > 0) {
          const published = results.filter((r) => r.isPublished);
          if (published.length > 0) {
            // Check final result
            isExamPass = published.every((r) => r.isPass);
            const sumGpa = published.reduce((sum, r) => sum + r.gpa, 0);
            examGpa = Math.round(sumGpa / published.length);
          }
        }
      } catch {
        // Default to pass if exams not configured
      }

      // Financial balance
      let dueAmountPoisha = 0n;
      try {
        const balance = await this.financeApi.getStudentBalance(tenantId, student.id);
        dueAmountPoisha = balance.currentBalancePoisha > 0n ? balance.currentBalancePoisha : 0n;
      } catch {
        // Default to 0 dues
      }

      const hasUnpaidDues = dueAmountPoisha > 0n;
      const hasUnpaidDuesBlock = hasUnpaidDues && unpaidDuesAction === 'BLOCK';
      const hasUnpaidDuesWarning = hasUnpaidDues && unpaidDuesAction === 'ALLOW_WITH_WARNING';

      // Rule evaluation logic:
      let proposedAction: 'PROMOTE' | 'REPEAT' | 'TRANSFER_OUT' | 'PASS_OUT' = 'PROMOTE';
      let targetLevelId: string | null = rule?.toLevelId ?? null;

      if (student.status === 'TRANSFERRED') {
        proposedAction = 'TRANSFER_OUT';
        targetLevelId = null;
      } else if (hasUnpaidDuesBlock) {
        proposedAction = 'REPEAT';
        targetLevelId = dto.fromLevelId;
      } else if ((requirePass && !isExamPass) || attendancePct < minAttendance) {
        proposedAction = 'REPEAT';
        targetLevelId = dto.fromLevelId;
      } else if (!rule?.toLevelId) {
        // If there is no next level configured (e.g. Class 10 / Alim / Degree final), pass out
        proposedAction = 'PASS_OUT';
        targetLevelId = null;
      } else {
        proposedAction = 'PROMOTE';
        targetLevelId = rule.toLevelId;
      }

      evaluatedList.push({
        studentId: student.id,
        studentCode: student.studentCode,
        nameEn: student.nameEn,
        nameBn: student.nameBn,
        fromLevelId: student.currentLevelId ?? dto.fromLevelId,
        fromSectionId: student.currentSectionId ?? dto.fromSectionId ?? '',
        fromRollNumber: student.currentRollNumber ?? '0',
        proposedAction,
        targetLevelId: targetLevelId ?? null,
        targetSectionId:
          dto.targetSectionId ??
          (proposedAction === 'REPEAT' ? student.currentSectionId : null) ??
          null,
        targetRollNumber: null,
        examGpa,
        isExamPass,
        attendancePercentage: attendancePct,
        dueAmountPoisha,
        hasUnpaidDuesWarning,
        hasUnpaidDuesBlock,
        isOverridden: false,
        overrideReason: null,
      });
    }

    // 4. Sort and assign proposed target rolls based on assignment rule
    if (assignmentRule === 'MERIT_ORDER') {
      evaluatedList.sort((a, b) => (b.examGpa ?? 0) - (a.examGpa ?? 0));
    } else if (assignmentRule === 'ALPHABETICAL') {
      evaluatedList.sort((a, b) => a.nameEn.localeCompare(b.nameEn));
    } else {
      // KEEP_SECTION: sort by fromRollNumber
      evaluatedList.sort(
        (a, b) => parseInt(a.fromRollNumber || '0', 10) - parseInt(b.fromRollNumber || '0', 10),
      );
    }

    let rollSeq = 1;
    evaluatedList.forEach((item) => {
      if (item.proposedAction === 'PROMOTE' || item.proposedAction === 'REPEAT') {
        item.targetRollNumber = String(rollSeq++);
      }
    });

    // 5. Store batch in database in PREVIEWED state
    return this.tenantDb.run(tenantId, async (tx) => {
      const year = new Date().getFullYear();
      const count = await tx.promotionBatch.count({ where: { tenantId } });
      const batchNumber = `PROM-${year}-${String(count + 1).padStart(4, '0')}`;

      const promotedCount = evaluatedList.filter((e) => e.proposedAction === 'PROMOTE').length;
      const repeatedCount = evaluatedList.filter((e) => e.proposedAction === 'REPEAT').length;
      const transferredCount = evaluatedList.filter(
        (e) => e.proposedAction === 'TRANSFER_OUT',
      ).length;
      const passedOutCount = evaluatedList.filter((e) => e.proposedAction === 'PASS_OUT').length;

      const batch = await tx.promotionBatch.create({
        data: {
          tenantId,
          batchNumber,
          fromAcademicYearId: dto.fromAcademicYearId,
          toAcademicYearId: dto.toAcademicYearId,
          fromLevelId: dto.fromLevelId,
          fromSectionId: dto.fromSectionId ?? null,
          status: 'PREVIEWED',
          totalStudents: evaluatedList.length,
          promotedCount,
          repeatedCount,
          transferredCount,
          passedOutCount,
          sectionAssignmentRule: assignmentRule,
        },
      });

      let fallbackSectionId = dto.fromSectionId ?? '';
      if (!fallbackSectionId) {
        const levelSec = await tx.section.findFirst({
          where: { tenantId, levelId: dto.fromLevelId, deletedAt: null },
          select: { id: true },
        });
        fallbackSectionId = levelSec?.id ?? '';
      }

      for (const item of evaluatedList) {
        const resolvedFromSectionId = item.fromSectionId || fallbackSectionId;
        if (!resolvedFromSectionId) {
          throw new BadRequestException(
            'A valid section is required for the selected class before running promotion preview.',
          );
        }
        await tx.promotionStudentAction.create({
          data: {
            tenantId,
            batchId: batch.id,
            studentId: item.studentId,
            action: item.proposedAction,
            fromLevelId: item.fromLevelId,
            fromSectionId: resolvedFromSectionId,
            fromRollNumber: item.fromRollNumber,
            targetLevelId: item.targetLevelId ?? null,
            targetSectionId: item.targetSectionId ?? null,
            targetRollNumber: item.targetRollNumber ?? null,
            examGpa: item.examGpa ?? null,
            isExamPass: item.isExamPass ?? null,
            attendancePercentage: item.attendancePercentage ?? null,
            dueAmountPoisha: item.dueAmountPoisha,
            isOverridden: false,
          },
        });
      }

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId ?? null,
          actorRole: principal.role ?? null,
          entityType: 'PromotionBatch',
          entityId: batch.id,
          action: 'CREATE',
          oldValues: null,
          newValues: { batchNumber, totalStudents: evaluatedList.length },
        });
      }

      return {
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        fromAcademicYearId: batch.fromAcademicYearId,
        toAcademicYearId: batch.toAcademicYearId,
        fromLevelId: batch.fromLevelId,
        fromSectionId: batch.fromSectionId,
        status: batch.status,
        totalStudents: batch.totalStudents,
        promotedCount,
        repeatedCount,
        transferredCount,
        passedOutCount,
        proposals: evaluatedList,
      };
    });
  }

  /**
   * Applies a manual override to a student's proposed action in a previewed batch.
   */
  async overrideStudentAction(
    tenantId: string,
    batchId: string,
    dto: PromotionOverrideActionDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const batch = await tx.promotionBatch.findUnique({
        where: { tenantId_id: { tenantId, id: batchId } },
      });

      if (!batch) {
        throw new NotFoundException('Promotion batch not found');
      }

      if (batch.status !== 'PREVIEWED') {
        throw new BadRequestException(
          'Cannot override actions on a batch that is already committed or rolled back',
        );
      }

      const action = await tx.promotionStudentAction.findUnique({
        where: {
          tenantId_batchId_studentId: {
            tenantId,
            batchId,
            studentId: dto.studentId,
          },
        },
      });

      if (!action) {
        throw new NotFoundException('Student action not found in this batch');
      }

      const updated = await tx.promotionStudentAction.update({
        where: {
          tenantId_id: {
            tenantId,
            id: action.id,
          },
        },
        data: {
          action: dto.action,
          targetLevelId: dto.targetLevelId ?? action.targetLevelId,
          targetSectionId: dto.targetSectionId ?? action.targetSectionId,
          targetRollNumber: dto.targetRollNumber ?? action.targetRollNumber,
          isOverridden: true,
          overrideReason: dto.reason,
          overriddenById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'PromotionStudentAction',
        entityId: updated.id,
        action: 'UPDATE',
        oldValues: { action: action.action, targetLevelId: action.targetLevelId },
        newValues: { action: dto.action, reason: dto.reason },
      });

      return updated;
    });
  }

  /**
   * Commits a previewed promotion batch atomically.
   * Creates new enrollment rows in target academic year, updates current student placements.
   * Idempotent: duplicate commit will not create duplicate enrollments.
   */
  async commitPromotion(
    tenantId: string,
    dto: PromotionCommitDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 0. Acquire transaction-level advisory lock to serialize concurrent commits or rollbacks on this batch
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'promotion_batch_' + dto.batchId}))`;

      const batch = await tx.promotionBatch.findUnique({
        where: { tenantId_id: { tenantId, id: dto.batchId } },
        include: {
          studentActions: true,
        },
      });

      if (!batch) {
        throw new NotFoundException('Promotion batch not found');
      }

      if (batch.status === 'COMMITTED') {
        // Idempotent: already committed, return current batch without re-processing
        return {
          batchId: batch.id,
          batchNumber: batch.batchNumber,
          status: batch.status,
          totalStudents: batch.totalStudents,
          committedAt: batch.committedAt,
          isAlreadyCommitted: true,
        };
      }

      if (batch.status === 'ROLLED_BACK') {
        throw new BadRequestException('Cannot commit a batch that has been rolled back');
      }

      // Process each student action atomically
      for (const item of batch.studentActions) {
        if (item.action === 'PROMOTE' || item.action === 'REPEAT') {
          const targetLevel = item.targetLevelId ?? item.fromLevelId;
          const targetSection = item.targetSectionId ?? item.fromSectionId;
          const targetRoll = item.targetRollNumber ?? item.fromRollNumber;

          // Check if enrollment already exists for target academic year (idempotency)
          let enrollmentId = item.createdEnrollmentId;
          if (!enrollmentId) {
            enrollmentId = await this.studentsService.createEnrollment(
              tenantId,
              {
                studentId: item.studentId,
                academicYearId: batch.toAcademicYearId,
                levelId: targetLevel,
                sectionId: targetSection,
                rollNumber: targetRoll,
              },
              principal,
            );

            // Record enrollment ID on student action for rollback reference
            await tx.promotionStudentAction.update({
              where: { tenantId_id: { tenantId, id: item.id } },
              data: { createdEnrollmentId: enrollmentId },
            });
          }

          // Update student current placement
          await this.studentsService.updateStudentPlacement(
            tenantId,
            item.studentId,
            {
              currentAcademicYearId: batch.toAcademicYearId,
              currentLevelId: targetLevel,
              currentSectionId: targetSection,
              currentRollNumber: targetRoll,
              status: 'ACTIVE',
            },
            principal,
          );
        } else if (item.action === 'PASS_OUT') {
          await this.studentsService.updateStudentPlacement(
            tenantId,
            item.studentId,
            {
              status: 'GRADUATED',
            },
            principal,
          );
        } else if (item.action === 'TRANSFER_OUT') {
          await this.studentsService.updateStudentPlacement(
            tenantId,
            item.studentId,
            {
              status: 'TRANSFERRED',
            },
            principal,
          );
        }
      }

      // Update batch to COMMITTED
      const updatedBatch = await tx.promotionBatch.update({
        where: { tenantId_id: { tenantId, id: batch.id } },
        data: {
          status: 'COMMITTED',
          committedById: principal.userId,
          committedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'PromotionBatch',
        entityId: batch.id,
        action: 'UPDATE',
        oldValues: { status: 'PREVIEWED' },
        newValues: { status: 'COMMITTED', committedAt: updatedBatch.committedAt },
      });

      return {
        batchId: updatedBatch.id,
        batchNumber: updatedBatch.batchNumber,
        status: updatedBatch.status,
        totalStudents: updatedBatch.totalStudents,
        committedAt: updatedBatch.committedAt,
        isAlreadyCommitted: false,
      };
    });
  }

  /**
   * Rolls back a committed promotion batch within the rollback window,
   * provided NO dependent data (attendance, marks, invoices) exists in the new year.
   */
  async rollbackPromotion(
    tenantId: string,
    dto: PromotionRollbackDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 0. Acquire transaction-level advisory lock to serialize rollback operations
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'promotion_batch_' + dto.batchId}))`;

      const batch = await tx.promotionBatch.findUnique({
        where: { tenantId_id: { tenantId, id: dto.batchId } },
        include: {
          studentActions: true,
        },
      });

      if (!batch) {
        throw new NotFoundException('Promotion batch not found');
      }

      if (batch.status !== 'COMMITTED') {
        throw new BadRequestException('Only COMMITTED batches can be rolled back');
      }

      // 1. Verify rollback window
      const rule = await this.getRule(tenantId, batch.fromLevelId);
      const rollbackWindowDays = rule?.rollbackWindowDays ?? 7;
      if (!batch.committedAt) {
        throw new BadRequestException(
          'Committed timestamp missing on batch; cannot verify rollback window',
        );
      }
      const deadline = new Date(
        batch.committedAt.getTime() + rollbackWindowDays * 24 * 60 * 60 * 1000,
      );
      if (new Date() > deadline) {
        throw new BadRequestException(`Rollback window of ${rollbackWindowDays} days has expired`);
      }

      // 2. Check for dependent data across all students in the batch
      for (const item of batch.studentActions) {
        const hasDependent = await this.studentsService.hasDependentDataInYear(
          tenantId,
          item.studentId,
          batch.toAcademicYearId,
        );

        if (hasDependent) {
          throw new BadRequestException(
            `Rollback blocked: dependent data (attendance, marks, or invoices) already exists for student in the new academic year`,
          );
        }
      }

      // 3. Rollback each student action
      for (const item of batch.studentActions) {
        // Delete created enrollment
        if (item.createdEnrollmentId) {
          await this.studentsService.deleteEnrollment(
            tenantId,
            item.createdEnrollmentId,
            principal,
          );
        }

        // Revert student current placement back to fromAcademicYearId
        await this.studentsService.updateStudentPlacement(
          tenantId,
          item.studentId,
          {
            currentAcademicYearId: batch.fromAcademicYearId,
            currentLevelId: item.fromLevelId,
            currentSectionId: item.fromSectionId,
            currentRollNumber: item.fromRollNumber,
            status: 'ACTIVE',
          },
          principal,
        );
      }

      // 4. Update batch status to ROLLED_BACK
      const updated = await tx.promotionBatch.update({
        where: { tenantId_id: { tenantId, id: batch.id } },
        data: {
          status: 'ROLLED_BACK',
          rolledBackById: principal.userId,
          rolledBackAt: new Date(),
          rollbackReason: dto.reason,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'PromotionBatch',
        entityId: batch.id,
        action: 'UPDATE',
        oldValues: { status: 'COMMITTED' },
        newValues: { status: 'ROLLED_BACK', rollbackReason: dto.reason },
      });

      return {
        batchId: updated.id,
        batchNumber: updated.batchNumber,
        status: updated.status,
        rolledBackAt: updated.rolledBackAt,
        rollbackReason: updated.rollbackReason,
      };
    });
  }

  /**
   * Lists recent promotion batches for the tenant (RLS-enforced).
   */
  async listBatches(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.promotionBatch.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          fromAcademicYear: { select: { id: true, name: true } },
          toAcademicYear: { select: { id: true, name: true } },
          fromLevel: { select: { id: true, name: true, nameBn: true } },
        },
      });
    });
  }

  /**
   * Retrieves batch details and actions.
   */
  async getBatch(tenantId: string, batchId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const batch = await tx.promotionBatch.findUnique({
        where: { tenantId_id: { tenantId, id: batchId } },
        include: {
          studentActions: {
            include: {
              student: true,
            },
          },
        },
      });

      if (!batch) {
        throw new NotFoundException('Promotion batch not found');
      }

      return batch;
    });
  }
}

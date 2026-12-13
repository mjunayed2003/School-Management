import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type { CreateFormFillupWindowDto } from '../dto/form-fillup-window.dto.js';
import type {
  RecordFormFillupPaymentDto,
  ReviewFormFillupDto,
  SubmitFormFillupDto,
} from '../dto/form-fillup.dto.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { EligibilityResult } from '../form-fillup.types.js';
import type { AttendancePublicService } from '../../attendance/attendance.public-api.js';
import type { FinancePublicApi } from '../../finance/finance.public-api.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import { ExamsPublicApi } from '../../exams/exams.public-api.js';

@Injectable()
export class FormFillupService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Optional()
    @Inject('AttendancePublicService')
    private readonly attendanceService?: AttendancePublicService,
    @Optional()
    @Inject('FINANCE_PUBLIC_API')
    private readonly financeApi?: FinancePublicApi,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsService?: StudentsPublicService,
    @Optional()
    @Inject(ExamsPublicApi)
    private readonly examsApi?: ExamsPublicApi,
  ) {}

  // ==========================================================================
  // Windows
  // ==========================================================================

  async createWindow(
    tenantId: string,
    dto: CreateFormFillupWindowDto,
    principal?: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const start = new Date(dto.startDate);
      const end = new Date(dto.endDate);
      if (end <= start) {
        throw new BadRequestException('Window endDate must be after startDate');
      }
      if (dto.lateFeeDeadline) {
        const late = new Date(dto.lateFeeDeadline);
        if (late <= end) {
          throw new BadRequestException('lateFeeDeadline must be after endDate');
        }
      }

      const created = await tx.formFillupWindow.create({
        data: {
          tenantId,
          title: dto.title,
          examType: dto.examType,
          academicYearId: dto.academicYearId ?? null,
          startDate: start,
          endDate: end,
          lateFeeDeadline: dto.lateFeeDeadline ? new Date(dto.lateFeeDeadline) : null,
          regularFeePoisha: BigInt(dto.regularFeePoisha),
          lateFeePoisha: BigInt(dto.lateFeePoisha ?? 0),
          minAttendancePercentage: dto.minAttendancePercentage ?? 75.0,
          requireDuesCleared: dto.requireDuesCleared ?? true,
          requirePriorPassed: dto.requirePriorPassed ?? false,
          isPublished: dto.isPublished ?? false,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal?.userId ?? null,
          actorRole: principal?.role ?? null,
          action: 'FORM_FILLUP_WINDOW_CREATED',
          entityType: 'FormFillupWindow',
          entityId: created.id,
          newValues: {
            title: created.title,
            examType: created.examType,
            isPublished: created.isPublished,
          },
        },
      });

      return created;
    });
  }

  async listWindows(tenantId: string, examType?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.formFillupWindow.findMany({
        where: {
          tenantId,
          ...(examType ? { examType } : {}),
        },
        orderBy: { startDate: 'desc' },
      });
    });
  }

  async getWindowById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const window = await tx.formFillupWindow.findFirst({
        where: { tenantId, id },
      });
      if (!window) {
        throw new NotFoundException(`Form fill-up window '${id}' not found`);
      }
      return window;
    });
  }

  // ==========================================================================
  // Eligibility Check
  // ==========================================================================

  async checkEligibility(
    tenantId: string,
    studentId: string,
    windowId: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<EligibilityResult> {
    if (principal) {
      const role = (principal.role ?? '').toUpperCase();
      if (role === 'STUDENT') {
        if (this.studentsService && typeof this.studentsService.getStudentByUserId === 'function') {
          const profile = await this.studentsService.getStudentByUserId(tenantId, principal.userId);
          if (!profile || profile.id !== studentId) {
            throw new ForbiddenException(
              'Students can only check eligibility for their own account',
            );
          }
        } else if (principal.userId !== studentId) {
          throw new ForbiddenException('Students can only check eligibility for their own account');
        }
      } else if (role === 'GUARDIAN') {
        if (
          this.studentsService &&
          typeof this.studentsService.getLinkedGuardianIdsForStudent === 'function'
        ) {
          const linkedGuardians = await this.studentsService.getLinkedGuardianIdsForStudent(
            tenantId,
            studentId,
          );
          if (!linkedGuardians.includes(principal.userId)) {
            throw new ForbiddenException(
              'Guardians can only check eligibility for their linked children',
            );
          }
        }
      }
    }
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const window = await tx.formFillupWindow.findFirst({
        where: { tenantId, id: windowId },
      });
      if (!window) {
        throw new NotFoundException(`Form fill-up window '${windowId}' not found`);
      }

      const reasons: string[] = [];
      let attendancePercentage: number | null = null;
      let duesCleared = true;
      let priorResultsSatisfied = true;

      // 1. Attendance Check
      if (this.attendanceService) {
        try {
          const report = await this.attendanceService.getStudentAttendanceSummary(
            tenantId,
            studentId,
          );
          attendancePercentage = report?.attendancePercentage ?? 100;
        } catch {
          attendancePercentage = 100; // Default if no attendance records
        }
      } else {
        attendancePercentage = 100;
      }

      const minRequired = Number(window.minAttendancePercentage);
      if (attendancePercentage !== null && attendancePercentage < minRequired) {
        reasons.push(
          `Attendance percentage (${attendancePercentage}%) is below the minimum required (${minRequired}%)`,
        );
      }

      // 2. Dues Check
      if (window.requireDuesCleared && this.financeApi) {
        try {
          const balance = await this.financeApi.getStudentBalance(tenantId, studentId);
          if (balance && balance.currentBalancePoisha > 0n) {
            duesCleared = false;
            reasons.push(
              `Student has outstanding balance of Tk. ${Number(balance.currentBalancePoisha) / 100}`,
            );
          }
        } catch {
          // If finance check fails or throws, fail safe or proceed
        }
      }

      // 3. Prior Results Check
      if (window.requirePriorPassed && this.examsApi) {
        try {
          const results = await this.examsApi.listStudentExamResults(tenantId, studentId);
          const hasFailed = results.some((r) => r.isPass === false);
          if (hasFailed) {
            priorResultsSatisfied = false;
            reasons.push('Student has prior failed exam results preventing form fill-up');
          }
        } catch {
          // Allow if prior results check not configured
        }
      }

      const isEligible = reasons.length === 0;

      return {
        isEligible,
        reasons,
        attendancePercentage,
        duesCleared,
        priorResultsSatisfied,
      };
    });
  }

  // ==========================================================================
  // Form Fill-Up Submission & Workflow
  // ==========================================================================

  async submitFormFillup(
    tenantId: string,
    dto: SubmitFormFillupDto,
    principal: AuthenticatedPrincipal,
  ) {
    const role = (principal.role ?? '').toUpperCase();

    // Verify submitter ownership / authorization
    if (role === 'STUDENT') {
      if (this.studentsService && typeof this.studentsService.getStudentByUserId === 'function') {
        const profile = await this.studentsService.getStudentByUserId(tenantId, principal.userId);
        if (!profile || profile.id !== dto.studentId) {
          throw new ForbiddenException('Students can only submit exam form fill-up for themselves');
        }
      } else if (principal.userId !== dto.studentId) {
        throw new ForbiddenException('Students can only submit exam form fill-up for themselves');
      }
    } else if (role === 'GUARDIAN') {
      if (
        this.studentsService &&
        typeof this.studentsService.getLinkedGuardianIdsForStudent === 'function'
      ) {
        const linkedGuardians = await this.studentsService.getLinkedGuardianIdsForStudent(
          tenantId,
          dto.studentId,
        );
        if (!linkedGuardians.includes(principal.userId)) {
          throw new ForbiddenException(
            'Guardians can only submit form fill-up for their linked children',
          );
        }
      }
    } else {
      const allowedStaff = new Set([
        'SUPER_ADMIN',
        'OWNER',
        'PRINCIPAL',
        'ADMIN',
        'TEACHER',
        'STAFF',
      ]);
      if (!allowedStaff.has(role)) {
        throw new ForbiddenException(
          'You do not have permission to submit form fill-up on behalf of students',
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const window = await tx.formFillupWindow.findFirst({
        where: { tenantId, id: dto.windowId },
      });
      if (!window) {
        throw new NotFoundException(`Form fill-up window '${dto.windowId}' not found`);
      }

      if (!window.isPublished) {
        throw new BadRequestException('Form fill-up window is not published yet');
      }

      const now = new Date();
      if (now < window.startDate) {
        throw new BadRequestException('Form fill-up window has not started yet');
      }

      let lateFeeApplied = false;
      let totalFee = window.regularFeePoisha;

      if (now > window.endDate) {
        if (window.lateFeeDeadline && now <= window.lateFeeDeadline) {
          lateFeeApplied = true;
          totalFee = window.regularFeePoisha + window.lateFeePoisha;
        } else {
          throw new BadRequestException('Form fill-up deadline has passed');
        }
      }

      // Check Eligibility
      const eligibility = await this.checkEligibility(tenantId, dto.studentId, dto.windowId);
      if (!eligibility.isEligible) {
        throw new BadRequestException(
          `Student is not eligible for exam form fill-up: ${eligibility.reasons.join('; ')}`,
        );
      }

      // Upsert ExamFormFillup
      const existing = await tx.examFormFillup.findFirst({
        where: { tenantId, studentId: dto.studentId, windowId: dto.windowId },
      });

      if (existing) {
        if (
          existing.status === 'APPROVED' ||
          existing.status === 'PAID' ||
          existing.status === 'ADMIT_ISSUED'
        ) {
          throw new BadRequestException(
            `Form fill-up is already in '${existing.status}' status and cannot be resubmitted`,
          );
        }

        return tx.examFormFillup.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            combinationId: dto.combinationId ?? existing.combinationId,
            studentSubjectChoiceId: dto.studentSubjectChoiceId ?? existing.studentSubjectChoiceId,
            attendancePercentage: eligibility.attendancePercentage ?? null,
            duesCleared: eligibility.duesCleared,
            priorResultsSatisfied: eligibility.priorResultsSatisfied,
            feeAmountPoisha: totalFee,
            lateFeeApplied,
            status: 'SUBMITTED',
            submittedById: principal.userId,
            submittedAt: now,
            rejectionReason: null,
            remarks: dto.remarks ?? null,
          },
        });
      }

      return tx.examFormFillup.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          windowId: dto.windowId,
          combinationId: dto.combinationId ?? null,
          studentSubjectChoiceId: dto.studentSubjectChoiceId ?? null,
          attendancePercentage: eligibility.attendancePercentage ?? null,
          duesCleared: eligibility.duesCleared,
          priorResultsSatisfied: eligibility.priorResultsSatisfied,
          feeAmountPoisha: totalFee,
          lateFeeApplied,
          paymentStatus: 'UNPAID',
          status: 'SUBMITTED',
          submittedById: principal.userId,
          submittedAt: now,
          remarks: dto.remarks ?? null,
        },
      });
    });
  }

  async reviewFormFillup(
    tenantId: string,
    formId: string,
    dto: ReviewFormFillupDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const form = await tx.examFormFillup.findFirst({
        where: { tenantId, id: formId },
      });
      if (!form) {
        throw new NotFoundException(`Exam form fill-up '${formId}' not found`);
      }

      if (form.status === 'PAID' || form.status === 'ADMIT_ISSUED') {
        throw new BadRequestException(
          `Cannot review a form fill-up that is already in '${form.status}' status`,
        );
      }

      if (dto.decision !== 'APPROVE' && dto.decision !== 'REJECT') {
        throw new BadRequestException("Invalid review decision; expected 'APPROVE' or 'REJECT'");
      }

      const trimmedReason = dto.rejectionReason?.trim();
      if (dto.decision === 'REJECT' && !trimmedReason) {
        throw new BadRequestException(
          'A rejectionReason must be provided when rejecting a form fill-up',
        );
      }

      const nextStatus = dto.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';

      const updated = await tx.examFormFillup.update({
        where: { tenantId_id: { tenantId, id: formId } },
        data: {
          status: nextStatus,
          reviewedById: principal.userId,
          reviewedAt: new Date(),
          rejectionReason: dto.decision === 'REJECT' ? (trimmedReason ?? null) : null,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'FORM_FILLUP_REVIEWED',
          entityType: 'ExamFormFillup',
          entityId: formId,
          oldValues: { status: form.status },
          newValues: {
            status: nextStatus,
            rejectionReason: dto.decision === 'REJECT' ? (trimmedReason ?? null) : null,
          },
        },
      });

      return updated;
    });
  }

  async recordPayment(
    tenantId: string,
    formId: string,
    dto: RecordFormFillupPaymentDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const form = await tx.examFormFillup.findFirst({
        where: { tenantId, id: formId },
      });
      if (!form) {
        throw new NotFoundException(`Exam form fill-up '${formId}' not found`);
      }

      await this.assertFormWriteOrPayAccess(tenantId, form.studentId, principal);

      if (form.status === 'REJECTED') {
        throw new BadRequestException('Cannot pay for a rejected exam form fill-up');
      }
      if (
        form.paymentStatus === 'PAID' ||
        form.status === 'PAID' ||
        form.status === 'ADMIT_ISSUED'
      ) {
        throw new BadRequestException('Payment has already been recorded for this form fill-up');
      }

      const updated = await tx.examFormFillup.update({
        where: { tenantId_id: { tenantId, id: formId } },
        data: {
          paymentStatus: 'PAID',
          paymentReference: dto.paymentReference.trim(),
          paidAt: new Date(),
          status: 'PAID',
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'FORM_FILLUP_PAYMENT_RECORDED',
          entityType: 'ExamFormFillup',
          entityId: formId,
          oldValues: { status: form.status, paymentStatus: form.paymentStatus },
          newValues: {
            status: 'PAID',
            paymentStatus: 'PAID',
            paymentReference: dto.paymentReference,
          },
        },
      });

      return updated;
    });
  }

  private async resolveStudentProfileId(tenantId: string, userId: string): Promise<string> {
    if (this.studentsService && typeof this.studentsService.getStudentByUserId === 'function') {
      const profile = await this.studentsService.getStudentByUserId(tenantId, userId);
      if (profile?.id) return profile.id;
    }
    return userId;
  }

  private async assertFormWriteOrPayAccess(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<void> {
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'STUDENT') {
      const ownStudentId = await this.resolveStudentProfileId(tenantId, principal.userId);
      if (ownStudentId !== studentId) {
        throw new ForbiddenException('Students can only pay for their own form fill-up');
      }
      return;
    }

    if (role === 'GUARDIAN') {
      if (
        this.studentsService &&
        typeof this.studentsService.getLinkedGuardianIdsForStudent === 'function'
      ) {
        const linked = await this.studentsService.getLinkedGuardianIdsForStudent(
          tenantId,
          studentId,
        );
        if (!linked.includes(principal.userId)) {
          throw new ForbiddenException(
            'Guardians can only pay for form fill-up of their linked children',
          );
        }
        return;
      }
      throw new ForbiddenException('Guardian linkage verification unavailable');
    }

    const allowedStaff = new Set([
      'SUPER_ADMIN',
      'OWNER',
      'PRINCIPAL',
      'VICE_PRINCIPAL',
      'HEADMASTER',
      'ADMIN',
      'ACCOUNTANT',
      'STAFF',
      'EXAM_CONTROLLER',
    ]);
    if (!allowedStaff.has(role)) {
      throw new ForbiddenException('You do not have permission to record form fill-up payment');
    }
  }

  async getFormFillupById(tenantId: string, id: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const form = await tx.examFormFillup.findFirst({
        where: { tenantId, id },
        include: {
          window: true,
          combination: true,
          subjectChoice: true,
          admitCard: true,
        },
      });

      if (!form) {
        throw new NotFoundException(`Exam form fill-up '${id}' not found`);
      }

      // Authorization / IDOR Protection
      const role = (principal.role ?? '').toUpperCase();
      if (role === 'STUDENT') {
        const ownStudentId = await this.resolveStudentProfileId(tenantId, principal.userId);
        if (form.studentId !== ownStudentId) {
          throw new ForbiddenException('Students can only view their own form fill-up');
        }
      } else if (role === 'GUARDIAN') {
        if (
          !this.studentsService ||
          typeof this.studentsService.getLinkedGuardianIdsForStudent !== 'function'
        ) {
          throw new ForbiddenException('Guardian linkage verification unavailable');
        }
        const linked = await this.studentsService.getLinkedGuardianIdsForStudent(
          tenantId,
          form.studentId,
        );
        if (!linked.includes(principal.userId)) {
          throw new ForbiddenException(
            'Guardians can only view form fill-up for their linked children',
          );
        }
      } else {
        const allowedStaff = new Set([
          'SUPER_ADMIN',
          'OWNER',
          'PRINCIPAL',
          'VICE_PRINCIPAL',
          'HEADMASTER',
          'ADMIN',
          'ACCOUNTANT',
          'TEACHER',
          'STAFF',
          'EXAM_CONTROLLER',
        ]);
        if (!allowedStaff.has(role)) {
          throw new ForbiddenException('You do not have permission to view this form fill-up');
        }
      }

      return form;
    });
  }

  async listFormFillups(
    tenantId: string,
    windowId?: string,
    studentId?: string,
    principal?: AuthenticatedPrincipal,
    limit?: number,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      let filterStudentId = studentId;

      if (principal) {
        const role = (principal.role ?? '').toUpperCase();
        if (role === 'STUDENT') {
          filterStudentId = await this.resolveStudentProfileId(tenantId, principal.userId);
        } else if (role === 'GUARDIAN') {
          if (!studentId) {
            throw new ForbiddenException('studentId filter is required for guardian queries');
          }
          if (
            !this.studentsService ||
            typeof this.studentsService.getLinkedGuardianIdsForStudent !== 'function'
          ) {
            throw new ForbiddenException('Guardian linkage verification unavailable');
          }
          const linked = await this.studentsService.getLinkedGuardianIdsForStudent(
            tenantId,
            studentId,
          );
          if (!linked.includes(principal.userId)) {
            throw new ForbiddenException(
              'Guardians can only view form fill-ups for their linked children',
            );
          }
          filterStudentId = studentId;
        } else {
          const allowedStaff = new Set([
            'SUPER_ADMIN',
            'OWNER',
            'PRINCIPAL',
            'VICE_PRINCIPAL',
            'HEADMASTER',
            'ADMIN',
            'ACCOUNTANT',
            'TEACHER',
            'STAFF',
            'EXAM_CONTROLLER',
          ]);
          if (!allowedStaff.has(role)) {
            throw new ForbiddenException('You do not have permission to list form fill-ups');
          }
        }
      }

      const safeTake = Math.min(Math.max(1, limit ?? 100), 100);

      return tx.examFormFillup.findMany({
        where: {
          tenantId,
          ...(windowId ? { windowId } : {}),
          ...(filterStudentId ? { studentId: filterStudentId } : {}),
        },
        include: {
          window: true,
          combination: true,
          admitCard: true,
        },
        orderBy: { createdAt: 'desc' },
        take: safeTake,
      });
    });
  }
}

import { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateReviewCycleDto,
  UpdateReviewCycleDto,
  AssignReviewPairDto,
  SubmitSelfReviewDto,
  SubmitManagerReviewDto,
  FinalizeReviewDto,
} from '../dto/performance.dto.js';
import type { PerformanceCycleSummary, PerformanceReviewDetail } from '../hr.types.js';

@Injectable()
export class HrPerformanceService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createCycle(
    tenantId: string,
    dto: CreateReviewCycleDto,
    principal: AuthenticatedPrincipal,
  ): Promise<PerformanceCycleSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const created = await tx.hrPerformanceCycle.create({
        data: {
          tenantId,
          title: dto.title,
          cycleType: dto.cycleType,
          startDate: new Date(dto.startDate),
          endDate: new Date(dto.endDate),
          selfReviewDeadline: dto.selfReviewDeadline ? new Date(dto.selfReviewDeadline) : null,
          managerReviewDeadline: dto.managerReviewDeadline
            ? new Date(dto.managerReviewDeadline)
            : null,
          templateForm: dto.templateForm
            ? (dto.templateForm as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          status: 'DRAFT',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_PERFORMANCE_CYCLE_CREATED',
        entityType: 'HrPerformanceCycle',
        entityId: created.id,
        newValues: { title: created.title, cycleType: created.cycleType },
      });

      return this.mapCycle(created);
    });
  }

  async updateCycle(
    tenantId: string,
    cycleId: string,
    dto: UpdateReviewCycleDto,
    principal: AuthenticatedPrincipal,
  ): Promise<PerformanceCycleSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.hrPerformanceCycle.findFirst({
        where: { tenantId, id: cycleId },
      });
      if (!existing) {
        throw new NotFoundException('Performance cycle not found');
      }

      const updated = await tx.hrPerformanceCycle.update({
        where: { tenantId_id: { tenantId, id: cycleId } },
        data: {
          title: dto.title ?? existing.title,
          status: dto.status ?? existing.status,
          selfReviewDeadline: dto.selfReviewDeadline
            ? new Date(dto.selfReviewDeadline)
            : existing.selfReviewDeadline,
          managerReviewDeadline: dto.managerReviewDeadline
            ? new Date(dto.managerReviewDeadline)
            : existing.managerReviewDeadline,
          templateForm:
            dto.templateForm !== undefined
              ? (dto.templateForm as Prisma.InputJsonValue)
              : existing.templateForm === null
                ? Prisma.JsonNull
                : (existing.templateForm as Prisma.InputJsonValue),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_PERFORMANCE_CYCLE_UPDATED',
        entityType: 'HrPerformanceCycle',
        entityId: updated.id,
      });

      return this.mapCycle(updated);
    });
  }

  async listCycles(tenantId: string): Promise<PerformanceCycleSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cycles = await tx.hrPerformanceCycle.findMany({
        where: { tenantId },
        include: { _count: { select: { reviews: true } } },
        orderBy: { startDate: 'desc' },
      });
      return cycles.map((c) => this.mapCycle(c));
    });
  }

  async assignReviewPair(
    tenantId: string,
    cycleId: string,
    dto: AssignReviewPairDto,
    principal: AuthenticatedPrincipal,
  ): Promise<PerformanceReviewDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cycle = await tx.hrPerformanceCycle.findFirst({
        where: { tenantId, id: cycleId },
      });
      if (!cycle) {
        throw new NotFoundException('Performance cycle not found');
      }

      if (dto.staffProfileId === dto.reviewerStaffProfileId) {
        throw new BadRequestException('Employee and reviewer cannot be the same staff member');
      }

      const [staff, reviewer] = await Promise.all([
        tx.hrStaffProfile.findFirst({ where: { tenantId, id: dto.staffProfileId } }),
        tx.hrStaffProfile.findFirst({ where: { tenantId, id: dto.reviewerStaffProfileId } }),
      ]);

      if (!staff || !reviewer) {
        throw new NotFoundException('Employee or reviewer staff profile not found');
      }

      const existing = await tx.hrPerformanceReview.findFirst({
        where: { tenantId, cycleId, staffProfileId: dto.staffProfileId },
      });

      let review;
      if (existing) {
        review = await tx.hrPerformanceReview.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: { reviewerStaffProfileId: dto.reviewerStaffProfileId },
          include: { cycle: true, staffProfile: true, reviewerProfile: true },
        });
      } else {
        review = await tx.hrPerformanceReview.create({
          data: {
            tenantId,
            cycleId,
            staffProfileId: dto.staffProfileId,
            reviewerStaffProfileId: dto.reviewerStaffProfileId,
            status: 'NOT_STARTED',
          },
          include: { cycle: true, staffProfile: true, reviewerProfile: true },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_PERFORMANCE_REVIEW_ASSIGNED',
        entityType: 'HrPerformanceReview',
        entityId: review.id,
        newValues: { employeeId: staff.employeeId, reviewerId: reviewer.employeeId },
      });

      return this.mapReview(review);
    });
  }

  async submitSelfReview(
    tenantId: string,
    reviewId: string,
    dto: SubmitSelfReviewDto,
    principal: AuthenticatedPrincipal,
  ): Promise<PerformanceReviewDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const review = await tx.hrPerformanceReview.findFirst({
        where: { tenantId, id: reviewId },
        include: { staffProfile: true, reviewerProfile: true, cycle: true },
      });
      if (!review) {
        throw new NotFoundException('Performance review not found');
      }

      // Strict privacy check: ONLY the employee themself can submit self-review
      if (review.staffProfile.userId !== principal.userId) {
        throw new ForbiddenException('You can only submit self-review for your own appraisal');
      }

      const updated = await tx.hrPerformanceReview.update({
        where: { tenantId_id: { tenantId, id: reviewId } },
        data: {
          selfReview: dto.selfReview as Prisma.InputJsonValue,
          selfReviewSubmittedAt: new Date(),
          status: 'SELF_REVIEW_SUBMITTED',
        },
        include: { cycle: true, staffProfile: true, reviewerProfile: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_SELF_REVIEW_SUBMITTED',
        entityType: 'HrPerformanceReview',
        entityId: review.id,
      });

      return this.mapReview(updated);
    });
  }

  async submitManagerReview(
    tenantId: string,
    reviewId: string,
    dto: SubmitManagerReviewDto,
    principal: AuthenticatedPrincipal,
  ): Promise<PerformanceReviewDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const review = await tx.hrPerformanceReview.findFirst({
        where: { tenantId, id: reviewId },
        include: { staffProfile: true, reviewerProfile: true, cycle: true },
      });
      if (!review) {
        throw new NotFoundException('Performance review not found');
      }

      // Reviewer authorization: must be designated reviewer OR principal/headmaster/HR
      const isReviewer = review.reviewerProfile.userId === principal.userId;
      const isHrAdmin = ['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL', 'HEADMASTER', 'HR_MANAGER'].includes(
        principal.role,
      );

      if (!isReviewer && !isHrAdmin) {
        throw new ForbiddenException(
          'You are not authorized to submit a manager review for this staff member',
        );
      }

      const updated = await tx.hrPerformanceReview.update({
        where: { tenantId_id: { tenantId, id: reviewId } },
        data: {
          managerReview: dto.managerReview as Prisma.InputJsonValue,
          managerReviewSubmittedAt: new Date(),
          overallScore: dto.overallScore !== undefined ? dto.overallScore : review.overallScore,
          overallRating: dto.overallRating ?? review.overallRating,
          recommendations: dto.recommendations ?? review.recommendations,
          status: 'MANAGER_REVIEW_COMPLETED',
        },
        include: { cycle: true, staffProfile: true, reviewerProfile: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_MANAGER_REVIEW_SUBMITTED',
        entityType: 'HrPerformanceReview',
        entityId: review.id,
      });

      return this.mapReview(updated);
    });
  }

  async finalizeReview(
    tenantId: string,
    reviewId: string,
    dto: FinalizeReviewDto,
    principal: AuthenticatedPrincipal,
  ): Promise<PerformanceReviewDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const review = await tx.hrPerformanceReview.findFirst({
        where: { tenantId, id: reviewId },
        include: { staffProfile: true, reviewerProfile: true, cycle: true },
      });
      if (!review) {
        throw new NotFoundException('Performance review not found');
      }

      // Only HR / Principal / Headmaster / Admin can finalize
      if (
        !['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL', 'HEADMASTER', 'HR_MANAGER'].includes(principal.role)
      ) {
        throw new ForbiddenException('Only HR managers or Principals can finalize reviews');
      }

      const updated = await tx.hrPerformanceReview.update({
        where: { tenantId_id: { tenantId, id: reviewId } },
        data: {
          overallScore: dto.overallScore !== undefined ? dto.overallScore : review.overallScore,
          overallRating: dto.overallRating ?? review.overallRating,
          recommendations: dto.recommendations ?? review.recommendations,
          status: 'FINALIZED',
          finalizedAt: new Date(),
          finalizedById: principal.userId,
        },
        include: { cycle: true, staffProfile: true, reviewerProfile: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_PERFORMANCE_REVIEW_FINALIZED',
        entityType: 'HrPerformanceReview',
        entityId: review.id,
      });

      return this.mapReview(updated);
    });
  }

  async getReviewById(
    tenantId: string,
    reviewId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<PerformanceReviewDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const review = await tx.hrPerformanceReview.findFirst({
        where: { tenantId, id: reviewId },
        include: { staffProfile: true, reviewerProfile: true, cycle: true },
      });
      if (!review) {
        throw new NotFoundException('Performance review not found');
      }

      // Strict visibility check:
      // Allowed: The employee, the reviewer, or HR/Principal/Admin
      const isEmployee = review.staffProfile.userId === principal.userId;
      const isReviewer = review.reviewerProfile.userId === principal.userId;
      const isHrAdmin = ['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL', 'HEADMASTER', 'HR_MANAGER'].includes(
        principal.role,
      );

      if (!isEmployee && !isReviewer && !isHrAdmin) {
        throw new ForbiddenException('You are not authorized to view this performance review');
      }

      return this.mapReview(review);
    });
  }

  async listMyReviews(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ asEmployee: PerformanceReviewDetail[]; asReviewer: PerformanceReviewDetail[] }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const myProfile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      if (!myProfile) {
        return { asEmployee: [], asReviewer: [] };
      }

      const [asEmployee, asReviewer] = await Promise.all([
        tx.hrPerformanceReview.findMany({
          where: { tenantId, staffProfileId: myProfile.id },
          include: { cycle: true, staffProfile: true, reviewerProfile: true },
          orderBy: { createdAt: 'desc' },
        }),
        tx.hrPerformanceReview.findMany({
          where: { tenantId, reviewerStaffProfileId: myProfile.id },
          include: { cycle: true, staffProfile: true, reviewerProfile: true },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return {
        asEmployee: asEmployee.map((r) => this.mapReview(r)),
        asReviewer: asReviewer.map((r) => this.mapReview(r)),
      };
    });
  }

  async listAllReviews(tenantId: string, cycleId?: string): Promise<PerformanceReviewDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const reviews = await tx.hrPerformanceReview.findMany({
        where: { tenantId, ...(cycleId ? { cycleId } : {}) },
        include: { cycle: true, staffProfile: true, reviewerProfile: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return reviews.map((r) => this.mapReview(r));
    });
  }

  private mapCycle(c: {
    id: string;
    tenantId: string;
    title: string;
    cycleType: PerformanceCycleSummary['cycleType'];
    startDate: Date;
    endDate: Date;
    selfReviewDeadline?: Date | null;
    managerReviewDeadline?: Date | null;
    status: PerformanceCycleSummary['status'];
    _count?: { reviews: number };
    createdAt: Date;
  }): PerformanceCycleSummary {
    return {
      id: c.id,
      tenantId: c.tenantId,
      title: c.title,
      cycleType: c.cycleType,
      startDate: c.startDate.toISOString().split('T')[0] ?? '',
      endDate: c.endDate.toISOString().split('T')[0] ?? '',
      selfReviewDeadline: c.selfReviewDeadline
        ? (c.selfReviewDeadline.toISOString().split('T')[0] ?? null)
        : null,
      managerReviewDeadline: c.managerReviewDeadline
        ? (c.managerReviewDeadline.toISOString().split('T')[0] ?? null)
        : null,
      status: c.status,
      ...(c._count ? { _count: c._count } : {}),
      createdAt: c.createdAt.toISOString(),
    };
  }

  private resolveProfileDisplayName(
    profile: { employeeId?: string; metadata?: unknown } | null | undefined,
  ): string | undefined {
    if (!profile) return undefined;
    const meta =
      profile.metadata && typeof profile.metadata === 'object'
        ? (profile.metadata as Record<string, unknown>)
        : null;
    if (typeof meta?.fullName === 'string' && meta.fullName.trim()) {
      return meta.fullName.trim();
    }
    if (typeof meta?.name === 'string' && meta.name.trim()) {
      return meta.name.trim();
    }
    return profile.employeeId ?? undefined;
  }

  private mapReview(r: {
    id: string;
    tenantId: string;
    cycleId: string;
    cycle?: { title?: string | null } | null;
    staffProfileId: string;
    staffProfile?: { employeeId?: string; metadata?: unknown } | null;
    reviewerStaffProfileId: string;
    reviewerProfile?: { employeeId?: string; metadata?: unknown } | null;
    status: PerformanceReviewDetail['status'];
    selfReview?: unknown;
    selfReviewSubmittedAt?: Date | null;
    managerReview?: unknown;
    managerReviewSubmittedAt?: Date | null;
    overallScore?: unknown;
    overallRating?: string | null;
    recommendations?: string | null;
    finalizedAt?: Date | null;
    finalizedById?: string | null;
    createdAt: Date;
  }): PerformanceReviewDetail {
    return {
      id: r.id,
      tenantId: r.tenantId,
      cycleId: r.cycleId,
      cycleTitle: r.cycle?.title ?? 'Unknown Cycle',
      staffProfileId: r.staffProfileId,
      employeeName: this.resolveProfileDisplayName(r.staffProfile),
      reviewerStaffProfileId: r.reviewerStaffProfileId,
      reviewerName: this.resolveProfileDisplayName(r.reviewerProfile),
      status: r.status,
      selfReview: (r.selfReview as Record<string, unknown> | null) ?? null,
      selfReviewSubmittedAt: r.selfReviewSubmittedAt ? r.selfReviewSubmittedAt.toISOString() : null,
      managerReview: (r.managerReview as Record<string, unknown> | null) ?? null,
      managerReviewSubmittedAt: r.managerReviewSubmittedAt
        ? r.managerReviewSubmittedAt.toISOString()
        : null,
      overallScore: r.overallScore ? Number(r.overallScore) : null,
      overallRating: r.overallRating,
      recommendations: r.recommendations,
      finalizedAt: r.finalizedAt ? r.finalizedAt.toISOString() : null,
      finalizedById: r.finalizedById,
      createdAt: r.createdAt.toISOString(),
    };
  }
}

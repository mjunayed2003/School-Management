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
import { AccountingPublicService } from '../../accounting/accounting.public-api.js';
import {
  ScholarshipApplicationStatus,
  ScholarshipDiscountType,
  DisbursementMethod,
  AccountingSourceModule,
} from '@prisma/client';
import type {
  CreateScholarshipSchemeDto,
  UpdateScholarshipSchemeDto,
  SchemeQueryDto,
} from '../dto/scheme.dto.js';
import type {
  SubmitScholarshipApplicationDto,
  ReviewScholarshipApplicationDto,
  ApplicationQueryDto,
} from '../dto/application.dto.js';
import type { DisburseScholarshipDto } from '../dto/disbursement.dto.js';
import type {
  ScholarshipSchemeSummary,
  ScholarshipApplicationDetail,
  ScholarshipDisbursementDetail,
} from '../scholarships.types.js';

@Injectable()
export class ScholarshipsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AccountingPublicService)
    private readonly accountingPublic: AccountingPublicService,
  ) {}

  // 1. Schemes
  async createScheme(
    tenantId: string,
    dto: CreateScholarshipSchemeDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ScholarshipSchemeSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.scholarshipScheme.findFirst({
        where: { tenantId, code: dto.code },
      });
      if (existing) {
        throw new BadRequestException(`Scheme with code '${dto.code}' already exists`);
      }

      if (dto.fundId) {
        const fund = await tx.donationFund.findFirst({
          where: { tenantId, id: dto.fundId },
        });
        if (!fund) {
          throw new NotFoundException('Donation fund not found');
        }
      }

      const scheme = await tx.scholarshipScheme.create({
        data: {
          tenantId,
          code: dto.code,
          name: dto.name,
          nameBn: dto.nameBn,
          description: dto.description,
          eligibilityRules: dto.eligibilityRules as any,
          discountType: dto.discountType as ScholarshipDiscountType,
          discountValue: BigInt(dto.discountValue),
          fundId: dto.fundId,
          maxBeneficiaries: dto.maxBeneficiaries,
          renewalConditions: dto.renewalConditions,
          isActive: true,
        },
        include: { fund: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'SCHOLARSHIP_SCHEME_CREATED',
        entityType: 'ScholarshipScheme',
        entityId: scheme.id,
        newValues: { code: dto.code, name: dto.name, discountType: dto.discountType },
      });

      return this.mapScheme(scheme);
    });
  }

  async updateScheme(
    tenantId: string,
    id: string,
    dto: UpdateScholarshipSchemeDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ScholarshipSchemeSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.scholarshipScheme.findFirst({
        where: { tenantId, id },
      });
      if (!existing) {
        throw new NotFoundException('Scholarship scheme not found');
      }

      const updated = await tx.scholarshipScheme.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.eligibilityRules ? { eligibilityRules: dto.eligibilityRules as any } : {}),
          ...(dto.discountType ? { discountType: dto.discountType as ScholarshipDiscountType } : {}),
          ...(dto.discountValue ? { discountValue: BigInt(dto.discountValue) } : {}),
          ...(dto.fundId !== undefined ? { fundId: dto.fundId } : {}),
          ...(dto.maxBeneficiaries !== undefined ? { maxBeneficiaries: dto.maxBeneficiaries } : {}),
          ...(dto.renewalConditions !== undefined ? { renewalConditions: dto.renewalConditions } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: { fund: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'SCHOLARSHIP_SCHEME_UPDATED',
        entityType: 'ScholarshipScheme',
        entityId: id,
        oldValues: { name: existing.name, isActive: existing.isActive },
        newValues: { name: updated.name, isActive: updated.isActive },
      });

      return this.mapScheme(updated);
    });
  }

  async getScheme(tenantId: string, id: string): Promise<ScholarshipSchemeSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const scheme = await tx.scholarshipScheme.findFirst({
        where: { tenantId, id },
        include: { fund: true },
      });
      if (!scheme) throw new NotFoundException('Scholarship scheme not found');
      return this.mapScheme(scheme);
    });
  }

  async listSchemes(tenantId: string, query: SchemeQueryDto): Promise<ScholarshipSchemeSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query.isActive !== undefined) where.isActive = query.isActive;
      if (query.search) {
        where.OR = [
          { name: { contains: query.search, mode: 'insensitive' } },
          { code: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      const items = await tx.scholarshipScheme.findMany({
        where,
        include: { fund: true },
        orderBy: { code: 'asc' },
      });

      return items.map(this.mapScheme);
    });
  }

  // 2. Applications
  async submitApplication(
    tenantId: string,
    dto: SubmitScholarshipApplicationDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ScholarshipApplicationDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const scheme = await tx.scholarshipScheme.findFirst({
        where: { tenantId, id: dto.schemeId },
      });
      if (!scheme) {
        throw new NotFoundException('Scholarship scheme not found');
      }
      if (!scheme.isActive) {
        throw new BadRequestException('Scholarship scheme is currently inactive');
      }

      // Check duplicate application
      const existing = await tx.scholarshipApplication.findFirst({
        where: {
          tenantId,
          schemeId: dto.schemeId,
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
        },
      });
      if (existing) {
        throw new BadRequestException('An application already exists for this student and academic year');
      }

      // Validate eligibility rules if defined
      const rules = (scheme.eligibilityRules as Record<string, any>) || {};
      if (rules.minGpa && dto.gpa !== undefined && dto.gpa < rules.minGpa) {
        throw new BadRequestException(
          `GPA ${dto.gpa} is below the scheme minimum requirement of ${rules.minGpa}`,
        );
      }
      if (
        rules.maxAnnualIncomeMinorUnits &&
        dto.familyAnnualIncomeMinorUnits &&
        BigInt(dto.familyAnnualIncomeMinorUnits) > BigInt(rules.maxAnnualIncomeMinorUnits)
      ) {
        throw new BadRequestException(
          'Family income exceeds scheme maximum threshold for need-based eligibility',
        );
      }

      const app = await tx.scholarshipApplication.create({
        data: {
          tenantId,
          schemeId: dto.schemeId,
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
          applicationDate: new Date(),
          status: ScholarshipApplicationStatus.APPLIED,
          gpa: dto.gpa !== undefined ? dto.gpa : null,
          familyAnnualIncomeMinorUnits: dto.familyAnnualIncomeMinorUnits
            ? BigInt(dto.familyAnnualIncomeMinorUnits)
            : null,
          specialCategory: dto.specialCategory,
          reason: dto.reason,
        },
        include: { scheme: true, disbursements: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'SCHOLARSHIP_APPLICATION_SUBMITTED',
        entityType: 'ScholarshipApplication',
        entityId: app.id,
        newValues: {
          schemeId: dto.schemeId,
          studentId: dto.studentId,
          academicYearId: dto.academicYearId,
        },
      });

      return this.mapApplication(app);
    });
  }

  async reviewApplication(
    tenantId: string,
    applicationId: string,
    dto: ReviewScholarshipApplicationDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ScholarshipApplicationDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const app = await tx.scholarshipApplication.findFirst({
        where: { tenantId, id: applicationId },
        include: { scheme: true, disbursements: true },
      });
      if (!app) {
        throw new NotFoundException('Scholarship application not found');
      }

      if (dto.status === 'APPROVED') {
        // Check max beneficiaries limit
        if (app.scheme.maxBeneficiaries > 0) {
          const approvedCount = await tx.scholarshipApplication.count({
            where: {
              tenantId,
              schemeId: app.schemeId,
              academicYearId: app.academicYearId,
              status: ScholarshipApplicationStatus.APPROVED,
            },
          });
          if (approvedCount >= app.scheme.maxBeneficiaries) {
            throw new BadRequestException(
              `Maximum beneficiary limit (${app.scheme.maxBeneficiaries}) reached for this scheme`,
            );
          }
        }
      }

      const approvedAmount =
        dto.approvedAmountMinorUnits !== undefined
          ? BigInt(dto.approvedAmountMinorUnits)
          : app.scheme.discountType === ScholarshipDiscountType.FIXED_AMOUNT
            ? app.scheme.discountValue
            : null;

      const updated = await tx.scholarshipApplication.update({
        where: { tenantId_id: { tenantId, id: app.id } },
        data: {
          status: dto.status as ScholarshipApplicationStatus,
          approvedAmountMinorUnits: approvedAmount,
          reviewerUserId: principal.userId,
          reviewerNotes: dto.reviewerNotes,
          approvedAt: dto.status === 'APPROVED' ? new Date() : null,
        },
        include: { scheme: true, disbursements: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'SCHOLARSHIP_APPLICATION_REVIEWED',
        entityType: 'ScholarshipApplication',
        entityId: app.id,
        oldValues: { status: app.status },
        newValues: {
          status: updated.status,
          approvedAmountMinorUnits: approvedAmount?.toString(),
          reviewerUserId: principal.userId,
        },
      });

      return this.mapApplication(updated);
    });
  }

  async listApplications(
    tenantId: string,
    query: ApplicationQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: ScholarshipApplicationDetail[]; total: number; page: number; limit: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query.schemeId) where.schemeId = query.schemeId;
      if (query.status) where.status = query.status;

      // IDOR / privacy protection: Students/guardians only see their own application
      if (principal.role === 'STUDENT' || principal.role === 'GUARDIAN') {
        where.studentId = principal.userId;
      } else if (query.studentId) {
        where.studentId = query.studentId;
      }

      const [total, items] = await Promise.all([
        tx.scholarshipApplication.count({ where }),
        tx.scholarshipApplication.findMany({
          where,
          include: { scheme: true, disbursements: true },
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      ]);

      return {
        data: items.map(this.mapApplication),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  // 3. Disbursement
  async disburseScholarship(
    tenantId: string,
    dto: DisburseScholarshipDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ScholarshipDisbursementDetail> {
    const amount = BigInt(dto.amountMinorUnits);
    if (amount <= 0n) {
      throw new BadRequestException('Disbursement amount must be greater than zero');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const app = await tx.scholarshipApplication.findFirst({
        where: { tenantId, id: dto.applicationId },
        include: { scheme: true, disbursements: true },
      });

      if (!app) {
        throw new NotFoundException('Scholarship application not found');
      }

      if (app.status !== ScholarshipApplicationStatus.APPROVED) {
        throw new BadRequestException('Scholarship must be APPROVED before disbursement');
      }

      const totalAlreadyDisbursed = app.disbursements.reduce(
        (sum, d) => sum + d.amountMinorUnits,
        0n,
      );

      if (
        app.approvedAmountMinorUnits &&
        totalAlreadyDisbursed + amount > app.approvedAmountMinorUnits
      ) {
        throw new BadRequestException(
          `Disbursement would exceed approved amount. Approved: ${app.approvedAmountMinorUnits}, Already disbursed: ${totalAlreadyDisbursed}, Attempted: ${amount}`,
        );
      }

      let journalEntryId: string | null = null;
      let voucherNumber: string | null = null;

      // If CASH_STIPEND, post journal voucher
      if (dto.method === DisbursementMethod.CASH_STIPEND) {
        const postingRes = await this.accountingPublic.postDomainEvent(
          tenantId,
          {
            eventType: 'SCHOLARSHIP_DISBURSED',
            sourceModule: AccountingSourceModule.SCHOLARSHIP,
            sourceReference: app.id,
            idempotencyKey: `SCHOLARSHIP-DISB-${app.id}-${totalAlreadyDisbursed + amount}`,
            amountMinorUnits: dto.amountMinorUnits,
            eventDate: dto.disbursementDate,
            description: `Scholarship stipend disbursement: ${app.scheme.name}`,
            fundId: app.scheme.fundId ?? undefined,
          },
          principal,
        );

        if ('id' in postingRes) {
          journalEntryId = postingRes.id;
          voucherNumber = postingRes.voucherNumber;
        }
      }

      // Deduct fund balance if scheme has fundId (with atomic concurrency guard)
      if (app.scheme.fundId) {
        const fund = await tx.donationFund.findFirst({
          where: { tenantId, id: app.scheme.fundId },
        });
        if (fund) {
          const updatedFund = await tx.donationFund.updateMany({
            where: {
              tenantId,
              id: fund.id,
              currentBalanceMinorUnits: { gte: amount },
            },
            data: { currentBalanceMinorUnits: { decrement: amount } },
          });

          if (updatedFund.count === 0) {
            throw new BadRequestException(
              `Insufficient balance in scholarship fund '${fund.name}'. Available: ${fund.currentBalanceMinorUnits}`,
            );
          }
        }
      }

      const disb = await tx.scholarshipDisbursement.create({
        data: {
          tenantId,
          applicationId: app.id,
          disbursementDate: new Date(dto.disbursementDate),
          amountMinorUnits: amount,
          method: dto.method as DisbursementMethod,
          journalEntryId,
          notes: dto.notes,
          processedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'SCHOLARSHIP_DISBURSED',
        entityType: 'ScholarshipDisbursement',
        entityId: disb.id,
        newValues: {
          applicationId: app.id,
          amountMinorUnits: dto.amountMinorUnits,
          method: dto.method,
          journalEntryId,
        },
      });

      return {
        id: disb.id,
        tenantId: disb.tenantId,
        applicationId: disb.applicationId,
        disbursementDate: disb.disbursementDate.toISOString().split('T')[0]!,
        amountMinorUnits: disb.amountMinorUnits.toString(),
        method: disb.method,
        journalEntryId: disb.journalEntryId,
        voucherNumber,
        notes: disb.notes,
        processedById: disb.processedById,
        createdAt: disb.createdAt.toISOString(),
      };
    });
  }

  private mapScheme(s: any): ScholarshipSchemeSummary {
    return {
      id: s.id,
      tenantId: s.tenantId,
      code: s.code,
      name: s.name,
      nameBn: s.nameBn,
      description: s.description,
      eligibilityRules: (s.eligibilityRules as Record<string, unknown>) || {},
      discountType: s.discountType,
      discountValue: s.discountValue.toString(),
      fundId: s.fundId,
      fundName: s.fund?.name,
      maxBeneficiaries: s.maxBeneficiaries,
      renewalConditions: s.renewalConditions,
      isActive: s.isActive,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    };
  }

  private mapApplication(a: any): ScholarshipApplicationDetail {
    const totalDisbursed = (a.disbursements || []).reduce(
      (sum: bigint, d: any) => sum + d.amountMinorUnits,
      0n,
    );

    return {
      id: a.id,
      tenantId: a.tenantId,
      schemeId: a.schemeId,
      schemeName: a.scheme?.name,
      studentId: a.studentId,
      academicYearId: a.academicYearId,
      applicationDate: a.applicationDate.toISOString().split('T')[0],
      status: a.status,
      gpa: a.gpa ? a.gpa.toString() : null,
      familyAnnualIncomeMinorUnits: a.familyAnnualIncomeMinorUnits
        ? a.familyAnnualIncomeMinorUnits.toString()
        : null,
      specialCategory: a.specialCategory,
      reason: a.reason,
      approvedAmountMinorUnits: a.approvedAmountMinorUnits
        ? a.approvedAmountMinorUnits.toString()
        : null,
      reviewerUserId: a.reviewerUserId,
      reviewerNotes: a.reviewerNotes,
      approvedAt: a.approvedAt?.toISOString() ?? null,
      disbursementsCount: a.disbursements?.length || 0,
      totalDisbursedMinorUnits: totalDisbursed.toString(),
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    };
  }
}

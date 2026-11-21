import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { BudgetOverspendPolicy } from '@prisma/client';
import type {
  CreateDepartmentBudgetDto,
  UpdateDepartmentBudgetDto,
  BudgetQueryDto,
} from '../dto/budget.dto.js';

@Injectable()
export class AccountingBudgetService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createBudget(
    tenantId: string,
    dto: CreateDepartmentBudgetDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.departmentBudget.findFirst({
        where: {
          tenantId,
          department: dto.department,
          fiscalYear: dto.fiscalYear,
          accountId: dto.accountId,
        },
      });

      if (existing) {
        throw new BadRequestException(
          `Budget already defined for department '${dto.department}', FY${dto.fiscalYear}, and this account`,
        );
      }

      const budget = await tx.departmentBudget.create({
        data: {
          tenantId,
          department: dto.department,
          fiscalYear: dto.fiscalYear,
          periodId: dto.periodId,
          accountId: dto.accountId,
          allocatedMinorUnits: BigInt(dto.allocatedMinorUnits),
          utilizedMinorUnits: 0n,
          overspendAction: dto.overspendAction as BudgetOverspendPolicy,
        },
        include: {
          account: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DEPARTMENT_BUDGET_CREATED',
        entityType: 'DepartmentBudget',
        entityId: budget.id,
        newValues: {
          department: dto.department,
          fiscalYear: dto.fiscalYear,
          allocatedMinorUnits: dto.allocatedMinorUnits,
          overspendAction: dto.overspendAction,
        },
      });

      return this.mapBudget(budget);
    });
  }

  async updateBudget(
    tenantId: string,
    id: string,
    dto: UpdateDepartmentBudgetDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.departmentBudget.findFirst({
        where: { tenantId, id },
      });
      if (!existing) {
        throw new NotFoundException('Department budget not found');
      }

      const updated = await tx.departmentBudget.update({
        where: { id },
        data: {
          ...(dto.allocatedMinorUnits
            ? { allocatedMinorUnits: BigInt(dto.allocatedMinorUnits) }
            : {}),
          ...(dto.overspendAction
            ? { overspendAction: dto.overspendAction as BudgetOverspendPolicy }
            : {}),
        },
        include: { account: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DEPARTMENT_BUDGET_UPDATED',
        entityType: 'DepartmentBudget',
        entityId: id,
        oldValues: {
          allocatedMinorUnits: existing.allocatedMinorUnits.toString(),
          overspendAction: existing.overspendAction,
        },
        newValues: {
          allocatedMinorUnits: updated.allocatedMinorUnits.toString(),
          overspendAction: updated.overspendAction,
        },
      });

      return this.mapBudget(updated);
    });
  }

  /**
   * Asserts whether an expense would breach department budget; throws if policy is BLOCK.
   */
  async checkAndTrackBudget(
    tx: any,
    tenantId: string,
    department: string,
    fiscalYear: number,
    accountId: string,
    amountMinorUnits: bigint,
  ): Promise<void> {
    const budget = await tx.departmentBudget.findFirst({
      where: { tenantId, department, fiscalYear, accountId },
    });

    if (!budget) return; // No specific budget constraint

    const projectedUtilized = budget.utilizedMinorUnits + amountMinorUnits;
    if (projectedUtilized > budget.allocatedMinorUnits) {
      if (budget.overspendAction === BudgetOverspendPolicy.BLOCK) {
        throw new BadRequestException(
          `Department budget exceeded for '${department}'. Allocated: ${budget.allocatedMinorUnits}, requested total: ${projectedUtilized}`,
        );
      }
    }

    await tx.departmentBudget.update({
      where: { id: budget.id },
      data: {
        utilizedMinorUnits: { increment: amountMinorUnits },
      },
    });
  }

  async listBudgets(tenantId: string, query: BudgetQueryDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query.department) where.department = query.department;
      if (query.fiscalYear) where.fiscalYear = query.fiscalYear;

      const items = await tx.departmentBudget.findMany({
        where,
        include: { account: true },
        orderBy: [{ fiscalYear: 'desc' }, { department: 'asc' }],
      });

      return items.map(this.mapBudget);
    });
  }

  private mapBudget(b: any) {
    return {
      id: b.id,
      tenantId: b.tenantId,
      department: b.department,
      fiscalYear: b.fiscalYear,
      periodId: b.periodId,
      accountId: b.accountId,
      accountCode: b.account?.code,
      accountName: b.account?.name,
      allocatedMinorUnits: b.allocatedMinorUnits.toString(),
      utilizedMinorUnits: b.utilizedMinorUnits.toString(),
      remainingMinorUnits: (b.allocatedMinorUnits - b.utilizedMinorUnits).toString(),
      overspendAction: b.overspendAction,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    };
  }
}

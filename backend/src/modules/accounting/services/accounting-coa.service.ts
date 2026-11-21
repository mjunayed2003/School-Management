import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { STANDARD_COA_TEMPLATES } from '../accounting-coa.template.js';
import type { CreateAccountChartDto, UpdateAccountChartDto, CoaQueryDto } from '../dto/coa.dto.js';
import type { AccountChartSummary } from '../accounting.types.js';

@Injectable()
export class AccountingCoaService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Seeds standard chart of accounts for a tenant based on institution type.
   */
  async seedStandardCoa(
    tenantId: string,
    institutionType: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<{ count: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      let createdCount = 0;

      for (const item of STANDARD_COA_TEMPLATES) {
        if (
          !item.institutionTypes.includes(institutionType) &&
          !item.institutionTypes.includes('SCHOOL')
        ) {
          continue;
        }

        const existing = await tx.accountChart.findFirst({
          where: { tenantId, code: item.code },
        });

        if (!existing) {
          await tx.accountChart.create({
            data: {
              tenantId,
              code: item.code,
              name: item.name,
              nameBn: item.nameBn,
              type: item.type,
              category: item.category,
              isHeader: item.isHeader,
              isReconcilable: item.isReconcilable,
              normalBalance: item.normalBalance,
              institutionTypes: item.institutionTypes,
              isActive: true,
            },
          });
          createdCount++;
        }
      }

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'ACCOUNTING_COA_SEEDED',
          entityType: 'AccountChart',
          entityId: 'template',
          newValues: { createdCount, institutionType },
        });
      }

      return { count: createdCount };
    });
  }

  async createAccount(
    tenantId: string,
    dto: CreateAccountChartDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AccountChartSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.accountChart.findFirst({
        where: { tenantId, code: dto.code },
      });
      if (existing) {
        throw new BadRequestException(`Account code '${dto.code}' already exists`);
      }

      if (dto.parentId) {
        const parent = await tx.accountChart.findFirst({
          where: { tenantId, id: dto.parentId },
        });
        if (!parent) {
          throw new NotFoundException('Parent account not found');
        }
      }

      const created = await tx.accountChart.create({
        data: {
          tenantId,
          code: dto.code,
          name: dto.name,
          nameBn: dto.nameBn ?? null,
          type: dto.type,
          category: dto.category,
          parentId: dto.parentId ?? null,
          isHeader: dto.isHeader,
          isReconcilable: dto.isReconcilable,
          normalBalance: dto.normalBalance,
          institutionTypes: dto.institutionTypes,
          description: dto.description ?? null,
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ACCOUNTING_ACCOUNT_CREATED',
        entityType: 'AccountChart',
        entityId: created.id,
        newValues: { code: created.code, name: created.name, type: created.type },
      });

      return this.mapAccount(created);
    });
  }

  async updateAccount(
    tenantId: string,
    id: string,
    dto: UpdateAccountChartDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AccountChartSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.accountChart.findFirst({
        where: { tenantId, id },
      });
      if (!existing) {
        throw new NotFoundException('Account not found');
      }

      const updated = await tx.accountChart.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          name: dto.name ?? existing.name,
          nameBn: dto.nameBn !== undefined ? dto.nameBn : existing.nameBn,
          category: dto.category ?? existing.category,
          isReconcilable:
            dto.isReconcilable !== undefined ? dto.isReconcilable : existing.isReconcilable,
          isActive: dto.isActive !== undefined ? dto.isActive : existing.isActive,
          description: dto.description !== undefined ? dto.description : existing.description,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ACCOUNTING_ACCOUNT_UPDATED',
        entityType: 'AccountChart',
        entityId: updated.id,
        oldValues: { name: existing.name, isActive: existing.isActive },
        newValues: { name: updated.name, isActive: updated.isActive },
      });

      return this.mapAccount(updated);
    });
  }

  async getAccountById(tenantId: string, id: string): Promise<AccountChartSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const account = await tx.accountChart.findFirst({
        where: { tenantId, id },
      });
      if (!account) {
        throw new NotFoundException('Account not found');
      }
      return this.mapAccount(account);
    });
  }

  async getAccountByCode(tenantId: string, code: string): Promise<AccountChartSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const account = await tx.accountChart.findFirst({
        where: { tenantId, code },
      });
      return account ? this.mapAccount(account) : null;
    });
  }

  async listAccounts(tenantId: string, query: CoaQueryDto): Promise<AccountChartSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: any = { tenantId };
      if (query.type) where.type = query.type;
      if (query.isActive !== undefined) where.isActive = query.isActive;
      if (query.isReconcilable !== undefined) where.isReconcilable = query.isReconcilable;

      const accounts = await tx.accountChart.findMany({
        where,
        orderBy: { code: 'asc' },
      });

      return accounts.map((a) => this.mapAccount(a));
    });
  }

  private mapAccount(a: any): AccountChartSummary {
    return {
      id: a.id,
      tenantId: a.tenantId,
      code: a.code,
      name: a.name,
      nameBn: a.nameBn,
      type: a.type,
      category: a.category,
      parentId: a.parentId,
      isHeader: a.isHeader,
      isReconcilable: a.isReconcilable,
      isActive: a.isActive,
      normalBalance: a.normalBalance,
      institutionTypes: a.institutionTypes,
      description: a.description,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    };
  }
}

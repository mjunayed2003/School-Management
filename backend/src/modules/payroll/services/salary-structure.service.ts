import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateSalaryStructureDto,
  UpdateSalaryStructureDto,
} from '../dto/salary-structure.dto.js';
import type { Prisma, SalaryStructure } from '@prisma/client';

@Injectable()
export class SalaryStructureService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createStructure(
    tenantId: string,
    dto: CreateSalaryStructureDto,
    principal: AuthenticatedPrincipal,
  ): Promise<SalaryStructure> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const created = await tx.salaryStructure.create({
        data: {
          tenantId,
          name: dto.name,
          description: dto.description ?? null,
          components: dto.components as unknown as Prisma.InputJsonValue,
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'SALARY_STRUCTURE_CREATED',
        entityType: 'SALARY_STRUCTURE',
        entityId: created.id,
        newValues: {
          name: created.name,
          componentsCount: dto.components.length,
        },
      });

      return created;
    });
  }

  async updateStructure(
    tenantId: string,
    structureId: string,
    dto: UpdateSalaryStructureDto,
    principal: AuthenticatedPrincipal,
  ): Promise<SalaryStructure> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.salaryStructure.findFirst({
        where: { tenantId, id: structureId },
      });

      if (!existing) {
        throw new NotFoundException(`Salary structure ${structureId} not found`);
      }

      const updated = await tx.salaryStructure.update({
        where: { tenantId_id: { tenantId, id: structureId } },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.components
            ? { components: dto.components as unknown as Prisma.InputJsonValue }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'SALARY_STRUCTURE_UPDATED',
        entityType: 'SALARY_STRUCTURE',
        entityId: structureId,
        oldValues: { name: existing.name },
        newValues: { name: updated.name },
      });

      return updated;
    });
  }

  async getStructureById(tenantId: string, structureId: string): Promise<SalaryStructure> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const structure = await tx.salaryStructure.findFirst({
        where: { tenantId, id: structureId },
      });

      if (!structure) {
        throw new NotFoundException(`Salary structure ${structureId} not found`);
      }

      return structure;
    });
  }

  async listStructures(tenantId: string): Promise<SalaryStructure[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.salaryStructure.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
      });
    });
  }
}

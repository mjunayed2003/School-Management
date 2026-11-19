import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreateSupplierDto, UpdateSupplierDto } from '../dto/supplier.dto.js';

@Injectable()
export class InventorySupplierService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createSupplier(
    tenantId: string,
    dto: CreateSupplierDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.inventorySupplier.findUnique({
        where: { tenantId_code: { tenantId, code: dto.code } },
      });
      if (existing) {
        throw new BadRequestException(`Supplier code "${dto.code}" already exists.`);
      }

      const supplier = await tx.inventorySupplier.create({
        data: {
          tenantId,
          code: dto.code,
          name: dto.name,
          contactPerson: dto.contactPerson,
          phone: dto.phone,
          email: dto.email,
          address: dto.address,
          isActive: true,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.supplier.created',
        entityType: 'InventorySupplier',
        entityId: supplier.id,
        details: { code: supplier.code, name: supplier.name },
      });

      return supplier;
    });
  }

  async updateSupplier(
    tenantId: string,
    id: string,
    dto: UpdateSupplierDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const supplier = await tx.inventorySupplier.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!supplier) {
        throw new NotFoundException('Supplier not found');
      }

      const updated = await tx.inventorySupplier.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.contactPerson !== undefined ? { contactPerson: dto.contactPerson } : {}),
          ...(dto.phone ? { phone: dto.phone } : {}),
          ...(dto.email !== undefined ? { email: dto.email } : {}),
          ...(dto.address !== undefined ? { address: dto.address } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.supplier.updated',
        entityType: 'InventorySupplier',
        entityId: id,
        details: dto as unknown as Record<string, unknown>,
      });

      return updated;
    });
  }

  async listSuppliers(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.inventorySupplier.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
      });
    });
  }
}

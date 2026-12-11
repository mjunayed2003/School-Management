import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreateSupplierDto, UpdateSupplierDto } from '../dto/supplier.dto.js';
import type { Prisma } from '@prisma/client';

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

  async listSuppliers(
    tenantId: string,
    query?: { q?: string | undefined; page?: number | undefined; limit?: number | undefined },
  ) {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.InventorySupplierWhereInput = { tenantId };
      if (query?.q?.trim()) {
        const search = query.q.trim();
        where.OR = [
          { code: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { contactPerson: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.inventorySupplier.findMany({
          where,
          orderBy: { name: 'asc' },
          skip,
          take: limit,
        }),
        tx.inventorySupplier.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }
}

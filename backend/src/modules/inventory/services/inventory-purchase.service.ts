import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  ApprovePurchaseRequestDto,
  CreatePurchaseRequestDto,
} from '../dto/purchase-request.dto.js';
import type { InventoryPurchaseStatus } from '../inventory.types.js';

@Injectable()
export class InventoryPurchaseService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createPurchaseRequest(
    tenantId: string,
    dto: CreatePurchaseRequestDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Validate items
      const itemIds = dto.items.map((i) => i.itemId);
      const items = await tx.inventoryItem.findMany({
        where: { tenantId, id: { in: itemIds } },
      });
      if (items.length !== itemIds.length) {
        throw new BadRequestException('One or more requested items do not exist.');
      }

      let totalEstimatedCost = 0n;
      const itemsData = dto.items.map((i) => {
        const lineTotal = BigInt(i.estimatedUnitCostMinorUnits) * BigInt(i.quantity);
        totalEstimatedCost += lineTotal;
        return {
          tenantId,
          itemId: i.itemId,
          quantity: i.quantity,
          estimatedUnitCostMinorUnits: BigInt(i.estimatedUnitCostMinorUnits),
          totalCostMinorUnits: lineTotal,
        };
      });

      const datePrefix = new Date().toISOString().slice(0, 7).replace('-', '');
      const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
      const requestNumber = `PR-${datePrefix}-${randomSuffix}`;

      const pr = await tx.inventoryPurchaseRequest.create({
        data: {
          tenantId,
          requestNumber,
          requestedById: principal.userId,
          departmentId: dto.departmentId,
          supplierId: dto.supplierId,
          status: 'PENDING_APPROVAL',
          totalEstimatedCostMinorUnits: totalEstimatedCost,
          items: {
            create: itemsData,
          },
        },
        include: { items: true },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.purchase_request.created',
        entityType: 'InventoryPurchaseRequest',
        entityId: pr.id,
        details: {
          requestNumber,
          totalCost: Number(totalEstimatedCost),
          itemCount: itemsData.length,
        },
      });

      return pr;
    });
  }

  async approvePurchaseRequest(
    tenantId: string,
    id: string,
    dto: ApprovePurchaseRequestDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const pr = await tx.inventoryPurchaseRequest.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!pr) {
        throw new NotFoundException('Purchase request not found');
      }

      if (pr.status !== 'PENDING_APPROVAL' && pr.status !== 'DRAFT') {
        throw new BadRequestException(`Cannot review purchase request with status "${pr.status}".`);
      }

      // Two-person rule: Requester cannot approve their own purchase request
      if (pr.requestedById === principal.userId && principal.role !== 'SUPER_ADMIN') {
        throw new ForbiddenException(
          'Two-person rule violation: You cannot approve a purchase request you created.',
        );
      }

      const updated = await tx.inventoryPurchaseRequest.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          status: dto.status,
          approvedById: principal.userId,
          approvedAt: new Date(),
          rejectionReason: dto.status === 'REJECTED' ? dto.rejectionReason : null,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: `inventory.purchase_request.${dto.status.toLowerCase()}`,
        entityType: 'InventoryPurchaseRequest',
        entityId: id,
        details: {
          requestNumber: pr.requestNumber,
          status: dto.status,
          rejectionReason: dto.rejectionReason,
        },
      });

      return updated;
    });
  }

  async listPurchaseRequests(
    tenantId: string,
    query?: {
      status?: InventoryPurchaseStatus | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ) {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where = { tenantId, ...(query?.status ? { status: query.status } : {}) };
      const [data, total] = await Promise.all([
        tx.inventoryPurchaseRequest.findMany({
          where,
          include: {
            supplier: { select: { id: true, name: true, code: true } },
            items: {
              include: { item: { select: { id: true, name: true, sku: true, unit: true } } },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        tx.inventoryPurchaseRequest.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }
}

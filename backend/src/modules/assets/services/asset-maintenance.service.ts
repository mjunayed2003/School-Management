import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { InventoryPublicServiceImpl } from '../../inventory/inventory.public-api.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { MaintenanceStatus, MaintenancePriority, AssetStatus, type Prisma } from '@prisma/client';
import type {
  CreateMaintenanceRequestDto,
  UpdateMaintenanceWorkOrderDto,
  CreatePreventiveScheduleDto,
  MaintenanceQueryDto,
} from '../dto/maintenance.dto.js';
import type { MaintenanceRequestDetail, PreventiveScheduleSummary } from '../assets.types.js';

@Injectable()
export class AssetMaintenanceService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(InventoryPublicServiceImpl)
    private readonly inventoryPublic: InventoryPublicServiceImpl,
  ) {}

  async createMaintenanceRequest(
    tenantId: string,
    dto: CreateMaintenanceRequestDto,
    principal: AuthenticatedPrincipal,
  ): Promise<MaintenanceRequestDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { tenantId, id: dto.assetId },
      });
      if (!asset) throw new NotFoundException('Asset not found');

      if (asset.status === AssetStatus.DISPOSED || asset.status === AssetStatus.WRITTEN_OFF) {
        throw new BadRequestException('Cannot request maintenance on disposed asset');
      }

      // Generate request number
      const count = await tx.assetMaintenanceRequest.count({ where: { tenantId } });
      const requestNumber = `MNT-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

      const req = await tx.assetMaintenanceRequest.create({
        data: {
          tenantId,
          assetId: asset.id,
          requestNumber,
          requestedById: principal.userId,
          title: dto.title,
          description: dto.description,
          priority: dto.priority as MaintenancePriority,
          status: MaintenanceStatus.REQUESTED,
        },
        include: { asset: true },
      });

      // Update asset status to UNDER_MAINTENANCE
      await tx.asset.update({
        where: { id: asset.id },
        data: { status: AssetStatus.UNDER_MAINTENANCE },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_MAINTENANCE_REQUESTED',
        entityType: 'AssetMaintenanceRequest',
        entityId: req.id,
        newValues: {
          requestNumber,
          assetTag: asset.assetTag,
          title: dto.title,
        },
      });

      return this.mapMaintenance(req);
    });
  }

  async updateWorkOrder(
    tenantId: string,
    requestId: string,
    dto: UpdateMaintenanceWorkOrderDto,
    principal: AuthenticatedPrincipal,
  ): Promise<MaintenanceRequestDetail> {
    // If inventory item consumption requested, consume stock through InventoryPublicService
    if (dto.inventoryItemId && dto.inventoryStoreId && dto.inventoryQuantity) {
      await this.inventoryPublic.consumeStock(
        tenantId,
        dto.inventoryStoreId,
        dto.inventoryItemId,
        dto.inventoryQuantity,
        `Maintenance spare parts for request ${requestId}`,
        principal,
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.assetMaintenanceRequest.findFirst({
        where: { tenantId, id: requestId },
        include: { asset: true },
      });
      if (!existing) throw new NotFoundException('Maintenance request not found');

      const partsCost =
        dto.costPartsMinorUnits !== undefined
          ? BigInt(dto.costPartsMinorUnits)
          : existing.costPartsMinorUnits;
      const laborCost =
        dto.costLaborMinorUnits !== undefined
          ? BigInt(dto.costLaborMinorUnits)
          : existing.costLaborMinorUnits;
      const totalCost = partsCost + laborCost;

      const newStatus = dto.status ? (dto.status as MaintenanceStatus) : existing.status;

      const updated = await tx.assetMaintenanceRequest.update({
        where: { id: existing.id },
        data: {
          status: newStatus,
          ...(dto.assignedTechnician !== undefined
            ? { assignedTechnician: dto.assignedTechnician }
            : {}),
          ...(dto.scheduledDate ? { scheduledDate: new Date(dto.scheduledDate) } : {}),
          ...(dto.completedDate ? { completedDate: new Date(dto.completedDate) } : {}),
          costPartsMinorUnits: partsCost,
          costLaborMinorUnits: laborCost,
          totalCostMinorUnits: totalCost,
          ...(dto.resolutionNotes !== undefined ? { resolutionNotes: dto.resolutionNotes } : {}),
          ...(dto.inventoryItemId ? { inventoryItemId: dto.inventoryItemId } : {}),
        },
        include: { asset: true },
      });

      // If completed or cancelled, return asset status to IN_USE
      if (newStatus === MaintenanceStatus.COMPLETED || newStatus === MaintenanceStatus.CANCELLED) {
        await tx.asset.update({
          where: { id: existing.assetId },
          data: { status: AssetStatus.IN_USE },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_MAINTENANCE_UPDATED',
        entityType: 'AssetMaintenanceRequest',
        entityId: existing.id,
        oldValues: { status: existing.status },
        newValues: { status: newStatus, totalCostMinorUnits: totalCost.toString() },
      });

      return this.mapMaintenance(updated);
    });
  }

  // Preventive Maintenance Schedules
  async createPreventiveSchedule(
    tenantId: string,
    dto: CreatePreventiveScheduleDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const schedule = await tx.assetPreventiveSchedule.create({
        data: {
          tenantId,
          assetId: dto.assetId,
          categoryId: dto.categoryId,
          title: dto.title,
          frequencyDays: dto.frequencyDays,
          nextDueDate: new Date(dto.nextDueDate),
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_PREVENTIVE_SCHEDULE_CREATED',
        entityType: 'AssetPreventiveSchedule',
        entityId: schedule.id,
        newValues: { title: dto.title, nextDueDate: dto.nextDueDate },
      });

      return {
        id: schedule.id,
        title: schedule.title,
        frequencyDays: schedule.frequencyDays,
        nextDueDate: schedule.nextDueDate.toISOString().split('T')[0]!,
        isActive: schedule.isActive,
      };
    });
  }

  async getUpcomingPreventiveReminders(tenantId: string, daysAhead = 14) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + daysAhead);

      const items = await tx.assetPreventiveSchedule.findMany({
        where: {
          tenantId,
          isActive: true,
          nextDueDate: { lte: targetDate },
        },
        include: { asset: true, category: true },
        orderBy: { nextDueDate: 'asc' },
      });

      return items.map((s) => ({
        id: s.id,
        title: s.title,
        frequencyDays: s.frequencyDays,
        nextDueDate: s.nextDueDate.toISOString().split('T')[0]!,
        lastPerformedDate: s.lastPerformedDate?.toISOString().split('T')[0] ?? null,
        assetTag: s.asset?.assetTag,
        assetName: s.asset?.name,
        categoryName: s.category?.name,
      }));
    });
  }

  async listMaintenanceRequests(
    tenantId: string,
    query: MaintenanceQueryDto,
  ): Promise<{ data: MaintenanceRequestDetail[]; total: number; page: number; limit: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query.assetId) where.assetId = query.assetId;
      if (query.status) where.status = query.status;
      if (query.priority) where.priority = query.priority;
      if (query.search) {
        where.OR = [
          { requestNumber: { contains: query.search, mode: 'insensitive' } },
          { title: { contains: query.search, mode: 'insensitive' } },
          { assignedTechnician: { contains: query.search, mode: 'insensitive' } },
          { asset: { assetTag: { contains: query.search, mode: 'insensitive' } } },
          { asset: { name: { contains: query.search, mode: 'insensitive' } } },
        ];
      }

      const [total, items] = await Promise.all([
        tx.assetMaintenanceRequest.count({ where }),
        tx.assetMaintenanceRequest.findMany({
          where,
          include: { asset: true },
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      ]);

      return {
        data: items.map((item) => this.mapMaintenance(item)),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  async listPreventiveSchedules(tenantId: string): Promise<PreventiveScheduleSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const items = await tx.assetPreventiveSchedule.findMany({
        where: { tenantId, isActive: true },
        include: { asset: true, category: true },
        orderBy: { nextDueDate: 'asc' },
        take: 100,
      });

      return items.map((s) => ({
        id: s.id,
        assetId: s.assetId,
        categoryId: s.categoryId,
        title: s.title,
        frequencyDays: s.frequencyDays,
        nextDueDate: s.nextDueDate.toISOString().split('T')[0]!,
        lastPerformedDate: s.lastPerformedDate?.toISOString().split('T')[0] ?? null,
        isActive: s.isActive,
        assetTag: s.asset?.assetTag,
        assetName: s.asset?.name,
        categoryName: s.category?.name,
      }));
    });
  }

  private mapMaintenance(
    m: Prisma.AssetMaintenanceRequestGetPayload<{ include: { asset: true } }>,
  ): MaintenanceRequestDetail {
    return {
      id: m.id,
      tenantId: m.tenantId,
      assetId: m.assetId,
      assetTag: m.asset?.assetTag,
      assetName: m.asset?.name,
      requestNumber: m.requestNumber,
      requestedById: m.requestedById,
      title: m.title,
      description: m.description,
      priority: m.priority,
      status: m.status,
      assignedTechnician: m.assignedTechnician,
      scheduledDate: m.scheduledDate?.toISOString().split('T')[0] ?? null,
      completedDate: m.completedDate?.toISOString().split('T')[0] ?? null,
      costPartsMinorUnits: m.costPartsMinorUnits.toString(),
      costLaborMinorUnits: m.costLaborMinorUnits.toString(),
      totalCostMinorUnits: m.totalCostMinorUnits.toString(),
      resolutionNotes: m.resolutionNotes,
      inventoryItemId: m.inventoryItemId,
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
    };
  }
}

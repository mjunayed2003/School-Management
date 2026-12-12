import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AssetStatus, DepreciationMethod, type Prisma } from '@prisma/client';
import type {
  CreateAssetDto,
  UpdateAssetDto,
  AssetQueryDto,
  UploadAssetDocumentDto,
} from '../dto/asset.dto.js';
import type { AssetDetail, AssetDocumentSummary } from '../assets.types.js';

@Injectable()
export class AssetRegistryService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createAsset(
    tenantId: string,
    dto: CreateAssetDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AssetDetail> {
    const cost = BigInt(dto.purchaseCostMinorUnits);
    const salvage = BigInt(dto.salvageValueMinorUnits || '0');
    if (cost < 0n || salvage < 0n) {
      throw new BadRequestException(
        'Cost and salvage values must be non-negative integer minor units',
      );
    }
    if (salvage > cost) {
      throw new BadRequestException('Salvage value cannot exceed purchase cost');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Check duplicate tag per tenant
      const existing = await tx.asset.findFirst({
        where: { tenantId, assetTag: dto.assetTag },
      });
      if (existing) {
        throw new BadRequestException(`Asset with tag '${dto.assetTag}' already exists in tenant`);
      }

      // 2. Verify category
      const category = await tx.assetCategory.findFirst({
        where: { tenantId, id: dto.categoryId, isActive: true },
      });
      if (!category) {
        throw new NotFoundException('Active asset category not found');
      }

      // 3. Verify location room if provided
      if (dto.locationRoomId) {
        const room = await tx.timetableRoom.findFirst({
          where: { tenantId, id: dto.locationRoomId },
        });
        if (!room) {
          throw new NotFoundException('Location room not found');
        }
      }

      const depMethod = dto.depreciationMethod
        ? (dto.depreciationMethod as DepreciationMethod)
        : category.depreciationMethod;
      const usefulLife = dto.usefulLifeMonths ?? category.defaultUsefulLifeMonths;

      const qrCodeData = JSON.stringify({
        tenantId,
        tag: dto.assetTag,
        name: dto.name,
        cost: dto.purchaseCostMinorUnits,
        purchased: dto.purchaseDate,
      });

      const asset = await tx.asset.create({
        data: {
          tenantId,
          assetTag: dto.assetTag,
          name: dto.name,
          nameBn: dto.nameBn,
          categoryId: dto.categoryId,
          purchaseDate: new Date(dto.purchaseDate),
          purchaseCostMinorUnits: cost,
          salvageValueMinorUnits: salvage,
          currentBookValueMinorUnits: cost, // initially book value = cost
          depreciationMethod: depMethod,
          usefulLifeMonths: usefulLife,
          accumulatedDepreciationMinorUnits: 0n,
          locationRoomId: dto.locationRoomId,
          locationDescription: dto.locationDescription,
          custodianUserId: dto.custodianUserId,
          department: dto.department,
          status: AssetStatus.IN_USE,
          serialNumber: dto.serialNumber,
          supplier: dto.supplier,
          warrantyExpiryDate: dto.warrantyExpiryDate ? new Date(dto.warrantyExpiryDate) : null,
          insuranceExpiryDate: dto.insuranceExpiryDate ? new Date(dto.insuranceExpiryDate) : null,
          invoiceNumber: dto.invoiceNumber,
          qrCodeData,
          notes: dto.notes,
        },
        include: { category: true, locationRoom: true, documents: true },
      });

      // Initial assignment log if custodian or room provided
      if (dto.custodianUserId || dto.locationRoomId) {
        await tx.assetAssignmentHistory.create({
          data: {
            tenantId,
            assetId: asset.id,
            toCustodianUserId: dto.custodianUserId,
            toRoomId: dto.locationRoomId,
            reason: 'Initial asset commissioning',
            authorizedById: principal.userId,
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_CREATED',
        entityType: 'Asset',
        entityId: asset.id,
        newValues: {
          assetTag: dto.assetTag,
          name: dto.name,
          cost: dto.purchaseCostMinorUnits,
          categoryId: dto.categoryId,
        },
      });

      return this.mapAsset(asset);
    });
  }

  async updateAsset(
    tenantId: string,
    id: string,
    dto: UpdateAssetDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AssetDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.asset.findFirst({
        where: { tenantId, id },
        include: { category: true, locationRoom: true, documents: true },
      });
      if (!existing) {
        throw new NotFoundException('Asset not found');
      }

      if (dto.categoryId) {
        const cat = await tx.assetCategory.findFirst({
          where: { tenantId, id: dto.categoryId },
        });
        if (!cat) throw new NotFoundException('Asset category not found');
      }

      if (dto.locationRoomId) {
        const room = await tx.timetableRoom.findFirst({
          where: { tenantId, id: dto.locationRoomId },
        });
        if (!room) throw new NotFoundException('Location room not found');
      }

      const updated = await tx.asset.update({
        where: { id },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn } : {}),
          ...(dto.categoryId ? { categoryId: dto.categoryId } : {}),
          ...(dto.locationRoomId !== undefined ? { locationRoomId: dto.locationRoomId } : {}),
          ...(dto.locationDescription !== undefined
            ? { locationDescription: dto.locationDescription }
            : {}),
          ...(dto.custodianUserId !== undefined ? { custodianUserId: dto.custodianUserId } : {}),
          ...(dto.department !== undefined ? { department: dto.department } : {}),
          ...(dto.status ? { status: dto.status as AssetStatus } : {}),
          ...(dto.serialNumber !== undefined ? { serialNumber: dto.serialNumber } : {}),
          ...(dto.supplier !== undefined ? { supplier: dto.supplier } : {}),
          ...(dto.warrantyExpiryDate !== undefined
            ? {
                warrantyExpiryDate: dto.warrantyExpiryDate
                  ? new Date(dto.warrantyExpiryDate)
                  : null,
              }
            : {}),
          ...(dto.insuranceExpiryDate !== undefined
            ? {
                insuranceExpiryDate: dto.insuranceExpiryDate
                  ? new Date(dto.insuranceExpiryDate)
                  : null,
              }
            : {}),
          ...(dto.invoiceNumber !== undefined ? { invoiceNumber: dto.invoiceNumber } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        },
        include: { category: true, locationRoom: true, documents: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_UPDATED',
        entityType: 'Asset',
        entityId: id,
        oldValues: { name: existing.name, status: existing.status },
        newValues: { name: updated.name, status: updated.status },
      });

      return this.mapAsset(updated);
    });
  }

  async getAsset(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<AssetDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { tenantId, id },
        include: { category: true, locationRoom: true, documents: true },
      });
      if (!asset) throw new NotFoundException('Asset not found');

      // Staff access check: if staff and not custodian, verify permissions
      if (principal.role === 'STAFF' || principal.role === 'TEACHER') {
        const isCustodian = asset.custodianUserId === principal.userId;
        const hasManagePerm = (principal.permissions || []).includes('asset.manage');
        if (!isCustodian && !hasManagePerm && asset.status === AssetStatus.DISPOSED) {
          throw new ForbiddenException('You do not have permission to view this asset record');
        }
      }

      return this.mapAsset(asset);
    });
  }

  async listAssets(
    tenantId: string,
    query: AssetQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: AssetDetail[]; total: number; page: number; limit: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query.categoryId) where.categoryId = query.categoryId;
      if (query.status) where.status = query.status;
      if (query.locationRoomId) where.locationRoomId = query.locationRoomId;
      if (query.department) where.department = query.department;

      // Staff permission scoping: If standard staff/teacher without asset.manage, constrain to own custodial assets
      const isPrivileged =
        principal.role === 'ADMIN' ||
        principal.role === 'SUPER_ADMIN' ||
        principal.role === 'PRINCIPAL' ||
        principal.role === 'HEADMASTER' ||
        principal.role === 'ACCOUNTANT' ||
        (principal.permissions || []).includes('asset.manage');

      if (!isPrivileged) {
        where.custodianUserId = principal.userId;
      } else if (query.custodianUserId) {
        where.custodianUserId = query.custodianUserId;
      }

      if (query.search) {
        where.OR = [
          { name: { contains: query.search, mode: 'insensitive' } },
          { nameBn: { contains: query.search, mode: 'insensitive' } },
          { assetTag: { contains: query.search, mode: 'insensitive' } },
          { serialNumber: { contains: query.search, mode: 'insensitive' } },
          { locationDescription: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      const [total, items] = await Promise.all([
        tx.asset.count({ where }),
        tx.asset.findMany({
          where,
          include: { category: true, locationRoom: true, documents: true },
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      ]);

      return {
        data: items.map(this.mapAsset),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  // File Security Document Uploads
  async uploadDocument(
    tenantId: string,
    assetId: string,
    dto: UploadAssetDocumentDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AssetDocumentSummary> {
    const buffer = Buffer.from(dto.fileContentBase64, 'base64');
    if (buffer.length > 10 * 1024 * 1024) {
      throw new BadRequestException('Document file exceeds maximum allowed size (10MB)');
    }

    const checksumSha256 = createHash('sha256').update(buffer).digest('hex');
    const storageKey = `tenants/${tenantId}/assets/${assetId}/${dto.fileName}`;

    return this.tenantDb.run(tenantId, async (tx) => {
      const asset = await tx.asset.findFirst({ where: { tenantId, id: assetId } });
      if (!asset) throw new NotFoundException('Asset not found');

      const doc = await tx.assetDocument.create({
        data: {
          tenantId,
          assetId,
          fileName: dto.fileName,
          storageKey,
          fileSizeBytes: buffer.length,
          mimeType: 'application/octet-stream',
          checksumSha256,
          uploadedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_DOCUMENT_UPLOADED',
        entityType: 'AssetDocument',
        entityId: doc.id,
        newValues: { fileName: dto.fileName, assetId },
      });

      return {
        id: doc.id,
        tenantId: doc.tenantId,
        assetId: doc.assetId,
        fileName: doc.fileName,
        fileSizeBytes: doc.fileSizeBytes,
        mimeType: doc.mimeType,
        checksumSha256: doc.checksumSha256,
        uploadedById: doc.uploadedById,
        createdAt: doc.createdAt.toISOString(),
      };
    });
  }

  // Warranty & Insurance Expiry Alerts
  async getExpiringAssets(
    tenantId: string,
    daysAhead = 30,
  ): Promise<{ warrantyExpiring: AssetDetail[]; insuranceExpiring: AssetDetail[] }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      const targetDate = new Date();
      targetDate.setDate(now.getDate() + daysAhead);

      const [warrantyItems, insuranceItems] = await Promise.all([
        tx.asset.findMany({
          where: {
            tenantId,
            status: AssetStatus.IN_USE,
            warrantyExpiryDate: { gte: now, lte: targetDate },
          },
          include: { category: true, locationRoom: true, documents: true },
        }),
        tx.asset.findMany({
          where: {
            tenantId,
            status: AssetStatus.IN_USE,
            insuranceExpiryDate: { gte: now, lte: targetDate },
          },
          include: { category: true, locationRoom: true, documents: true },
        }),
      ]);

      return {
        warrantyExpiring: warrantyItems.map(this.mapAsset),
        insuranceExpiring: insuranceItems.map(this.mapAsset),
      };
    });
  }

  private mapAsset(
    a: Prisma.AssetGetPayload<{ include: { category: true; locationRoom: true; documents: true } }>,
  ): AssetDetail {
    return {
      id: a.id,
      tenantId: a.tenantId,
      assetTag: a.assetTag,
      name: a.name,
      nameBn: a.nameBn,
      categoryId: a.categoryId,
      categoryName: a.category?.name,
      purchaseDate: a.purchaseDate.toISOString().split('T')[0]!,
      purchaseCostMinorUnits: a.purchaseCostMinorUnits.toString(),
      salvageValueMinorUnits: a.salvageValueMinorUnits.toString(),
      currentBookValueMinorUnits: a.currentBookValueMinorUnits.toString(),
      depreciationMethod: a.depreciationMethod,
      usefulLifeMonths: a.usefulLifeMonths,
      accumulatedDepreciationMinorUnits: a.accumulatedDepreciationMinorUnits.toString(),
      lastDepreciationDate: a.lastDepreciationDate
        ? a.lastDepreciationDate.toISOString().split('T')[0]
        : null,
      locationRoomId: a.locationRoomId,
      locationRoomName: a.locationRoom?.name,
      locationDescription: a.locationDescription,
      custodianUserId: a.custodianUserId,
      department: a.department,
      status: a.status,
      serialNumber: a.serialNumber,
      supplier: a.supplier,
      warrantyExpiryDate: a.warrantyExpiryDate
        ? a.warrantyExpiryDate.toISOString().split('T')[0]
        : null,
      insuranceExpiryDate: a.insuranceExpiryDate
        ? a.insuranceExpiryDate.toISOString().split('T')[0]
        : null,
      invoiceNumber: a.invoiceNumber,
      qrCodeData: a.qrCodeData,
      notes: a.notes,
      documentsCount: a.documents?.length || 0,
      disposedAt: a.disposedAt?.toISOString() ?? null,
      disposalProceedsMinorUnits: a.disposalProceedsMinorUnits
        ? a.disposalProceedsMinorUnits.toString()
        : null,
      disposalReason: a.disposalReason,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    };
  }
}

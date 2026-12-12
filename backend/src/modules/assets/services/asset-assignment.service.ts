import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { TransferAssetDto } from '../dto/transfer.dto.js';
import type { AssetTransferRecord } from '../assets.types.js';

@Injectable()
export class AssetAssignmentService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async transferAsset(
    tenantId: string,
    assetId: string,
    dto: TransferAssetDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AssetTransferRecord> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { tenantId, id: assetId },
      });
      if (!asset) {
        throw new NotFoundException('Asset not found');
      }

      if (asset.status === 'DISPOSED' || asset.status === 'WRITTEN_OFF') {
        throw new BadRequestException('Cannot transfer disposed or written off asset');
      }

      // Verify new room if provided
      if (dto.toRoomId) {
        const room = await tx.timetableRoom.findFirst({
          where: { tenantId, id: dto.toRoomId },
        });
        if (!room) throw new NotFoundException('Target location room not found');
      }

      const fromCustodian = asset.custodianUserId;
      const fromRoom = asset.locationRoomId;
      const fromLocationDescription = asset.locationDescription;
      const nextLocationDescription =
        dto.toLocationDescription !== undefined
          ? dto.toLocationDescription
          : asset.locationDescription;

      // 1. Create append-only history log
      const record = await tx.assetAssignmentHistory.create({
        data: {
          tenantId,
          assetId: asset.id,
          assignedAt: new Date(),
          fromCustodianUserId: fromCustodian,
          toCustodianUserId: dto.toCustodianUserId,
          fromRoomId: fromRoom,
          toRoomId: dto.toRoomId,
          fromLocationDescription,
          toLocationDescription: nextLocationDescription,
          reason: dto.reason,
          authorizedById: principal.userId,
        },
      });

      // 2. Update asset master location and custodian
      await tx.asset.update({
        where: { id: asset.id },
        data: {
          ...(dto.toCustodianUserId !== undefined
            ? { custodianUserId: dto.toCustodianUserId }
            : {}),
          ...(dto.toRoomId !== undefined ? { locationRoomId: dto.toRoomId } : {}),
          ...(dto.toLocationDescription !== undefined
            ? { locationDescription: dto.toLocationDescription }
            : {}),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_TRANSFERRED',
        entityType: 'Asset',
        entityId: asset.id,
        oldValues: {
          custodianUserId: fromCustodian,
          locationRoomId: fromRoom,
          locationDescription: fromLocationDescription,
        },
        newValues: {
          toCustodianUserId: dto.toCustodianUserId,
          toRoomId: dto.toRoomId,
          toLocationDescription: nextLocationDescription,
          reason: dto.reason,
        },
      });

      return {
        id: record.id,
        tenantId: record.tenantId,
        assetId: record.assetId,
        assignedAt: record.assignedAt.toISOString(),
        fromCustodianUserId: record.fromCustodianUserId,
        toCustodianUserId: record.toCustodianUserId,
        fromRoomId: record.fromRoomId,
        toRoomId: record.toRoomId,
        fromLocationDescription: record.fromLocationDescription,
        toLocationDescription: record.toLocationDescription,
        reason: record.reason,
        authorizedById: record.authorizedById,
      };
    });
  }

  async getAssetTransferHistory(tenantId: string, assetId: string): Promise<AssetTransferRecord[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const records = await tx.assetAssignmentHistory.findMany({
        where: { tenantId, assetId },
        orderBy: { assignedAt: 'desc' },
      });

      const roomIds = Array.from(
        new Set(
          records
            .flatMap((r) => [r.fromRoomId, r.toRoomId])
            .filter((v): v is string => typeof v === 'string' && v.length > 0),
        ),
      );
      const userIds = Array.from(
        new Set(
          records
            .flatMap((r) => [r.fromCustodianUserId, r.toCustodianUserId, r.authorizedById])
            .filter((v): v is string => typeof v === 'string' && v.length > 0),
        ),
      );

      const [rooms, users] = await Promise.all([
        roomIds.length > 0
          ? tx.timetableRoom.findMany({
              where: { tenantId, id: { in: roomIds } },
              select: { id: true, name: true, code: true },
            })
          : Promise.resolve([]),
        userIds.length > 0
          ? tx.user.findMany({
              where: { tenantId, id: { in: userIds } },
              select: { id: true, fullName: true },
            })
          : Promise.resolve([]),
      ]);

      const roomMap = new Map(rooms.map((rm) => [rm.id, `${rm.name} (${rm.code})`]));
      const userMap = new Map(users.map((u) => [u.id, u.fullName]));

      return records.map((r) => ({
        id: r.id,
        tenantId: r.tenantId,
        assetId: r.assetId,
        assignedAt: r.assignedAt.toISOString(),
        fromCustodianUserId: r.fromCustodianUserId,
        toCustodianUserId: r.toCustodianUserId,
        fromCustodianName: r.fromCustodianUserId
          ? (userMap.get(r.fromCustodianUserId) ?? null)
          : null,
        toCustodianName: r.toCustodianUserId ? (userMap.get(r.toCustodianUserId) ?? null) : null,
        fromRoomId: r.fromRoomId,
        toRoomId: r.toRoomId,
        fromRoomName: r.fromRoomId ? (roomMap.get(r.fromRoomId) ?? null) : null,
        toRoomName: r.toRoomId ? (roomMap.get(r.toRoomId) ?? null) : null,
        fromLocationDescription: r.fromLocationDescription,
        toLocationDescription: r.toLocationDescription,
        reason: r.reason,
        authorizedById: r.authorizedById,
        authorizedByName: userMap.get(r.authorizedById) ?? null,
      }));
    });
  }
}

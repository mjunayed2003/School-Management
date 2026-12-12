import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import {
  AssetVerificationStatus,
  AssetDiscrepancy,
  AssetCondition,
  AssetStatus,
} from '@prisma/client';
import type {
  CreateVerificationSessionDto,
  ScanAssetVerificationDto,
} from '../dto/verification.dto.js';
import type { VerificationSessionDetail, VerificationRecordItem } from '../assets.types.js';

@Injectable()
export class AssetVerificationService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createSession(
    tenantId: string,
    dto: CreateVerificationSessionDto,
    principal: AuthenticatedPrincipal,
  ): Promise<VerificationSessionDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.assetVerificationSession.findFirst({
        where: { tenantId, sessionCode: dto.sessionCode },
      });
      if (existing) {
        throw new BadRequestException(
          `Verification session code '${dto.sessionCode}' already exists`,
        );
      }

      const totalExpected = await tx.asset.count({
        where: { tenantId, status: { in: [AssetStatus.IN_USE, AssetStatus.IN_STORE] } },
      });

      const session = await tx.assetVerificationSession.create({
        data: {
          tenantId,
          sessionCode: dto.sessionCode,
          title: dto.title,
          startDate: new Date(dto.startDate),
          status: AssetVerificationStatus.IN_PROGRESS,
          conductedById: principal.userId,
          notes: dto.notes,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_VERIFICATION_SESSION_CREATED',
        entityType: 'AssetVerificationSession',
        entityId: session.id,
        newValues: { sessionCode: dto.sessionCode, totalExpected },
      });

      return {
        id: session.id,
        tenantId: session.tenantId,
        sessionCode: session.sessionCode,
        title: session.title,
        startDate: session.startDate.toISOString().split('T')[0]!,
        status: session.status,
        conductedById: session.conductedById,
        notes: session.notes,
        totalExpected,
        totalScanned: 0,
        matchedCount: 0,
        discrepanciesCount: 0,
        createdAt: session.createdAt.toISOString(),
      };
    });
  }

  async scanAsset(
    tenantId: string,
    sessionId: string,
    dto: ScanAssetVerificationDto,
    _principal: AuthenticatedPrincipal,
  ): Promise<VerificationRecordItem> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.assetVerificationSession.findFirst({
        where: { tenantId, id: sessionId },
      });
      if (!session) throw new NotFoundException('Verification session not found');
      if (session.status !== AssetVerificationStatus.IN_PROGRESS) {
        throw new BadRequestException('Verification session is not active');
      }

      const asset = await tx.asset.findFirst({
        where: { tenantId, assetTag: dto.assetTag },
      });

      if (!asset) {
        throw new NotFoundException(`Asset with tag '${dto.assetTag}' not registered in tenant`);
      }

      // Check location discrepancy
      let discrepancyStatus: AssetDiscrepancy = AssetDiscrepancy.MATCHED;
      if (dto.scannedLocationRoomId && asset.locationRoomId !== dto.scannedLocationRoomId) {
        discrepancyStatus = AssetDiscrepancy.MISPLACED;
      }

      const record = await tx.assetVerificationRecord.upsert({
        where: {
          tenantId_sessionId_assetId: {
            tenantId,
            sessionId: session.id,
            assetId: asset.id,
          },
        },
        update: {
          scannedAt: new Date(),
          scannedLocationRoomId: dto.scannedLocationRoomId,
          scannedCustodianUserId: dto.scannedCustodianUserId,
          condition: dto.condition as AssetCondition,
          discrepancyStatus,
          notes: dto.notes,
        },
        create: {
          tenantId,
          sessionId: session.id,
          assetId: asset.id,
          scannedLocationRoomId: dto.scannedLocationRoomId,
          scannedCustodianUserId: dto.scannedCustodianUserId,
          condition: dto.condition as AssetCondition,
          discrepancyStatus,
          notes: dto.notes,
        },
      });

      return {
        id: record.id,
        sessionId: record.sessionId,
        assetId: record.assetId,
        assetTag: asset.assetTag,
        assetName: asset.name,
        scannedAt: record.scannedAt.toISOString(),
        scannedLocationRoomId: record.scannedLocationRoomId,
        scannedCustodianUserId: record.scannedCustodianUserId,
        condition: record.condition,
        discrepancyStatus: record.discrepancyStatus,
        notes: record.notes,
      };
    });
  }

  async completeSession(
    tenantId: string,
    sessionId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<VerificationSessionDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.assetVerificationSession.findFirst({
        where: { tenantId, id: sessionId },
        include: { records: true },
      });
      if (!session) throw new NotFoundException('Verification session not found');

      // Find all active assets in tenant
      const activeAssets = await tx.asset.findMany({
        where: { tenantId, status: { in: [AssetStatus.IN_USE, AssetStatus.IN_STORE] } },
      });

      const scannedAssetIds = new Set(session.records.map((r) => r.assetId));

      // Mark all unscanned active assets as MISSING
      for (const asset of activeAssets) {
        if (!scannedAssetIds.has(asset.id)) {
          await tx.assetVerificationRecord.create({
            data: {
              tenantId,
              sessionId: session.id,
              assetId: asset.id,
              condition: AssetCondition.GOOD,
              discrepancyStatus: AssetDiscrepancy.MISSING,
              notes: 'Asset not scanned during physical stock-take',
            },
          });
        }
      }

      const updated = await tx.assetVerificationSession.update({
        where: { id: session.id },
        data: {
          status: AssetVerificationStatus.COMPLETED,
          endDate: new Date(),
        },
        include: { records: true },
      });

      const matchedCount = updated.records.filter(
        (r) => r.discrepancyStatus === AssetDiscrepancy.MATCHED,
      ).length;
      const discrepanciesCount = updated.records.filter(
        (r) => r.discrepancyStatus !== AssetDiscrepancy.MATCHED,
      ).length;

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_VERIFICATION_SESSION_COMPLETED',
        entityType: 'AssetVerificationSession',
        entityId: session.id,
        newValues: {
          sessionCode: session.sessionCode,
          totalScanned: updated.records.length,
          matchedCount,
          discrepanciesCount,
        },
      });

      return {
        id: updated.id,
        tenantId: updated.tenantId,
        sessionCode: updated.sessionCode,
        title: updated.title,
        startDate: updated.startDate.toISOString().split('T')[0]!,
        endDate: updated.endDate?.toISOString().split('T')[0] ?? null,
        status: updated.status,
        conductedById: updated.conductedById,
        notes: updated.notes,
        totalExpected: activeAssets.length,
        totalScanned: updated.records.length,
        matchedCount,
        discrepanciesCount,
        createdAt: updated.createdAt.toISOString(),
      };
    });
  }

  async listSessions(tenantId: string): Promise<VerificationSessionDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const sessions = await tx.assetVerificationSession.findMany({
        where: { tenantId },
        include: {
          records: {
            select: {
              discrepancyStatus: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      return sessions.map((s) => {
        const totalScanned = s.records.filter(
          (r) => r.discrepancyStatus !== AssetDiscrepancy.MISSING,
        ).length;
        const matchedCount = s.records.filter(
          (r) => r.discrepancyStatus === AssetDiscrepancy.MATCHED,
        ).length;
        const discrepanciesCount = s.records.filter(
          (r) => r.discrepancyStatus !== AssetDiscrepancy.MATCHED,
        ).length;

        return {
          id: s.id,
          tenantId: s.tenantId,
          sessionCode: s.sessionCode,
          title: s.title,
          startDate: s.startDate.toISOString().split('T')[0]!,
          endDate: s.endDate?.toISOString().split('T')[0] ?? null,
          status: s.status,
          conductedById: s.conductedById,
          notes: s.notes,
          totalExpected: s.records.length,
          totalScanned,
          matchedCount,
          discrepanciesCount,
          createdAt: s.createdAt.toISOString(),
        };
      });
    });
  }

  async getDiscrepancyReport(
    tenantId: string,
    sessionId: string,
  ): Promise<{
    session: VerificationSessionDetail;
    missingAssets: VerificationRecordItem[];
    misplacedAssets: VerificationRecordItem[];
    damagedAssets: VerificationRecordItem[];
  }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.assetVerificationSession.findFirst({
        where: { tenantId, id: sessionId },
        include: {
          records: {
            include: { asset: true },
          },
        },
      });
      if (!session) throw new NotFoundException('Verification session not found');

      const missing: VerificationRecordItem[] = [];
      const misplaced: VerificationRecordItem[] = [];
      const damaged: VerificationRecordItem[] = [];

      for (const r of session.records) {
        const item: VerificationRecordItem = {
          id: r.id,
          sessionId: r.sessionId,
          assetId: r.assetId,
          assetTag: r.asset.assetTag,
          assetName: r.asset.name,
          scannedAt: r.scannedAt.toISOString(),
          scannedLocationRoomId: r.scannedLocationRoomId,
          scannedCustodianUserId: r.scannedCustodianUserId,
          condition: r.condition,
          discrepancyStatus: r.discrepancyStatus,
          notes: r.notes,
        };

        if (r.discrepancyStatus === AssetDiscrepancy.MISSING) missing.push(item);
        if (r.discrepancyStatus === AssetDiscrepancy.MISPLACED) misplaced.push(item);
        if (r.condition === AssetCondition.DAMAGED || r.condition === AssetCondition.NEEDS_REPAIR) {
          damaged.push(item);
        }
      }

      return {
        session: {
          id: session.id,
          tenantId: session.tenantId,
          sessionCode: session.sessionCode,
          title: session.title,
          startDate: session.startDate.toISOString().split('T')[0]!,
          endDate: session.endDate?.toISOString().split('T')[0] ?? null,
          status: session.status,
          conductedById: session.conductedById,
          notes: session.notes,
          totalExpected: session.records.length,
          totalScanned: session.records.filter(
            (r) => r.discrepancyStatus !== AssetDiscrepancy.MISSING,
          ).length,
          matchedCount: session.records.filter(
            (r) => r.discrepancyStatus === AssetDiscrepancy.MATCHED,
          ).length,
          discrepanciesCount: missing.length + misplaced.length,
          createdAt: session.createdAt.toISOString(),
        },
        missingAssets: missing,
        misplacedAssets: misplaced,
        damagedAssets: damaged,
      };
    });
  }
}

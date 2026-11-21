import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { AccountingPublicService } from '../../accounting/accounting.public-api.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AssetStatus, AssetDisposalStatus, AccountingSourceModule } from '@prisma/client';
import type { RequestAssetDisposalDto, ReviewAssetDisposalDto } from '../dto/disposal.dto.js';
import type { AssetDisposalDetail } from '../assets.types.js';

@Injectable()
export class AssetDisposalService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AccountingPublicService)
    private readonly accountingPublic: AccountingPublicService,
  ) {}

  async requestDisposal(
    tenantId: string,
    assetId: string,
    dto: RequestAssetDisposalDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AssetDisposalDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { tenantId, id: assetId },
      });
      if (!asset) throw new NotFoundException('Asset not found');

      if (asset.status === AssetStatus.DISPOSED || asset.status === AssetStatus.WRITTEN_OFF) {
        throw new BadRequestException('Asset has already been disposed or written off');
      }

      const existingPending = await tx.assetDisposalRequest.findFirst({
        where: { tenantId, assetId: asset.id, status: AssetDisposalStatus.PENDING },
      });
      if (existingPending) {
        throw new BadRequestException('A pending disposal request already exists for this asset');
      }

      const proceeds = BigInt(dto.proceedsMinorUnits || '0');

      const req = await tx.assetDisposalRequest.create({
        data: {
          tenantId,
          assetId: asset.id,
          requestedById: principal.userId,
          disposalMethod: dto.disposalMethod,
          proceedsMinorUnits: proceeds,
          reason: dto.reason,
          status: AssetDisposalStatus.PENDING,
        },
        include: { asset: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_DISPOSAL_REQUESTED',
        entityType: 'AssetDisposalRequest',
        entityId: req.id,
        newValues: {
          assetTag: asset.assetTag,
          disposalMethod: dto.disposalMethod,
          proceedsMinorUnits: dto.proceedsMinorUnits,
        },
      });

      return this.mapDisposal(req);
    });
  }

  async reviewDisposal(
    tenantId: string,
    requestId: string,
    dto: ReviewAssetDisposalDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AssetDisposalDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const req = await tx.assetDisposalRequest.findFirst({
        where: { tenantId, id: requestId },
        include: { asset: true },
      });
      if (!req) throw new NotFoundException('Disposal request not found');

      if (req.status !== AssetDisposalStatus.PENDING) {
        throw new BadRequestException(`Disposal request is already ${req.status}`);
      }

      // Maker-checker rule: Requester cannot approve own disposal request
      if (req.requestedById === principal.userId) {
        throw new ForbiddenException(
          'Maker-checker violation: Requester cannot approve own asset disposal request',
        );
      }

      let journalEntryId: string | null = null;

      if (dto.status === AssetDisposalStatus.APPROVED) {
        // Calculate Gain or Loss: Proceeds - Current Book Value
        const proceeds = req.proceedsMinorUnits;
        const bookValue = req.asset.currentBookValueMinorUnits;
        const isGain = proceeds >= bookValue;
        const netDifference = isGain ? proceeds - bookValue : bookValue - proceeds;

        // Post to Accounting
        const postingRes = await this.accountingPublic.postDomainEvent(
          tenantId,
          {
            eventType: 'ASSET_DISPOSED',
            sourceModule: AccountingSourceModule.MANUAL,
            sourceReference: req.asset.assetTag,
            idempotencyKey: `ASSET-DISPOSAL-${req.asset.id}`,
            amountMinorUnits: proceeds > 0n ? proceeds.toString() : bookValue.toString(),
            eventDate: new Date().toISOString().split('T')[0]!,
            description: `Asset disposal: ${req.asset.assetTag} (${req.disposalMethod}) - BookValue: ${bookValue}, Proceeds: ${proceeds}`,
          },
          principal,
        );

        if ('id' in postingRes) {
          journalEntryId = postingRes.id;
        }

        // Update Asset master record
        await tx.asset.update({
          where: { tenantId_id: { tenantId, id: req.assetId } },
          data: {
            status:
              req.disposalMethod === 'WRITE_OFF' ? AssetStatus.WRITTEN_OFF : AssetStatus.DISPOSED,
            disposedAt: new Date(),
            disposalProceedsMinorUnits: proceeds,
            disposalReason: req.reason,
            disposalApprovedById: principal.userId,
            currentBookValueMinorUnits: 0n,
          },
        });
      }

      const updated = await tx.assetDisposalRequest.update({
        where: { tenantId_id: { tenantId, id: req.id } },
        data: {
          status: dto.status as AssetDisposalStatus,
          reviewedById: principal.userId,
          reviewedAt: new Date(),
          journalEntryId,
        },
        include: { asset: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_DISPOSAL_REVIEWED',
        entityType: 'AssetDisposalRequest',
        entityId: req.id,
        oldValues: { status: req.status },
        newValues: {
          status: dto.status,
          reviewedById: principal.userId,
          journalEntryId,
        },
      });

      return this.mapDisposal(updated);
    });
  }

  async listDisposalRequests(
    tenantId: string,
    status?: AssetDisposalStatus,
  ): Promise<AssetDisposalDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const items = await tx.assetDisposalRequest.findMany({
        where: {
          tenantId,
          ...(status ? { status } : {}),
        },
        include: { asset: true },
        orderBy: { createdAt: 'desc' },
      });

      return items.map(this.mapDisposal);
    });
  }

  private mapDisposal(d: any): AssetDisposalDetail {
    return {
      id: d.id,
      tenantId: d.tenantId,
      assetId: d.assetId,
      assetTag: d.asset?.assetTag,
      assetName: d.asset?.name,
      requestedById: d.requestedById,
      disposalMethod: d.disposalMethod,
      proceedsMinorUnits: d.proceedsMinorUnits.toString(),
      reason: d.reason,
      status: d.status,
      reviewedById: d.reviewedById,
      reviewedAt: d.reviewedAt?.toISOString() ?? null,
      journalEntryId: d.journalEntryId,
      createdAt: d.createdAt.toISOString(),
    };
  }
}

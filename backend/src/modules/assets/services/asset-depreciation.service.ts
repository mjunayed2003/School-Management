import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { AccountingPublicService } from '../../accounting/accounting.public-api.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import {
  AssetStatus,
  DepreciationMethod,
  AccountingSourceModule,
} from '@prisma/client';
import type { RunDepreciationJobDto } from '../dto/depreciation.dto.js';
import type { DepreciationCalculationResult } from '../assets.types.js';

@Injectable()
export class AssetDepreciationService {
  private readonly logger = new Logger(AssetDepreciationService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AccountingPublicService)
    private readonly accountingPublic: AccountingPublicService,
  ) {}

  /**
   * Executes scheduled monthly depreciation run across all active depreciable assets.
   * Completely idempotent: re-running for the same periodDate will skip processed assets.
   */
  async runDepreciationJob(
    tenantId: string,
    dto: RunDepreciationJobDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{
    periodDate: string;
    totalAssetsProcessed: number;
    totalDepreciationAmountMinorUnits: string;
    results: DepreciationCalculationResult[];
  }> {
    const periodDate = new Date(dto.periodDate);

    return this.tenantDb.run(tenantId, async (tx) => {
      // Find all active depreciable assets
      const assets = await tx.asset.findMany({
        where: {
          tenantId,
          status: { in: [AssetStatus.IN_USE, AssetStatus.IN_STORE] },
          depreciationMethod: { not: DepreciationMethod.NONE },
        },
        include: { category: true },
      });

      const results: DepreciationCalculationResult[] = [];
      let totalDepreciation = 0n;

      for (const asset of assets) {
        // Idempotency check: has depreciation already been calculated for this asset & period?
        const existingEntry = await tx.assetDepreciationEntry.findFirst({
          where: { tenantId, assetId: asset.id, periodDate },
        });

        if (existingEntry) {
          results.push({
            assetId: asset.id,
            assetTag: asset.assetTag,
            periodDate: dto.periodDate,
            depreciationAmountMinorUnits: existingEntry.depreciationAmountMinorUnits.toString(),
            bookValueAfterMinorUnits: existingEntry.bookValueAfterMinorUnits.toString(),
            isAlreadyProcessed: true,
          });
          continue;
        }

        // Calculate depreciation
        let depAmount = 0n;
        const bookValue = asset.currentBookValueMinorUnits;
        const salvage = asset.salvageValueMinorUnits;

        if (bookValue <= salvage) {
          // Already fully depreciated down to salvage value
          results.push({
            assetId: asset.id,
            assetTag: asset.assetTag,
            periodDate: dto.periodDate,
            depreciationAmountMinorUnits: '0',
            bookValueAfterMinorUnits: bookValue.toString(),
            isAlreadyProcessed: false,
          });
          continue;
        }

        if (asset.depreciationMethod === DepreciationMethod.STRAIGHT_LINE) {
          const depreciableBase = asset.purchaseCostMinorUnits - salvage;
          if (asset.usefulLifeMonths > 0 && depreciableBase > 0n) {
            depAmount = depreciableBase / BigInt(asset.usefulLifeMonths);
          }
        } else if (asset.depreciationMethod === DepreciationMethod.REDUCING_BALANCE) {
          const rateBps = BigInt(asset.category.depreciationRateBasisPoints || 2000); // 20%
          // Monthly rate = (BookValue * rateBps) / (10000 * 12)
          depAmount = (bookValue * rateBps) / 120000n;
        }

        // Enforce salvage value floor: book value cannot drop below salvage value
        if (bookValue - depAmount < salvage) {
          depAmount = bookValue - salvage;
        }

        if (depAmount <= 0n) {
          results.push({
            assetId: asset.id,
            assetTag: asset.assetTag,
            periodDate: dto.periodDate,
            depreciationAmountMinorUnits: '0',
            bookValueAfterMinorUnits: bookValue.toString(),
            isAlreadyProcessed: false,
          });
          continue;
        }

        const newBookValue = bookValue - depAmount;
        const newAccumulated = asset.accumulatedDepreciationMinorUnits + depAmount;

        let journalEntryId: string | null = null;

        // Post to Accounting if requested
        if (dto.postToAccounting) {
          const postingRes = await this.accountingPublic.postDomainEvent(
            tenantId,
            {
              eventType: 'ASSET_DEPRECIATED',
              sourceModule: AccountingSourceModule.MANUAL,
              sourceReference: `${asset.assetTag}:${dto.periodDate}`,
              idempotencyKey: `ASSET-DEP-${asset.id}-${dto.periodDate}`,
              amountMinorUnits: depAmount.toString(),
              eventDate: dto.periodDate,
              description: `Depreciation for asset ${asset.assetTag} (${asset.name}) for ${dto.periodDate}`,
              department: asset.department ?? undefined,
            },
            principal,
          );

          if ('id' in postingRes) {
            journalEntryId = postingRes.id;
          }
        }

        // Record depreciation entry
        await tx.assetDepreciationEntry.create({
          data: {
            tenantId,
            assetId: asset.id,
            periodDate,
            depreciationAmountMinorUnits: depAmount,
            bookValueAfterMinorUnits: newBookValue,
            journalEntryId,
          },
        });

        // Update asset master values
        await tx.asset.update({
          where: { id: asset.id },
          data: {
            currentBookValueMinorUnits: newBookValue,
            accumulatedDepreciationMinorUnits: newAccumulated,
            lastDepreciationDate: periodDate,
          },
        });

        totalDepreciation += depAmount;

        results.push({
          assetId: asset.id,
          assetTag: asset.assetTag,
          periodDate: dto.periodDate,
          depreciationAmountMinorUnits: depAmount.toString(),
          bookValueAfterMinorUnits: newBookValue.toString(),
          isAlreadyProcessed: false,
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_DEPRECIATION_JOB_EXECUTED',
        entityType: 'AssetDepreciationEntry',
        entityId: dto.periodDate,
        newValues: {
          periodDate: dto.periodDate,
          processedCount: results.length,
          totalDepreciation: totalDepreciation.toString(),
        },
      });

      return {
        periodDate: dto.periodDate,
        totalAssetsProcessed: results.length,
        totalDepreciationAmountMinorUnits: totalDepreciation.toString(),
        results,
      };
    });
  }

  async getAssetDepreciationHistory(
    tenantId: string,
    assetId: string,
  ): Promise<any[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const items = await tx.assetDepreciationEntry.findMany({
        where: { tenantId, assetId },
        orderBy: { periodDate: 'desc' },
      });

      return items.map((i) => ({
        id: i.id,
        periodDate: i.periodDate.toISOString().split('T')[0]!,
        depreciationAmountMinorUnits: i.depreciationAmountMinorUnits.toString(),
        bookValueAfterMinorUnits: i.bookValueAfterMinorUnits.toString(),
        journalEntryId: i.journalEntryId,
        calculatedAt: i.calculatedAt.toISOString(),
      }));
    });
  }
}

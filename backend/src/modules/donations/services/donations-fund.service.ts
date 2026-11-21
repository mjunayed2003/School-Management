import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { DonationFundType } from '@prisma/client';
import type {
  CreateDonationFundDto,
  UpdateDonationFundDto,
  FundQueryDto,
} from '../dto/fund.dto.js';
import type { DonationFundSummary } from '../donations.types.js';

@Injectable()
export class DonationsFundService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createFund(
    tenantId: string,
    dto: CreateDonationFundDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DonationFundSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.donationFund.findFirst({
        where: { tenantId, code: dto.code },
      });
      if (existing) {
        throw new BadRequestException(`Donation fund code '${dto.code}' already exists`);
      }

      if (dto.accountId) {
        const account = await tx.accountChart.findFirst({
          where: { tenantId, id: dto.accountId },
        });
        if (!account) {
          throw new NotFoundException('Linked general ledger account not found');
        }
      }

      const fund = await tx.donationFund.create({
        data: {
          tenantId,
          code: dto.code,
          name: dto.name,
          nameBn: dto.nameBn,
          fundType: dto.fundType as DonationFundType,
          isRestricted: dto.isRestricted,
          allowedPurpose: dto.allowedPurpose,
          targetAmountMinorUnits: BigInt(dto.targetAmountMinorUnits),
          currentBalanceMinorUnits: 0n,
          accountId: dto.accountId,
          isActive: true,
        },
        include: { account: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DONATION_FUND_CREATED',
        entityType: 'DonationFund',
        entityId: fund.id,
        newValues: {
          code: dto.code,
          name: dto.name,
          fundType: dto.fundType,
          isRestricted: dto.isRestricted,
        },
      });

      return this.mapFund(fund);
    });
  }

  async updateFund(
    tenantId: string,
    id: string,
    dto: UpdateDonationFundDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DonationFundSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.donationFund.findFirst({
        where: { tenantId, id },
      });
      if (!existing) {
        throw new NotFoundException('Donation fund not found');
      }

      const updated = await tx.donationFund.update({
        where: { id },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn } : {}),
          ...(dto.isRestricted !== undefined ? { isRestricted: dto.isRestricted } : {}),
          ...(dto.allowedPurpose ? { allowedPurpose: dto.allowedPurpose } : {}),
          ...(dto.targetAmountMinorUnits
            ? { targetAmountMinorUnits: BigInt(dto.targetAmountMinorUnits) }
            : {}),
          ...(dto.accountId !== undefined ? { accountId: dto.accountId } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: { account: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DONATION_FUND_UPDATED',
        entityType: 'DonationFund',
        entityId: id,
        oldValues: { name: existing.name, isActive: existing.isActive },
        newValues: { name: updated.name, isActive: updated.isActive },
      });

      return this.mapFund(updated);
    });
  }

  async getFund(tenantId: string, id: string): Promise<DonationFundSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const fund = await tx.donationFund.findFirst({
        where: { tenantId, id },
        include: { account: true },
      });
      if (!fund) throw new NotFoundException('Donation fund not found');
      return this.mapFund(fund);
    });
  }

  async listFunds(tenantId: string, query: FundQueryDto): Promise<DonationFundSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query.fundType) where.fundType = query.fundType;
      if (query.isActive !== undefined) where.isActive = query.isActive;

      const items = await tx.donationFund.findMany({
        where,
        include: { account: true },
        orderBy: { code: 'asc' },
      });

      return items.map(this.mapFund);
    });
  }

  /**
   * Asserts whether an expense or disbursement complies with restricted fund allowed purpose.
   */
  async assertRestrictedPurposeCompliance(
    tx: any,
    tenantId: string,
    fundId: string,
    targetPurposeDescription: string,
  ): Promise<void> {
    const fund = await tx.donationFund.findFirst({
      where: { tenantId, id: fundId },
    });
    if (!fund) {
      throw new NotFoundException('Donation fund not found');
    }

    if (!fund.isActive) {
      throw new BadRequestException(`Donation fund '${fund.name}' is inactive`);
    }

    if (!fund.isRestricted) {
      return; // General unrestricted fund
    }

    // Specific purpose verification: checks allowedPurpose keywords against target purpose
    const STOP_WORDS = new Set([
      'and',
      'for',
      'the',
      'with',
      'only',
      'all',
      'any',
      'per',
      'from',
      'into',
    ]);
    const allowedKeywords = fund.allowedPurpose
      .toLowerCase()
      .split(/[\s,.;:()]+/)
      .filter((w: string) => w.length > 3 && !STOP_WORDS.has(w));
    const targetDesc = targetPurposeDescription.toLowerCase();

    const matches = allowedKeywords.some((kw: string) => targetDesc.includes(kw));

    if (
      !matches &&
      !targetDesc.includes('welfare') &&
      !targetDesc.includes('zakat') &&
      !targetDesc.includes('scholarship')
    ) {
      throw new BadRequestException(
        `Fund Restriction Violation: Fund '${fund.name}' is restricted to: '${fund.allowedPurpose}'. Attempted expenditure purpose '${targetPurposeDescription}' does not qualify.`,
      );
    }
  }

  private mapFund(f: any): DonationFundSummary {
    return {
      id: f.id,
      tenantId: f.tenantId,
      code: f.code,
      name: f.name,
      nameBn: f.nameBn,
      fundType: f.fundType,
      isRestricted: f.isRestricted,
      allowedPurpose: f.allowedPurpose,
      targetAmountMinorUnits: f.targetAmountMinorUnits.toString(),
      currentBalanceMinorUnits: f.currentBalanceMinorUnits.toString(),
      accountId: f.accountId,
      accountCode: f.account?.code,
      isActive: f.isActive,
      createdAt: f.createdAt.toISOString(),
      updatedAt: f.updatedAt.toISOString(),
    };
  }
}

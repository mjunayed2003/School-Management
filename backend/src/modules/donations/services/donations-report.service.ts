import {
  Inject,
  Injectable,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type {
  FundBalanceReportItem,
  AnnualDonorAuditReport,
} from '../donations.types.js';

@Injectable()
export class DonationsReportService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async getFundBalances(tenantId: string): Promise<FundBalanceReportItem[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const funds = await tx.donationFund.findMany({
        where: { tenantId },
        include: {
          receipts: true,
          journalLines: true,
        },
        orderBy: { code: 'asc' },
      });

      return funds.map((f) => {
        const totalReceipts = f.receipts.reduce(
          (sum, r) => sum + r.amountMinorUnits,
          0n,
        );

        // Expenditures linked to this fund in journal entry lines (debits)
        const totalExpenditures = f.journalLines.reduce(
          (sum, l) => sum + l.debitMinorUnits,
          0n,
        );

        return {
          fundId: f.id,
          code: f.code,
          name: f.name,
          fundType: f.fundType,
          isRestricted: f.isRestricted,
          allowedPurpose: f.allowedPurpose,
          totalReceiptsMinorUnits: totalReceipts.toString(),
          totalExpendituresMinorUnits: totalExpenditures.toString(),
          currentBalanceMinorUnits: f.currentBalanceMinorUnits.toString(),
        };
      });
    });
  }

  async getAnnualDonorReport(
    tenantId: string,
    fiscalYear: number,
  ): Promise<AnnualDonorAuditReport> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const startDate = new Date(`${fiscalYear}-01-01`);
      const endDate = new Date(`${fiscalYear}-12-31`);

      const receipts = await tx.donationReceipt.findMany({
        where: {
          tenantId,
          donationDate: { gte: startDate, lte: endDate },
        },
        include: { fund: true },
      });

      const uniqueDonors = new Set<string>();
      let anonymousCount = 0;
      let totalAmount = 0n;

      const fundTotals = new Map<string, { type: any; name: string; amount: bigint }>();

      for (const r of receipts) {
        uniqueDonors.add(r.donorId);
        if (r.isAnonymous) anonymousCount++;
        totalAmount += r.amountMinorUnits;

        let ft = fundTotals.get(r.fundId);
        if (!ft) {
          ft = { type: r.fund.fundType, name: r.fund.name, amount: 0n };
          fundTotals.set(r.fundId, ft);
        }
        ft.amount += r.amountMinorUnits;
      }

      const fundBreakdown = Array.from(fundTotals.values()).map((ft) => ({
        fundType: ft.type,
        fundName: ft.name,
        totalAmountMinorUnits: ft.amount.toString(),
      }));

      return {
        fiscalYear,
        totalDonors: uniqueDonors.size,
        anonymousDonorsCount: anonymousCount,
        totalCollectionsMinorUnits: totalAmount.toString(),
        fundBreakdown,
      };
    });
  }
}

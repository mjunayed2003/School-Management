import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { ConfigureFineRuleDto } from '../dto/issue.dto.js';
import type { StockTakingReport } from '../library.types.js';
import type { LibraryFineRule } from '@prisma/client';

@Injectable()
export class LibraryReportService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Generates a comprehensive stock-taking and inventory report.
   */
  async getStockTakingReport(tenantId: string): Promise<StockTakingReport> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const [
        totalBooks,
        totalCopies,
        availableCopies,
        issuedCopies,
        damagedCopies,
        lostCopies,
        overdueIssuesCount,
      ] = await Promise.all([
        tx.libraryBook.count({ where: { tenantId } }),
        tx.libraryCopy.count({ where: { tenantId } }),
        tx.libraryCopy.count({ where: { tenantId, status: 'AVAILABLE' } }),
        tx.libraryCopy.count({ where: { tenantId, status: 'ISSUED' } }),
        tx.libraryCopy.count({ where: { tenantId, status: 'DAMAGED' } }),
        tx.libraryCopy.count({ where: { tenantId, status: 'LOST' } }),
        tx.libraryIssue.count({
          where: {
            tenantId,
            status: 'ISSUED',
            dueDate: { lt: new Date() },
          },
        }),
      ]);

      // Calculate total pending fines on returned unpaid issues
      const unpaidIssues = await tx.libraryIssue.findMany({
        where: { tenantId, finePaid: false, fineWaived: false },
        select: { fineAmount: true, lostDamageCharge: true },
      });

      const totalPendingFinesMinorUnits = unpaidIssues.reduce(
        (sum, item) => sum + item.fineAmount + item.lostDamageCharge,
        0n,
      );

      // Breakdown by category
      const categories = await tx.libraryCategory.findMany({
        where: { tenantId },
        include: {
          books: {
            select: { totalCopies: true },
          },
        },
      });

      const copiesByCategory = categories.map((cat) => ({
        categoryName: cat.name,
        count: cat.books.reduce((sum, b) => sum + b.totalCopies, 0),
      }));

      return {
        totalBooks,
        totalCopies,
        availableCopies,
        issuedCopies,
        damagedCopies,
        lostCopies,
        overdueIssuesCount,
        totalPendingFinesMinorUnits,
        copiesByCategory,
      };
    });
  }

  /**
   * Configures fine rules for the institution.
   */
  async configureFineRule(
    tenantId: string,
    dto: ConfigureFineRuleDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryFineRule> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.libraryFineRule.findFirst({
        where: { tenantId },
      });

      let rule: LibraryFineRule;
      if (existing) {
        rule = await tx.libraryFineRule.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            dailyFineMinorUnits: BigInt(dto.dailyFineMinorUnits),
            gracePeriodDays: dto.gracePeriodDays,
            lostProcessingFee: BigInt(dto.lostProcessingFeeMinorUnits),
          },
        });
      } else {
        rule = await tx.libraryFineRule.create({
          data: {
            tenantId,
            dailyFineMinorUnits: BigInt(dto.dailyFineMinorUnits),
            gracePeriodDays: dto.gracePeriodDays,
            lostProcessingFee: BigInt(dto.lostProcessingFeeMinorUnits),
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LIBRARY_FINE_RULE_CONFIGURED',
        entityType: 'LIBRARY_FINE_RULE',
        entityId: rule.id,
        newValues: {
          dailyFineMinorUnits: dto.dailyFineMinorUnits,
          gracePeriodDays: dto.gracePeriodDays,
          lostProcessingFeeMinorUnits: dto.lostProcessingFeeMinorUnits,
        },
      });

      return rule;
    });
  }

  async getFineRule(tenantId: string): Promise<LibraryFineRule | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.libraryFineRule.findFirst({
        where: { tenantId },
      });
    });
  }
}

import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CloseRegisterDto, OpenRegisterDto } from '../dto/daily-register.dto.js';

@Injectable()
export class CanteenRegisterService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async openRegister(tenantId: string, dto: OpenRegisterDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const existing = await tx.canteenDailyRegister.findUnique({
        where: { tenantId_registerDate: { tenantId, registerDate: today } },
      });
      if (existing) {
        if (existing.status === 'OPEN') {
          return existing; // Already open
        }
        throw new BadRequestException('Daily register for today has already been closed.');
      }

      const register = await tx.canteenDailyRegister.create({
        data: {
          tenantId,
          registerDate: today,
          openedById: principal.userId,
          openingCashMinorUnits: BigInt(dto.openingCashMinorUnits),
          notes: dto.notes,
          status: 'OPEN',
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'canteen.register.opened',
        entityType: 'CanteenDailyRegister',
        entityId: register.id,
        details: { openingCash: dto.openingCashMinorUnits },
      });

      return register;
    });
  }

  async closeRegister(
    tenantId: string,
    id: string,
    dto: CloseRegisterDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const register = await tx.canteenDailyRegister.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!register) {
        throw new NotFoundException('Daily register not found');
      }
      if (register.status === 'CLOSED') {
        throw new BadRequestException('Register is already closed.');
      }

      // Calculate totals for today
      const sales = await tx.canteenSale.findMany({
        where: {
          tenantId,
          dailyRegisterId: id,
          status: { in: ['COMPLETED', 'REFUNDED'] },
        },
      });

      let totalCashSales = 0n;
      let totalWalletSales = 0n;
      let totalRefunds = 0n;

      for (const s of sales) {
        if (s.status === 'COMPLETED') {
          if (s.paymentMethod === 'CASH') {
            totalCashSales += s.totalAmountMinorUnits;
          } else {
            totalWalletSales += s.totalAmountMinorUnits;
          }
        } else if (s.status === 'REFUNDED') {
          totalRefunds += s.totalAmountMinorUnits;
        }
      }

      const netRevenue = totalCashSales + totalWalletSales - totalRefunds;
      const expectedCash = register.openingCashMinorUnits + totalCashSales;
      const actualCash = BigInt(dto.closingCashActualMinorUnits);
      const discrepancy = actualCash - expectedCash;

      const closed = await tx.canteenDailyRegister.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          closedById: principal.userId,
          closingCashActualMinorUnits: actualCash,
          totalSalesCount: sales.length,
          totalCashSalesMinorUnits: totalCashSales,
          totalWalletSalesMinorUnits: totalWalletSales,
          totalRefundsMinorUnits: totalRefunds,
          netRevenueMinorUnits: netRevenue,
          cashDiscrepancyMinorUnits: discrepancy,
          status: 'CLOSED',
          notes: dto.notes ? `${register.notes || ''} | ${dto.notes}` : register.notes,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'canteen.register.closed',
        entityType: 'CanteenDailyRegister',
        entityId: id,
        details: {
          actualCash: dto.closingCashActualMinorUnits,
          discrepancy: Number(discrepancy),
          salesCount: sales.length,
        },
      });

      return closed;
    });
  }

  async getTodayRegister(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      return tx.canteenDailyRegister.findUnique({
        where: { tenantId_registerDate: { tenantId, registerDate: today } },
        include: { _count: { select: { sales: true } } },
      });
    });
  }
}

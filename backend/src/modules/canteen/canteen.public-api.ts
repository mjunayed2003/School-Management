import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { CanteenWalletService } from './services/canteen-wallet.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

export interface CanteenPublicService {
  getStudentWalletBalance(tenantId: string, studentId: string): Promise<bigint>;

  creditWalletFromPayment(
    tenantId: string,
    studentId: string,
    amountMinorUnits: bigint,
    paymentReferenceId: string,
    idempotencyKey: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean; newBalance: bigint }>;
}

@Injectable()
export class CanteenPublicServiceImpl implements CanteenPublicService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CanteenWalletService)
    private readonly walletService: CanteenWalletService,
  ) {}

  async getStudentWalletBalance(tenantId: string, studentId: string): Promise<bigint> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const wallet = await tx.canteenWallet.findUnique({
        where: { tenantId_studentId: { tenantId, studentId } },
      });
      if (!wallet) return 0n;

      const agg = await tx.canteenWalletLedger.aggregate({
        where: { tenantId, walletId: wallet.id },
        _sum: { amountMinorUnits: true },
      });

      return agg._sum.amountMinorUnits ?? 0n;
    });
  }

  async creditWalletFromPayment(
    tenantId: string,
    studentId: string,
    amountMinorUnits: bigint,
    paymentReferenceId: string,
    idempotencyKey: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean; newBalance: bigint }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      let wallet = await tx.canteenWallet.findUnique({
        where: { tenantId_studentId: { tenantId, studentId } },
      });

      if (!wallet) {
        wallet = await tx.canteenWallet.create({
          data: {
            tenantId,
            studentId,
            status: 'ACTIVE',
          },
        });
      }

      const ledgerEntry = await this.walletService.topupWallet(
        tenantId,
        {
          walletId: wallet.id,
          amountMinorUnits: Number(amountMinorUnits),
          idempotencyKey,
          referenceId: paymentReferenceId,
          reason: `Online topup via payments module (Ref: ${paymentReferenceId})`,
        },
        principal,
      );

      return {
        success: true,
        newBalance: ledgerEntry.balanceAfterMinorUnits,
      };
    });
  }
}

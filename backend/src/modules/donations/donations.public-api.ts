import { Injectable, Inject } from '@nestjs/common';
import { DonationsFundService } from './services/donations-fund.service.js';
import { DonationsReceiptService } from './services/donations-receipt.service.js';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type { CreateDonationReceiptDto } from './dto/receipt.dto.js';
import type { DonationReceiptDetail } from './donations.types.js';

@Injectable()
export class DonationsPublicService {
  constructor(
    @Inject(DonationsFundService)
    private readonly fundService: DonationsFundService,
    @Inject(DonationsReceiptService)
    private readonly receiptService: DonationsReceiptService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async getFund(tenantId: string, id: string) {
    return this.fundService.getFund(tenantId, id);
  }

  async assertRestrictedPurposeCompliance(
    tx: any,
    tenantId: string,
    fundId: string,
    targetPurposeDescription: string,
  ): Promise<void> {
    return this.fundService.assertRestrictedPurposeCompliance(
      tx,
      tenantId,
      fundId,
      targetPurposeDescription,
    );
  }

  async issueReceipt(
    tenantId: string,
    dto: CreateDonationReceiptDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DonationReceiptDetail> {
    return this.receiptService.createReceipt(tenantId, dto, principal);
  }
}

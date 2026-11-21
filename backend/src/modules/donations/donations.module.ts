import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AccountingModule } from '../accounting/accounting.module.js';
import { DonationsFundService } from './services/donations-fund.service.js';
import { DonationsDonorService } from './services/donations-donor.service.js';
import { DonationsReceiptService } from './services/donations-receipt.service.js';
import { DonationsReportService } from './services/donations-report.service.js';
import { DonationsPublicService } from './donations.public-api.js';
import { DonationsController } from './donations.controller.js';
import { DonationPermissionGuard } from './guards/donations-permission.guard.js';

@Module({
  imports: [CoreModule, AccountingModule],
  controllers: [DonationsController],
  providers: [
    DonationsFundService,
    DonationsDonorService,
    DonationsReceiptService,
    DonationsReportService,
    DonationsPublicService,
    DonationPermissionGuard,
  ],
  exports: [DonationsPublicService],
})
export class DonationsModule {}

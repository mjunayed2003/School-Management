import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AccountingCoaService } from './services/accounting-coa.service.js';
import { AccountingVoucherService } from './services/accounting-voucher.service.js';
import { AccountingPeriodService } from './services/accounting-period.service.js';
import { AccountingBudgetService } from './services/accounting-budget.service.js';
import { AccountingReconciliationService } from './services/accounting-reconciliation.service.js';
import { AccountingReportsService } from './services/accounting-reports.service.js';
import { AccountingPostingService } from './services/accounting-posting.service.js';
import { AccountingPublicService } from './accounting.public-api.js';
import { AccountingController } from './accounting.controller.js';
import { AccountingPermissionGuard } from './guards/accounting-permission.guard.js';

@Module({
  imports: [CoreModule],
  controllers: [AccountingController],
  providers: [
    AccountingCoaService,
    AccountingVoucherService,
    AccountingPeriodService,
    AccountingBudgetService,
    AccountingReconciliationService,
    AccountingReportsService,
    AccountingPostingService,
    AccountingPublicService,
    AccountingPermissionGuard,
  ],
  exports: [AccountingPublicService],
})
export class AccountingModule {}

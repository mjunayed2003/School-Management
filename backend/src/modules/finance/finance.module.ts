import { forwardRef, Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { PdfModule } from '../../core/pdf/pdf.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { FeeStructureModule } from '../fee-structure/fee-structure.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { StudentsModule } from '../students/students.module.js';

import { FinanceController } from './finance.controller.js';
import { FinancePermissionGuard } from './guards/finance-permission.guard.js';
import { ReceiptCounterService } from './services/receipt-counter.service.js';
import { StudentLedgerService } from './services/student-ledger.service.js';
import { InvoiceService } from './services/invoice.service.js';
import { PaymentCollectionService } from './services/payment-collection.service.js';
import { MakerCheckerService } from './services/maker-checker.service.js';
import { CashBookService } from './services/cash-book.service.js';
import { FinanceReportService } from './services/finance-report.service.js';
import { LateFineJobService } from './services/late-fine-job.service.js';
import { FinancePublicService } from './services/finance-public.service.js';

@Module({
  imports: [
    CoreModule,
    DatabaseModule,
    AuditModule,
    SecurityModule,
    PdfModule,
    forwardRef(() => AuthModule),
    forwardRef(() => FeeStructureModule),
    forwardRef(() => GuardiansModule),
    forwardRef(() => StudentsModule),
  ],
  controllers: [FinanceController],
  providers: [
    ReceiptCounterService,
    StudentLedgerService,
    InvoiceService,
    PaymentCollectionService,
    MakerCheckerService,
    CashBookService,
    FinanceReportService,
    LateFineJobService,
    FinancePublicService,
    FinancePermissionGuard,
    {
      provide: 'FINANCE_PUBLIC_API',
      useExisting: FinancePublicService,
    },
  ],
  exports: [
    FinancePublicService,
    'FINANCE_PUBLIC_API',
    InvoiceService,
    StudentLedgerService,
    PaymentCollectionService,
    MakerCheckerService,
    CashBookService,
  ],
})
export class FinanceModule {}

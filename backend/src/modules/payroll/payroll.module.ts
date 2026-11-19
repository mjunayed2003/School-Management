import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { PayrollController } from './payroll.controller.js';
import { SalaryStructureService } from './services/salary-structure.service.js';
import { EmployeeSalaryService } from './services/employee-salary.service.js';
import { EmployeeLoanService } from './services/employee-loan.service.js';
import { PayrollRunService } from './services/payroll-run.service.js';
import { PayslipPdfService } from './services/payslip-pdf.service.js';
import { PayslipService } from './services/payslip.service.js';
import { PayrollExportService } from './services/payroll-export.service.js';
import { PayrollPermissionGuard } from './guards/payroll-permission.guard.js';
import { PayrollPublicServiceImpl } from './payroll.public-api.js';

@Module({
  imports: [CoreModule],
  controllers: [PayrollController],
  providers: [
    SalaryStructureService,
    EmployeeSalaryService,
    EmployeeLoanService,
    PayrollRunService,
    PayslipPdfService,
    PayslipService,
    PayrollExportService,
    PayrollPermissionGuard,
    PayrollPublicServiceImpl,
    {
      provide: 'PayrollPublicService',
      useClass: PayrollPublicServiceImpl,
    },
  ],
  exports: [
    SalaryStructureService,
    EmployeeSalaryService,
    EmployeeLoanService,
    PayrollRunService,
    PayslipService,
    PayrollExportService,
    PayrollPublicServiceImpl,
    'PayrollPublicService',
  ],
})
export class PayrollModule {}

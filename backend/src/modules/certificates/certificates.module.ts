import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { StudentsModule } from '../students/students.module.js';
import { FinanceModule } from '../finance/finance.module.js';
import { TenantsModule } from '../tenants/tenants.module.js';
import { CertificatesController } from './certificates.controller.js';
import { CertificatesService } from './services/certificates.service.js';
import { CertificateCounterService } from './services/certificate-counter.service.js';
import { CertificatePdfService } from './services/certificate-pdf.service.js';
import { CertificatePermissionGuard } from './guards/certificate-permission.guard.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    StudentsModule,
    FinanceModule,
    TenantsModule,
  ],
  controllers: [CertificatesController],
  providers: [
    CertificatesService,
    CertificateCounterService,
    CertificatePdfService,
    CertificatePermissionGuard,
  ],
  exports: [CertificatesService, CertificateCounterService],
})
export class CertificatesModule {}

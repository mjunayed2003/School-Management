import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { FeatureFlagsModule } from '../../core/feature-flags/feature-flags.module.js';
import { StudentsModule } from '../students/students.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { CertificatesModule } from '../certificates/certificates.module.js';
import { FeeStructureModule } from '../fee-structure/fee-structure.module.js';
import { MadrasaController } from './madrasa.controller.js';
import { MadrasaHifzService } from './services/madrasa-hifz.service.js';
import { HostelService } from './services/hostel.service.js';
import { MadrasaReportService } from './services/madrasa-report.service.js';
import { MadrasaPermissionGuard } from './guards/madrasa-permission.guard.js';
import { MadrasaPublicApi } from './madrasa.public-api.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    FeatureFlagsModule,
    StudentsModule,
    GuardiansModule,
    CertificatesModule,
    FeeStructureModule,
  ],
  controllers: [MadrasaController],
  providers: [
    MadrasaHifzService,
    HostelService,
    MadrasaReportService,
    MadrasaPermissionGuard,
    MadrasaPublicApi,
    {
      provide: 'MadrasaPublicApi',
      useClass: MadrasaPublicApi,
    },
  ],
  exports: [
    MadrasaHifzService,
    HostelService,
    MadrasaReportService,
    MadrasaPublicApi,
    'MadrasaPublicApi',
  ],
})
export class MadrasaModule {}

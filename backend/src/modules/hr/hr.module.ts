import { Module, forwardRef } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { ConfigModule } from '../../core/config/config.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { IdCardsModule } from '../id-cards/id-cards.module.js';
import { CertificatesModule } from '../certificates/certificates.module.js';
import { HrController } from './hr.controller.js';
import { HrStaffService } from './services/hr-staff.service.js';
import { HrDocumentService } from './services/hr-document.service.js';
import { HrLeaveService } from './services/hr-leave.service.js';
import { HrPerformanceService } from './services/hr-performance.service.js';
import { HrCredentialService } from './services/hr-credential.service.js';
import { HrPermissionGuard } from './guards/hr-permission.guard.js';
import { HrPublicServiceImpl } from './hr.public-api.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    ConfigModule,
    SecurityModule,
    forwardRef(() => IdCardsModule),
    forwardRef(() => CertificatesModule),
  ],
  controllers: [HrController],
  providers: [
    HrStaffService,
    HrDocumentService,
    HrLeaveService,
    HrPerformanceService,
    HrCredentialService,
    HrPermissionGuard,
    HrPublicServiceImpl,
    {
      provide: 'HrPublicService',
      useExisting: HrPublicServiceImpl,
    },
  ],
  exports: [
    HrStaffService,
    HrDocumentService,
    HrLeaveService,
    HrPerformanceService,
    HrCredentialService,
    HrPublicServiceImpl,
    'HrPublicService',
  ],
})
export class HrModule {}

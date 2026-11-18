import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { StudentsModule } from '../students/students.module.js';
import { TenantsModule } from '../tenants/tenants.module.js';
import { IdCardsController } from './id-cards.controller.js';
import { IdCardsService } from './services/id-cards.service.js';
import { IdCardTokenService } from './services/id-card-token.service.js';
import { IdCardPdfService } from './services/id-card-pdf.service.js';
import { IdCardPermissionGuard } from './guards/id-card-permission.guard.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    StudentsModule,
    TenantsModule,
  ],
  controllers: [IdCardsController],
  providers: [
    IdCardsService,
    IdCardTokenService,
    IdCardPdfService,
    IdCardPermissionGuard,
  ],
  exports: [IdCardsService, IdCardTokenService],
})
export class IdCardsModule {}

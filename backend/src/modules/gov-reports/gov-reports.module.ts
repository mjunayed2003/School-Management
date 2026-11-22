import { Module } from '@nestjs/common';
import { AuditModule } from '../../core/audit/audit.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { ReportingModule } from '../reporting/reporting.module.js';
import { GovReportsController } from './gov-reports.controller.js';
import {
  GovReportsPublicService,
  GovReportsPublicServiceImpl,
} from './gov-reports.public-api.js';
import { GovReportsService } from './services/gov-reports.service.js';

@Module({
  imports: [DatabaseModule, AuditModule, ReportingModule],
  controllers: [GovReportsController],
  providers: [
    GovReportsService,
    {
      provide: 'GovReportsPublicService',
      useClass: GovReportsPublicServiceImpl,
    },
    {
      provide: GovReportsPublicServiceImpl,
      useExisting: 'GovReportsPublicService',
    },
  ],
  exports: ['GovReportsPublicService', GovReportsPublicServiceImpl, GovReportsService],
})
export class GovReportsModule {}

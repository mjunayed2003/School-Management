import { Module } from '@nestjs/common';
import { AuditModule } from '../../core/audit/audit.module.js';
import { ConfigModule } from '../../core/config/config.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { PdfModule } from '../../core/pdf/pdf.module.js';
import { RealtimeModule } from '../../core/realtime/realtime.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ReportingPermissionGuard } from './guards/reporting-permission.guard.js';
import { ReportingController } from './reporting.controller.js';
import { ReportingPublicServiceImpl } from './reporting.public-api.js';
import { DashboardAggregateService } from './services/dashboard-aggregate.service.js';
import { DatasetRegistryService } from './services/dataset-registry.service.js';
import { ReportBuilderService } from './services/report-builder.service.js';
import { ReportExportService } from './services/report-export.service.js';
import { ReportQueueService } from './services/report-queue.service.js';
import { SavedReportService } from './services/saved-report.service.js';
import { ScheduledReportService } from './services/scheduled-report.service.js';
import { StandardReportsService } from './services/standard-reports.service.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    ConfigModule,
    PdfModule,
    RealtimeModule,
    NotificationsModule,
  ],
  controllers: [ReportingController],
  providers: [
    DatasetRegistryService,
    ReportBuilderService,
    ReportExportService,
    ReportQueueService,
    SavedReportService,
    ScheduledReportService,
    DashboardAggregateService,
    StandardReportsService,
    ReportingPermissionGuard,
    {
      provide: 'ReportingPublicService',
      useClass: ReportingPublicServiceImpl,
    },
    {
      provide: ReportingPublicServiceImpl,
      useExisting: 'ReportingPublicService',
    },
  ],
  exports: [
    'ReportingPublicService',
    ReportingPublicServiceImpl,
    DatasetRegistryService,
    ReportBuilderService,
    ReportExportService,
    DashboardAggregateService,
    StandardReportsService,
  ],
})
export class ReportingModule {}

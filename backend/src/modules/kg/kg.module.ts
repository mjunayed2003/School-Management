import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { FeatureFlagsModule } from '../../core/feature-flags/feature-flags.module.js';
import { PdfModule } from '../../core/pdf/pdf.module.js';
import { StudentsModule } from '../students/students.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { AcademicStructureModule } from '../academic-structure/academic-structure.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { KgController } from './kg.controller.js';
import { KgDiaryService } from './services/kg-diary.service.js';
import { KgMilestoneService } from './services/kg-milestone.service.js';
import { KgMediaService } from './services/kg-media.service.js';
import { KgPickupService } from './services/kg-pickup.service.js';
import { KgPermissionGuard } from './guards/kg-permission.guard.js';
import { KgPublicServiceImpl } from './kg.public-api.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    FeatureFlagsModule,
    PdfModule,
    StudentsModule,
    GuardiansModule,
    AcademicStructureModule,
    NotificationsModule,
  ],
  controllers: [KgController],
  providers: [
    KgDiaryService,
    KgMilestoneService,
    KgMediaService,
    KgPickupService,
    KgPermissionGuard,
    {
      provide: 'KgPublicService',
      useClass: KgPublicServiceImpl,
    },
    KgPublicServiceImpl,
  ],
  exports: [
    KgDiaryService,
    KgMilestoneService,
    KgMediaService,
    KgPickupService,
    'KgPublicService',
    KgPublicServiceImpl,
  ],
})
export class KgModule {}

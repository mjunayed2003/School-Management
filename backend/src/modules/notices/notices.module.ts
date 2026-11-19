import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { StudentsModule } from '../students/students.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { NoticesController } from './notices.controller.js';
import { NoticesService } from './services/notices.service.js';
import { NoticeAttachmentsService } from './services/notice-attachments.service.js';
import { NoticesPermissionGuard } from './guards/notices-permission.guard.js';
import { NoticesPublicServiceImpl } from './notices.public-api.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    StudentsModule,
    GuardiansModule,
    NotificationsModule,
  ],
  controllers: [NoticesController],
  providers: [
    NoticesService,
    NoticeAttachmentsService,
    NoticesPermissionGuard,
    {
      provide: 'NoticesPublicService',
      useClass: NoticesPublicServiceImpl,
    },
    NoticesPublicServiceImpl,
  ],
  exports: [
    NoticesService,
    NoticeAttachmentsService,
    'NoticesPublicService',
    NoticesPublicServiceImpl,
  ],
})
export class NoticesModule {}

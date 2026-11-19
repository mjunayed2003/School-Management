import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { StudentsModule } from '../students/students.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { TeachersModule } from '../teachers/teachers.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { MessagingController } from './messaging.controller.js';
import { MessagingService } from './services/messaging.service.js';
import { MessagingAttachmentsService } from './services/messaging-attachments.service.js';
import { MessagingPermissionGuard } from './guards/messaging-permission.guard.js';
import { MessagingPublicServiceImpl } from './messaging.public-api.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    StudentsModule,
    GuardiansModule,
    TeachersModule,
    NotificationsModule,
  ],
  controllers: [MessagingController],
  providers: [
    MessagingService,
    MessagingAttachmentsService,
    MessagingPermissionGuard,
    {
      provide: 'MessagingPublicService',
      useClass: MessagingPublicServiceImpl,
    },
    MessagingPublicServiceImpl,
  ],
  exports: [
    MessagingService,
    MessagingAttachmentsService,
    'MessagingPublicService',
    MessagingPublicServiceImpl,
  ],
})
export class MessagingModule {}

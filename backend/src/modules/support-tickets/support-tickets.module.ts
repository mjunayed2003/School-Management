import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { SupportEventBusService } from './events/support-event-bus.service.js';
import { SupportSlaService } from './services/support-sla.service.js';
import { SupportAttachmentService } from './services/support-attachment.service.js';
import { CannedRepliesService } from './services/canned-replies.service.js';
import { TenantSupportService } from './services/tenant-support.service.js';
import { PlatformSupportService } from './services/platform-support.service.js';
import { TenantSupportController } from './controllers/tenant-support.controller.js';
import { PlatformSupportController } from './controllers/platform-support.controller.js';
import { SupportPermissionGuard } from './guards/support-permission.guard.js';
import { PlatformSupportGuard } from './guards/platform-support.guard.js';
import { SubscriptionsPublicServiceImpl } from '../subscriptions/subscriptions.public-api.js';
import { SupportTicketsPublicServiceImpl } from './support-tickets.public-api.js';

@Module({
  imports: [DatabaseModule, AuditModule, AuthModule],
  controllers: [TenantSupportController, PlatformSupportController],
  providers: [
    SupportEventBusService,
    SupportSlaService,
    SupportAttachmentService,
    CannedRepliesService,
    TenantSupportService,
    PlatformSupportService,
    SupportPermissionGuard,
    PlatformSupportGuard,
    {
      provide: 'SupportTicketsPublicService',
      useClass: SupportTicketsPublicServiceImpl,
    },
    SupportTicketsPublicServiceImpl,
  ],
  exports: [
    'SupportTicketsPublicService',
    SupportTicketsPublicServiceImpl,
    TenantSupportService,
    PlatformSupportService,
    SupportSlaService,
    SupportAttachmentService,
  ],
})
export class SupportTicketsModule {}

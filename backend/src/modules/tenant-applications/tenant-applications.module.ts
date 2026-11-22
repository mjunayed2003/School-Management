import { Module } from '@nestjs/common';
import { AuditModule } from '../../core/audit/audit.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { OnboardingModule } from '../onboarding/onboarding.module.js';
import { PlatformModule } from '../platform/platform.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { DevFakeCaptchaAdapter } from './adapters/captcha.adapter.js';
import { TenantApplicationsPlatformController } from './controllers/tenant-applications-platform.controller.js';
import { TenantApplicationsPublicController } from './controllers/tenant-applications-public.controller.js';
import { ApplicationPermissionsGuard } from './guards/application-permissions.guard.js';
import { TenantApplicationsRetentionService } from './services/tenant-applications-retention.service.js';
import { TenantApplicationsService } from './services/tenant-applications.service.js';
import { TenantApplicationsPublicApiImpl } from './tenant-applications.public-api.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    AuthModule,
    NotificationsModule,
    OnboardingModule,
    SubscriptionsModule,
    PlatformModule,
  ],
  controllers: [TenantApplicationsPublicController, TenantApplicationsPlatformController],
  providers: [
    DevFakeCaptchaAdapter,
    {
      provide: 'CaptchaAdapter',
      useClass: DevFakeCaptchaAdapter,
    },
    ApplicationPermissionsGuard,
    TenantApplicationsService,
    TenantApplicationsRetentionService,
    TenantApplicationsPublicApiImpl,
    {
      provide: 'TenantApplicationsPublicApi',
      useClass: TenantApplicationsPublicApiImpl,
    },
  ],
  exports: [
    TenantApplicationsService,
    TenantApplicationsRetentionService,
    TenantApplicationsPublicApiImpl,
    'TenantApplicationsPublicApi',
  ],
})
export class TenantApplicationsModule {}

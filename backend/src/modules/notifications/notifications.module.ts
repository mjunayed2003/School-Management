import { Module } from '@nestjs/common';
import { ConfigService } from '../../core/config/config.service.js';
import { NotificationCallbackController } from './controllers/notification-callback.controller.js';
import { NotificationsController } from './controllers/notifications.controller.js';
import { RealtimeNotificationsController } from './controllers/realtime-notifications.controller.js';
import { NotificationEventListener } from './events/notification.events.js';
import { NotificationPermissionGuard } from './guards/notification-permission.guard.js';
import { NotificationsPublicServiceImpl } from './notifications.public-api.js';
import { BdMaskingSmsProvider } from './providers/bd-masking-sms.provider.js';
import { BdNonMaskingSmsProvider } from './providers/bd-non-masking-sms.provider.js';
import { FakeEmailProvider } from './providers/fake-email.provider.js';
import { FakeSmsProvider } from './providers/fake-sms.provider.js';
import { SmtpEmailProvider } from './providers/smtp-email.provider.js';
import { NotificationAbuseService } from './services/notification-abuse.service.js';
import { NotificationQueueService } from './services/notification-queue.service.js';
import { NotificationTemplateService } from './services/notification-template.service.js';
import { NotificationsService } from './services/notifications.service.js';
import { SmsWalletService } from './services/sms-wallet.service.js';

@Module({
  controllers: [
    NotificationsController,
    RealtimeNotificationsController,
    NotificationCallbackController,
  ],
  providers: [
    FakeSmsProvider,
    BdMaskingSmsProvider,
    BdNonMaskingSmsProvider,
    FakeEmailProvider,
    SmtpEmailProvider,
    {
      provide: 'SmsProvider',
      useFactory: (
        config: ConfigService,
        fake: FakeSmsProvider,
        masking: BdMaskingSmsProvider,
        nonMasking: BdNonMaskingSmsProvider,
      ) => {
        const providerType = config.get('smsProvider');
        if (providerType === 'bd_masking') return masking;
        if (providerType === 'bd_non_masking') return nonMasking;
        return fake;
      },
      inject: [ConfigService, FakeSmsProvider, BdMaskingSmsProvider, BdNonMaskingSmsProvider],
    },
    {
      provide: 'EmailProvider',
      useFactory: (config: ConfigService, fake: FakeEmailProvider, smtp: SmtpEmailProvider) => {
        if (config.get('emailProvider') === 'smtp') {
          return smtp;
        }
        return fake;
      },
      inject: [ConfigService, FakeEmailProvider, SmtpEmailProvider],
    },
    SmsWalletService,
    NotificationTemplateService,
    NotificationAbuseService,
    NotificationQueueService,
    NotificationsService,
    NotificationEventListener,
    NotificationPermissionGuard,
    {
      provide: 'NotificationsPublicService',
      useClass: NotificationsPublicServiceImpl,
    },
    NotificationsPublicServiceImpl,
  ],
  exports: [
    NotificationsService,
    SmsWalletService,
    NotificationTemplateService,
    NotificationAbuseService,
    'NotificationsPublicService',
    NotificationsPublicServiceImpl,
  ],
})
export class NotificationsModule {}

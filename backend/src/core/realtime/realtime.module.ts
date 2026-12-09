import { Global, Module } from '@nestjs/common';
import { RealtimeNotificationsService } from './realtime-notifications.service.js';
import { WebPushService } from './web-push.service.js';

@Global()
@Module({
  providers: [WebPushService, RealtimeNotificationsService],
  exports: [WebPushService, RealtimeNotificationsService],
})
export class RealtimeModule {}

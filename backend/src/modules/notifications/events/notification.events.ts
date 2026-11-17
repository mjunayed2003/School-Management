import { Inject, Injectable } from '@nestjs/common';
import { appLogger } from '../../../core/logging/pino.logger.js';
import type {
  SendEmailRequest,
  SendSmsRequest,
  SendTemplatedSmsRequest,
} from '../notifications.types.js';
import { NotificationsService } from '../services/notifications.service.js';

export class NotificationRequestedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly payload:
      | { type: 'SMS'; data: SendSmsRequest }
      | { type: 'TEMPLATED_SMS'; data: SendTemplatedSmsRequest }
      | { type: 'EMAIL'; data: SendEmailRequest },
    public readonly sourceModule?: string,
  ) {}
}

@Injectable()
export class NotificationEventListener {
  constructor(
    @Inject(NotificationsService)
    private readonly notificationsService: NotificationsService,
  ) {}

  async handleNotificationRequested(event: NotificationRequestedEvent): Promise<void> {
    appLogger.info(
      {
        tenantId: event.tenantId,
        type: event.payload.type,
        sourceModule: event.sourceModule,
      },
      '[NotificationEventListener] Processing NotificationRequestedEvent',
    );

    try {
      if (event.payload.type === 'SMS') {
        await this.notificationsService.sendSms(event.tenantId, event.payload.data);
      } else if (event.payload.type === 'TEMPLATED_SMS') {
        await this.notificationsService.sendTemplatedSms(event.tenantId, event.payload.data);
      } else if (event.payload.type === 'EMAIL') {
        await this.notificationsService.sendEmail(event.tenantId, event.payload.data);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      appLogger.error(
        { err: msg, tenantId: event.tenantId, type: event.payload.type },
        '[NotificationEventListener] Failed to process notification event',
      );
    }
  }
}

import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
} from '@nestjs/common';
import { RateLimit } from '../../../core/security/rate-limiter.guard.js';
import { NotificationsService } from '../services/notifications.service.js';

@Controller('notifications/callbacks')
export class NotificationCallbackController {
  constructor(
    @Inject(NotificationsService)
    private readonly notificationsService: NotificationsService,
  ) {}

  @Post('sms/:provider')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ ttlMs: 60000, max: 200 })
  async handleSmsDeliveryReport(
    @Param('provider') _provider: string,
    @Body() body: unknown,
    @Headers('x-signature') signature?: string,
    @Headers('x-webhook-signature') webhookSignature?: string,
  ) {
    const activeSignature = signature || webhookSignature;
    return this.notificationsService.handleDeliveryCallback(body, activeSignature);
  }
}

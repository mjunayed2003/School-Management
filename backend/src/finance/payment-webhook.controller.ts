import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { FinanceService } from './finance.service.js';
import { Public } from '../common/decorators/public.decorator.js';
import type { OnlinePaymentWebhookDto } from './schemas/finance.schema.js';

@Controller('webhooks/payment')
export class PaymentWebhookController {
  constructor(private readonly financeService: FinanceService) {}

  @Post('gateway')
  @Public()
  @HttpCode(HttpStatus.OK)
  async handlePaymentWebhook(@Body() dto: OnlinePaymentWebhookDto) {
    return this.financeService.processOnlinePaymentWebhook(dto);
  }
}


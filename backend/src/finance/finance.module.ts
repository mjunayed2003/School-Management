import { Module } from '@nestjs/common';
import { FinanceController } from './finance.controller.js';
import { PaymentWebhookController } from './payment-webhook.controller.js';
import { FinanceService } from './finance.service.js';

@Module({
  controllers: [FinanceController, PaymentWebhookController],
  providers: [FinanceService],
  exports: [FinanceService],
})
export class FinanceModule {}


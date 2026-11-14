import { Global, Module } from '@nestjs/common';
import { FakeMailProvider, MAIL_PROVIDER } from './mail.provider.js';
import { FakePaymentProvider, PAYMENT_PROVIDER } from './payment.provider.js';
import { FakeSmsProvider, SMS_PROVIDER } from './sms.provider.js';

@Global()
@Module({
  providers: [
    {
      provide: MAIL_PROVIDER,
      useClass: FakeMailProvider,
    },
    {
      provide: SMS_PROVIDER,
      useClass: FakeSmsProvider,
    },
    {
      provide: PAYMENT_PROVIDER,
      useClass: FakePaymentProvider,
    },
  ],
  exports: [MAIL_PROVIDER, SMS_PROVIDER, PAYMENT_PROVIDER],
})
export class ProvidersModule {}

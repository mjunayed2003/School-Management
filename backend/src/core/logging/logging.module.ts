import { Global, Module } from '@nestjs/common';
import { NestPinoLogger } from './nest-pino.adapter.js';

@Global()
@Module({
  providers: [NestPinoLogger],
  exports: [NestPinoLogger],
})
export class LoggingModule {}

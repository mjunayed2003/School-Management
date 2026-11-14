import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { LoggingModule } from './logging/logging.module.js';
import { ProvidersModule } from './providers/providers.module.js';
import { SecurityModule } from './security/security.module.js';
import { TenancyModule } from './tenancy/tenancy.module.js';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    TenancyModule,
    LoggingModule,
    SecurityModule,
    HealthModule,
    ProvidersModule,
  ],
  exports: [
    ConfigModule,
    DatabaseModule,
    TenancyModule,
    LoggingModule,
    SecurityModule,
    HealthModule,
    ProvidersModule,
  ],
})
export class CoreModule {}

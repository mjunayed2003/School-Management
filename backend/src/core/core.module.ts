import { Module } from '@nestjs/common';
import { AccessModule } from './access/access.module.js';
import { AuditModule } from './audit/audit.module.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { FeatureFlagsModule } from './feature-flags/feature-flags.module.js';
import { HealthModule } from './health/health.module.js';
import { I18nModule } from './i18n/i18n.module.js';
import { LoggingModule } from './logging/logging.module.js';
import { PdfModule } from './pdf/pdf.module.js';
import { ProvidersModule } from './providers/providers.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { SecurityModule } from './security/security.module.js';
import { StorageModule } from './storage/storage.module.js';
import { TenancyModule } from './tenancy/tenancy.module.js';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    TenancyModule,
    FeatureFlagsModule,
    AuditModule,
    LoggingModule,
    SecurityModule,
    HealthModule,
    ProvidersModule,
    AccessModule,
    I18nModule,
    PdfModule,
    StorageModule,
    RealtimeModule,
  ],
  exports: [
    ConfigModule,
    DatabaseModule,
    TenancyModule,
    FeatureFlagsModule,
    AuditModule,
    LoggingModule,
    SecurityModule,
    HealthModule,
    ProvidersModule,
    AccessModule,
    I18nModule,
    PdfModule,
    StorageModule,
    RealtimeModule,
  ],
})
export class CoreModule {}

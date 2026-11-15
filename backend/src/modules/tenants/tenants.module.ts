import { Module } from '@nestjs/common';
import { AuditModule } from '../../core/audit/audit.module.js';
import { ConfigModule } from '../../core/config/config.module.js';
import { DatabaseModule } from '../../core/database/index.js';
import { AuthModule } from '../auth/auth.module.js';
import { PlatformModule } from '../platform/platform.module.js';
import { TenantsController } from './controllers/tenants.controller.js';
import { TenantsService } from './services/tenants.service.js';
import { TenantsPublicService } from './tenants.public-api.js';

@Module({
  imports: [DatabaseModule, AuditModule, ConfigModule, AuthModule, PlatformModule],
  controllers: [TenantsController],
  providers: [
    TenantsService,
    {
      provide: TenantsPublicService,
      useExisting: TenantsService,
    },
  ],
  exports: [TenantsService, TenantsPublicService],
})
export class TenantsModule {}

import { Module } from '@nestjs/common';
import { AuditModule } from '../../core/audit/audit.module.js';
import { ConfigModule } from '../../core/config/config.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { PlatformController } from './controllers/platform.controller.js';
import { PlatformCorsGuard } from './guards/platform-cors.guard.js';
import { SuperAdminGuard } from './guards/super-admin.guard.js';
import { PlatformService } from './services/platform.service.js';

@Module({
  imports: [DatabaseModule, ConfigModule, AuditModule, SecurityModule, AuthModule],
  controllers: [PlatformController],
  providers: [PlatformService, SuperAdminGuard, PlatformCorsGuard],
  exports: [PlatformService, SuperAdminGuard, PlatformCorsGuard],
})
export class PlatformModule {}

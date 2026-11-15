import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { BrandingController } from './branding.controller.js';
import { BrandingPermissionGuard } from './guards/branding-permission.guard.js';
import { BrandingService } from './services/branding.service.js';

@Module({
  imports: [CoreModule, AuthModule],
  controllers: [BrandingController],
  providers: [BrandingService, BrandingPermissionGuard],
  exports: [BrandingService],
})
export class BrandingModule {}

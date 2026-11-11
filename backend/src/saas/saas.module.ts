import { Module } from '@nestjs/common';
import { SaasController } from './saas.controller.js';
import { PublicTenantController } from './public-tenant.controller.js';
import { SaasService } from './saas.service.js';
import { SuperAdminGuard } from './guards/super-admin.guard.js';

@Module({
  controllers: [SaasController, PublicTenantController],
  providers: [SaasService, SuperAdminGuard],
  exports: [SaasService, SuperAdminGuard],
})
export class SaasModule {}


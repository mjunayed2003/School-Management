import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { TenantAuthGuard } from './tenant-auth.guard.js';
import { TenantResolverService } from './tenant-resolver.service.js';

@Global()
@Module({
  imports: [DatabaseModule],
  providers: [TenantResolverService, TenantAuthGuard],
  exports: [TenantResolverService, TenantAuthGuard],
})
export class TenancyModule {}

import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AccountingModule } from '../accounting/accounting.module.js';
import { ScholarshipsService } from './services/scholarships.service.js';
import { ScholarshipsPublicService } from './scholarships.public-api.js';
import { ScholarshipsController } from './scholarships.controller.js';
import { ScholarshipPermissionGuard } from './guards/scholarship-permission.guard.js';

@Module({
  imports: [CoreModule, AccountingModule],
  controllers: [ScholarshipsController],
  providers: [
    ScholarshipsService,
    ScholarshipsPublicService,
    ScholarshipPermissionGuard,
  ],
  exports: [ScholarshipsPublicService],
})
export class ScholarshipsModule {}

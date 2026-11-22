import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { BranchesController } from './branches.controller.js';
import { BranchesService } from './services/branches.service.js';
import { BranchTransferService } from './services/branch-transfer.service.js';
import { BranchTeacherService } from './services/branch-teacher.service.js';
import { OrgDashboardService } from './services/org-dashboard.service.js';
import { BranchesPublicApi } from './branches.public-api.js';
import { BranchPermissionGuard } from './guards/branch-permission.guard.js';

@Module({
  imports: [DatabaseModule, AuditModule],
  controllers: [BranchesController],
  providers: [
    BranchesService,
    BranchTransferService,
    BranchTeacherService,
    OrgDashboardService,
    BranchesPublicApi,
    BranchPermissionGuard,
  ],
  exports: [
    BranchesPublicApi,
    BranchesService,
    BranchTransferService,
    BranchTeacherService,
    OrgDashboardService,
  ],
})
export class BranchesModule {}

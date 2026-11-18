import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { StudentsModule } from '../students/students.module.js';
import { WelfareCommonModule } from '../welfare-common/welfare-common.module.js';
import { CounselingController } from './counseling.controller.js';
import { CounselingService } from './services/counseling.service.js';
import { CounselingPermissionGuard } from './guards/counseling-permission.guard.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    StudentsModule,
    WelfareCommonModule,
  ],
  controllers: [CounselingController],
  providers: [CounselingService, CounselingPermissionGuard],
  exports: [CounselingService],
})
export class CounselingModule {}

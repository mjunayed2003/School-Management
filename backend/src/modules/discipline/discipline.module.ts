import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { StudentsModule } from '../students/students.module.js';
import { WelfareCommonModule } from '../welfare-common/welfare-common.module.js';
import { DisciplineController } from './discipline.controller.js';
import { DisciplineService } from './services/discipline.service.js';
import { DisciplinePermissionGuard } from './guards/discipline-permission.guard.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    StudentsModule,
    WelfareCommonModule,
  ],
  controllers: [DisciplineController],
  providers: [DisciplineService, DisciplinePermissionGuard],
  exports: [DisciplineService],
})
export class DisciplineModule {}

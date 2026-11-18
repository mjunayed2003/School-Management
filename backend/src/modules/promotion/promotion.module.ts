import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { StudentsModule } from '../students/students.module.js';
import { AcademicStructureModule } from '../academic-structure/academic-structure.module.js';
import { AttendanceModule } from '../attendance/attendance.module.js';
import { ExamsModule } from '../exams/exams.module.js';
import { FinanceModule } from '../finance/finance.module.js';
import { PromotionController } from './promotion.controller.js';
import { PromotionService } from './services/promotion.service.js';
import { PromotionPermissionGuard } from './guards/promotion-permission.guard.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    StudentsModule,
    AcademicStructureModule,
    AttendanceModule,
    ExamsModule,
    FinanceModule,
  ],
  controllers: [PromotionController],
  providers: [PromotionService, PromotionPermissionGuard],
  exports: [PromotionService],
})
export class PromotionModule {}

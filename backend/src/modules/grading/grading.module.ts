import { Module } from '@nestjs/common';
import { AuditLogsModule } from '../audit/audit.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { GradingController } from './grading.controller.js';
import { GradingPublicApi } from './grading.public-api.js';
import { GradingPermissionGuard } from './guards/grading-permission.guard.js';
import { GradeScaleService } from './services/grade-scale.service.js';
import { GradingCalculationService } from './services/grading-calculation.service.js';
import { GradingPolicyService } from './services/grading-policy.service.js';

@Module({
  imports: [AuthModule, AuditLogsModule],
  controllers: [GradingController],
  providers: [
    GradeScaleService,
    GradingPolicyService,
    GradingCalculationService,
    GradingPermissionGuard,
    GradingPublicApi,
  ],
  exports: [GradeScaleService, GradingPolicyService, GradingCalculationService, GradingPublicApi],
})
export class GradingModule {}

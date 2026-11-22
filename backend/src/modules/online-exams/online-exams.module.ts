import { Module, forwardRef } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { ConfigModule } from '../../core/config/config.module.js';
import { FeatureFlagsModule } from '../../core/feature-flags/feature-flags.module.js';
import { AcademicStructureModule } from '../academic-structure/academic-structure.module.js';
import { StudentsModule } from '../students/students.module.js';
import { ExamsModule } from '../exams/exams.module.js';
import { GradingModule } from '../grading/grading.module.js';
import { OnlineExamsController } from './online-exams.controller.js';
import { QuestionBankService } from './services/question-bank.service.js';
import { ExamSetupService } from './services/exam-setup.service.js';
import { AttemptFlowService } from './services/attempt-flow.service.js';
import { ScoringService } from './services/scoring.service.js';
import { CheatingSignalsService } from './services/cheating-signals.service.js';
import { ExamStatsService } from './services/exam-stats.service.js';
import { ExamResultsBridgeService } from './services/exam-results-bridge.service.js';
import { OnlineExamsPublicApi } from './online-exams.public-api.js';
import { OnlineExamPermissionGuard } from './guards/online-exam-permission.guard.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    ConfigModule,
    FeatureFlagsModule,
    forwardRef(() => AcademicStructureModule),
    forwardRef(() => StudentsModule),
    forwardRef(() => ExamsModule),
    forwardRef(() => GradingModule),
  ],
  controllers: [OnlineExamsController],
  providers: [
    QuestionBankService,
    ExamSetupService,
    AttemptFlowService,
    ScoringService,
    CheatingSignalsService,
    ExamStatsService,
    ExamResultsBridgeService,
    OnlineExamsPublicApi,
    OnlineExamPermissionGuard,
  ],
  exports: [
    OnlineExamsPublicApi,
    QuestionBankService,
    ExamSetupService,
    AttemptFlowService,
    ScoringService,
  ],
})
export class OnlineExamsModule {}

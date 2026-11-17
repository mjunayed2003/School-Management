import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AcademicStructureModule } from '../academic-structure/academic-structure.module.js';
import { GradingModule } from '../grading/grading.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { StudentsModule } from '../students/students.module.js';
import { TeachersModule } from '../teachers/teachers.module.js';
import { ExamsController } from './exams.controller.js';
import { ExamsPublicApi } from './exams.public-api.js';
import { ExamPermissionGuard } from './guards/exam-permission.guard.js';
import { ExamQueueService } from './services/exam-queue.service.js';
import { ExamSetupService } from './services/exam-setup.service.js';
import { ExamsPublicService } from './services/exams-public.service.js';
import { MarksEntryService } from './services/marks-entry.service.js';
import { ReportCardPdfService } from './services/report-card-pdf.service.js';
import { ResultsAmendmentService } from './services/results-amendment.service.js';
import { ResultsComputationService } from './services/results-computation.service.js';
import { ResultsPublishService } from './services/results-publish.service.js';

@Module({
  imports: [
    CoreModule,
    GradingModule,
    StudentsModule,
    GuardiansModule,
    TeachersModule,
    AcademicStructureModule,
  ],
  controllers: [ExamsController],
  providers: [
    ExamSetupService,
    MarksEntryService,
    ResultsComputationService,
    ResultsPublishService,
    ResultsAmendmentService,
    ReportCardPdfService,
    ExamQueueService,
    ExamPermissionGuard,
    {
      provide: ExamsPublicApi,
      useClass: ExamsPublicService,
    },
    ExamsPublicService,
  ],
  exports: [ExamsPublicApi, ExamsPublicService],
})
export class ExamsModule {}

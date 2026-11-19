import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { GradingModule } from '../grading/grading.module.js';
import { PdfModule } from '../../core/pdf/pdf.module.js';
import { FeatureFlagsModule } from '../../core/feature-flags/feature-flags.module.js';
import { StudentsModule } from '../students/students.module.js';
import { SemesterSystemController } from './semester-system.controller.js';
import { ProgramsService } from './services/programs.service.js';
import { CurriculumService } from './services/curriculum.service.js';
import { CourseOfferingService } from './services/course-offering.service.js';
import { SemesterResultsService } from './services/semester-results.service.js';
import { TranscriptPdfService } from './services/transcript-pdf.service.js';
import { SemesterSystemPublicApi } from './semester-system.public-api.js';

@Module({
  imports: [CoreModule, GradingModule, PdfModule, FeatureFlagsModule, StudentsModule],
  controllers: [SemesterSystemController],
  providers: [
    ProgramsService,
    CurriculumService,
    CourseOfferingService,
    SemesterResultsService,
    TranscriptPdfService,
    SemesterSystemPublicApi,
  ],
  exports: [
    ProgramsService,
    CurriculumService,
    CourseOfferingService,
    SemesterResultsService,
    TranscriptPdfService,
    SemesterSystemPublicApi,
  ],
})
export class SemesterSystemModule {}

import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { FeatureFlagsModule } from '../../core/feature-flags/feature-flags.module.js';
import { StudentsModule } from '../students/students.module.js';
import { FinanceModule } from '../finance/finance.module.js';
import { AttendanceModule } from '../attendance/attendance.module.js';
import { ExamsModule } from '../exams/exams.module.js';
import { PdfModule } from '../../core/pdf/pdf.module.js';
import { FormFillupController } from './form-fillup.controller.js';
import { SubjectCombinationsService } from './services/subject-combinations.service.js';
import { BoardRegistrationService } from './services/board-registration.service.js';
import { FormFillupService } from './services/form-fillup.service.js';
import { AdmitCardService } from './services/admit-card.service.js';
import { AdmitCardPdfService } from './services/admit-card-pdf.service.js';
import { BoardExportService } from './services/board-export.service.js';
import { FormFillupPublicServiceImpl } from './form-fillup.public-api.js';

@Module({
  imports: [
    CoreModule,
    FeatureFlagsModule,
    StudentsModule,
    FinanceModule,
    AttendanceModule,
    ExamsModule,
    PdfModule,
  ],
  controllers: [FormFillupController],
  providers: [
    SubjectCombinationsService,
    BoardRegistrationService,
    FormFillupService,
    AdmitCardService,
    AdmitCardPdfService,
    BoardExportService,
    FormFillupPublicServiceImpl,
    {
      provide: 'FormFillupPublicApi',
      useClass: FormFillupPublicServiceImpl,
    },
  ],
  exports: [
    SubjectCombinationsService,
    BoardRegistrationService,
    FormFillupService,
    AdmitCardService,
    AdmitCardPdfService,
    BoardExportService,
    FormFillupPublicServiceImpl,
    'FormFillupPublicApi',
  ],
})
export class FormFillupModule {}

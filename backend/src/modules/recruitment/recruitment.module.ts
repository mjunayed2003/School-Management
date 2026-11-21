import { Module, forwardRef } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { ConfigModule } from '../../core/config/config.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { PdfModule } from '../../core/pdf/pdf.module.js';
import { TeachersModule } from '../teachers/teachers.module.js';
import { RecruitmentController } from './recruitment.controller.js';
import { RecruitmentPublicController } from './recruitment-public.controller.js';
import { RecruitmentJobService } from './services/recruitment-job.service.js';
import { RecruitmentApplicantService } from './services/recruitment-applicant.service.js';
import { RecruitmentOfferService } from './services/recruitment-offer.service.js';
import { RecruitmentHireService } from './services/recruitment-hire.service.js';
import { RecruitmentRetentionService } from './services/recruitment-retention.service.js';
import { RecruitmentPermissionGuard } from './guards/recruitment-permission.guard.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    ConfigModule,
    SecurityModule,
    PdfModule,
    forwardRef(() => TeachersModule),
  ],
  controllers: [RecruitmentController, RecruitmentPublicController],
  providers: [
    RecruitmentJobService,
    RecruitmentApplicantService,
    RecruitmentOfferService,
    RecruitmentHireService,
    RecruitmentRetentionService,
    RecruitmentPermissionGuard,
  ],
  exports: [
    RecruitmentJobService,
    RecruitmentApplicantService,
    RecruitmentOfferService,
    RecruitmentHireService,
    RecruitmentRetentionService,
  ],
})
export class RecruitmentModule {}

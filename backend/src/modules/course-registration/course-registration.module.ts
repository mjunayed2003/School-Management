import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { FeatureFlagsModule } from '../../core/feature-flags/feature-flags.module.js';
import { SemesterSystemModule } from '../semester-system/semester-system.module.js';
import { StudentsModule } from '../students/students.module.js';
import { FinanceModule } from '../finance/finance.module.js';
import { CourseRegistrationController } from './course-registration.controller.js';
import { CourseRegistrationService } from './services/course-registration.service.js';
import { RegistrationWindowService } from './services/registration-window.service.js';
import { CourseRegistrationPublicApi } from './course-registration.public-api.js';

@Module({
  imports: [CoreModule, FeatureFlagsModule, SemesterSystemModule, StudentsModule, FinanceModule],
  controllers: [CourseRegistrationController],
  providers: [CourseRegistrationService, RegistrationWindowService, CourseRegistrationPublicApi],
  exports: [CourseRegistrationService, RegistrationWindowService, CourseRegistrationPublicApi],
})
export class CourseRegistrationModule {}

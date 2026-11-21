import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { ConfigModule } from '../../core/config/config.module.js';
import { FeatureFlagsModule } from '../../core/feature-flags/feature-flags.module.js';
import { AcademicStructureModule } from '../academic-structure/academic-structure.module.js';
import { LmsController } from './lms.controller.js';
import { LmsCourseService } from './services/lms-course.service.js';
import { LmsLessonService } from './services/lms-lesson.service.js';
import { LmsMaterialService } from './services/lms-material.service.js';
import { LmsAssignmentService } from './services/lms-assignment.service.js';
import { LmsLiveService } from './services/lms-live.service.js';
import { LmsProgressService } from './services/lms-progress.service.js';
import { LmsDiscussionService } from './services/lms-discussion.service.js';
import { LmsPublicApi } from './lms.public-api.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    ConfigModule,
    FeatureFlagsModule,
    AcademicStructureModule,
  ],
  controllers: [LmsController],
  providers: [
    LmsCourseService,
    LmsLessonService,
    LmsMaterialService,
    LmsAssignmentService,
    LmsLiveService,
    LmsProgressService,
    LmsDiscussionService,
    LmsPublicApi,
  ],
  exports: [
    LmsPublicApi,
    LmsCourseService,
    LmsLessonService,
    LmsMaterialService,
    LmsAssignmentService,
    LmsLiveService,
    LmsProgressService,
    LmsDiscussionService,
  ],
})
export class LmsModule {}

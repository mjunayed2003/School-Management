import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AcademicStructureModule } from '../academic-structure/academic-structure.module.js';
import { TeachersModule } from '../teachers/teachers.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { StudentsModule } from '../students/students.module.js';
import { TimetableController } from './timetable.controller.js';
import { RoomShiftService } from './services/room-shift.service.js';
import { TeacherAvailabilityService } from './services/teacher-availability.service.js';
import { TeachingLoadService } from './services/teaching-load.service.js';
import { TimetableConstraintValidatorService } from './services/timetable-constraint-validator.service.js';
import { TimetableSolverService } from './services/timetable-solver.service.js';
import { SubstituteTeacherService } from './services/substitute-teacher.service.js';
import { TimetableService } from './services/timetable.service.js';
import { TimetablePublicServiceImpl } from './timetable.public-api.js';

@Module({
  imports: [
    CoreModule,
    AcademicStructureModule,
    TeachersModule,
    NotificationsModule,
    StudentsModule,
  ],
  controllers: [TimetableController],
  providers: [
    RoomShiftService,
    TeacherAvailabilityService,
    TeachingLoadService,
    TimetableConstraintValidatorService,
    TimetableSolverService,
    SubstituteTeacherService,
    TimetableService,
    TimetablePublicServiceImpl,
    {
      provide: 'TimetablePublicApi',
      useClass: TimetablePublicServiceImpl,
    },
  ],
  exports: [
    RoomShiftService,
    TeacherAvailabilityService,
    TeachingLoadService,
    TimetableConstraintValidatorService,
    TimetableSolverService,
    SubstituteTeacherService,
    TimetableService,
    TimetablePublicServiceImpl,
    'TimetablePublicApi',
  ],
})
export class TimetableModule {}

import { Module, forwardRef } from '@nestjs/common';
import { AccessModule } from '../../core/access/access.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { StudentsModule } from '../students/students.module.js';
import { TeachersModule } from '../teachers/teachers.module.js';
import { AttendanceController } from './attendance.controller.js';
import { AttendancePublicServiceImpl } from './attendance.public-api.js';
import { AttendanceEventListener } from './events/attendance.events.js';
import { AttendancePermissionGuard } from './guards/attendance-permission.guard.js';
import { AttendanceCalendarService } from './services/attendance-calendar.service.js';
import { AttendanceLockService } from './services/attendance-lock.service.js';
import { AttendanceReportService } from './services/attendance-report.service.js';
import { StaffAttendanceService } from './services/staff-attendance.service.js';
import { StudentAttendanceService } from './services/student-attendance.service.js';

@Module({
  imports: [
    DatabaseModule,
    SecurityModule,
    AccessModule,
    forwardRef(() => TeachersModule),
    forwardRef(() => StudentsModule),
    forwardRef(() => GuardiansModule),
    forwardRef(() => NotificationsModule),
  ],
  controllers: [AttendanceController],
  providers: [
    AttendanceCalendarService,
    AttendanceLockService,
    StudentAttendanceService,
    StaffAttendanceService,
    AttendanceReportService,
    AttendanceEventListener,
    AttendancePermissionGuard,
    AttendancePublicServiceImpl,
    {
      provide: 'AttendancePublicService',
      useClass: AttendancePublicServiceImpl,
    },
  ],
  exports: [
    AttendanceCalendarService,
    AttendanceLockService,
    StudentAttendanceService,
    StaffAttendanceService,
    AttendanceReportService,
    'AttendancePublicService',
    AttendancePublicServiceImpl,
  ],
})
export class AttendanceModule {}

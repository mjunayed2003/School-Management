import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AttendanceService } from './attendance.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RbacGuard } from '../common/guards/rbac.guard.js';
import { RequirePermission } from '../common/decorators/require-permission.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type {
  BulkStudentAttendanceDto,
  BulkStaffAttendanceDto,
  BulkSubjectAttendanceDto,
  CreateHolidayDto,
  TriggerAbsentSmsDto,
} from './schemas/attendance.schema.js';

@Controller('attendance')
@UseGuards(JwtAuthGuard, RbacGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // 1. Bulk Student Attendance (Fast Teacher UI)
  @Post('students/bulk')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('attendance', 'create')
  async recordStudentAttendanceBulk(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: BulkStudentAttendanceDto,
  ) {
    return this.attendanceService.recordStudentAttendanceBulk(schoolId, userId, dto);
  }

  // 2. Section Attendance Sheet (Date-wise)
  @Get('students/sheet')
  @RequirePermission('attendance', 'view')
  async getSectionAttendanceSheet(
    @CurrentUser('schoolId') schoolId: string,
    @Query('sessionId') sessionId: string,
    @Query('classId') classId: string,
    @Query('sectionId') sectionId: string,
    @Query('date') date: string,
  ) {
    return this.attendanceService.getSectionAttendanceSheet(
      schoolId,
      sessionId,
      classId,
      sectionId,
      date,
    );
  }

  // 3. Staff Attendance
  @Post('staff/bulk')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('attendance', 'create')
  async recordStaffAttendance(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: BulkStaffAttendanceDto,
  ) {
    return this.attendanceService.recordStaffAttendance(schoolId, userId, dto);
  }

  // 4. Subject-wise Attendance
  @Post('subject/bulk')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('attendance', 'create')
  async recordSubjectAttendance(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: BulkSubjectAttendanceDto,
  ) {
    return this.attendanceService.recordSubjectAttendance(schoolId, userId, dto);
  }

  // 5. Automated Absent SMS Dispatcher
  @Post('absent-sms')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('attendance', 'edit')
  async triggerAbsentSms(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: TriggerAbsentSmsDto,
  ) {
    return this.attendanceService.triggerAbsentSmsAlerts(schoolId, dto);
  }

  // 6. Monthly Register Matrix
  @Get('students/matrix')
  @RequirePermission('attendance', 'view')
  async getMonthlyAttendanceMatrix(
    @CurrentUser('schoolId') schoolId: string,
    @Query('sessionId') sessionId: string,
    @Query('classId') classId: string,
    @Query('sectionId') sectionId: string,
    @Query('year') year: number,
    @Query('month') month: number,
  ) {
    return this.attendanceService.getMonthlyAttendanceMatrix(schoolId, {
      sessionId,
      classId,
      sectionId,
      year: Number(year),
      month: Number(month),
    });
  }

  // 7. Today's Dashboard Stats
  @Get('dashboard/stats')
  @RequirePermission('attendance', 'view')
  async getTodayAttendanceStats(
    @CurrentUser('schoolId') schoolId: string,
    @Query('date') date?: string,
  ) {
    return this.attendanceService.getTodayAttendanceStats(schoolId, date);
  }

  // 8. Holidays
  @Post('holidays')
  @RequirePermission('attendance', 'create')
  async createHoliday(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateHolidayDto,
  ) {
    return this.attendanceService.createHoliday(schoolId, dto);
  }

  @Get('holidays')
  @RequirePermission('attendance', 'view')
  async listHolidays(
    @CurrentUser('schoolId') schoolId: string,
    @Query('sessionId') sessionId?: string,
  ) {
    return this.attendanceService.listHolidays(schoolId, sessionId);
  }
}


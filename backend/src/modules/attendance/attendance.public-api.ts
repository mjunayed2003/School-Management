import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type { StudentAttendancePercentageReport } from './attendance.types.js';
import { AttendanceCalendarService } from './services/attendance-calendar.service.js';
import { AttendanceReportService } from './services/attendance-report.service.js';

export interface AttendancePublicService {
  getStudentAttendanceSummary(
    tenantId: string,
    studentId: string,
    startDate?: string,
    endDate?: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<StudentAttendancePercentageReport>;

  checkDateWorkingDay(
    tenantId: string,
    dateStr: string,
  ): Promise<{
    isWorkingDay: boolean;
    reason?: 'WEEKLY_OFF' | 'HOLIDAY';
    holidayName?: string;
  }>;

  isHoliday(
    tenantId: string,
    dateStr: string,
  ): Promise<{ isHoliday: boolean; holidayName?: string }>;
}

@Injectable()
export class AttendancePublicServiceImpl implements AttendancePublicService {
  constructor(
    @Inject(AttendanceReportService)
    private readonly reportService: AttendanceReportService,
    @Inject(AttendanceCalendarService)
    private readonly calendarService: AttendanceCalendarService,
  ) {}

  async getStudentAttendanceSummary(
    tenantId: string,
    studentId: string,
    startDate?: string,
    endDate?: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<StudentAttendancePercentageReport> {
    return this.reportService.getStudentAttendancePercentage(
      tenantId,
      { studentId, startDate, endDate },
      principal,
    );
  }

  async checkDateWorkingDay(
    tenantId: string,
    dateStr: string,
  ): Promise<{
    isWorkingDay: boolean;
    reason?: 'WEEKLY_OFF' | 'HOLIDAY';
    holidayName?: string;
  }> {
    return this.calendarService.checkDateWorkingDay(tenantId, dateStr);
  }

  async isHoliday(
    tenantId: string,
    dateStr: string,
  ): Promise<{ isHoliday: boolean; holidayName?: string }> {
    return this.calendarService.isHoliday(tenantId, dateStr);
  }
}

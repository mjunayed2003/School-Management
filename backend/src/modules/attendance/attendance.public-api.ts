import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { TenantDbService, type TenantTx } from '../../core/database/tenant-db.service.js';
import type { StudentAttendancePercentageReport } from './attendance.types.js';
import { AttendanceCalendarService } from './services/attendance-calendar.service.js';
import { AttendanceLockService } from './services/attendance-lock.service.js';
import { AttendanceReportService } from './services/attendance-report.service.js';

export interface DeviceAttendanceEventInput {
  personType: 'STUDENT' | 'TEACHER';
  personId: string;
  eventTime: Date;
  direction: 'IN' | 'OUT' | 'BOTH' | 'UNKNOWN';
  deviceId: string;
  deviceName?: string;
}

export interface DeviceAttendanceResult {
  success: boolean;
  action: 'RECORDED' | 'UPDATED' | 'IGNORED_HOLIDAY' | 'LOCKED' | 'NOT_FOUND';
  recordId?: string;
  message?: string;
}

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

  recordDeviceAttendance(
    tenantId: string,
    event: DeviceAttendanceEventInput,
  ): Promise<DeviceAttendanceResult>;
}

@Injectable()
export class AttendancePublicServiceImpl implements AttendancePublicService {
  constructor(
    @Inject(AttendanceReportService)
    private readonly reportService: AttendanceReportService,
    @Inject(AttendanceCalendarService)
    private readonly calendarService: AttendanceCalendarService,
    @Inject(AttendanceLockService)
    private readonly lockService: AttendanceLockService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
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

  async recordDeviceAttendance(
    tenantId: string,
    event: DeviceAttendanceEventInput,
  ): Promise<DeviceAttendanceResult> {
    const eventDate = new Date(event.eventTime);
    const dateStr = eventDate.toISOString().split('T')[0]!;
    const targetDate = new Date(dateStr);

    // 1. Holiday / Weekly-off check
    const workingDay = await this.calendarService.checkDateWorkingDay(tenantId, dateStr);
    if (!workingDay.isWorkingDay) {
      return {
        success: true,
        action: 'IGNORED_HOLIDAY',
        message: `Event ignored on ${workingDay.reason ?? 'HOLIDAY'}: ${workingDay.holidayName ?? 'Off day'}`,
      };
    }

    // 2. Lock check
    const isLocked = await this.lockService.isDateLocked(tenantId, targetDate);
    if (isLocked) {
      return {
        success: false,
        action: 'LOCKED',
        message: `Attendance date ${dateStr} is locked`,
      };
    }

    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      if (event.personType === 'STUDENT') {
        const student = await tx.student.findFirst({
          where: { tenantId, id: event.personId },
        });
        if (!student || !student.currentSectionId) {
          return {
            success: false,
            action: 'NOT_FOUND',
            message: 'Student or active section not found for device event',
          };
        }

        const existing = await tx.studentAttendanceRecord.findUnique({
          where: {
            tenantId_studentId_date_period: {
              tenantId,
              studentId: event.personId,
              date: targetDate,
              period: 'DAILY',
            },
          },
        });

        if (existing) {
          const updated = await tx.studentAttendanceRecord.update({
            where: { tenantId_id: { tenantId, id: existing.id } },
            data: {
              status: 'PRESENT',
              markMethod: 'DEVICE',
              remarks: `Device: ${event.deviceId} (${event.direction}) at ${eventDate.toISOString()}`,
            },
          });
          return { success: true, action: 'UPDATED', recordId: updated.id };
        }

        const created = await tx.studentAttendanceRecord.create({
          data: {
            tenantId,
            studentId: event.personId,
            sectionId: student.currentSectionId,
            date: targetDate,
            period: 'DAILY',
            status: 'PRESENT',
            markMethod: 'DEVICE',
            remarks: `Device: ${event.deviceId} (${event.direction}) at ${eventDate.toISOString()}`,
          },
        });
        return { success: true, action: 'RECORDED', recordId: created.id };
      } else {
        // Teacher
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, id: event.personId },
        });
        if (!teacher) {
          return {
            success: false,
            action: 'NOT_FOUND',
            message: 'Teacher not found for device event',
          };
        }

        const existing = await tx.staffAttendanceRecord.findUnique({
          where: {
            tenantId_teacherId_date: {
              tenantId,
              teacherId: event.personId,
              date: targetDate,
            },
          },
        });

        if (existing) {
          const dataToUpdate: {
            status: 'PRESENT';
            markMethod: 'DEVICE';
            checkInTime?: Date;
            checkOutTime?: Date;
          } = {
            status: 'PRESENT',
            markMethod: 'DEVICE',
          };

          if (event.direction === 'OUT') {
            dataToUpdate.checkOutTime = event.eventTime;
          } else if (event.direction === 'IN') {
            if (!existing.checkInTime) {
              dataToUpdate.checkInTime = event.eventTime;
            }
          } else {
            if (!existing.checkInTime) {
              dataToUpdate.checkInTime = event.eventTime;
            } else {
              dataToUpdate.checkOutTime = event.eventTime;
            }
          }

          const updated = await tx.staffAttendanceRecord.update({
            where: { tenantId_id: { tenantId, id: existing.id } },
            data: dataToUpdate,
          });
          return { success: true, action: 'UPDATED', recordId: updated.id };
        }

        const created = await tx.staffAttendanceRecord.create({
          data: {
            tenantId,
            teacherId: event.personId,
            date: targetDate,
            status: 'PRESENT',
            checkInTime: event.direction !== 'OUT' ? event.eventTime : null,
            checkOutTime: event.direction === 'OUT' ? event.eventTime : null,
            markMethod: 'DEVICE',
            remarks: `Device: ${event.deviceId} (${event.direction})`,
          },
        });
        return { success: true, action: 'RECORDED', recordId: created.id };
      }
    });
  }
}

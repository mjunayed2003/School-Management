import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreateHolidayDto, UpdateAttendanceSettingDto } from '../dto/attendance.dto.js';
import type { AttendanceSettingModel } from '../attendance.types.js';

const DAY_NAMES = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
] as const;

@Injectable()
export class AttendanceCalendarService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Fetches or lazily initializes the tenant attendance configuration.
   */
  async getOrCreateSettings(tenantId: string): Promise<AttendanceSettingModel> {
    return this.tenantDb.run(tenantId, async (tx) => {
      let setting = await tx.attendanceSetting.findUnique({
        where: { tenantId },
      });

      if (!setting) {
        setting = await tx.attendanceSetting.create({
          data: {
            tenantId,
            weeklyOffDays: ['FRIDAY', 'SATURDAY'],
            defaultShiftStart: '09:00',
            defaultShiftEnd: '16:00',
            editLockWindowMinutes: 1440,
            qrValiditySeconds: 60,
            enablePeriodAttendance: false,
            enableAbsentSms: true,
            absentSmsTemplateCode: 'STUDENT_ABSENT',
          },
        });
      }

      return {
        id: setting.id,
        tenantId: setting.tenantId,
        weeklyOffDays: setting.weeklyOffDays,
        defaultShiftStart: setting.defaultShiftStart ?? '09:00',
        defaultShiftEnd: setting.defaultShiftEnd ?? '16:00',
        editLockWindowMinutes: setting.editLockWindowMinutes,
        qrValiditySeconds: setting.qrValiditySeconds,
        enablePeriodAttendance: setting.enablePeriodAttendance,
        enableAbsentSms: setting.enableAbsentSms,
        absentSmsTemplateCode: setting.absentSmsTemplateCode,
        createdAt: setting.createdAt,
        updatedAt: setting.updatedAt,
      };
    });
  }

  /**
   * Updates tenant attendance settings with audit recording.
   */
  async updateSettings(
    tenantId: string,
    dto: UpdateAttendanceSettingDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<AttendanceSettingModel> {
    return this.tenantDb.run(tenantId, async (tx) => {
      let existing = await tx.attendanceSetting.findUnique({ where: { tenantId } });
      if (!existing) {
        existing = await tx.attendanceSetting.create({
          data: {
            tenantId,
            weeklyOffDays: ['FRIDAY', 'SATURDAY'],
            defaultShiftStart: '09:00',
            defaultShiftEnd: '16:00',
            editLockWindowMinutes: 1440,
            qrValiditySeconds: 60,
            enablePeriodAttendance: false,
            enableAbsentSms: true,
            absentSmsTemplateCode: 'STUDENT_ABSENT',
          },
        });
      }

      const updated = await tx.attendanceSetting.update({
        where: { tenantId },
        data: {
          ...(dto.weeklyOffDays !== undefined ? { weeklyOffDays: dto.weeklyOffDays } : {}),
          ...(dto.defaultShiftStart !== undefined
            ? { defaultShiftStart: dto.defaultShiftStart }
            : {}),
          ...(dto.defaultShiftEnd !== undefined ? { defaultShiftEnd: dto.defaultShiftEnd } : {}),
          ...(dto.editLockWindowMinutes !== undefined
            ? { editLockWindowMinutes: dto.editLockWindowMinutes }
            : {}),
          ...(dto.qrValiditySeconds !== undefined
            ? { qrValiditySeconds: dto.qrValiditySeconds }
            : {}),
          ...(dto.enablePeriodAttendance !== undefined
            ? { enablePeriodAttendance: dto.enablePeriodAttendance }
            : {}),
          ...(dto.enableAbsentSms !== undefined ? { enableAbsentSms: dto.enableAbsentSms } : {}),
          ...(dto.absentSmsTemplateCode
            ? { absentSmsTemplateCode: dto.absentSmsTemplateCode }
            : {}),
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'ATTENDANCE_SETTINGS_UPDATED',
          entityType: 'AttendanceSetting',
          entityId: updated.id,
          oldValues: existing as unknown as Record<string, unknown>,
          newValues: dto,
        });
      }

      return updated;
    });
  }

  /**
   * Creates an institutional holiday.
   */
  async createHoliday(tenantId: string, dto: CreateHolidayDto, principal?: AuthenticatedPrincipal) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new BadRequestException('Invalid date format for holiday');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const holiday = await tx.attendanceHoliday.create({
        data: {
          tenantId,
          name: dto.name.trim(),
          startDate,
          endDate,
          description: dto.description?.trim() ?? null,
          isRecurring: dto.isRecurring ?? false,
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'ATTENDANCE_HOLIDAY_CREATED',
          entityType: 'AttendanceHoliday',
          entityId: holiday.id,
          newValues: dto,
        });
      }

      return holiday;
    });
  }

  /**
   * Retrieves all holidays for a tenant, optionally filtered by year.
   */
  async getHolidays(tenantId: string, year?: number) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.AttendanceHolidayWhereInput = { tenantId };

      if (year) {
        const startOfYear = new Date(Date.UTC(year, 0, 1));
        const endOfYear = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
        where.OR = [
          { startDate: { gte: startOfYear, lte: endOfYear } },
          { endDate: { gte: startOfYear, lte: endOfYear } },
          { isRecurring: true },
        ];
      }

      return tx.attendanceHoliday.findMany({
        where,
        orderBy: { startDate: 'asc' },
      });
    });
  }

  /**
   * Deletes an institutional holiday.
   */
  async deleteHoliday(tenantId: string, holidayId: string, principal?: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const holiday = await tx.attendanceHoliday.findFirst({
        where: { tenantId, id: holidayId },
      });

      if (!holiday) {
        throw new NotFoundException('Holiday not found');
      }

      await tx.attendanceHoliday.delete({
        where: { tenantId_id: { tenantId, id: holidayId } },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'ATTENDANCE_HOLIDAY_DELETED',
          entityType: 'AttendanceHoliday',
          entityId: holidayId,
          oldValues: holiday,
        });
      }

      return { success: true, id: holidayId };
    });
  }

  /**
   * Checks if a date falls on a tenant's configured weekly-off day (e.g. Friday, Saturday).
   */
  async isWeeklyOff(tenantId: string, dateStr: string): Promise<boolean> {
    const settings = await this.getOrCreateSettings(tenantId);
    const date = new Date(dateStr);
    const dayIndex = date.getUTCDay();
    const dayName = DAY_NAMES[dayIndex];
    return Boolean(dayName && settings.weeklyOffDays.includes(dayName));
  }

  /**
   * Checks if a date falls within any holiday range for the tenant.
   */
  async isHoliday(
    tenantId: string,
    dateStr: string,
  ): Promise<{ isHoliday: boolean; holidayName?: string }> {
    const targetDate = new Date(dateStr);

    return this.tenantDb.run(tenantId, async (tx) => {
      const holiday = await tx.attendanceHoliday.findFirst({
        where: {
          tenantId,
          startDate: { lte: targetDate },
          endDate: { gte: targetDate },
        },
      });

      if (holiday) {
        return { isHoliday: true, holidayName: holiday.name };
      }

      return { isHoliday: false };
    });
  }

  /**
   * Evaluates whether a given date is a working day or non-working day.
   */
  async checkDateWorkingDay(
    tenantId: string,
    dateStr: string,
  ): Promise<{
    isWorkingDay: boolean;
    reason?: 'WEEKLY_OFF' | 'HOLIDAY';
    holidayName?: string;
  }> {
    const isOff = await this.isWeeklyOff(tenantId, dateStr);
    if (isOff) {
      return { isWorkingDay: false, reason: 'WEEKLY_OFF' };
    }

    const holidayCheck = await this.isHoliday(tenantId, dateStr);
    if (holidayCheck.isHoliday) {
      return {
        isWorkingDay: false,
        reason: 'HOLIDAY',
        ...(holidayCheck.holidayName ? { holidayName: holidayCheck.holidayName } : {}),
      };
    }

    return { isWorkingDay: true };
  }
}

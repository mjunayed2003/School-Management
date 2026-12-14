import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { appLogger } from '../../../core/logging/pino.logger.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';

export class StudentAbsentEvent {
  constructor(
    public readonly tenantId: string,
    public readonly studentId: string,
    public readonly sectionId: string,
    public readonly date: string, // YYYY-MM-DD
    public readonly studentName: string,
    public readonly guardianPhone?: string,
    public readonly idempotencyKey?: string,
  ) {}
}

export class StudentPresentEvent {
  constructor(
    public readonly tenantId: string,
    public readonly studentId: string,
    public readonly sectionId: string,
    public readonly date: string, // YYYY-MM-DD
    public readonly studentName: string,
    public readonly guardianPhone?: string,
    public readonly idempotencyKey?: string,
  ) {}
}

@Injectable()
export class AttendanceEventListener {
  constructor(
    @Optional()
    @Inject('NotificationsPublicService')
    private readonly notificationsPublicService?: NotificationsPublicService,
  ) {}

  /**
   * Handles student absent event: sends deduplicated SMS alert to guardian.
   */
  async handleStudentAbsent(event: StudentAbsentEvent): Promise<void> {
    if (!this.notificationsPublicService) {
      appLogger.info(
        { studentId: event.studentId, date: event.date },
        '[AttendanceEventListener] Notifications service not configured, skipping absent SMS',
      );
      return;
    }

    if (!event.guardianPhone) {
      appLogger.warn(
        { studentId: event.studentId, date: event.date },
        '[AttendanceEventListener] No guardian phone found for absent student, skipping SMS',
      );
      return;
    }

    const idempotencyKey =
      event.idempotencyKey ?? `absent_sms:${event.tenantId}:${event.studentId}:${event.date}`;

    try {
      await this.notificationsPublicService.sendTemplatedSms(event.tenantId, {
        recipient: event.guardianPhone,
        templateCode: 'STUDENT_ABSENT',
        language: 'bn',
        variables: {
          studentName: event.studentName,
          date: event.date,
        },
        idempotencyKey,
      });

      appLogger.info(
        {
          tenantId: event.tenantId,
          studentId: event.studentId,
          date: event.date,
          idempotencyKey,
        },
        '[AttendanceEventListener] Dispatched absent notification SMS to guardian',
      );
    } catch (err: unknown) {
      if (
        err instanceof NotFoundException &&
        typeof this.notificationsPublicService.sendSms === 'function'
      ) {
        try {
          await this.notificationsPublicService.sendSms(event.tenantId, {
            recipient: event.guardianPhone,
            message: `সম্মানিত অভিভাবক, আজ (${event.date}) আপনার সন্তান ${event.studentName} প্রতিষ্ঠানে অনুপস্থিত রয়েছে।`,
            idempotencyKey,
            metadata: { templateCode: 'STUDENT_ABSENT_FALLBACK' },
          });
          appLogger.info(
            {
              tenantId: event.tenantId,
              studentId: event.studentId,
              date: event.date,
              idempotencyKey,
            },
            '[AttendanceEventListener] Dispatched fallback absent notification SMS to guardian',
          );
          return;
        } catch (fallbackErr: unknown) {
          const fallbackMsg =
            fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
          appLogger.error(
            { err: fallbackMsg, studentId: event.studentId, date: event.date },
            '[AttendanceEventListener] Failed to dispatch fallback absent notification SMS',
          );
          return;
        }
      }

      const msg = err instanceof Error ? err.message : String(err);
      appLogger.error(
        { err: msg, studentId: event.studentId, date: event.date },
        '[AttendanceEventListener] Failed to dispatch absent notification SMS',
      );
    }
  }

  /**
   * Handles student present event: sends deduplicated SMS alert to guardian.
   */
  async handleStudentPresent(event: StudentPresentEvent): Promise<void> {
    if (!this.notificationsPublicService) {
      appLogger.info(
        { studentId: event.studentId, date: event.date },
        '[AttendanceEventListener] Notifications service not configured, skipping present SMS',
      );
      return;
    }

    if (!event.guardianPhone) {
      appLogger.warn(
        { studentId: event.studentId, date: event.date },
        '[AttendanceEventListener] No guardian phone found for present student, skipping SMS',
      );
      return;
    }

    const idempotencyKey =
      event.idempotencyKey ?? `present_sms:${event.tenantId}:${event.studentId}:${event.date}`;

    try {
      await this.notificationsPublicService.sendTemplatedSms(event.tenantId, {
        recipient: event.guardianPhone,
        templateCode: 'STUDENT_PRESENT',
        language: 'bn',
        variables: {
          studentName: event.studentName,
          date: event.date,
        },
        idempotencyKey,
      });

      appLogger.info(
        {
          tenantId: event.tenantId,
          studentId: event.studentId,
          date: event.date,
          idempotencyKey,
        },
        '[AttendanceEventListener] Dispatched present notification SMS to guardian',
      );
    } catch (err: unknown) {
      if (
        err instanceof NotFoundException &&
        typeof this.notificationsPublicService.sendSms === 'function'
      ) {
        try {
          await this.notificationsPublicService.sendSms(event.tenantId, {
            recipient: event.guardianPhone,
            message: `সম্মানিত অভিভাবক, আজ (${event.date}) আপনার সন্তান ${event.studentName} নিরাপদে প্রতিষ্ঠানে উপস্থিত হয়েছে।`,
            idempotencyKey,
            metadata: { templateCode: 'STUDENT_PRESENT_FALLBACK' },
          });
          appLogger.info(
            {
              tenantId: event.tenantId,
              studentId: event.studentId,
              date: event.date,
              idempotencyKey,
            },
            '[AttendanceEventListener] Dispatched fallback present notification SMS to guardian',
          );
          return;
        } catch (fallbackErr: unknown) {
          const fallbackMsg =
            fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
          appLogger.error(
            { err: fallbackMsg, studentId: event.studentId, date: event.date },
            '[AttendanceEventListener] Failed to dispatch fallback present notification SMS',
          );
          return;
        }
      }

      const msg = err instanceof Error ? err.message : String(err);
      appLogger.error(
        { err: msg, studentId: event.studentId, date: event.date },
        '[AttendanceEventListener] Failed to dispatch present notification SMS',
      );
    }
  }
}

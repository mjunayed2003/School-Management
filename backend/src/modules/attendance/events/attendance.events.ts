import { Inject, Injectable, Optional } from '@nestjs/common';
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
      const msg = err instanceof Error ? err.message : String(err);
      appLogger.error(
        { err: msg, studentId: event.studentId, date: event.date },
        '[AttendanceEventListener] Failed to dispatch absent notification SMS',
      );
    }
  }
}

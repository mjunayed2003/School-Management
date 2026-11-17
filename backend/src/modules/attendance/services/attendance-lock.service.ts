import { BadRequestException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AttendanceCalendarService } from './attendance-calendar.service.js';

@Injectable()
export class AttendanceLockService {
  constructor(
    @Inject(AttendanceCalendarService)
    private readonly calendarService: AttendanceCalendarService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Evaluates if an attendance date is past the tenant's edit lock window.
   */
  async isDateLocked(tenantId: string, date: Date | string): Promise<boolean> {
    const settings = await this.calendarService.getOrCreateSettings(tenantId);
    const lockWindowMs = settings.editLockWindowMinutes * 60 * 1000;
    const targetTime = typeof date === 'string' ? new Date(date).getTime() : date.getTime();
    const now = Date.now();

    return now - targetTime > lockWindowMs;
  }

  /**
   * Asserts whether a principal is authorized to modify a locked record.
   * Throws ForbiddenException or BadRequestException if rules are breached.
   */
  async assertCanModifyRecord(
    tenantId: string,
    recordDate: Date | string,
    isExplicitlyLocked: boolean,
    overrideReason?: string | null,
    principal?: AuthenticatedPrincipal,
  ): Promise<void> {
    const isPastWindow = await this.isDateLocked(tenantId, recordDate);
    const isLocked = isExplicitlyLocked || isPastWindow;

    if (!isLocked) {
      return; // Open for regular modification
    }

    if (!principal) {
      throw new ForbiddenException(
        'Unauthenticated modification of locked attendance records is prohibited',
      );
    }

    // Check if user has override authority
    const role = (principal.role ?? '').toUpperCase();
    const isPrivileged =
      role === 'SUPER_ADMIN' || role === 'OWNER' || role === 'ADMIN' || role === 'PRINCIPAL';

    let hasOverridePermission = isPrivileged;

    if (!hasOverridePermission) {
      hasOverridePermission = await this.tenantDb.run(tenantId, async (tx) => {
        const count = await tx.userRole.count({
          where: {
            tenantId,
            userId: principal.userId,
            role: {
              rolePermissions: {
                some: {
                  permission: { code: 'attendance.override' },
                },
              },
            },
          },
        });
        return count > 0;
      });
    }

    if (!hasOverridePermission) {
      throw new ForbiddenException(
        'Attendance record is locked for editing. Explicit permission attendance.override is required',
      );
    }

    // A valid override reason is mandatory
    if (!overrideReason || overrideReason.trim().length < 3) {
      throw new BadRequestException(
        'A valid override reason (minimum 3 characters) is required when modifying locked attendance records',
      );
    }
  }
}

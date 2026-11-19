import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import crypto from 'node:crypto';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CalendarEventDetail, FeedTokenDetail } from '../events-calendar.types.js';

@Injectable()
export class IcalFeedService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Generates or rotates an unguessable 64-character iCal feed token for the calling user.
   * Encodes tenant ID prefix (32 hex chars) + random entropy (32 hex chars) = 64 chars.
   */
  async generateFeedToken(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<FeedTokenDetail> {
    const cleanTenant = tenantId.replace(/-/g, '').toLowerCase();
    const entropy = crypto.randomBytes(16).toString('hex');
    const rawToken = `${cleanTenant}${entropy}`;

    return this.tenantDb.run(tenantId, async (tx) => {
      // Deactivate any existing active token for this user
      await tx.eventCalendarFeedToken.updateMany({
        where: { tenantId, userId: principal.userId, isActive: true },
        data: { isActive: false, revokedAt: new Date() },
      });

      const tokenRecord = await tx.eventCalendarFeedToken.create({
        data: {
          tenantId,
          userId: principal.userId,
          token: rawToken,
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'EventCalendarFeedToken',
        entityId: tokenRecord.id,
        action: 'CREATE',
        newValues: { userId: tokenRecord.userId },
      });

      return {
        token: tokenRecord.token,
        feedUrl: `/api/v1/events/ical/${tokenRecord.token}`,
        isActive: tokenRecord.isActive,
        lastAccessedAt: null,
        createdAt: tokenRecord.createdAt.toISOString(),
      };
    });
  }

  /**
   * Revokes an existing iCal feed token.
   */
  async revokeFeedToken(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean; revokedCount: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const res = await tx.eventCalendarFeedToken.updateMany({
        where: { tenantId, userId: principal.userId, isActive: true },
        data: { isActive: false, revokedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'EventCalendarFeedToken',
        entityId: principal.userId,
        action: 'UPDATE',
        newValues: { revokedAt: new Date().toISOString(), count: res.count },
      });

      return { success: true, revokedCount: res.count };
    });
  }

  /**
   * Validates token and returns the owner's userId and tenantId.
   */
  async validateTokenAndTouch(
    token: string,
    tenantIdHint?: string,
  ): Promise<{ tenantId: string; userId: string }> {
    if (!token || token.length !== 64) {
      throw new ForbiddenException('Invalid calendar feed token');
    }

    let targetTenantId: string;

    if (tenantIdHint) {
      targetTenantId = tenantIdHint;
    } else {
      // Decode 32-char hex prefix into standard UUID format
      const hexTenant = token.slice(0, 32);
      targetTenantId = `${hexTenant.slice(0, 8)}-${hexTenant.slice(8, 12)}-${hexTenant.slice(12, 16)}-${hexTenant.slice(16, 20)}-${hexTenant.slice(20, 32)}`;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        targetTenantId,
      );
      if (!isUuid) {
        throw new ForbiddenException('Invalid calendar feed token');
      }
    }

    // Query within tenant transaction so RLS matches
    const tokenRecord = await this.tenantDb.run(targetTenantId, async (tx) => {
      return tx.eventCalendarFeedToken.findUnique({
        where: { token },
      });
    });

    if (!tokenRecord || !tokenRecord.isActive || tokenRecord.revokedAt) {
      throw new ForbiddenException('Calendar feed token is invalid, expired, or has been revoked');
    }

    // Touch last accessed
    await this.tenantDb.run(tokenRecord.tenantId, async (tx) => {
      await tx.eventCalendarFeedToken.update({
        where: { tenantId_id: { tenantId: tokenRecord.tenantId, id: tokenRecord.id } },
        data: { lastAccessedAt: new Date() },
      });
    });

    return {
      tenantId: tokenRecord.tenantId,
      userId: tokenRecord.userId,
    };
  }

  /**
   * Serializes an array of calendar events into RFC 5545 iCalendar (.ics) format.
   */
  generateIcalString(events: CalendarEventDetail[]): string {
    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Smart Campus//Events Calendar//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Smart Campus Academic Calendar',
      'X-WR-TIMEZONE:Asia/Dhaka',
    ];

    const nowUtc = this.formatDateToIcsUtc(new Date());

    for (const evt of events) {
      const start = new Date(evt.startDate);
      const end = new Date(evt.endDate);

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${evt.id}@smartcampus.edu`);
      lines.push(`DTSTAMP:${nowUtc}`);

      if (evt.isAllDay) {
        lines.push(`DTSTART;VALUE=DATE:${this.formatDateToIcsDateOnly(start)}`);
        // For all day events RFC 5545 specifies DTEND is exclusive
        lines.push(`DTEND;VALUE=DATE:${this.formatDateToIcsDateOnly(end)}`);
      } else {
        lines.push(`DTSTART:${this.formatDateToIcsUtc(start)}`);
        lines.push(`DTEND:${this.formatDateToIcsUtc(end)}`);
      }

      lines.push(`SUMMARY:${this.escapeIcsText(evt.title)}`);

      if (evt.description) {
        lines.push(`DESCRIPTION:${this.escapeIcsText(evt.description)}`);
      }
      if (evt.location) {
        lines.push(`LOCATION:${this.escapeIcsText(evt.location)}`);
      }

      lines.push(`CATEGORIES:${evt.eventType}`);
      lines.push('STATUS:CONFIRMED');
      lines.push('END:VEVENT');
    }

    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  private escapeIcsText(str: string): string {
    if (!str) return '';
    return str
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  private formatDateToIcsUtc(date: Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0');
    return (
      date.getUTCFullYear().toString() +
      pad(date.getUTCMonth() + 1) +
      pad(date.getUTCDate()) +
      'T' +
      pad(date.getUTCHours()) +
      pad(date.getUTCMinutes()) +
      pad(date.getUTCSeconds()) +
      'Z'
    );
  }

  private formatDateToIcsDateOnly(date: Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0');
    return date.getUTCFullYear().toString() + pad(date.getUTCMonth() + 1) + pad(date.getUTCDate());
  }
}

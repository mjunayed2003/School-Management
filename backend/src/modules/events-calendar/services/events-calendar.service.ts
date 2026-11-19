import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { CalendarEvent, EventRsvp, Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { I18nService } from '../../../core/i18n/i18n.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type {
  CreateEventDto,
  QueryEventsDto,
  RespondEventRsvpDto,
  UpdateEventDto,
} from '../dto/events.dto.js';
import type {
  CalendarEventDetail,
  CalendarEventType,
  EventAudienceType,
  EventRsvpDetail,
  EventRsvpStatus,
  HijriDateRepresentation,
} from '../events-calendar.types.js';

const MANAGER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'STAFF',
]);

@Injectable()
export class EventsCalendarService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(I18nService)
    private readonly i18nService: I18nService,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsService?: StudentsPublicService,
    @Optional()
    @Inject('GuardiansPublicService')
    private readonly guardiansService?: GuardiansPublicService,
  ) {}

  /**
   * Creates a new calendar event.
   */
  async createEvent(
    tenantId: string,
    dto: CreateEventDto,
    principal: AuthenticatedPrincipal,
  ): Promise<CalendarEventDetail> {
    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);

    if (start > end) {
      throw new BadRequestException('Event start date cannot be after end date');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      let linkedHolidayId: string | null = null;

      // Optional synchronization with AttendanceHoliday table
      if (dto.eventType === 'HOLIDAY' && dto.syncWithAttendanceHoliday) {
        const holiday = await tx.attendanceHoliday.create({
          data: {
            tenantId,
            name: dto.title.trim().slice(0, 150),
            startDate: start,
            endDate: end,
            description: dto.description ? dto.description.slice(0, 255) : null,
          },
        });
        linkedHolidayId = holiday.id;
      }

      const event = await tx.calendarEvent.create({
        data: {
          tenantId,
          title: dto.title.trim(),
          description: dto.description || null,
          location: dto.location || null,
          startDate: start,
          endDate: end,
          isAllDay: dto.isAllDay ?? false,
          eventType: dto.eventType,
          audienceType: dto.audienceType,
          targetRoles: dto.targetRoles || [],
          targetLevelIds: dto.targetLevelIds || [],
          targetSectionIds: dto.targetSectionIds || [],
          targetUserIds: dto.targetUserIds || [],
          isRsvpRequired: dto.isRsvpRequired ?? false,
          maxAttendees: dto.maxAttendees || null,
          linkedHolidayId,
          createdById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'CalendarEvent',
        entityId: event.id,
        action: 'CREATE',
        newValues: {
          title: event.title,
          eventType: event.eventType,
          startDate: event.startDate,
        },
      });

      return this.mapEventDetail(event);
    });
  }

  /**
   * Updates an existing calendar event.
   */
  async updateEvent(
    tenantId: string,
    eventId: string,
    dto: UpdateEventDto,
    principal: AuthenticatedPrincipal,
  ): Promise<CalendarEventDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.calendarEvent.findUnique({
        where: { tenantId_id: { tenantId, id: eventId } },
      });

      if (!existing || existing.deletedAt) {
        throw new NotFoundException('Event not found');
      }

      const start = dto.startDate ? new Date(dto.startDate) : existing.startDate;
      const end = dto.endDate ? new Date(dto.endDate) : existing.endDate;

      if (start > end) {
        throw new BadRequestException('Event start date cannot be after end date');
      }

      const updated = await tx.calendarEvent.update({
        where: { tenantId_id: { tenantId, id: eventId } },
        data: {
          title: dto.title !== undefined ? dto.title.trim() : existing.title,
          description: dto.description !== undefined ? dto.description : existing.description,
          location: dto.location !== undefined ? dto.location : existing.location,
          startDate: start,
          endDate: end,
          isAllDay: dto.isAllDay !== undefined ? dto.isAllDay : existing.isAllDay,
          eventType: dto.eventType !== undefined ? dto.eventType : existing.eventType,
          audienceType: dto.audienceType !== undefined ? dto.audienceType : existing.audienceType,
          targetRoles: dto.targetRoles !== undefined ? dto.targetRoles : existing.targetRoles,
          targetLevelIds:
            dto.targetLevelIds !== undefined ? dto.targetLevelIds : existing.targetLevelIds,
          targetSectionIds:
            dto.targetSectionIds !== undefined ? dto.targetSectionIds : existing.targetSectionIds,
          targetUserIds:
            dto.targetUserIds !== undefined ? dto.targetUserIds : existing.targetUserIds,
          isRsvpRequired:
            dto.isRsvpRequired !== undefined ? dto.isRsvpRequired : existing.isRsvpRequired,
          maxAttendees: dto.maxAttendees !== undefined ? dto.maxAttendees : existing.maxAttendees,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'CalendarEvent',
        entityId: updated.id,
        action: 'UPDATE',
        newValues: { title: updated.title, startDate: updated.startDate },
      });

      return this.mapEventDetail(updated);
    });
  }

  /**
   * Soft-deletes a calendar event.
   */
  async deleteEvent(
    tenantId: string,
    eventId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.calendarEvent.findUnique({
        where: { tenantId_id: { tenantId, id: eventId } },
      });

      if (!existing || existing.deletedAt) {
        throw new NotFoundException('Event not found');
      }

      await tx.calendarEvent.update({
        where: { tenantId_id: { tenantId, id: eventId } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'CalendarEvent',
        entityId: eventId,
        action: 'DELETE',
        newValues: { deletedAt: new Date() },
      });

      return { success: true };
    });
  }

  /**
   * Retrieves an event by ID enforcing audience scoping.
   */
  async getEventById(
    tenantId: string,
    eventId: string,
    principal: AuthenticatedPrincipal,
    includeHijri = false,
  ): Promise<CalendarEventDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const event = await tx.calendarEvent.findUnique({
        where: { tenantId_id: { tenantId, id: eventId } },
        include: { rsvps: true },
      });

      if (!event || event.deletedAt) {
        throw new NotFoundException('Event not found');
      }

      const role = (principal.role ?? '').toUpperCase();
      const isManager = MANAGER_ROLES.has(role);

      if (!isManager) {
        const allowed = await this.isUserInEventAudience(tenantId, event, principal);
        if (!allowed) {
          throw new ForbiddenException(
            'Access denied: You are not in the targeted audience for this event',
          );
        }
      }

      const userRsvp = event.rsvps.find((r: EventRsvp) => r.userId === principal.userId);
      const attendingCount = event.rsvps.filter((r: EventRsvp) => r.status === 'ATTENDING').length;

      const detail = this.mapEventDetail(event, {
        userRsvp: userRsvp ? (userRsvp.status as EventRsvpStatus) : null,
        attendingCount,
      });

      if (includeHijri) {
        detail.hijriDate = this.getHijriRepresentation(event.startDate);
      }

      return detail;
    });
  }

  /**
   * Lists calendar events in date range respecting audience scope.
   */
  async listEvents(
    tenantId: string,
    query: QueryEventsDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: CalendarEventDetail[]; total: number }> {
    const role = (principal.role ?? '').toUpperCase();
    const isManager = MANAGER_ROLES.has(role);

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.CalendarEventWhereInput = { tenantId, deletedAt: null };

      if (query.startDate) {
        where.endDate = { gte: new Date(query.startDate) };
      }
      if (query.endDate) {
        where.startDate = { lte: new Date(query.endDate) };
      }
      if (query.eventType) {
        where.eventType = query.eventType;
      }

      const events = await tx.calendarEvent.findMany({
        where,
        orderBy: { startDate: 'asc' },
        include: { rsvps: true },
      });

      const allowedEvents: CalendarEventDetail[] = [];

      for (const event of events) {
        if (isManager) {
          const userRsvp = event.rsvps.find((r: EventRsvp) => r.userId === principal.userId);
          const attendingCount = event.rsvps.filter(
            (r: EventRsvp) => r.status === 'ATTENDING',
          ).length;
          const d = this.mapEventDetail(event, {
            userRsvp: userRsvp ? (userRsvp.status as EventRsvpStatus) : null,
            attendingCount,
          });
          if (query.includeHijri) {
            d.hijriDate = this.getHijriRepresentation(event.startDate);
          }
          allowedEvents.push(d);
        } else {
          const isAllowed = await this.isUserInEventAudience(tenantId, event, principal);
          if (isAllowed) {
            const userRsvp = event.rsvps.find((r: EventRsvp) => r.userId === principal.userId);
            const attendingCount = event.rsvps.filter(
              (r: EventRsvp) => r.status === 'ATTENDING',
            ).length;
            const d = this.mapEventDetail(event, {
              userRsvp: userRsvp ? (userRsvp.status as EventRsvpStatus) : null,
              attendingCount,
            });
            if (query.includeHijri) {
              d.hijriDate = this.getHijriRepresentation(event.startDate);
            }
            allowedEvents.push(d);
          }
        }
      }

      const page = query.page && query.page > 0 ? query.page : 1;
      const limit = Math.min(query.limit && query.limit > 0 ? query.limit : 100, 200);
      const skip = (page - 1) * limit;

      return {
        data: allowedEvents.slice(skip, skip + limit),
        total: allowedEvents.length,
      };
    });
  }

  /**
   * Responds to an event RSVP.
   */
  async respondRsvp(
    tenantId: string,
    eventId: string,
    dto: RespondEventRsvpDto,
    principal: AuthenticatedPrincipal,
  ): Promise<EventRsvpDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const event = await tx.calendarEvent.findUnique({
        where: { tenantId_id: { tenantId, id: eventId } },
      });

      if (!event || event.deletedAt) {
        throw new NotFoundException('Event not found');
      }

      if (!event.isRsvpRequired) {
        throw new BadRequestException('RSVP is not required for this event');
      }

      const role = (principal.role ?? '').toUpperCase();
      if (!MANAGER_ROLES.has(role)) {
        const allowed = await this.isUserInEventAudience(tenantId, event, principal);
        if (!allowed) {
          throw new ForbiddenException('Access denied: You are not invited to RSVP for this event');
        }
      }

      // Check capacity ceiling
      if (dto.status === 'ATTENDING' && event.maxAttendees) {
        const currentAttending = await tx.eventRsvp.count({
          where: { tenantId, eventId, status: 'ATTENDING' },
        });

        const existingUserRsvp = await tx.eventRsvp.findUnique({
          where: {
            tenantId_eventId_userId: {
              tenantId,
              eventId,
              userId: principal.userId,
            },
          },
        });

        if (currentAttending >= event.maxAttendees && existingUserRsvp?.status !== 'ATTENDING') {
          throw new BadRequestException(
            `RSVP capacity reached: Maximum of ${event.maxAttendees} attendees reached`,
          );
        }
      }

      const rsvp = await tx.eventRsvp.upsert({
        where: {
          tenantId_eventId_userId: {
            tenantId,
            eventId,
            userId: principal.userId,
          },
        },
        create: {
          tenantId,
          eventId,
          userId: principal.userId,
          status: dto.status,
          responseNotes: dto.responseNotes || null,
        },
        update: {
          status: dto.status,
          responseNotes: dto.responseNotes || null,
          respondedAt: new Date(),
        },
      });

      return {
        id: rsvp.id,
        eventId: rsvp.eventId,
        userId: rsvp.userId,
        status: rsvp.status as EventRsvpStatus,
        responseNotes: rsvp.responseNotes,
        respondedAt: rsvp.respondedAt.toISOString(),
      };
    });
  }

  /**
   * Fetches events for a specific user to populate their iCal feed.
   */
  async getEventsForUserIcal(tenantId: string, userId: string): Promise<CalendarEventDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const user = await tx.user.findUnique({
        where: { tenantId_id: { tenantId, id: userId } },
        include: { userRoles: { include: { role: true } } },
      });

      const role = user?.userRoles[0]?.role?.name || 'STUDENT';
      const principal: AuthenticatedPrincipal = {
        userId,
        tenantId,
        role,
      };

      const now = new Date();
      // Fetch events from 3 months in past up to 12 months in future
      const threeMonthsAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      const oneYearFuture = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

      const events = await tx.calendarEvent.findMany({
        where: {
          tenantId,
          deletedAt: null,
          endDate: { gte: threeMonthsAgo },
          startDate: { lte: oneYearFuture },
        },
        orderBy: { startDate: 'asc' },
      });

      const allowedEvents: CalendarEventDetail[] = [];
      for (const event of events) {
        if (MANAGER_ROLES.has(role.toUpperCase())) {
          allowedEvents.push(this.mapEventDetail(event));
        } else {
          const allowed = await this.isUserInEventAudience(tenantId, event, principal);
          if (allowed) {
            allowedEvents.push(this.mapEventDetail(event));
          }
        }
      }

      return allowedEvents;
    });
  }

  private async isUserInEventAudience(
    tenantId: string,
    event: {
      audienceType: string;
      targetRoles: string[];
      targetLevelIds: string[];
      targetSectionIds: string[];
      targetUserIds: string[];
    },
    principal: AuthenticatedPrincipal,
  ): Promise<boolean> {
    const role = (principal.role ?? '').toUpperCase();
    const userId = principal.userId;

    switch (event.audienceType) {
      case 'ALL':
        return true;

      case 'ROLE': {
        const allowedRoles = (event.targetRoles || []).map((r) => r.toUpperCase());
        return allowedRoles.includes(role);
      }

      case 'INDIVIDUAL': {
        return (event.targetUserIds || []).includes(userId);
      }

      case 'LEVEL': {
        if (role === 'STUDENT' && this.studentsService) {
          const student = await this.studentsService.getStudentByUserId(tenantId, userId);
          return (
            !!student?.currentLevelId &&
            (event.targetLevelIds || []).includes(student.currentLevelId)
          );
        }
        if (role === 'GUARDIAN' && this.guardiansService && this.studentsService) {
          const studentIds = await this.guardiansService.getLinkedStudentIdsForGuardian(
            tenantId,
            userId,
          );
          for (const sId of studentIds) {
            const student = await this.studentsService.getStudentById(tenantId, sId);
            if (
              student?.currentLevelId &&
              (event.targetLevelIds || []).includes(student.currentLevelId)
            ) {
              return true;
            }
          }
          return false;
        }
        return MANAGER_ROLES.has(role);
      }

      case 'SECTION': {
        if (role === 'STUDENT' && this.studentsService) {
          const student = await this.studentsService.getStudentByUserId(tenantId, userId);
          return (
            !!student?.currentSectionId &&
            (event.targetSectionIds || []).includes(student.currentSectionId)
          );
        }
        if (role === 'GUARDIAN' && this.guardiansService && this.studentsService) {
          const studentIds = await this.guardiansService.getLinkedStudentIdsForGuardian(
            tenantId,
            userId,
          );
          for (const sId of studentIds) {
            const student = await this.studentsService.getStudentById(tenantId, sId);
            if (
              student?.currentSectionId &&
              (event.targetSectionIds || []).includes(student.currentSectionId)
            ) {
              return true;
            }
          }
          return false;
        }
        return MANAGER_ROLES.has(role);
      }

      default:
        return false;
    }
  }

  private getHijriRepresentation(dateInput: Date): HijriDateRepresentation {
    const hijri = this.i18nService.gregorianToHijri(dateInput);
    return {
      day: hijri.day,
      month: hijri.month,
      year: hijri.year,
      monthNameBn: hijri.monthNameBn,
      monthNameAr: hijri.monthNameAr,
      monthNameEn: hijri.monthNameEn,
      formattedBn: hijri.formattedBn,
      formattedAr: hijri.formattedAr,
    };
  }

  private mapEventDetail(
    event: CalendarEvent,
    options?: { userRsvp?: EventRsvpStatus | null; attendingCount?: number },
  ): CalendarEventDetail {
    return {
      id: event.id,
      tenantId: event.tenantId,
      title: event.title,
      description: event.description,
      location: event.location,
      startDate: event.startDate.toISOString(),
      endDate: event.endDate.toISOString(),
      isAllDay: event.isAllDay,
      eventType: event.eventType as CalendarEventType,
      audienceType: event.audienceType as EventAudienceType,
      targetRoles: event.targetRoles || [],
      targetLevelIds: event.targetLevelIds || [],
      targetSectionIds: event.targetSectionIds || [],
      targetUserIds: event.targetUserIds || [],
      isRsvpRequired: event.isRsvpRequired,
      maxAttendees: event.maxAttendees,
      linkedHolidayId: event.linkedHolidayId,
      userRsvp: options?.userRsvp || null,
      attendingCount: options?.attendingCount || 0,
      createdById: event.createdById,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
    };
  }
}

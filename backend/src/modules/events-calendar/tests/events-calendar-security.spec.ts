import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { I18nService } from '../../../core/i18n/i18n.service.js';
import { EventsCalendarService } from '../services/events-calendar.service.js';
import { IcalFeedService } from '../services/ical-feed.service.js';

describe('Events Calendar Security Suite: Audience Targeting, RSVP Capacity, iCal Feed & Multi-Tenancy', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';

  const PRINCIPAL_USER = 'uuuu1111-1111-1111-1111-111111111111';
  const TEACHER_USER = 'uuuu2222-2222-2222-2222-222222222222';
  const STUDENT_USER_1 = 'uuuu3333-3333-3333-3333-333333333333';
  const STUDENT_USER_2 = 'uuuu4444-4444-4444-4444-444444444444';
  const GUARDIAN_USER = 'uuuu5555-5555-5555-5555-555555555555';

  const PRINCIPAL_ACTOR: AuthenticatedPrincipal = {
    userId: PRINCIPAL_USER,
    tenantId: TENANT_A,
    role: 'PRINCIPAL',
  };

  const TEACHER_ACTOR: AuthenticatedPrincipal = {
    userId: TEACHER_USER,
    tenantId: TENANT_A,
    role: 'TEACHER',
  };

  const STUDENT_1_ACTOR: AuthenticatedPrincipal = {
    userId: STUDENT_USER_1,
    tenantId: TENANT_A,
    role: 'STUDENT',
  };

  const STUDENT_2_ACTOR: AuthenticatedPrincipal = {
    userId: STUDENT_USER_2,
    tenantId: TENANT_A,
    role: 'STUDENT',
  };

  const GUARDIAN_ACTOR: AuthenticatedPrincipal = {
    userId: GUARDIAN_USER,
    tenantId: TENANT_A,
    role: 'GUARDIAN',
  };

  let i18nService: I18nService;
  let mockTenantDb: any;
  let mockAuditService: any;
  let mockStudentsService: any;
  let mockGuardiansService: any;

  let eventsService: EventsCalendarService;
  let icalFeedService: IcalFeedService;

  let eventsDb: any[] = [];
  let rsvpsDb: any[] = [];
  let tokensDb: any[] = [];
  let holidaysDb: any[] = [];

  beforeEach(() => {
    eventsDb = [];
    rsvpsDb = [];
    tokensDb = [];
    holidaysDb = [];

    i18nService = new I18nService();

    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    mockStudentsService = {
      getStudentByUserId: vi.fn().mockImplementation((tenantId: string, userId: string) => {
        if (userId === STUDENT_USER_1) {
          return Promise.resolve({
            id: 'student-record-1',
            tenantId,
            studentCode: 'S1',
            nameEn: 'Student One',
            nameBn: 'ছাত্র এক',
            gender: 'MALE',
            dateOfBirth: '2015-01-01',
            status: 'ACTIVE',
            currentLevelId: 'level-primary',
            currentSectionId: 'section-5a',
          });
        }
        if (userId === STUDENT_USER_2) {
          return Promise.resolve({
            id: 'student-record-2',
            tenantId,
            studentCode: 'S2',
            nameEn: 'Student Two',
            nameBn: 'ছাত্র দুই',
            gender: 'MALE',
            dateOfBirth: '2012-01-01',
            status: 'ACTIVE',
            currentLevelId: 'level-secondary',
            currentSectionId: 'section-9b',
          });
        }
        return Promise.resolve(null);
      }),
      getStudentById: vi.fn().mockImplementation((tenantId: string, studentId: string) => {
        if (studentId === 'student-record-1') {
          return Promise.resolve({
            id: 'student-record-1',
            tenantId,
            studentCode: 'S1',
            nameEn: 'Student One',
            nameBn: 'ছাত্র এক',
            gender: 'MALE',
            dateOfBirth: '2015-01-01',
            status: 'ACTIVE',
            currentLevelId: 'level-primary',
            currentSectionId: 'section-5a',
          });
        }
        return Promise.resolve(null);
      }),
    };

    mockGuardiansService = {
      getLinkedStudentIdsForGuardian: vi
        .fn()
        .mockImplementation((tenantId: string, guardianId: string) => {
          if (guardianId === GUARDIAN_USER) {
            return Promise.resolve(['student-record-1']);
          }
          return Promise.resolve([]);
        }),
    };

    const tx = {
      attendanceHoliday: {
        create: vi.fn().mockImplementation(({ data }) => {
          const row = { id: `holiday-${holidaysDb.length + 1}`, ...data, createdAt: new Date() };
          holidaysDb.push(row);
          return row;
        }),
      },
      calendarEvent: {
        create: vi.fn().mockImplementation(({ data }) => {
          const row = {
            id: `event-${eventsDb.length + 1}`,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
            deletedAt: null,
            rsvps: [],
          };
          eventsDb.push(row);
          return row;
        }),
        update: vi.fn().mockImplementation(({ where, data }) => {
          const idx = eventsDb.findIndex(
            (e) => e.tenantId === where.tenantId_id.tenantId && e.id === where.tenantId_id.id,
          );
          if (idx === -1) throw new Error('Not found');
          eventsDb[idx] = { ...eventsDb[idx], ...data, updatedAt: new Date() };
          return eventsDb[idx];
        }),
        findUnique: vi.fn().mockImplementation(({ where }) => {
          const found = eventsDb.find(
            (e) => e.tenantId === where.tenantId_id.tenantId && e.id === where.tenantId_id.id,
          );
          if (!found) return null;
          const rsvps = rsvpsDb.filter(
            (r) => r.tenantId === found.tenantId && r.eventId === found.id,
          );
          return { ...found, rsvps };
        }),
        findMany: vi.fn().mockImplementation(({ where }) => {
          return eventsDb
            .filter((e) => {
              if (e.deletedAt !== null) return false;
              if (where.tenantId && e.tenantId !== where.tenantId) return false;
              if (where.eventType && e.eventType !== where.eventType) return false;
              return true;
            })
            .map((e) => {
              const rsvps = rsvpsDb.filter((r) => r.tenantId === e.tenantId && r.eventId === e.id);
              return { ...e, rsvps };
            });
        }),
      },
      eventRsvp: {
        findUnique: vi.fn().mockImplementation(({ where }) => {
          const key = where.tenantId_eventId_userId;
          return (
            rsvpsDb.find(
              (r) =>
                r.tenantId === key.tenantId && r.eventId === key.eventId && r.userId === key.userId,
            ) || null
          );
        }),
        count: vi.fn().mockImplementation(({ where }) => {
          return rsvpsDb.filter(
            (r) =>
              r.tenantId === where.tenantId &&
              r.eventId === where.eventId &&
              (!where.status || r.status === where.status),
          ).length;
        }),
        upsert: vi.fn().mockImplementation(({ create, update }) => {
          const existing = rsvpsDb.find(
            (r) =>
              r.tenantId === create.tenantId &&
              r.eventId === create.eventId &&
              r.userId === create.userId,
          );
          if (existing) {
            existing.status = update.status;
            existing.responseNotes = update.responseNotes;
            existing.respondedAt = new Date();
            return existing;
          }
          const row = {
            id: `rsvp-${rsvpsDb.length + 1}`,
            ...create,
            respondedAt: new Date(),
          };
          rsvpsDb.push(row);
          return row;
        }),
      },
      eventCalendarFeedToken: {
        create: vi.fn().mockImplementation(({ data }) => {
          const row = {
            id: `token-${tokensDb.length + 1}`,
            ...data,
            lastAccessedAt: null,
            revokedAt: null,
            createdAt: new Date(),
          };
          tokensDb.push(row);
          return row;
        }),
        update: vi.fn().mockImplementation(({ where, data }) => {
          const idx = tokensDb.findIndex(
            (t) => t.tenantId === where.tenantId_id.tenantId && t.id === where.tenantId_id.id,
          );
          if (idx !== -1) {
            tokensDb[idx] = { ...tokensDb[idx], ...data };
            return tokensDb[idx];
          }
          return null;
        }),
        updateMany: vi.fn().mockImplementation(({ where, data }) => {
          let count = 0;
          for (let i = 0; i < tokensDb.length; i++) {
            if (
              tokensDb[i].tenantId === where.tenantId &&
              tokensDb[i].userId === where.userId &&
              tokensDb[i].isActive === where.isActive
            ) {
              tokensDb[i] = { ...tokensDb[i], ...data };
              count++;
            }
          }
          return { count };
        }),
        findUnique: vi.fn().mockImplementation(({ where }) => {
          return tokensDb.find((t) => t.token === where.token) || null;
        }),
      },
      user: {
        findUnique: vi.fn().mockImplementation(({ where }) => {
          return {
            id: where.tenantId_id.id,
            tenantId: where.tenantId_id.tenantId,
            userRoles: [{ role: { name: 'STUDENT' } }],
          };
        }),
      },
    };

    mockTenantDb = {
      run: vi.fn().mockImplementation((tenantId: string, fn: (tx: any) => Promise<any>) => fn(tx)),
      tx,
    };

    eventsService = new EventsCalendarService(
      mockTenantDb,
      mockAuditService,
      i18nService,
      mockStudentsService,
      mockGuardiansService,
    );

    icalFeedService = new IcalFeedService(mockTenantDb, mockAuditService);
  });

  describe('1. Audience Targeting & Scope Enforcement', () => {
    it('allows targeted roles (e.g. TEACHER) and blocks out-of-scope roles (e.g. STUDENT)', async () => {
      const start = new Date(Date.now() + 3600000);
      const end = new Date(Date.now() + 7200000);

      const event = await eventsService.createEvent(
        TENANT_A,
        {
          title: 'Teachers Evaluation Meeting',
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          eventType: 'MEETING',
          audienceType: 'ROLE',
          targetRoles: ['TEACHER'],
        },
        PRINCIPAL_ACTOR,
      );

      // Teacher can access
      const teacherView = await eventsService.getEventById(TENANT_A, event.id, TEACHER_ACTOR);
      expect(teacherView.id).toBe(event.id);

      // Student is blocked with ForbiddenException
      await expect(eventsService.getEventById(TENANT_A, event.id, STUDENT_1_ACTOR)).rejects.toThrow(
        ForbiddenException,
      );

      // In list, student does not see the event
      const list = await eventsService.listEvents(TENANT_A, {}, STUDENT_1_ACTOR);
      expect(list.data.find((e) => e.id === event.id)).toBeUndefined();
    });

    it('enforces LEVEL audience filtering for students and their guardians', async () => {
      const start = new Date(Date.now() + 3600000);
      const end = new Date(Date.now() + 7200000);

      const event = await eventsService.createEvent(
        TENANT_A,
        {
          title: 'Primary Section Science Fair',
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          eventType: 'ACTIVITY',
          audienceType: 'LEVEL',
          targetLevelIds: ['level-primary'],
        },
        PRINCIPAL_ACTOR,
      );

      // Student 1 (level-primary) can view
      const s1 = await eventsService.getEventById(TENANT_A, event.id, STUDENT_1_ACTOR);
      expect(s1.id).toBe(event.id);

      // Guardian with child in level-primary can view
      const g = await eventsService.getEventById(TENANT_A, event.id, GUARDIAN_ACTOR);
      expect(g.id).toBe(event.id);

      // Student 2 (level-secondary) is blocked
      await expect(eventsService.getEventById(TENANT_A, event.id, STUDENT_2_ACTOR)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('allows managers to bypass audience restrictions', async () => {
      const start = new Date(Date.now() + 3600000);
      const end = new Date(Date.now() + 7200000);

      const event = await eventsService.createEvent(
        TENANT_A,
        {
          title: 'Special Student Counseling Session',
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          eventType: 'MEETING',
          audienceType: 'INDIVIDUAL',
          targetUserIds: [STUDENT_USER_1],
        },
        TEACHER_ACTOR,
      );

      const principalView = await eventsService.getEventById(TENANT_A, event.id, PRINCIPAL_ACTOR);
      expect(principalView.id).toBe(event.id);
    });
  });

  describe('2. RSVP Workflow & Capacity Ceiling Enforcement', () => {
    it('enforces RSVP required check and attendee capacity ceiling', async () => {
      const start = new Date(Date.now() + 3600000);
      const end = new Date(Date.now() + 7200000);

      const event = await eventsService.createEvent(
        TENANT_A,
        {
          title: 'Exclusive Robotics Workshop',
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          eventType: 'ACTIVITY',
          audienceType: 'ALL',
          isRsvpRequired: true,
          maxAttendees: 1, // Only 1 attendee allowed!
        },
        PRINCIPAL_ACTOR,
      );

      // 1. Student 1 registers as ATTENDING -> succeeds
      const rsvp1 = await eventsService.respondRsvp(
        TENANT_A,
        event.id,
        { status: 'ATTENDING' },
        STUDENT_1_ACTOR,
      );
      expect(rsvp1.status).toBe('ATTENDING');

      // 2. Student 2 tries to attend -> Capacity reached (BadRequestException)
      await expect(
        eventsService.respondRsvp(TENANT_A, event.id, { status: 'ATTENDING' }, STUDENT_2_ACTOR),
      ).rejects.toThrow(BadRequestException);

      // 3. Student 2 can still respond DECLINED
      const rsvp2Declined = await eventsService.respondRsvp(
        TENANT_A,
        event.id,
        { status: 'DECLINED' },
        STUDENT_2_ACTOR,
      );
      expect(rsvp2Declined.status).toBe('DECLINED');
    });

    it('rejects RSVP submission on events that do not require RSVP', async () => {
      const start = new Date(Date.now() + 3600000);
      const end = new Date(Date.now() + 7200000);

      const event = await eventsService.createEvent(
        TENANT_A,
        {
          title: 'General Flag Hoisting',
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          eventType: 'ACTIVITY',
          audienceType: 'ALL',
          isRsvpRequired: false,
        },
        PRINCIPAL_ACTOR,
      );

      await expect(
        eventsService.respondRsvp(TENANT_A, event.id, { status: 'ATTENDING' }, STUDENT_1_ACTOR),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('3. iCal Feed Token Lifecycle & RFC 5545 Formatting', () => {
    it('generates unguessable 64-char feed token encoding tenant ID and touches access timestamp', async () => {
      const tokenDetail = await icalFeedService.generateFeedToken(TENANT_A, STUDENT_1_ACTOR);

      expect(tokenDetail.token.length).toBe(64);
      expect(tokenDetail.isActive).toBe(true);
      expect(tokenDetail.feedUrl).toContain(`/api/v1/events/ical/${tokenDetail.token}`);

      // Token validation decodes tenant ID correctly
      const validated = await icalFeedService.validateTokenAndTouch(tokenDetail.token);
      expect(validated.tenantId).toBe(TENANT_A);
      expect(validated.userId).toBe(STUDENT_USER_1);
    });

    it('generates valid RFC 5545 VCALENDAR representation with VEVENT elements', async () => {
      const start = new Date('2026-12-16T09:00:00.000Z');
      const end = new Date('2026-12-16T17:00:00.000Z');

      const event = await eventsService.createEvent(
        TENANT_A,
        {
          title: 'Victory Day Holiday',
          description: 'National Victory Day celebrations',
          location: 'Main Campus',
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          eventType: 'HOLIDAY',
          audienceType: 'ALL',
        },
        PRINCIPAL_ACTOR,
      );

      const icsString = icalFeedService.generateIcalString([event]);
      expect(icsString).toContain('BEGIN:VCALENDAR');
      expect(icsString).toContain('VERSION:2.0');
      expect(icsString).toContain('BEGIN:VEVENT');
      expect(icsString).toContain(`UID:${event.id}@smartcampus.edu`);
      expect(icsString).toContain('SUMMARY:Victory Day Holiday');
      expect(icsString).toContain('DESCRIPTION:National Victory Day celebrations');
      expect(icsString).toContain('LOCATION:Main Campus');
      expect(icsString).toContain('END:VEVENT');
      expect(icsString).toContain('END:VCALENDAR');
    });

    it('revokes feed token and blocks subsequent access', async () => {
      const tokenDetail = await icalFeedService.generateFeedToken(TENANT_A, STUDENT_1_ACTOR);

      // Active token succeeds
      const validated = await icalFeedService.validateTokenAndTouch(tokenDetail.token);
      expect(validated.userId).toBe(STUDENT_USER_1);

      // Revoke token
      const revokeRes = await icalFeedService.revokeFeedToken(TENANT_A, STUDENT_1_ACTOR);
      expect(revokeRes.success).toBe(true);
      expect(revokeRes.revokedCount).toBe(1);

      // Subsequent validation fails with ForbiddenException
      await expect(icalFeedService.validateTokenAndTouch(tokenDetail.token)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('4. Hijri Date Representation Display', () => {
    it('computes and embeds Hijri date representation when includeHijri is requested', async () => {
      const start = new Date('2026-03-20T10:00:00.000Z');
      const end = new Date('2026-03-20T12:00:00.000Z');

      const event = await eventsService.createEvent(
        TENANT_A,
        {
          title: 'Madrasa Dakhil Orientation',
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          eventType: 'ACADEMIC',
          audienceType: 'ALL',
        },
        PRINCIPAL_ACTOR,
      );

      const eventWithHijri = await eventsService.getEventById(
        TENANT_A,
        event.id,
        PRINCIPAL_ACTOR,
        true, // includeHijri
      );

      expect(eventWithHijri.hijriDate).toBeDefined();
      expect(eventWithHijri.hijriDate?.year).toBeGreaterThan(1400);
      expect(eventWithHijri.hijriDate?.monthNameBn).toBeDefined();
      expect(eventWithHijri.hijriDate?.monthNameEn).toBeDefined();
      expect(eventWithHijri.hijriDate?.formattedBn).toBeDefined();
      expect(eventWithHijri.hijriDate?.formattedEn).toBeDefined();
    });
  });

  describe('5. Strict Multi-Tenant Isolation', () => {
    it('prevents tenant B from reading or modifying events belonging to tenant A', async () => {
      const start = new Date(Date.now() + 3600000);
      const end = new Date(Date.now() + 7200000);

      const eventA = await eventsService.createEvent(
        TENANT_A,
        {
          title: 'Tenant A Private Gala',
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          eventType: 'ACTIVITY',
          audienceType: 'ALL',
        },
        PRINCIPAL_ACTOR,
      );

      const actorTenantB: AuthenticatedPrincipal = {
        userId: 'user-b',
        tenantId: TENANT_B,
        role: 'PRINCIPAL',
      };

      // Tenant B cannot fetch event of Tenant A
      await expect(eventsService.getEventById(TENANT_B, eventA.id, actorTenantB)).rejects.toThrow(
        NotFoundException,
      );

      // Tenant B cannot update event of Tenant A
      await expect(
        eventsService.updateEvent(
          TENANT_B,
          eventA.id,
          { title: 'Hacked by Tenant B' },
          actorTenantB,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });
});

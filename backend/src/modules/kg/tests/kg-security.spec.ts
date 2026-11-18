import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { KgDiaryService } from '../services/kg-diary.service.js';
import { KgMilestoneService } from '../services/kg-milestone.service.js';
import { KgMediaService } from '../services/kg-media.service.js';
import { KgPickupService } from '../services/kg-pickup.service.js';
import {
  stripExifAndGpsMetadata,
  generateSignedMediaUrl,
  verifySignedMediaUrl,
} from '../utils/kg-media-sanitizer.util.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { wrapSecret } from '../../../core/config/secret.js';

describe('KG Module Security & Safeguarding Test Suite', () => {
  const TENANT_A = '11111111-1111-4111-a111-111111111111';
  const TENANT_B = '22222222-2222-4222-b222-222222222222';
  const STUDENT_1 = 'student-1111-1111-1111-111111111111';
  const STUDENT_2 = 'student-2222-2222-2222-222222222222';
  const SECTION_KG_A = 'section-kga-1111-1111-111111111111';
  const SECTION_KG_B = 'section-kgb-2222-2222-222222222222';

  const TEACHER_USER = 'teacher-1111-1111-1111-111111111111';
  const GUARDIAN_USER = 'guardian-1111-1111-1111-111111111111';
  const OTHER_GUARDIAN_USER = 'guardian-9999-9999-9999-999999999999';
  const GATEKEEPER_USER = 'staff-1111-1111-1111-111111111111';

  const PRINCIPAL_TEACHER: AuthenticatedPrincipal = {
    userId: TEACHER_USER,
    tenantId: TENANT_A,
    role: 'TEACHER',
  };

  const PRINCIPAL_GUARDIAN: AuthenticatedPrincipal = {
    userId: GUARDIAN_USER,
    tenantId: TENANT_A,
    role: 'GUARDIAN',
  };

  const PRINCIPAL_OTHER_GUARDIAN: AuthenticatedPrincipal = {
    userId: OTHER_GUARDIAN_USER,
    tenantId: TENANT_A,
    role: 'GUARDIAN',
  };

  const PRINCIPAL_GATEKEEPER: AuthenticatedPrincipal = {
    userId: GATEKEEPER_USER,
    tenantId: TENANT_A,
    role: 'STAFF',
  };

  // In-memory mock storage
  let diaryEntries: any[] = [];
  let assessmentDomains: any[] = [];
  let assessmentSkills: any[] = [];
  let studentMilestones: any[] = [];
  let mediaConsents: any[] = [];
  let mediaAlbums: any[] = [];
  let mediaItems: any[] = [];
  let mediaTags: any[] = [];
  let mediaAccessLogs: any[] = [];
  let authorizedPickups: any[] = [];
  let pickupTokens: any[] = [];
  let pickupLogs: any[] = [];

  let mockTenantDb: any;
  let mockAuditService: any;
  let mockGuardiansService: any;
  let mockStudentsService: any;
  let mockAcademicStructureApi: any;
  let mockNotificationsService: any;
  let fieldEncryptionService: FieldEncryptionService;
  let mockConfigService: any;

  let diaryService: KgDiaryService;
  let milestoneService: KgMilestoneService;
  let mediaService: KgMediaService;
  let pickupService: KgPickupService;

  beforeEach(() => {
    diaryEntries = [];
    assessmentDomains = [];
    assessmentSkills = [];
    studentMilestones = [];
    mediaConsents = [];
    mediaAlbums = [];
    mediaItems = [];
    mediaTags = [];
    mediaAccessLogs = [];
    authorizedPickups = [];
    pickupTokens = [];
    pickupLogs = [];

    // Setup FieldEncryptionService
    const KEY_V1 = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const BLIND_KEY = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
    const configMap: Record<string, unknown> = {
      encryptionKey: wrapSecret(KEY_V1),
      encryptionKeys: wrapSecret({ v1: KEY_V1 }),
      encryptionCurrentVersion: 'v1',
      blindIndexKey: wrapSecret(BLIND_KEY),
      jwtAccessSecret: wrapSecret('unit-test-media-signing-secret-key-32chars!'),
    };
    const mockEncryptionConfig: any = {
      get: (k: string) => configMap[k] ?? null,
      all: configMap,
    };
    fieldEncryptionService = new FieldEncryptionService(mockEncryptionConfig);

    mockConfigService = {
      get: vi.fn((key: string, def?: any) => {
        if (key === 'jwtAccessSecret')
          return wrapSecret('unit-test-media-signing-secret-key-32chars!');
        return def;
      }),
    };

    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    mockGuardiansService = {
      getLinkedStudentIdsForGuardian: vi.fn(async (tenantId: string, guardianUserId: string) => {
        if (tenantId === TENANT_A && guardianUserId === GUARDIAN_USER) {
          return [STUDENT_1];
        }
        return [];
      }),
    };

    mockStudentsService = {
      getStudentById: vi.fn(async (tenantId: string, studentId: string) => {
        if (studentId === STUDENT_1) {
          return { id: STUDENT_1, tenantId, nameEn: 'Aayan Rahman', nameBn: 'আয়াত রহমান' };
        }
        if (studentId === STUDENT_2) {
          return { id: STUDENT_2, tenantId, nameEn: 'Zara Kabir', nameBn: 'জারা কবির' };
        }
        return null;
      }),
    };

    mockAcademicStructureApi = {};

    mockNotificationsService = {
      sendSms: vi.fn().mockResolvedValue(undefined),
    };

    // Prisma Transaction Simulation
    const mockTx: any = {
      section: {
        findUnique: vi.fn(async ({ where }: any) => {
          if (
            where.tenantId_id.sectionId === SECTION_KG_A ||
            where.tenantId_id.id === SECTION_KG_A
          ) {
            return {
              id: SECTION_KG_A,
              tenantId: TENANT_A,
              name: 'KG-A',
              classTeacherId: TEACHER_USER,
            };
          }
          if (
            where.tenantId_id.sectionId === SECTION_KG_B ||
            where.tenantId_id.id === SECTION_KG_B
          ) {
            return {
              id: SECTION_KG_B,
              tenantId: TENANT_A,
              name: 'KG-B',
              classTeacherId: 'other-teacher-id',
            };
          }
          return null;
        }),
      },
      sectionSubjectTeacher: {
        findFirst: vi.fn(async () => null),
      },
      kgDiaryTemplate: {
        findUnique: vi.fn(),
      },
      kgDailyDiaryEntry: {
        create: vi.fn(async ({ data }: any) => {
          const entry = {
            id: `diary-${Date.now()}-${Math.random()}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            lockWindowMinutes: 120,
            deletedAt: null,
            ...data,
          };
          diaryEntries.push(entry);
          return entry;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return (
            diaryEntries.find(
              (e) => e.tenantId === where.tenantId_id.tenantId && e.id === where.tenantId_id.id,
            ) ?? null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return diaryEntries.filter((e) => {
            if (e.tenantId !== where.tenantId) return false;
            if (e.deletedAt) return false;
            if (where.studentId && e.studentId !== where.studentId) return false;
            if (where.sectionId && e.sectionId !== where.sectionId) return false;
            return true;
          });
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = diaryEntries.findIndex(
            (e) => e.tenantId === where.tenantId_id.tenantId && e.id === where.tenantId_id.id,
          );
          if (idx === -1) throw new Error('Not found');
          diaryEntries[idx] = { ...diaryEntries[idx], ...data, updatedAt: new Date() };
          return diaryEntries[idx];
        }),
      },
      kgAssessmentDomain: {
        count: vi.fn(async ({ where }: any) => {
          return assessmentDomains.filter((d) => d.tenantId === where.tenantId).length;
        }),
        create: vi.fn(async ({ data }: any) => {
          const domain = { id: `dom-${Date.now()}`, ...data };
          assessmentDomains.push(domain);
          return domain;
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return assessmentDomains.filter((d) => d.tenantId === where.tenantId);
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return assessmentDomains.find((d) => d.id === where.tenantId_id?.id) ?? null;
        }),
      },
      kgAssessmentSkill: {
        create: vi.fn(async ({ data }: any) => {
          const skill = { id: `skill-${Date.now()}`, ...data };
          assessmentSkills.push(skill);
          return skill;
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return assessmentSkills.filter((s) => s.tenantId === where.tenantId);
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return assessmentSkills.find((s) => s.id === where.tenantId_id?.id) ?? null;
        }),
      },
      kgStudentMilestone: {
        upsert: vi.fn(async ({ where, create, update }: any) => {
          const key = where.tenantId_studentId_skillId_academicYearId_termName;
          const idx = studentMilestones.findIndex(
            (m) =>
              m.tenantId === key.tenantId &&
              m.studentId === key.studentId &&
              m.skillId === key.skillId &&
              m.academicYearId === key.academicYearId &&
              m.termName === key.termName,
          );
          if (idx !== -1) {
            studentMilestones[idx] = { ...studentMilestones[idx], ...update };
            return studentMilestones[idx];
          }
          const item = { id: `milestone-${Date.now()}`, ...create };
          studentMilestones.push(item);
          return item;
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return studentMilestones.filter((m) => {
            if (m.tenantId !== where.tenantId) return false;
            if (where.studentId && m.studentId !== where.studentId) return false;
            return true;
          });
        }),
      },
      kgMediaConsent: {
        upsert: vi.fn(async ({ where, create, update }: any) => {
          const idx = mediaConsents.findIndex(
            (c) =>
              c.tenantId === where.tenantId_studentId.tenantId &&
              c.studentId === where.tenantId_studentId.studentId,
          );
          if (idx !== -1) {
            mediaConsents[idx] = { ...mediaConsents[idx], ...update };
            return mediaConsents[idx];
          }
          const item = { id: `consent-${Date.now()}`, ...create };
          mediaConsents.push(item);
          return item;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return (
            mediaConsents.find(
              (c) =>
                c.tenantId === where.tenantId_studentId.tenantId &&
                c.studentId === where.tenantId_studentId.studentId,
            ) ?? null
          );
        }),
      },
      kgClassAlbum: {
        create: vi.fn(async ({ data }: any) => {
          const album = { id: `album-${Date.now()}`, createdAt: new Date(), ...data };
          mediaAlbums.push(album);
          return album;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return mediaAlbums.find((a) => a.id === where.tenantId_id.id) ?? null;
        }),
      },
      kgMediaItem: {
        create: vi.fn(async ({ data }: any) => {
          const item = { id: `media-${Date.now()}`, createdAt: new Date(), ...data };
          mediaItems.push(item);
          return item;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return mediaItems.find((m) => m.id === where.tenantId_id.id) ?? null;
        }),
        findMany: vi.fn(async ({ where }: any) => {
          let items = mediaItems.filter((m) => m.tenantId === where.tenantId);
          if (where.id?.in) {
            items = items.filter((m) => where.id.in.includes(m.id));
          }
          return items;
        }),
      },
      kgMediaTag: {
        create: vi.fn(async ({ data }: any) => {
          const tag = { id: `tag-${Date.now()}-${Math.random()}`, ...data };
          mediaTags.push(tag);
          return tag;
        }),
        deleteMany: vi.fn(async ({ where }: any) => {
          mediaTags = mediaTags.filter((t) => t.studentId !== where.studentId);
          return { count: 1 };
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return mediaTags.filter((t) => {
            if (t.tenantId !== where.tenantId) return false;
            if (where.studentId && t.studentId !== where.studentId) return false;
            return true;
          });
        }),
      },
      kgMediaAccessLog: {
        create: vi.fn(async ({ data }: any) => {
          const log = { id: `log-${Date.now()}`, createdAt: new Date(), ...data };
          mediaAccessLogs.push(log);
          return log;
        }),
      },
      kgAuthorizedPickup: {
        create: vi.fn(async ({ data }: any) => {
          const p = { id: `pickup-person-${Date.now()}`, createdAt: new Date(), ...data };
          authorizedPickups.push(p);
          return p;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return (
            authorizedPickups.find(
              (p) => p.tenantId === where.tenantId_id.tenantId && p.id === where.tenantId_id.id,
            ) ?? null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return authorizedPickups.filter((p) => {
            if (p.tenantId !== where.tenantId) return false;
            if (where.studentId && p.studentId !== where.studentId) return false;
            return true;
          });
        }),
      },
      kgPickupOtpToken: {
        create: vi.fn(async ({ data }: any) => {
          const token = { id: `token-${Date.now()}`, ...data };
          pickupTokens.push(token);
          return token;
        }),
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            pickupTokens.find(
              (t) =>
                t.tenantId === where.tenantId &&
                t.studentId === where.studentId &&
                t.code === where.code,
            ) ?? null
          );
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = pickupTokens.findIndex(
            (t) => t.tenantId === where.tenantId_id.tenantId && t.id === where.tenantId_id.id,
          );
          if (idx !== -1) {
            pickupTokens[idx] = { ...pickupTokens[idx], ...data };
            return pickupTokens[idx];
          }
          throw new Error('Not found');
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          let count = 0;
          pickupTokens.forEach((t) => {
            if (t.tenantId === where.tenantId && t.studentId === where.studentId) {
              Object.assign(t, data);
              count++;
            }
          });
          return { count };
        }),
      },
      kgPickupLog: {
        create: vi.fn(async ({ data }: any) => {
          const log = { id: `pickuplog-${Date.now()}`, createdAt: new Date(), ...data };
          pickupLogs.push(log);
          return log;
        }),
        count: vi.fn(async ({ where }: any) => {
          return pickupLogs.filter((l) => {
            if (l.tenantId !== where.tenantId) return false;
            if (where.studentId && l.studentId !== where.studentId) return false;
            if (where.pickupStatus?.in && !where.pickupStatus.in.includes(l.pickupStatus))
              return false;
            return true;
          }).length;
        }),
      },
    };

    mockTenantDb = {
      run: vi.fn(async (_tenantId: string, callback: (tx: any) => Promise<any>) => {
        return callback(mockTx);
      }),
    };

    diaryService = new KgDiaryService(
      mockTenantDb,
      mockAuditService,
      mockStudentsService,
      mockGuardiansService,
      mockAcademicStructureApi,
    );

    milestoneService = new KgMilestoneService(
      mockTenantDb,
      mockAuditService,
      mockStudentsService,
      mockGuardiansService,
    );

    mediaService = new KgMediaService(
      mockTenantDb,
      mockAuditService,
      mockConfigService,
      mockStudentsService,
      mockGuardiansService,
    );

    pickupService = new KgPickupService(
      mockTenantDb,
      mockAuditService,
      fieldEncryptionService,
      mockStudentsService,
      mockGuardiansService,
      mockNotificationsService,
    );
  });

  // =========================================================================
  // 1. Daily Diary Subsystem Tests
  // =========================================================================
  describe('Daily Diary Security & Authorization', () => {
    it('allows assigned teacher to create a daily diary entry', async () => {
      const entry = await diaryService.createDiaryEntry(
        TENANT_A,
        {
          sectionId: SECTION_KG_A,
          studentId: STUDENT_1,
          entryDate: '2026-11-18',
          meals: { lunch: 'Rice with vegetables', snacks: 'Fruit bowl' },
          nap: { durationMinutes: 45, quality: 'RESTFUL' },
          mood: 'HAPPY',
          toilet: { diaperChangeCount: 0, accidents: 0 },
          activities: ['Clay play', 'Ball toss'],
          noteToParents: 'Very cooperative and active today',
          itemsNeeded: 'Extra pair of socks for tomorrow',
        },
        PRINCIPAL_TEACHER,
      );

      expect(entry).toBeDefined();
      expect(entry.studentId).toBe(STUDENT_1);
      expect(entry.mood).toBe('HAPPY');
      expect(entry.isLocked).toBe(false);
    });

    it('rejects teacher writing diary for an unassigned section', async () => {
      await expect(
        diaryService.createDiaryEntry(
          TENANT_A,
          {
            sectionId: SECTION_KG_B, // Teacher is assigned to KG-A, not KG-B
            studentId: STUDENT_2,
            entryDate: '2026-11-18',
            mood: 'PLAYFUL',
          },
          PRINCIPAL_TEACHER,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows guardian to query only their own child diary entries', async () => {
      // Create diary entry for child
      await diaryService.createDiaryEntry(
        TENANT_A,
        {
          sectionId: SECTION_KG_A,
          studentId: STUDENT_1,
          entryDate: '2026-11-18',
          mood: 'HAPPY',
        },
        PRINCIPAL_TEACHER,
      );

      const res = await diaryService.listDiaryEntries(
        TENANT_A,
        { studentId: STUDENT_1 },
        PRINCIPAL_GUARDIAN,
      );

      expect(res).toHaveLength(1);
      expect(res[0]?.studentId).toBe(STUDENT_1);
    });

    it('rejects guardian trying to access another student diary entries', async () => {
      await expect(
        diaryService.listDiaryEntries(
          TENANT_A,
          { studentId: STUDENT_2 },
          PRINCIPAL_GUARDIAN, // Linked to STUDENT_1, NOT STUDENT_2
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows author to edit diary within lock window, records audit log', async () => {
      const created = await diaryService.createDiaryEntry(
        TENANT_A,
        {
          sectionId: SECTION_KG_A,
          studentId: STUDENT_1,
          entryDate: '2026-11-18',
          mood: 'CALM',
        },
        PRINCIPAL_TEACHER,
      );

      const updated = await diaryService.updateDiaryEntry(
        TENANT_A,
        created.id,
        { mood: 'EXCITED', noteToParents: 'Learned a new poem' },
        PRINCIPAL_TEACHER,
      );

      expect(updated.mood).toBe('EXCITED');
      expect(mockAuditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          entityType: 'KgDailyDiaryEntry',
          action: 'UPDATE',
        }),
      );
    });

    it('rejects diary edit when lock window (120 minutes) has expired', async () => {
      const created = await diaryService.createDiaryEntry(
        TENANT_A,
        {
          sectionId: SECTION_KG_A,
          studentId: STUDENT_1,
          entryDate: '2026-11-18',
          mood: 'CALM',
        },
        PRINCIPAL_TEACHER,
      );

      // Artificially age entry beyond 120 minutes (e.g. 150 min ago)
      const entryInDb = diaryEntries.find((e) => e.id === created.id);
      if (entryInDb) {
        entryInDb.createdAt = new Date(Date.now() - 150 * 60 * 1000);
      }

      await expect(
        diaryService.updateDiaryEntry(TENANT_A, created.id, { mood: 'HAPPY' }, PRINCIPAL_TEACHER),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // =========================================================================
  // 2. Milestone Assessment Subsystem Tests
  // =========================================================================
  describe('Milestone Assessment (Qualitative, Zero GPA)', () => {
    it('evaluates child on qualitative levels and generates progress report PDF without GPA', async () => {
      // 1. Initialize default domains and skills
      await milestoneService.ensureDefaultDomains(TENANT_A);
      const domainsWithSkills = await milestoneService.listDomainsWithSkills(TENANT_A);
      expect(domainsWithSkills.length).toBeGreaterThan(0);
      const firstSkillId = domainsWithSkills[0]?.skills[0]?.id;
      expect(firstSkillId).toBeDefined();

      // 2. Record evaluations with qualitative levels
      const evalResult = await milestoneService.recordStudentMilestones(
        TENANT_A,
        {
          studentId: STUDENT_1,
          academicYearId: 'year-2026',
          termName: 'Term-1',
          evaluations: [
            {
              skillId: firstSkillId!,
              level: 'ACHIEVED',
              teacherNotes: 'Speaks clearly and expresses needs',
            },
          ],
        },
        PRINCIPAL_TEACHER,
      );

      expect(evalResult.evaluations).toHaveLength(1);
      expect(evalResult.evaluations[0]?.level).toBe('ACHIEVED');

      // 3. Generate Progress Report PDF
      const pdfBuffer = await milestoneService.generateMilestoneProgressReportPdf(
        TENANT_A,
        STUDENT_1,
        'Term-1',
      );

      expect(pdfBuffer).toBeInstanceOf(Buffer);
      expect(pdfBuffer.length).toBeGreaterThan(100);
      // Valid PDF magic header
      expect(pdfBuffer.subarray(0, 4).toString('ascii')).toBe('%PDF');
    });
  });

  // =========================================================================
  // 3. Photo Sharing & Media Safety Subsystem Tests
  // =========================================================================
  describe('Photo Sharing & Strict Child Media Safeguarding', () => {
    const validBase64Jpeg =
      'data:image/jpeg;base64,' +
      Buffer.from([
        0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00,
        0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0xff, 0xd9,
      ]).toString('base64');

    it('blocks tagging a child who does NOT have active guardian media consent', async () => {
      const album = await mediaService.createAlbum(
        TENANT_A,
        { sectionId: SECTION_KG_A, title: 'Class Picnic' },
        PRINCIPAL_TEACHER,
      );

      // STUDENT_1 has no consent registered yet
      await expect(
        mediaService.uploadMediaItem(
          TENANT_A,
          {
            albumId: album.id,
            sectionId: SECTION_KG_A,
            mediaType: 'IMAGE',
            mimeType: 'image/jpeg',
            base64Payload: validBase64Jpeg,
            caption: 'Picnic games',
            taggedStudentIds: [STUDENT_1],
          },
          PRINCIPAL_TEACHER,
        ),
      ).rejects.toThrow(/does not have active guardian media consent/);
    });

    it('allows tagging child once explicit guardian consent is granted', async () => {
      // 1. Explicit consent granted
      await mediaService.recordMediaConsent(
        TENANT_A,
        { studentId: STUDENT_1, consentGiven: true, notes: 'Signed physical slip' },
        PRINCIPAL_GUARDIAN,
      );

      const album = await mediaService.createAlbum(
        TENANT_A,
        { sectionId: SECTION_KG_A, title: 'Art & Craft Day' },
        PRINCIPAL_TEACHER,
      );

      // 2. Upload photo with tagged child
      const media = await mediaService.uploadMediaItem(
        TENANT_A,
        {
          albumId: album.id,
          sectionId: SECTION_KG_A,
          mediaType: 'IMAGE',
          mimeType: 'image/jpeg',
          base64Payload: validBase64Jpeg,
          caption: 'Clay play',
          taggedStudentIds: [STUDENT_1],
        },
        PRINCIPAL_TEACHER,
      );

      expect(media).toBeDefined();
      expect(media.taggedStudentIds).toContain(STUDENT_1);
      expect(media.signedUrl).toContain('/api/v1/kg/media/');
    });

    it('immediately hides past media from guardian if consent is revoked', async () => {
      // 1. Consent granted & photo uploaded
      await mediaService.recordMediaConsent(
        TENANT_A,
        { studentId: STUDENT_1, consentGiven: true },
        PRINCIPAL_GUARDIAN,
      );

      const album = await mediaService.createAlbum(
        TENANT_A,
        { sectionId: SECTION_KG_A, title: 'Rhyme Competition' },
        PRINCIPAL_TEACHER,
      );

      const media = await mediaService.uploadMediaItem(
        TENANT_A,
        {
          albumId: album.id,
          sectionId: SECTION_KG_A,
          mediaType: 'IMAGE',
          mimeType: 'image/jpeg',
          base64Payload: validBase64Jpeg,
          caption: 'Singing Bengali rhyme',
          taggedStudentIds: [STUDENT_1],
        },
        PRINCIPAL_TEACHER,
      );

      // Guardian queries media -> visible
      let items = await mediaService.listMediaForGuardian(TENANT_A, STUDENT_1, PRINCIPAL_GUARDIAN);
      expect(items.some((i) => i.id === media.id)).toBe(true);

      // 2. Guardian revokes consent
      await mediaService.revokeMediaConsent(
        TENANT_A,
        { studentId: STUDENT_1, revocationReason: 'Parent requested media removal' },
        PRINCIPAL_GUARDIAN,
      );

      // 3. Guardian queries again -> immediately hidden!
      items = await mediaService.listMediaForGuardian(TENANT_A, STUDENT_1, PRINCIPAL_GUARDIAN);
      expect(items).toHaveLength(0);
    });

    it('strips EXIF / GPS metadata from uploaded JPEG images', () => {
      // JPEG with SOI + APP1 (EXIF marker 0xFFE1) + SOS + EOI
      const mockJpegWithExif = Buffer.from([
        0xff,
        0xd8, // SOI
        0xff,
        0xe1,
        0x00,
        0x08,
        0x45,
        0x78,
        0x69,
        0x66,
        0x00,
        0x00, // APP1 marker with Exif payload
        0xff,
        0xda,
        0x00,
        0x02,
        0x11,
        0x22, // SOS marker
        0xff,
        0xd9, // EOI
      ]);

      const sanitized = stripExifAndGpsMetadata(mockJpegWithExif, 'image/jpeg');

      // Sanitized buffer must NOT contain APP1 marker 0xFF 0xE1
      let containsApp1 = false;
      for (let i = 0; i < sanitized.length - 1; i++) {
        if (sanitized[i] === 0xff && sanitized[i + 1] === 0xe1) {
          containsApp1 = true;
          break;
        }
      }
      expect(containsApp1).toBe(false);
    });

    it('generates HMAC signed URLs and rejects expired or tampered tokens', () => {
      const secret = 'unit-test-media-signing-secret-key-32chars!';
      const mediaId = 'media-uuid-12345';

      // 1. Valid signed URL with 900s TTL
      const { signedUrl } = generateSignedMediaUrl(secret, TENANT_A, mediaId, 900);
      const url = new URL(signedUrl, 'https://campus.example.com');
      const exp = url.searchParams.get('exp')!;
      const sig = url.searchParams.get('sig')!;

      const verified = verifySignedMediaUrl(secret, TENANT_A, mediaId, exp, sig);
      expect(verified).toBe(true);

      // 2. Tampered signature fails
      const tamperedSig = sig.slice(0, -4) + 'abcd';
      const tamperedVerified = verifySignedMediaUrl(secret, TENANT_A, mediaId, exp, tamperedSig);
      expect(tamperedVerified).toBe(false);

      // 3. Expired timestamp fails
      const pastExp = String(Math.floor(Date.now() / 1000) - 60);
      const expiredVerified = verifySignedMediaUrl(secret, TENANT_A, mediaId, pastExp, sig);
      expect(expiredVerified).toBe(false);
    });

    it('records KgMediaAccessLog on media view', async () => {
      await mediaService.recordMediaConsent(
        TENANT_A,
        { studentId: STUDENT_1, consentGiven: true },
        PRINCIPAL_GUARDIAN,
      );

      const album = await mediaService.createAlbum(
        TENANT_A,
        { sectionId: SECTION_KG_A, title: 'Logging Test' },
        PRINCIPAL_TEACHER,
      );

      await mediaService.uploadMediaItem(
        TENANT_A,
        {
          albumId: album.id,
          sectionId: SECTION_KG_A,
          mediaType: 'IMAGE',
          mimeType: 'image/jpeg',
          base64Payload: validBase64Jpeg,
          caption: 'Log verify',
          taggedStudentIds: [STUDENT_1],
        },
        PRINCIPAL_TEACHER,
      );

      // Guardian views media
      await mediaService.listMediaForGuardian(TENANT_A, STUDENT_1, PRINCIPAL_GUARDIAN, {
        ipAddress: '103.205.10.45',
        userAgent: 'Mozilla/5.0 TestBrowser',
      });

      expect(mediaAccessLogs).toHaveLength(1);
      expect(mediaAccessLogs[0].studentId).toBe(STUDENT_1);
      expect(mediaAccessLogs[0].ipAddress).toBe('103.205.10.45');
    });
  });

  // =========================================================================
  // 4. Pickup Authorization Subsystem Tests
  // =========================================================================
  describe('Physical Pickup Authorization & Court-Order Safeguards', () => {
    it('allows guardian to register authorized pickup person with encrypted phone', async () => {
      const person = await pickupService.createAuthorizedPickup(
        TENANT_A,
        {
          studentId: STUDENT_1,
          name: 'Mrs. Fatima Begum',
          relationship: 'Grandmother',
          phone: '01711223344',
          idNumberMasked: '****5678',
        },
        PRINCIPAL_GUARDIAN,
      );

      expect(person).toBeDefined();
      expect(person.name).toBe('Mrs. Fatima Begum');
      // DB record stores phoneEncrypted
      const dbRecord = authorizedPickups.find((p) => p.id === person.id);
      expect(dbRecord.phoneEncrypted).not.toBe('01711223344');
      expect(dbRecord.phoneEncrypted).toContain(':');
    });

    it('generates 6-digit single-use OTP and verifies safe pickup with SMS alert', async () => {
      const otpRes = await pickupService.generatePickupOtpToken(
        TENANT_A,
        {
          studentId: STUDENT_1,
          personName: 'Uncle Rafiq',
          tokenType: 'OTP_CODE',
        },
        PRINCIPAL_GUARDIAN,
      );

      expect(otpRes.code).toMatch(/^\d{6}$/);

      // Gatekeeper staff verifies pickup
      const verifyRes = await pickupService.verifyPickup(
        TENANT_A,
        {
          studentId: STUDENT_1,
          method: 'ONE_TIME_CODE',
          code: otpRes.code,
        },
        PRINCIPAL_GATEKEEPER,
      );

      expect(verifyRes.success).toBe(true);
      expect(verifyRes.status).toBe('SUCCESSFUL');
      expect(mockNotificationsService.sendSms).toHaveBeenCalled();

      // Token in DB is marked as used
      const tokenInDb = pickupTokens.find((t) => t.code === otpRes.code);
      expect(tokenInDb.isUsed).toBe(true);

      // Replaying same OTP code fails
      await expect(
        pickupService.verifyPickup(
          TENANT_A,
          {
            studentId: STUDENT_1,
            method: 'ONE_TIME_CODE',
            code: otpRes.code,
          },
          PRINCIPAL_GATEKEEPER,
        ),
      ).rejects.toThrow(/already been used/);
    });

    it('strictly refuses pickup for court-order blocked individuals and triggers principal SMS', async () => {
      // 1. Add person with isBlocked: true (restraining order)
      const blockedPerson = await pickupService.createAuthorizedPickup(
        TENANT_A,
        {
          studentId: STUDENT_1,
          name: 'Disputed Person',
          relationship: 'Estranged Relative',
          phone: '01999887766',
          isBlocked: true,
          blockReason: 'High Court Custody Restraining Order #2026/89',
        },
        PRINCIPAL_GATEKEEPER,
      );

      // 2. Generating pickup code for blocked person throws ForbiddenException
      await expect(
        pickupService.generatePickupOtpToken(
          TENANT_A,
          {
            studentId: STUDENT_1,
            pickupPersonId: blockedPerson.id,
            personName: 'Disputed Person',
          },
          PRINCIPAL_GUARDIAN,
        ),
      ).rejects.toThrow(ForbiddenException);

      // 3. Attempting verification at school gate with blocked individual fails, triggers security alert
      await expect(
        pickupService.verifyPickup(
          TENANT_A,
          {
            studentId: STUDENT_1,
            pickupPersonId: blockedPerson.id,
            method: 'AUTHORIZED_LIST_PHOTO',
          },
          PRINCIPAL_GATEKEEPER,
        ),
      ).rejects.toThrow(/flagged under an active court-order\/block list/);

      // Emergency SMS sent to Principal
      expect(mockNotificationsService.sendSms).toHaveBeenCalledWith(
        TENANT_A,
        expect.objectContaining({
          recipient: '01700000000',
          message: expect.stringContaining('URGENT SECURITY ALERT: Blocked person'),
        }),
        PRINCIPAL_GATEKEEPER,
      );

      // Pickup log contains security alert entry
      expect(pickupLogs.some((l) => l.pickupStatus === 'BLOCKED_REFUSED')).toBe(true);
    });
  });

  // =========================================================================
  // 5. Cross-Tenant Isolation
  // =========================================================================
  describe('Multi-Tenant Boundary Enforcement', () => {
    it('prevents cross-tenant query of diary or pickup records', async () => {
      // Create diary in TENANT_A
      await diaryService.createDiaryEntry(
        TENANT_A,
        {
          sectionId: SECTION_KG_A,
          studentId: STUDENT_1,
          entryDate: '2026-11-18',
          mood: 'HAPPY',
        },
        PRINCIPAL_TEACHER,
      );

      // Query from TENANT_B returns empty
      const tenantBResult = await diaryService.listDiaryEntries(
        TENANT_B,
        { studentId: STUDENT_1 },
        { ...PRINCIPAL_TEACHER, tenantId: TENANT_B },
      );

      expect(tenantBResult).toHaveLength(0);
    });
  });

  // =========================================================================
  // 6. Adversarial Review Regression Tests
  // =========================================================================
  describe('Phase 2 Adversarial Review Regression Tests', () => {
    it('strips EXIF and XMP metadata from WebP images while preserving image data', () => {
      // Build a synthetic WebP with RIFF, WEBP, VP8X, EXIF, and VP8 chunks
      const exifPayload = Buffer.from('Exif\x00\x00GPS-LAT-23.8103-LON-90.4125-LEAK');
      const exifChunkHeader = Buffer.alloc(8);
      exifChunkHeader.write('EXIF', 0);
      exifChunkHeader.writeUInt32LE(exifPayload.length, 4);

      const vp8Payload = Buffer.from('dummy-lossy-frame-data-bytes-for-test');
      const vp8ChunkHeader = Buffer.alloc(8);
      vp8ChunkHeader.write('VP8 ', 0);
      vp8ChunkHeader.writeUInt32LE(vp8Payload.length, 4);

      const vp8xPayload = Buffer.alloc(10);
      vp8xPayload[0] = 0x08; // bit 3 set: EXIF flag

      const vp8xChunkHeader = Buffer.alloc(8);
      vp8xChunkHeader.write('VP8X', 0);
      vp8xChunkHeader.writeUInt32LE(vp8xPayload.length, 4);

      const body = Buffer.concat([
        vp8xChunkHeader,
        vp8xPayload,
        exifChunkHeader,
        exifPayload,
        vp8ChunkHeader,
        vp8Payload,
      ]);

      const riffHeader = Buffer.alloc(12);
      riffHeader.write('RIFF', 0);
      riffHeader.writeUInt32LE(4 + body.length, 4);
      riffHeader.write('WEBP', 8);

      const fullWebp = Buffer.concat([riffHeader, body]);
      expect(fullWebp.includes(Buffer.from('EXIF'))).toBe(true);

      const sanitized = stripExifAndGpsMetadata(fullWebp, 'image/webp');
      expect(sanitized.includes(Buffer.from('EXIF'))).toBe(false);
      expect(sanitized.includes(Buffer.from('GPS-LAT'))).toBe(false);
      expect(sanitized.includes(Buffer.from('VP8 '))).toBe(true);
    });

    it('blocks unlinked guardians from generating pickup OTP or modifying authorized list', async () => {
      // Unlinked guardian tries to generate OTP for STUDENT_1
      await expect(
        pickupService.generatePickupOtpToken(
          TENANT_A,
          { studentId: STUDENT_1, personName: 'Malicious Actor' },
          PRINCIPAL_OTHER_GUARDIAN,
        ),
      ).rejects.toThrow(ForbiddenException);

      // Unlinked guardian tries to add pickup person for STUDENT_1
      await expect(
        pickupService.createAuthorizedPickup(
          TENANT_A,
          {
            studentId: STUDENT_1,
            name: 'Malicious Pickup',
            relationship: 'Other',
            phone: '01700000000',
          },
          PRINCIPAL_OTHER_GUARDIAN,
        ),
      ).rejects.toThrow(ForbiddenException);

      // Guardian tries to mark a person as court-order blocked (privilege escalation)
      await expect(
        pickupService.createAuthorizedPickup(
          TENANT_A,
          {
            studentId: STUDENT_1,
            name: 'Uncle Fraud',
            relationship: 'Uncle',
            phone: '01711112222',
            isBlocked: true,
            blockReason: 'Fake court order',
          },
          PRINCIPAL_GUARDIAN,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('locks out pickup OTP token after 5 consecutive failed attempts', async () => {
      const otpRes = await pickupService.generatePickupOtpToken(
        TENANT_A,
        {
          studentId: STUDENT_1,
          personName: 'Uncle Rafiq',
          tokenType: 'OTP_CODE',
        },
        PRINCIPAL_GUARDIAN,
      );

      // Attempt 1 to 5 with wrong OTP (each logs a failure)
      for (let i = 1; i <= 5; i++) {
        await expect(
          pickupService.verifyPickup(
            TENANT_A,
            { studentId: STUDENT_1, method: 'ONE_TIME_CODE', code: '999999' },
            PRINCIPAL_GATEKEEPER,
          ),
        ).rejects.toThrow();
      }

      // Next attempt (after 5 failures) triggers security lockout
      await expect(
        pickupService.verifyPickup(
          TENANT_A,
          { studentId: STUDENT_1, method: 'ONE_TIME_CODE', code: '999999' },
          PRINCIPAL_GATEKEEPER,
        ),
      ).rejects.toThrow(/SECURITY LOCKOUT.*rate limit exceeded/i);

      // Now even the valid code cannot be verified because token is locked
      await expect(
        pickupService.verifyPickup(
          TENANT_A,
          { studentId: STUDENT_1, method: 'ONE_TIME_CODE', code: otpRes.code },
          PRINCIPAL_GATEKEEPER,
        ),
      ).rejects.toThrow(/SECURITY LOCKOUT.*rate limit exceeded/i);
    });

    it('revoking consent for any tagged child blocks streaming of shared group media', async () => {
      const sampleBase64Jpeg =
        'data:image/jpeg;base64,' +
        Buffer.from([
          0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00,
          0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0xff, 0xd9,
        ]).toString('base64');

      // Both students give consent
      await mediaService.recordMediaConsent(
        TENANT_A,
        { studentId: STUDENT_1, consentGiven: true },
        PRINCIPAL_GUARDIAN,
      );
      await mediaService.recordMediaConsent(
        TENANT_A,
        { studentId: STUDENT_2, consentGiven: true },
        PRINCIPAL_GUARDIAN,
      );

      const album = await mediaService.createAlbum(
        TENANT_A,
        { sectionId: SECTION_KG_A, title: 'Class Play' },
        PRINCIPAL_TEACHER,
      );

      const media = await mediaService.uploadMediaItem(
        TENANT_A,
        {
          albumId: album.id,
          sectionId: SECTION_KG_A,
          mediaType: 'IMAGE',
          mimeType: 'image/jpeg',
          base64Payload: sampleBase64Jpeg,
          taggedStudentIds: [STUDENT_1, STUDENT_2],
        },
        PRINCIPAL_TEACHER,
      );

      const parsedUrl = new URL(media.signedUrl, 'https://example.com');
      const expires = parsedUrl.searchParams.get('exp')!;
      const sig = parsedUrl.searchParams.get('sig')!;

      // Before revocation, stream works
      const streamBefore = await mediaService.streamMediaFile(
        TENANT_A,
        media.id,
        expires,
        sig,
        PRINCIPAL_GUARDIAN,
      );
      expect(streamBefore).toBeDefined();

      // Guardian revokes consent for STUDENT_2
      await mediaService.recordMediaConsent(
        TENANT_A,
        { studentId: STUDENT_2, consentGiven: false },
        PRINCIPAL_GUARDIAN,
      );

      // Now streaming the media is blocked because STUDENT_2's consent is missing
      await expect(
        mediaService.streamMediaFile(TENANT_A, media.id, expires, sig, PRINCIPAL_GUARDIAN),
      ).rejects.toThrow(
        /Access denied: One or more children in this media item have revoked consent/,
      );
    });

    it('blocks unlinked guardians from viewing milestone evaluations of other students', async () => {
      await expect(
        milestoneService.getStudentMilestones(
          TENANT_A,
          STUDENT_1,
          undefined,
          undefined,
          PRINCIPAL_OTHER_GUARDIAN,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});

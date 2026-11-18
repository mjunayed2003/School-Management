import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { MadrasaHifzService } from '../services/madrasa-hifz.service.js';
import { HostelService } from '../services/hostel.service.js';
import { MadrasaReportService } from '../services/madrasa-report.service.js';
import { ArabicTextUtil } from '../utils/arabic-text.util.js';
import { I18nService } from '../../../core/i18n/i18n.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { wrapSecret } from '../../../core/config/secret.js';

describe('Madrasa & Hostel Safeguarding & Security Test Suite', () => {
  const TENANT_A = '11111111-1111-4111-a111-111111111111';
  const TENANT_B = '22222222-2222-4222-b222-222222222222';
  const STUDENT_1 = 'student-1111-1111-1111-111111111111';
  const STUDENT_2 = 'student-2222-2222-2222-222222222222';

  const USTAD_USER = 'ustad-1111-1111-1111-111111111111';
  const OTHER_USTAD_USER = 'ustad-2222-2222-2222-222222222222';
  const GUARDIAN_USER = 'guardian-1111-1111-1111-111111111111';
  const OTHER_GUARDIAN_USER = 'guardian-9999-9999-9999-999999999999';
  const WARDEN_USER = 'warden-1111-1111-1111-111111111111';
  const GATEKEEPER_USER = 'gatekeeper-1111-1111-1111-111111111111';

  const PRINCIPAL_USTAD: AuthenticatedPrincipal = {
    userId: USTAD_USER,
    tenantId: TENANT_A,
    role: 'USTAD',
  };

  const PRINCIPAL_OTHER_USTAD: AuthenticatedPrincipal = {
    userId: OTHER_USTAD_USER,
    tenantId: TENANT_A,
    role: 'USTAD',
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

  const PRINCIPAL_WARDEN: AuthenticatedPrincipal = {
    userId: WARDEN_USER,
    tenantId: TENANT_A,
    role: 'WARDEN',
  };

  const PRINCIPAL_GATEKEEPER: AuthenticatedPrincipal = {
    userId: GATEKEEPER_USER,
    tenantId: TENANT_A,
    role: 'GATEKEEPER',
  };

  // Mock DB Storage
  let halaqat: any[] = [];
  let halaqaStudents: any[] = [];
  let hifzRecords: any[] = [];
  let hifzMilestones: any[] = [];
  let hostelBuildings: any[] = [];
  let hostelRooms: any[] = [];
  let hostelBeds: any[] = [];
  let bedAllocations: any[] = [];
  let allocationHistories: any[] = [];
  let mealPlans: any[] = [];
  let mealAttendances: any[] = [];
  let visitorLogs: any[] = [];
  let outpassRequests: any[] = [];
  let nightAttendances: any[] = [];
  let hostelIncidents: any[] = [];

  let mockTenantDb: any;
  let mockAuditService: any;
  let mockStudentsService: any;
  let mockGuardiansService: any;
  let mockCertificatesService: any;
  let mockFeeStructureApi: any;
  let fieldEncryptionService: FieldEncryptionService;
  let i18nService: I18nService;

  let hifzService: MadrasaHifzService;
  let hostelService: HostelService;
  let reportService: MadrasaReportService;

  beforeEach(() => {
    halaqat = [];
    halaqaStudents = [];
    hifzRecords = [];
    hifzMilestones = [];
    hostelBuildings = [];
    hostelRooms = [];
    hostelBeds = [];
    bedAllocations = [];
    allocationHistories = [];
    mealPlans = [];
    mealAttendances = [];
    visitorLogs = [];
    outpassRequests = [];
    nightAttendances = [];
    hostelIncidents = [];

    // Setup FieldEncryptionService
    const KEY_V1 = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const BLIND_KEY = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
    const configMap: Record<string, unknown> = {
      encryptionKey: wrapSecret(KEY_V1),
      encryptionKeys: wrapSecret({ v1: KEY_V1 }),
      encryptionCurrentVersion: 'v1',
      blindIndexKey: wrapSecret(BLIND_KEY),
    };
    const mockEncryptionConfig: any = {
      get: (k: string) => configMap[k] ?? null,
      all: configMap,
    };
    fieldEncryptionService = new FieldEncryptionService(mockEncryptionConfig);
    i18nService = new I18nService();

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
          return {
            id: STUDENT_1,
            tenantId,
            nameEn: 'Aayan Rahman',
            nameBn: 'মুহাম্মদ আব্দুল্লাহ',
            nameAr: 'مُحَمَّد عَبْدُ ٱللَّٰه',
          };
        }
        if (studentId === STUDENT_2) {
          return {
            id: STUDENT_2,
            tenantId,
            nameEn: 'Ibrahim Khalil',
            nameBn: 'ইব্রাহিম খলিল',
            nameAr: 'إِبْرَاهِيم خَلِيل',
          };
        }
        return null;
      }),
    };

    mockCertificatesService = {
      requestCertificate: vi.fn(async (_tenantId: string, dto: any) => {
        return {
          id: `cert-${Date.now()}`,
          certificateNumber: 'SANAD-HIFZ-2026-0001',
          typeCode: dto.typeCode,
        };
      }),
    };

    mockFeeStructureApi = {
      getFeePlanById: vi.fn().mockResolvedValue({ id: 'plan-1', name: 'Hostel Plan' }),
    };

    // Prisma Transaction Simulation
    const mockTx: any = {
      madrasaHalaqa: {
        create: vi.fn(async ({ data }: any) => {
          const item = {
            id: `halaqa-${Date.now()}-${Math.random()}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...data,
          };
          halaqat.push(item);
          return item;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return (
            halaqat.find(
              (h) => h.tenantId === where.tenantId_id.tenantId && h.id === where.tenantId_id.id,
            ) ?? null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return halaqat.filter((h) => {
            if (h.tenantId !== where.tenantId) return false;
            if (where.ustadId && h.ustadId !== where.ustadId) return false;
            if (where.isActive !== undefined && h.isActive !== where.isActive) return false;
            return true;
          });
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = halaqat.findIndex(
            (h) => h.tenantId === where.tenantId_id.tenantId && h.id === where.tenantId_id.id,
          );
          if (idx === -1) throw new Error('Not found');
          halaqat[idx] = { ...halaqat[idx], ...data, updatedAt: new Date() };
          return halaqat[idx];
        }),
      },
      madrasaHalaqaStudent: {
        upsert: vi.fn(async ({ where, create, update }: any) => {
          const key = where.tenantId_halaqaId_studentId;
          const idx = halaqaStudents.findIndex(
            (s) =>
              s.tenantId === key.tenantId &&
              s.halaqaId === key.halaqaId &&
              s.studentId === key.studentId,
          );
          if (idx !== -1) {
            halaqaStudents[idx] = { ...halaqaStudents[idx], ...update };
            return halaqaStudents[idx];
          }
          const item = { id: `enr-${Date.now()}`, ...create };
          halaqaStudents.push(item);
          return item;
        }),
        count: vi.fn(async ({ where }: any) => {
          return halaqaStudents.filter(
            (s) =>
              s.tenantId === where.tenantId &&
              s.halaqaId === where.halaqaId &&
              s.status === where.status,
          ).length;
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return halaqaStudents.filter(
            (s) =>
              s.tenantId === where.tenantId &&
              s.halaqaId === where.halaqaId &&
              s.status === where.status,
          );
        }),
      },
      madrasaHifzRecord: {
        create: vi.fn(async ({ data }: any) => {
          const item = {
            id: `record-${Date.now()}-${Math.random()}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...data,
          };
          hifzRecords.push(item);
          return item;
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return hifzRecords.filter((r) => {
            if (r.tenantId !== where.tenantId) return false;
            if (where.studentId && r.studentId !== where.studentId) return false;
            if (where.halaqaId && r.halaqaId !== where.halaqaId) return false;
            return true;
          });
        }),
        count: vi.fn(async ({ where }: any) => {
          return hifzRecords.filter((r) => r.tenantId === where.tenantId).length;
        }),
      },
      madrasaHifzMilestone: {
        create: vi.fn(async ({ data }: any) => {
          const item = { id: `milestone-${Date.now()}`, createdAt: new Date(), ...data };
          hifzMilestones.push(item);
          return item;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return (
            hifzMilestones.find(
              (m) => m.tenantId === where.tenantId_id.tenantId && m.id === where.tenantId_id.id,
            ) ?? null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return hifzMilestones.filter(
            (m) => m.tenantId === where.tenantId && m.studentId === where.studentId,
          );
        }),
      },
      hostelBuilding: {
        create: vi.fn(async ({ data }: any) => {
          const item = {
            id: `building-${Date.now()}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...data,
          };
          hostelBuildings.push(item);
          return item;
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return hostelBuildings.filter((b) => b.tenantId === where.tenantId);
        }),
      },
      hostelRoom: {
        create: vi.fn(async ({ data }: any) => {
          const item = {
            id: `room-${Date.now()}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...data,
          };
          hostelRooms.push(item);
          return item;
        }),
        count: vi.fn(async ({ where }: any) => {
          return hostelRooms.filter(
            (r) => r.tenantId === where.tenantId && r.buildingId === where.buildingId,
          ).length;
        }),
      },
      hostelBed: {
        create: vi.fn(async ({ data }: any) => {
          const item = {
            id: `bed-${Date.now()}-${Math.random()}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...data,
          };
          hostelBeds.push(item);
          return item;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return (
            hostelBeds.find(
              (b) => b.tenantId === where.tenantId_id.tenantId && b.id === where.tenantId_id.id,
            ) ?? null
          );
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const bed = hostelBeds.find(
            (b) => b.tenantId === where.tenantId_id.tenantId && b.id === where.tenantId_id.id,
          );
          if (!bed) {
            const err: any = new Error('Record not found');
            err.code = 'P2025';
            throw err;
          }
          Object.assign(bed, data);
          return bed;
        }),
      },
      hostelBedAllocation: {
        findFirst: vi.fn(async ({ where }: any) => {
          return (
            bedAllocations.find((a) => {
              if (a.tenantId !== where.tenantId) return false;
              if (where.bedId && a.bedId !== where.bedId) return false;
              if (where.studentId && a.studentId !== where.studentId) return false;
              if (where.status && a.status !== where.status) return false;
              if (where.vacatedAt === null && a.vacatedAt !== null) return false;
              return true;
            }) ?? null
          );
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return (
            bedAllocations.find(
              (a) => a.tenantId === where.tenantId_id.tenantId && a.id === where.tenantId_id.id,
            ) ?? null
          );
        }),
        create: vi.fn(async ({ data }: any) => {
          // Constraint-level check: unique (tenant_id, bed_id) where status='ACTIVE' and vacated_at is null
          if (data.status === 'ACTIVE') {
            const existingActive = bedAllocations.find(
              (a) =>
                a.tenantId === data.tenantId &&
                a.bedId === data.bedId &&
                a.status === 'ACTIVE' &&
                a.vacatedAt === null,
            );
            if (existingActive) {
              throw new Error('Unique constraint failed on hostel_bed_allocations_active_unique');
            }
          }
          const item = {
            id: `alloc-${Date.now()}-${Math.random()}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            vacatedAt: null,
            ...data,
          };
          bedAllocations.push(item);
          return item;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = bedAllocations.findIndex(
            (a) => a.tenantId === where.tenantId_id.tenantId && a.id === where.tenantId_id.id,
          );
          if (idx === -1) throw new Error('Not found');
          bedAllocations[idx] = { ...bedAllocations[idx], ...data, updatedAt: new Date() };
          return bedAllocations[idx];
        }),
      },
      hostelAllocationHistory: {
        create: vi.fn(async ({ data }: any) => {
          const item = { id: `history-${Date.now()}`, createdAt: new Date(), ...data };
          allocationHistories.push(item);
          return item;
        }),
      },
      hostelMealPlan: {
        create: vi.fn(async ({ data }: any) => {
          const item = { id: `mealplan-${Date.now()}`, ...data };
          mealPlans.push(item);
          return item;
        }),
      },
      hostelMealAttendance: {
        upsert: vi.fn(async ({ create }: any) => {
          const item = { id: `mealatt-${Date.now()}`, ...create };
          mealAttendances.push(item);
          return item;
        }),
      },
      hostelVisitorLog: {
        create: vi.fn(async ({ data }: any) => {
          const item = {
            id: `vis-${Date.now()}-${Math.random()}`,
            timeOut: null,
            createdAt: new Date(),
            ...data,
          };
          visitorLogs.push(item);
          return item;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return (
            visitorLogs.find(
              (v) => v.tenantId === where.tenantId_id.tenantId && v.id === where.tenantId_id.id,
            ) ?? null
          );
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return visitorLogs.filter((v) => {
            if (v.tenantId !== where.tenantId) return false;
            if (where.studentId && v.studentId !== where.studentId) return false;
            return true;
          });
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = visitorLogs.findIndex(
            (v) => v.tenantId === where.tenantId_id.tenantId && v.id === where.tenantId_id.id,
          );
          if (idx === -1) throw new Error('Not found');
          visitorLogs[idx] = { ...visitorLogs[idx], ...data };
          return visitorLogs[idx];
        }),
      },
      hostelOutpassRequest: {
        create: vi.fn(async ({ data }: any) => {
          const item = {
            id: `outpass-${Date.now()}-${Math.random()}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...data,
          };
          outpassRequests.push(item);
          return item;
        }),
        findUnique: vi.fn(async ({ where }: any) => {
          return (
            outpassRequests.find(
              (o) => o.tenantId === where.tenantId_id.tenantId && o.id === where.tenantId_id.id,
            ) ?? null
          );
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const idx = outpassRequests.findIndex(
            (o) => o.tenantId === where.tenantId_id.tenantId && o.id === where.tenantId_id.id,
          );
          if (idx === -1) throw new Error('Not found');
          outpassRequests[idx] = { ...outpassRequests[idx], ...data, updatedAt: new Date() };
          return outpassRequests[idx];
        }),
      },
      hostelNightAttendance: {
        upsert: vi.fn(async ({ create }: any) => {
          const item = { id: `night-${Date.now()}`, ...create };
          nightAttendances.push(item);
          return item;
        }),
      },
      hostelIncident: {
        create: vi.fn(async ({ data }: any) => {
          const item = { id: `inc-${Date.now()}`, ...data };
          hostelIncidents.push(item);
          return item;
        }),
      },
    };

    mockTenantDb = {
      run: vi.fn(async (_tenantId: string, callback: (tx: any) => Promise<any>) => {
        return callback(mockTx);
      }),
    };

    hifzService = new MadrasaHifzService(
      mockTenantDb,
      mockAuditService,
      mockStudentsService,
      mockGuardiansService,
      mockCertificatesService,
    );

    hostelService = new HostelService(
      mockTenantDb,
      mockAuditService,
      fieldEncryptionService,
      mockStudentsService,
      mockGuardiansService,
      mockFeeStructureApi,
    );

    reportService = new MadrasaReportService(mockTenantDb, i18nService, mockStudentsService);
  });

  // =========================================================================
  // 1. Bilingual Arabic & Bangla Names and Diacritics Preservation
  // =========================================================================
  describe('Bilingual Arabic & Bangla Text & Diacritics Preservation', () => {
    it('Arabic and Bangla names round-trip intact with full Tashkeel/Harakat preserved', async () => {
      const arabicNameWithDiacritics = 'حَلْقَةُ الإِمَامِ الشَّاطِبِيِّ لِتَحْفِيظِ الْقُرْآنِ';
      const banglaName = 'ইমাম শাতিবি হিফজুল কুরআন শাখা';

      const halaqa = await hifzService.createHalaqa(
        TENANT_A,
        {
          nameBn: banglaName,
          nameAr: arabicNameWithDiacritics,
          nameEn: 'Imam Shatibi Hifz Section',
          halaqaType: 'HIFZ',
          ustadId: USTAD_USER,
        },
        PRINCIPAL_USTAD,
      );

      expect(halaqa.nameAr).toBe(arabicNameWithDiacritics);
      expect(halaqa.nameBn).toBe(banglaName);

      // Verify diacritics are NOT stripped in storage
      expect(halaqa.nameAr).toContain('\u0651'); // Shadda
      expect(halaqa.nameAr).toContain('\u0650'); // Kasra
      expect(halaqa.nameAr).toContain('\u064E'); // Fatha
    });

    it('ArabicTextUtil normalizes Arabic text while strictly retaining diacritics', () => {
      const rawWithTashkeel = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
      const normalized = ArabicTextUtil.normalizePreservingDiacritics(rawWithTashkeel);

      expect(normalized).toBe(rawWithTashkeel.normalize('NFC'));
      expect(normalized).toContain('\u0651'); // Shadda preserved
      expect(normalized).toContain('\u0670'); // Dagger Alif preserved
      expect(normalized).toContain('\u0650'); // Kasra preserved

      // Search index folds and removes Harakat for search queries ONLY
      const searchKey = ArabicTextUtil.normalizeForSearchIndex(rawWithTashkeel);
      expect(searchKey).not.toContain('\u0651');
      expect(searchKey).not.toContain('\u0650');
      expect(searchKey).toContain('الله');
    });

    it('wraps Arabic strings in Unicode RTL directional markers for safe BiDi display', () => {
      const arabicTitle = 'سورة البقرة';
      const wrapped = ArabicTextUtil.wrapRtlSafe(arabicTitle);

      expect(wrapped.startsWith('\u2067')).toBe(true); // RLI
      expect(wrapped.endsWith('\u2069')).toBe(true); // PDI
    });
  });

  // =========================================================================
  // 2. Arabic PDF Rendering with Embedded Fonts
  // =========================================================================
  describe('Arabic PDF Rendering with Embedded Fonts', () => {
    it('generates bilingual Sanad-e-Hifz PDF with embedded fonts and QR code', async () => {
      // 1. Create milestone
      const milestone = await hifzService.recordMilestone(
        TENANT_A,
        {
          studentId: STUDENT_1,
          milestoneType: 'FULL_KHATAM',
          completionDate: '2026-11-18',
          totalParasCompleted: 30,
          issueCertificate: true,
        },
        PRINCIPAL_USTAD,
      );

      expect(milestone.certified).toBe(true);

      // 2. Generate PDF
      const pdfBuffer = await reportService.generateHifzSanadPdf(TENANT_A, STUDENT_1, milestone.id);

      expect(pdfBuffer).toBeInstanceOf(Buffer);
      expect(pdfBuffer.length).toBeGreaterThan(1000);
      // Valid PDF magic header
      expect(pdfBuffer.subarray(0, 4).toString('ascii')).toBe('%PDF');
    });
  });

  // =========================================================================
  // 3. Hijri Calendar Conversion Known Dates
  // =========================================================================
  describe('Hijri Calendar Tabular Conversion', () => {
    it('converts known Gregorian date to accurate Hijri representation in Bangla and Arabic', () => {
      // 18 February 2026 corresponds to 1 Ramadan 1447 AH
      const hijriDate = reportService.getHijriDate(new Date('2026-02-18T00:00:00.000Z'));

      expect(hijriDate.year).toBe(1447);
      expect(hijriDate.month).toBe(9); // Ramadan
      expect(hijriDate.monthNameAr).toBe('رمضان');
      expect(hijriDate.monthNameBn).toBe('রমজান');
      expect(hijriDate.formattedBn).toContain('রমজান');
      expect(hijriDate.formattedBn).toContain('১৪৪৭');
      expect(hijriDate.formattedAr).toContain('رمضان');
      expect(hijriDate.formattedAr).toContain('١٤٤٧');
    });
  });

  // =========================================================================
  // 4. Hifz Record Authorization & Scoping
  // =========================================================================
  describe('Hifz Record Authorization & Scoping', () => {
    it('allows assigned Ustad to record daily Sabaq, Sabqi, and Manzil', async () => {
      const halaqa = await hifzService.createHalaqa(
        TENANT_A,
        {
          nameBn: 'হিফজ গ্রুপ ১',
          nameAr: 'حلقة التحفيظ ١',
          nameEn: 'Hifz Group 1',
          halaqaType: 'HIFZ',
          ustadId: USTAD_USER,
        },
        PRINCIPAL_USTAD,
      );

      const record = await hifzService.recordDailyHifz(
        TENANT_A,
        {
          studentId: STUDENT_1,
          halaqaId: halaqa.id,
          recordDate: '2026-11-18',
          sabaqPara: 5,
          sabaqSurahNumber: 4,
          sabaqAyahFrom: 1,
          sabaqAyahTo: 10,
          sabaqRating: 'MUMTAZ',
          sabqiPara: 4,
          sabqiRating: 'JAYYID_JIDDAN',
          manzilPara: 1,
          manzilRating: 'MUMTAZ',
          teacherRemarks: 'مُمْتَازٌ جِدّاً وَتِلَاوَةٌ رَائِعَةٌ',
        },
        PRINCIPAL_USTAD,
      );

      expect(record.sabaqRating).toBe('MUMTAZ');
      expect(record.teacherRemarks).toContain('\u064C'); // Tanween preserved
    });

    it('rejects Ustad recording Hifz entry for an unassigned Halaqa', async () => {
      const halaqa = await hifzService.createHalaqa(
        TENANT_A,
        {
          nameBn: 'শাখা ২',
          nameAr: 'حلقة ٢',
          nameEn: 'Halaqa 2',
          halaqaType: 'HIFZ',
          ustadId: USTAD_USER,
        },
        PRINCIPAL_USTAD,
      );

      // OTHER_USTAD tries to record for USTAD_USER's halaqa
      await expect(
        hifzService.recordDailyHifz(
          TENANT_A,
          {
            studentId: STUDENT_1,
            halaqaId: halaqa.id,
            recordDate: '2026-11-18',
            sabaqRating: 'JAYYID',
          },
          PRINCIPAL_OTHER_USTAD,
        ),
      ).rejects.toThrow(/Ustad is not assigned to this halaqa/);
    });

    it('allows guardian to view only their own linked child Hifz records and dashboard', async () => {
      const halaqa = await hifzService.createHalaqa(
        TENANT_A,
        {
          nameBn: 'গ্রুপ',
          nameAr: 'حلقة',
          nameEn: 'Group',
          halaqaType: 'HIFZ',
          ustadId: USTAD_USER,
        },
        PRINCIPAL_USTAD,
      );

      await hifzService.recordDailyHifz(
        TENANT_A,
        {
          studentId: STUDENT_1,
          halaqaId: halaqa.id,
          recordDate: '2026-11-18',
          sabaqPara: 2,
          sabaqRating: 'MUMTAZ',
        },
        PRINCIPAL_USTAD,
      );

      // Guardian queries linked child STUDENT_1 -> succeeds
      const dashboard = await hifzService.getStudentHifzDashboard(
        TENANT_A,
        STUDENT_1,
        PRINCIPAL_GUARDIAN,
      );
      expect(dashboard.studentId).toBe(STUDENT_1);

      // Guardian queries unlinked child STUDENT_2 -> fails
      await expect(
        hifzService.getStudentHifzDashboard(TENANT_A, STUDENT_2, PRINCIPAL_GUARDIAN),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // =========================================================================
  // 5. Hostel Room & Bed Double-Allocation Protection
  // =========================================================================
  describe('Hostel Bed Double-Allocation Rejection (Constraint-Level)', () => {
    it('strictly rejects allocating an already-occupied bed to another student', async () => {
      const building = await hostelService.createBuilding(
        TENANT_A,
        { nameBn: 'দারুল আরকাম', nameEn: 'Darul Arqam', code: 'BLD-A' },
        PRINCIPAL_WARDEN,
      );

      const room = await hostelService.createRoom(
        TENANT_A,
        { buildingId: building.id, roomNumber: '101', capacity: 2 },
        PRINCIPAL_WARDEN,
      );

      const bed = await hostelService.createBed(
        TENANT_A,
        { roomId: room.id, bedNumber: 'B-1' },
        PRINCIPAL_WARDEN,
      );

      // 1. Allocate bed to STUDENT_1
      const alloc1 = await hostelService.allocateBed(
        TENANT_A,
        { studentId: STUDENT_1, bedId: bed.id },
        PRINCIPAL_WARDEN,
      );
      expect(alloc1.status).toBe('ACTIVE');

      // 2. Attempt double-allocation of same bed to STUDENT_2 -> throws BadRequestException
      await expect(
        hostelService.allocateBed(
          TENANT_A,
          { studentId: STUDENT_2, bedId: bed.id },
          PRINCIPAL_WARDEN,
        ),
      ).rejects.toThrow(/already occupied/);
    });

    it('allows bed transfer to a vacant bed and records movement history', async () => {
      const building = await hostelService.createBuilding(
        TENANT_A,
        { nameBn: 'ভবন', nameEn: 'Building', code: 'BLD-B' },
        PRINCIPAL_WARDEN,
      );
      const room = await hostelService.createRoom(
        TENANT_A,
        { buildingId: building.id, roomNumber: '201', capacity: 2 },
        PRINCIPAL_WARDEN,
      );
      const bed1 = await hostelService.createBed(
        TENANT_A,
        { roomId: room.id, bedNumber: 'B-1' },
        PRINCIPAL_WARDEN,
      );
      const bed2 = await hostelService.createBed(
        TENANT_A,
        { roomId: room.id, bedNumber: 'B-2' },
        PRINCIPAL_WARDEN,
      );

      await hostelService.allocateBed(
        TENANT_A,
        { studentId: STUDENT_1, bedId: bed1.id },
        PRINCIPAL_WARDEN,
      );

      // Transfer from bed1 to bed2
      const transfer = await hostelService.transferBed(
        TENANT_A,
        { studentId: STUDENT_1, toBedId: bed2.id, reason: 'Moved closer to window' },
        PRINCIPAL_WARDEN,
      );

      expect(transfer.bedId).toBe(bed2.id);
      expect(allocationHistories).toHaveLength(1);
      expect(allocationHistories[0].reason).toBe('Moved closer to window');
    });
  });

  // =========================================================================
  // 6. Outpass & Leave Workflow: Guardian Confirmation Gate
  // =========================================================================
  describe('Outpass & Leave Workflow (Mandatory Guardian Confirmation)', () => {
    it('refuses warden/staff approval of outpass until guardian has confirmed', async () => {
      // 1. Student requests outpass
      const outpass = await hostelService.createOutpassRequest(
        TENANT_A,
        {
          studentId: STUDENT_1,
          reason: 'Family wedding event',
          destination: 'Gazipur',
          outTimeExpected: '2026-11-20T10:00:00.000Z',
          returnTimeExpected: '2026-11-22T18:00:00.000Z',
        },
        PRINCIPAL_WARDEN,
      );

      expect(outpass.guardianConfirmed).toBe(false);

      // 2. Warden attempts approval BEFORE guardian confirms -> throws BadRequestException
      await expect(
        hostelService.approveOutpass(
          TENANT_A,
          { outpassId: outpass.id, approved: true },
          PRINCIPAL_WARDEN,
        ),
      ).rejects.toThrow(/requires explicit guardian confirmation/);

      // 3. Guardian confirms outpass
      await hostelService.confirmOutpassByGuardian(
        TENANT_A,
        { outpassId: outpass.id, guardianNotes: 'Confirmed by father via portal' },
        PRINCIPAL_GUARDIAN,
      );

      // 4. Warden approves outpass -> succeeds!
      const approved = await hostelService.approveOutpass(
        TENANT_A,
        { outpassId: outpass.id, approved: true },
        PRINCIPAL_WARDEN,
      );
      expect(approved.status).toBe('APPROVED');

      // 5. Gatekeeper records actual gate exit
      const checkedOut = await hostelService.gateCheckOutpass(
        TENANT_A,
        { outpassId: outpass.id, action: 'CHECK_OUT' },
        PRINCIPAL_GATEKEEPER,
      );
      expect(checkedOut.status).toBe('CHECKED_OUT');
      expect(checkedOut.actualOutTime).toBeDefined();
    });
  });

  // =========================================================================
  // 7. Guardian Visitor Log (Append-Only)
  // =========================================================================
  describe('Guardian Visitor Log (Append-Only & Phone Encryption)', () => {
    it('records visitor entry with encrypted phone and preserves append-only integrity', async () => {
      const log = await hostelService.createVisitorLog(
        TENANT_A,
        {
          studentId: STUDENT_1,
          visitorName: 'Uncle Tariq',
          relationship: 'Maternal Uncle',
          visitorPhone: '01712345678',
          nidOrIdMasked: '****9876',
          notes: 'Brought study books and winter clothes',
        },
        PRINCIPAL_GATEKEEPER,
      );

      expect(log).toBeDefined();
      expect(log.visitorName).toBe('Uncle Tariq');

      // Phone is encrypted in DB
      const dbEntry = visitorLogs.find((v) => v.id === log.id);
      expect(dbEntry.visitorPhoneEncrypted).not.toBe('01712345678');
      expect(dbEntry.visitorPhoneEncrypted).toContain(':'); // IV:AuthTag:Ciphertext

      // Checkout visitor
      const checkedOut = await hostelService.checkoutVisitorLog(
        TENANT_A,
        log.id,
        { notes: 'Departed safely' },
        PRINCIPAL_GATEKEEPER,
      );
      expect(checkedOut.timeOut).toBeDefined();

      // Checking out already checked-out visitor fails
      await expect(
        hostelService.checkoutVisitorLog(
          TENANT_A,
          log.id,
          { notes: 'Second checkout attempt' },
          PRINCIPAL_GATEKEEPER,
        ),
      ).rejects.toThrow(/already been checked out/);
    });
  });

  // =========================================================================
  // 8. Cross-Tenant Isolation
  // =========================================================================
  describe('Multi-Tenant Boundary Enforcement', () => {
    it('prevents cross-tenant query of halaqat or hostel records', async () => {
      await hifzService.createHalaqa(
        TENANT_A,
        {
          nameBn: 'গ্রুপ এ',
          nameAr: 'حلقة أ',
          nameEn: 'Group A',
          halaqaType: 'HIFZ',
          ustadId: USTAD_USER,
        },
        PRINCIPAL_USTAD,
      );

      // Query from TENANT_B returns empty
      const tenantBList = await hifzService.listHalaqat(
        TENANT_B,
        {},
        { ...PRINCIPAL_USTAD, tenantId: TENANT_B },
      );

      expect(tenantBList).toHaveLength(0);
    });
  });

  // =========================================================================
  // 9. Adversarial Review Regression Tests
  // =========================================================================
  describe('Phase 2 Adversarial Review Regression Tests', () => {
    it('strips bidirectional override characters and zero-width spaces from Arabic text', () => {
      // Test with Right-To-Left Override (\u202E), zero-width space (\u200B), and soft hyphen (\u00AD)
      const maliciousInput = 'طالب\u202E\u200B\uFEFFالعلم\u00AD';
      const sanitized = ArabicTextUtil.normalizePreservingDiacritics(maliciousInput);

      expect(sanitized).toBe('طالبالعلم');
      expect(sanitized).not.toContain('\u202E');
      expect(sanitized).not.toContain('\u200B');
      expect(sanitized).not.toContain('\uFEFF');
      expect(sanitized).not.toContain('\u00AD');
    });

    it('enforces guardian linkage on hostel outpass creation and blocks unauthorized roles', async () => {
      // Unlinked guardian attempts to create outpass for STUDENT_1
      await expect(
        hostelService.createOutpassRequest(
          TENANT_A,
          {
            studentId: STUDENT_1,
            outpassType: 'WEEKEND_HOME',
            outTimeExpected: '2026-11-20T14:00:00Z',
            returnTimeExpected: '2026-11-22T18:00:00Z',
            destination: 'Dhaka',
            reason: 'Family event',
          },
          PRINCIPAL_OTHER_GUARDIAN,
        ),
      ).rejects.toThrow(ForbiddenException);

      // Create valid outpass by linked guardian
      const outpass = await hostelService.createOutpassRequest(
        TENANT_A,
        {
          studentId: STUDENT_1,
          outpassType: 'WEEKEND_HOME',
          outTimeExpected: '2026-11-20T14:00:00Z',
          returnTimeExpected: '2026-11-22T18:00:00Z',
          destination: 'Dhaka',
          reason: 'Family event',
        },
        PRINCIPAL_GUARDIAN,
      );

      // Non-guardian role attempts to confirm outpass
      await expect(
        hostelService.confirmOutpassByGuardian(
          TENANT_A,
          { outpassId: outpass.id, guardianNotes: 'Unauthorized confirm' },
          PRINCIPAL_USTAD,
        ),
      ).rejects.toThrow(/Only a registered guardian may confirm/);
    });

    it('blocks students from accessing Hifz progress records of other students', async () => {
      const studentPrincipal: AuthenticatedPrincipal = {
        userId: STUDENT_2,
        tenantId: TENANT_A,
        role: 'STUDENT',
      };

      await expect(
        hifzService.getStudentHifzDashboard(TENANT_A, STUDENT_1, studentPrincipal),
      ).rejects.toThrow(/Access denied: You may only view your own Hifz dashboard/);
    });
  });
});

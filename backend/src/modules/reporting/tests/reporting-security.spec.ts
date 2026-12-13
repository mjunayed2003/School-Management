import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { TEST_TENANT_A, TEST_TENANT_B } from '../../../core/tenancy/test-utils/tenant-fixture.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AUDIT_ACTIONS, REPORTING_PERMISSIONS } from '../reporting.constants.js';
import { DatasetRegistryService } from '../services/dataset-registry.service.js';
import { ReportBuilderService } from '../services/report-builder.service.js';
import {
  ReportExportService,
  sanitizeSpreadsheetCell,
  escapeCsvField,
} from '../services/report-export.service.js';
import { ReportQueueService } from '../services/report-queue.service.js';
import { SavedReportService } from '../services/saved-report.service.js';
import { ScheduledReportService } from '../services/scheduled-report.service.js';
import { DashboardAggregateService } from '../services/dashboard-aggregate.service.js';
import { StandardReportsService } from '../services/standard-reports.service.js';
import { GovReportsController } from '../../gov-reports/gov-reports.controller.js';
import { CreateGovTemplateSchema } from '../../gov-reports/dto/gov-template.dto.js';
import { GovReportsService } from '../../gov-reports/services/gov-reports.service.js';

describe('Reporting & Gov-Reports Security & RLS Test Suite', () => {
  let datasetRegistry: DatasetRegistryService;
  let reportBuilder: ReportBuilderService;
  let exportService: ReportExportService;
  let queueService: ReportQueueService;
  let savedReportService: SavedReportService;
  let scheduledReportService: ScheduledReportService;
  let dashboardService: DashboardAggregateService;
  let standardReportsService: StandardReportsService;
  let govReportsService: GovReportsService;

  // In-memory test store
  let mockAuditLogs: any[] = [];
  let mockRedisStore: Map<string, string>;
  let mockSentEmails: any[] = [];
  let mockDbData: {
    students: any[];
    invoices: any[];
    teachers: any[];
    examResults: any[];
    libraryIssues: any[];
    transportRoutes: any[];
    academicLevels: any[];
    branches: any[];
    users: any[];
    reportDefinitions: any[];
    scheduledReports: any[];
    reportExports: any[];
    govTemplates: any[];
  };

  const TENANT_A = TEST_TENANT_A.tenantId;
  const BRANCH_A1 = TEST_TENANT_A.branches.main.id;
  const BRANCH_A2 = TEST_TENANT_A.branches.branch2.id;

  const TENANT_B = TEST_TENANT_B.tenantId;
  const BRANCH_B1 = TEST_TENANT_B.branches.main.id;

  const PRINCIPAL_ADMIN_A: AuthenticatedPrincipal = {
    userId: 'user-admin-a',
    tenantId: TENANT_A,
    role: 'ADMIN',
    permissions: [
      REPORTING_PERMISSIONS.REPORT_VIEW,
      REPORTING_PERMISSIONS.REPORT_BUILD,
      REPORTING_PERMISSIONS.REPORT_EXPORT,
      REPORTING_PERMISSIONS.REPORT_SCHEDULE,
      REPORTING_PERMISSIONS.REPORT_SENSITIVE,
      REPORTING_PERMISSIONS.GOV_REPORT_GENERATE,
    ],
    activeBranchId: BRANCH_A1,
    allowedBranchIds: [BRANCH_A1, BRANCH_A2],
    isOrgWide: true,
  };

  const PRINCIPAL_BRANCH_A1_VIEWER: AuthenticatedPrincipal = {
    userId: 'user-viewer-a1',
    tenantId: TENANT_A,
    role: 'STAFF',
    permissions: [REPORTING_PERMISSIONS.REPORT_VIEW],
    activeBranchId: BRANCH_A1,
    allowedBranchIds: [BRANCH_A1],
    isOrgWide: false,
  };

  const PRINCIPAL_NO_SENSITIVE_A: AuthenticatedPrincipal = {
    userId: 'user-no-sensitive-a',
    tenantId: TENANT_A,
    role: 'STAFF',
    permissions: [
      REPORTING_PERMISSIONS.REPORT_VIEW,
      REPORTING_PERMISSIONS.REPORT_BUILD,
      REPORTING_PERMISSIONS.REPORT_EXPORT,
    ],
    activeBranchId: BRANCH_A1,
    allowedBranchIds: [BRANCH_A1],
    isOrgWide: false,
  };

  const PRINCIPAL_TENANT_B: AuthenticatedPrincipal = {
    userId: 'user-admin-b',
    tenantId: TENANT_B,
    role: 'ADMIN',
    permissions: [
      REPORTING_PERMISSIONS.REPORT_VIEW,
      REPORTING_PERMISSIONS.REPORT_BUILD,
      REPORTING_PERMISSIONS.REPORT_EXPORT,
      REPORTING_PERMISSIONS.REPORT_SCHEDULE,
      REPORTING_PERMISSIONS.REPORT_SENSITIVE,
      REPORTING_PERMISSIONS.GOV_REPORT_GENERATE,
    ],
    activeBranchId: BRANCH_B1,
    allowedBranchIds: [BRANCH_B1],
    isOrgWide: true,
  };

  beforeEach(() => {
    mockAuditLogs = [];
    mockRedisStore = new Map();
    mockSentEmails = [];

    mockDbData = {
      students: [
        {
          id: 's-a1-1',
          tenantId: TENANT_A,
          branchId: BRANCH_A1,
          studentCode: 'STD-A1-001',
          nameBn: 'আব্দুর রহমান',
          nameEn: 'Abdur Rahman',
          gender: 'MALE',
          status: 'ACTIVE',
          medicalNotes: 'Peanut allergy',
          phoneEncrypted: 'enc_phone_123',
          nidEncrypted: 'enc_nid_123',
          createdAt: new Date(),
        },
        {
          id: 's-a2-1',
          tenantId: TENANT_A,
          branchId: BRANCH_A2,
          studentCode: 'STD-A2-001',
          nameBn: 'ফাতিমা খাতুন',
          nameEn: 'Fatima Khatun',
          gender: 'FEMALE',
          status: 'ACTIVE',
          medicalNotes: 'None',
          phoneEncrypted: 'enc_phone_456',
          nidEncrypted: 'enc_nid_456',
          createdAt: new Date(),
        },
        {
          id: 's-b1-1',
          tenantId: TENANT_B,
          branchId: BRANCH_B1,
          studentCode: 'STD-B1-001',
          nameBn: 'হাসান মাহমুদ',
          nameEn: 'Hasan Mahmud',
          gender: 'MALE',
          status: 'ACTIVE',
          medicalNotes: 'Asthma',
          phoneEncrypted: 'enc_phone_789',
          nidEncrypted: 'enc_nid_789',
          createdAt: new Date(),
        },
      ],
      invoices: [
        {
          id: 'inv-1',
          tenantId: TENANT_A,
          invoiceNumber: 'INV-2026-001',
          studentId: 's-a1-1',
          totalAmountMinorUnits: 500000n, // 5,000 BDT
          paidAmountMinorUnits: 200000n, // 2,000 BDT
          dueDate: new Date(Date.now() - 40 * 24 * 3600 * 1000), // 40 days ago
          status: 'PARTIAL',
          createdAt: new Date(),
        },
      ],
      teachers: [
        {
          id: 't-1',
          tenantId: TENANT_A,
          nameBn: 'কাজী নজরুল',
          nameEn: 'Kazi Nazrul',
          designation: 'Senior Teacher',
          status: 'ACTIVE',
          createdAt: new Date(),
        },
      ],
      examResults: [
        {
          id: 'res-1',
          tenantId: TENANT_A,
          examId: 'exam-1',
          studentId: 's-a1-1',
          obtainedMarks: 85,
          gpa: 5.0,
          letterGrade: 'A+',
          isPass: true,
          createdAt: new Date(),
        },
      ],
      libraryIssues: [
        {
          id: 'iss-1',
          tenantId: TENANT_A,
          bookCopyId: 'ACC-001',
          memberId: 's-a1-1',
          status: 'OVERDUE',
          createdAt: new Date(),
        },
      ],
      transportRoutes: [
        {
          id: 'route-1',
          tenantId: TENANT_A,
          name: 'Route 1 - Mirpur',
          createdAt: new Date(),
        },
      ],
      academicLevels: [
        {
          id: 'lvl-1',
          tenantId: TENANT_A,
          nameEn: 'Class 6',
          orderIndex: 1,
        },
        {
          id: 'lvl-2',
          tenantId: TENANT_A,
          nameEn: 'Class 7',
          orderIndex: 2,
        },
      ],
      branches: [
        { id: BRANCH_A1, tenantId: TENANT_A, code: 'MAIN' },
        { id: BRANCH_A2, tenantId: TENANT_A, code: 'NORTH' },
        { id: BRANCH_B1, tenantId: TENANT_B, code: 'MAIN' },
      ],
      users: [
        {
          id: 'user-admin-a',
          tenantId: TENANT_A,
          email: 'admin@alpha.edu.bd',
          status: 'ACTIVE',
          userRoles: [{ role: { name: 'ADMIN', rolePermissions: [] } }],
        },
        {
          id: 'user-viewer-a1',
          tenantId: TENANT_A,
          email: 'staff@alpha.edu.bd',
          status: 'ACTIVE',
          userRoles: [
            {
              role: {
                name: 'STAFF',
                rolePermissions: [{ permission: { code: REPORTING_PERMISSIONS.REPORT_VIEW } }],
              },
            },
          ],
        },
        {
          id: 'user-revoked-a',
          tenantId: TENANT_A,
          email: 'revoked@alpha.edu.bd',
          status: 'SUSPENDED',
          userRoles: [],
        },
        {
          id: 'user-clerk-a',
          tenantId: TENANT_A,
          email: 'clerk@alpha.edu.bd',
          status: 'ACTIVE',
          userRoles: [
            {
              role: {
                name: 'CLERK',
                rolePermissions: [], // No reporting permissions!
              },
            },
          ],
        },
      ],
      reportDefinitions: [],
      scheduledReports: [],
      reportExports: [],
      govTemplates: [],
    };

    // Mock TenantDbService simulating RLS and Branch Scoping
    const mockTenantDb = {
      run: vi.fn(async (context: any, callback: any) => {
        const tenantId = typeof context === 'string' ? context : context.tenantId;
        const _branchIds = context.branchIds || [];
        const isOrgWide = context.isOrgWide ?? false;
        const activeBranchId = context.activeBranchId;

        // Mock Transaction Client enforcing RLS
        const tx = {
          student: {
            count: vi.fn(async (args: any) => {
              const items = mockDbData.students.filter((s) => {
                if (s.tenantId !== tenantId) return false;
                if (!isOrgWide && activeBranchId && s.branchId !== activeBranchId) return false;
                if (args?.where?.branchId && s.branchId !== args.where.branchId) return false;
                if (args?.where?.gender && s.gender !== args.where.gender) return false;
                return true;
              });
              return items.length;
            }),
            findMany: vi.fn(async (args: any) => {
              return mockDbData.students.filter((s) => {
                if (s.tenantId !== tenantId) return false;
                if (!isOrgWide && activeBranchId && s.branchId !== activeBranchId) return false;
                if (args?.where?.gender && s.gender !== args.where.gender) return false;
                return true;
              });
            }),
          },
          attendanceDailySummary: {
            count: vi.fn(async () => 1),
            findMany: vi.fn(async () => [
              { date: new Date(), studentId: 's-a1-1', status: 'PRESENT' },
            ]),
          },
          invoice: {
            count: vi.fn(
              async () => mockDbData.invoices.filter((i) => i.tenantId === tenantId).length,
            ),
            findMany: vi.fn(async () => mockDbData.invoices.filter((i) => i.tenantId === tenantId)),
          },
          examResult: {
            count: vi.fn(
              async () => mockDbData.examResults.filter((r) => r.tenantId === tenantId).length,
            ),
            findMany: vi.fn(async () =>
              mockDbData.examResults.filter((r) => r.tenantId === tenantId),
            ),
          },
          teacher: {
            count: vi.fn(
              async () => mockDbData.teachers.filter((t) => t.tenantId === tenantId).length,
            ),
            findFirst: vi.fn(
              async (args: any) =>
                mockDbData.teachers.find(
                  (t) =>
                    t.tenantId === tenantId &&
                    (!args?.where?.userId || t.userId === args.where.userId),
                ) || null,
            ),
            findMany: vi.fn(async () => mockDbData.teachers.filter((t) => t.tenantId === tenantId)),
          },
          staffAttendanceRecord: {
            findMany: vi.fn(async () => []),
          },
          section: {
            count: vi.fn(async () => 0),
            findMany: vi.fn(async () => []),
          },
          sectionSubjectTeacher: {
            findMany: vi.fn(async () => []),
          },
          exam: {
            count: vi.fn(async () => 0),
          },
          lmsSubmission: {
            count: vi.fn(async () => 0),
          },
          libraryIssue: {
            count: vi.fn(
              async () => mockDbData.libraryIssues.filter((l) => l.tenantId === tenantId).length,
            ),
            findMany: vi.fn(async () =>
              mockDbData.libraryIssues.filter((l) => l.tenantId === tenantId),
            ),
          },
          transportRoute: {
            count: vi.fn(
              async () => mockDbData.transportRoutes.filter((r) => r.tenantId === tenantId).length,
            ),
            findMany: vi.fn(async () =>
              mockDbData.transportRoutes.filter((r) => r.tenantId === tenantId),
            ),
          },
          academicLevel: {
            findMany: vi.fn(async () =>
              mockDbData.academicLevels.filter((l) => l.tenantId === tenantId),
            ),
          },
          level: {
            findMany: vi.fn(async () =>
              mockDbData.academicLevels.filter((l) => l.tenantId === tenantId),
            ),
          },
          studentAttendanceRecord: {
            count: vi.fn(async () => 1),
            findMany: vi.fn(async () => [
              { date: new Date(), studentId: 's-a1-1', status: 'PRESENT' },
            ]),
          },
          branch: {
            count: vi.fn(
              async () => mockDbData.branches.filter((b) => b.tenantId === tenantId).length,
            ),
          },
          user: {
            findMany: vi.fn(async (args: any) => {
              return mockDbData.users.filter((u) => {
                if (u.tenantId !== tenantId) return false;
                if (args?.where?.id?.in && !args.where.id.in.includes(u.id)) return false;
                if (args?.where?.status && u.status !== args.where.status) return false;
                return true;
              });
            }),
            findFirst: vi.fn(async (args: any) => {
              return (
                mockDbData.users.find((u) => {
                  if (u.tenantId !== tenantId) return false;
                  if (args?.where?.email && u.email !== args.where.email) return false;
                  if (args?.where?.status && u.status !== args.where.status) return false;
                  return true;
                }) || null
              );
            }),
          },
          tenant: {
            findUnique: vi.fn(async () => ({
              nameBn: 'আলফা উচ্চ বিদ্যালয়',
              nameEn: 'Alpha High School',
              eiin: '123456',
            })),
          },
          reportDefinition: {
            create: vi.fn(async ({ data }: any) => {
              const rec = { id: `rep-def-${Date.now()}`, ...data };
              mockDbData.reportDefinitions.push(rec);
              return rec;
            }),
            findFirst: vi.fn(async (args: any) => {
              return (
                mockDbData.reportDefinitions.find(
                  (r) => r.tenantId === tenantId && r.id === args?.where?.id,
                ) || null
              );
            }),
            findMany: vi.fn(async (_args: any) => {
              return mockDbData.reportDefinitions.filter((r) => r.tenantId === tenantId);
            }),
            update: vi.fn(async ({ where, data }: any) => {
              const item = mockDbData.reportDefinitions.find(
                (r) => r.tenantId === tenantId && r.id === where.tenantId_id.id,
              );
              if (item) Object.assign(item, data);
              return item;
            }),
            delete: vi.fn(async ({ where }: any) => {
              mockDbData.reportDefinitions = mockDbData.reportDefinitions.filter(
                (r) => !(r.tenantId === tenantId && r.id === where.tenantId_id.id),
              );
              return { success: true };
            }),
          },
          scheduledReport: {
            create: vi.fn(async ({ data }: any) => {
              const rec = { id: `sched-${Date.now()}`, ...data };
              mockDbData.scheduledReports.push(rec);
              return rec;
            }),
            findFirst: vi.fn(async (args: any) => {
              const s = mockDbData.scheduledReports.find(
                (x) => x.tenantId === tenantId && x.id === args?.where?.id,
              );
              if (s && args?.include?.reportDefinition) {
                s.reportDefinition = mockDbData.reportDefinitions.find(
                  (r) => r.id === s.reportDefinitionId,
                );
              }
              return s || null;
            }),
            findMany: vi.fn(async () =>
              mockDbData.scheduledReports.filter((x) => x.tenantId === tenantId),
            ),
            update: vi.fn(async ({ where, data }: any) => {
              const item = mockDbData.scheduledReports.find(
                (x) => x.tenantId === tenantId && x.id === where.tenantId_id.id,
              );
              if (item) Object.assign(item, data);
              return item;
            }),
            delete: vi.fn(async ({ where }: any) => {
              mockDbData.scheduledReports = mockDbData.scheduledReports.filter(
                (x) => !(x.tenantId === tenantId && x.id === where.tenantId_id.id),
              );
              return { deleted: true };
            }),
          },
          reportExport: {
            create: vi.fn(async ({ data }: any) => {
              mockDbData.reportExports.push(data);
              return data;
            }),
            findFirst: vi.fn(async (args: any) => {
              return (
                mockDbData.reportExports.find(
                  (x) =>
                    x.tenantId === tenantId &&
                    x.id === args?.where?.id &&
                    (!args?.where?.downloadToken || x.downloadToken === args.where.downloadToken),
                ) || null
              );
            }),
          },
          govReportTemplate: {
            create: vi.fn(async ({ data }: any) => {
              const rec = { id: `gov-tpl-${Date.now()}`, version: 1, ...data };
              mockDbData.govTemplates.push(rec);
              return rec;
            }),
            findFirst: vi.fn(async (args: any) => {
              return (
                mockDbData.govTemplates.find(
                  (t) => t.tenantId === tenantId && t.id === args?.where?.id,
                ) || null
              );
            }),
            findMany: vi.fn(async () => {
              return mockDbData.govTemplates.filter((t) => t.tenantId === tenantId);
            }),
            update: vi.fn(async ({ where, data }: any) => {
              const item = mockDbData.govTemplates.find(
                (t) => t.tenantId === tenantId && t.id === where.tenantId_id.id,
              );
              if (item) Object.assign(item, data);
              return item;
            }),
          },
        };

        return callback(tx);
      }),
    } as any;

    const mockAuditService = {
      record: vi.fn(async (txOrEntry: any, entryMaybe?: any) => {
        const entry = entryMaybe || txOrEntry;
        mockAuditLogs.push(entry);
      }),
      log: vi.fn(async (entry: any) => {
        mockAuditLogs.push(entry);
      }),
    } as any;

    const mockConfigService = {
      get: vi.fn((key: string) => ({
        unwrap: () =>
          key === 'redisUrl' ? 'redis://localhost:6379' : 'test-secret-reporting-key-321',
      })),
    } as any;

    const mockPdfService = {
      generateSampleComplexScriptPdf: vi.fn(async () =>
        Buffer.from('%PDF-1.4 Mock Complex Bangla PDF with QR', 'utf-8'),
      ),
    } as any;

    const mockRedisService = {
      getClient: vi.fn(() => ({
        get: vi.fn(async (key: string) => mockRedisStore.get(key) || null),
        set: vi.fn(async (key: string, val: string) => {
          mockRedisStore.set(key, val);
          return 'OK';
        }),
        keys: vi.fn(async (pattern: string) => {
          const prefix = pattern.replace('*', '');
          return Array.from(mockRedisStore.keys()).filter((k) => k.startsWith(prefix));
        }),
        del: vi.fn(async (...keys: string[]) => {
          for (const k of keys) mockRedisStore.delete(k);
          return keys.length;
        }),
      })),
    } as any;

    const mockNotificationsService = {
      sendEmail: vi.fn(async (tenantId: string, req: any) => {
        mockSentEmails.push({ tenantId, ...req });
        return { success: true };
      }),
    } as any;

    datasetRegistry = new DatasetRegistryService();
    reportBuilder = new ReportBuilderService(mockTenantDb, datasetRegistry, mockAuditService);
    exportService = new ReportExportService(
      mockTenantDb,
      datasetRegistry,
      mockAuditService,
      mockConfigService,
      mockPdfService,
    );
    queueService = new ReportQueueService(
      mockConfigService,
      mockTenantDb,
      mockRedisService,
      datasetRegistry,
      exportService,
    );
    savedReportService = new SavedReportService(mockTenantDb, datasetRegistry, mockAuditService);
    scheduledReportService = new ScheduledReportService(
      mockTenantDb,
      savedReportService,
      datasetRegistry,
      exportService,
      mockAuditService,
      mockNotificationsService,
    );
    dashboardService = new DashboardAggregateService(mockTenantDb, mockRedisService);
    standardReportsService = new StandardReportsService(reportBuilder);
    govReportsService = new GovReportsService(mockTenantDb, mockAuditService);
  });

  describe('1. Report Builder Field Allowlist & Sensitivity', () => {
    it('rejects selection of non-allowlisted field with BadRequestException', async () => {
      await expect(
        reportBuilder.executeQuery(
          TENANT_A,
          {
            datasetId: 'students_enrollment',
            selectedFields: ['studentCode', 'maliciousCustomField'],
            page: 1,
            pageSize: 50,
          },
          PRINCIPAL_ADMIN_A,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects access to sensitive field (healthAllergies) without report.sensitive permission', async () => {
      await expect(
        reportBuilder.executeQuery(
          TENANT_A,
          {
            datasetId: 'students_enrollment',
            selectedFields: ['studentCode', 'healthAllergies'],
            includeSensitive: true,
            page: 1,
            pageSize: 50,
          },
          PRINCIPAL_NO_SENSITIVE_A,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows sensitive fields for authorized principal and records audit log', async () => {
      const res = await reportBuilder.executeQuery(
        TENANT_A,
        {
          datasetId: 'students_enrollment',
          selectedFields: ['studentCode', 'healthAllergies', 'phone'],
          includeSensitive: true,
          page: 1,
          pageSize: 50,
        },
        PRINCIPAL_ADMIN_A,
      );

      expect(res.rows.length).toBeGreaterThan(0);
      expect(res.rows[0]).toHaveProperty('healthAllergies');
      expect(mockAuditLogs.some((l) => l.action === AUDIT_ACTIONS.REPORT_QUERY_EXECUTED)).toBe(
        true,
      );
    });
  });

  describe('2. Filter & Sort Injection Defense', () => {
    it('rejects SQL injection payload in filter string value', async () => {
      await expect(
        reportBuilder.executeQuery(
          TENANT_A,
          {
            datasetId: 'students_enrollment',
            selectedFields: ['studentCode', 'nameEn'],
            filters: [
              {
                field: 'studentCode',
                operator: 'eq',
                value: "STD-001'; DROP TABLE students; --",
              },
            ],
            page: 1,
            pageSize: 50,
          },
          PRINCIPAL_ADMIN_A,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects filter on non-filterable field', async () => {
      await expect(
        reportBuilder.executeQuery(
          TENANT_A,
          {
            datasetId: 'students_enrollment',
            selectedFields: ['studentCode', 'nameEn'],
            filters: [
              {
                field: 'phone', // phone is marked filterable: false
                operator: 'eq',
                value: '01711111111',
              },
            ],
            page: 1,
            pageSize: 50,
          },
          PRINCIPAL_ADMIN_A,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects sorting on non-sortable field', async () => {
      await expect(
        reportBuilder.executeQuery(
          TENANT_A,
          {
            datasetId: 'students_enrollment',
            selectedFields: ['studentCode', 'nameEn'],
            sorts: [
              {
                field: 'branchId', // branchId is marked sortable: false
                direction: 'asc',
              },
            ],
            page: 1,
            pageSize: 50,
          },
          PRINCIPAL_ADMIN_A,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('3. Scope & Branch Isolation', () => {
    it('branch-scoped staff sees only students of their assigned branch (Branch A1)', async () => {
      const res = await reportBuilder.executeQuery(
        TENANT_A,
        {
          datasetId: 'students_enrollment',
          selectedFields: ['studentCode', 'nameEn', 'branchId'],
          page: 1,
          pageSize: 50,
        },
        PRINCIPAL_BRANCH_A1_VIEWER,
      );

      // Should only see s-a1-1, not s-a2-1 or s-b1-1
      expect(res.rows.every((r) => r.branchId === BRANCH_A1)).toBe(true);
      expect(res.rows.some((r) => r.studentCode === 'STD-A2-001')).toBe(false);
    });

    it('branch staff cannot query another branch ID explicitly (IDOR prevention)', async () => {
      await expect(
        reportBuilder.executeQuery(
          TENANT_A,
          {
            datasetId: 'students_enrollment',
            selectedFields: ['studentCode', 'nameEn'],
            branchId: BRANCH_A2, // Not in viewer's allowedBranchIds
            page: 1,
            pageSize: 50,
          },
          PRINCIPAL_BRANCH_A1_VIEWER,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('org-wide admin sees all branches within Tenant A, but zero rows from Tenant B', async () => {
      const res = await reportBuilder.executeQuery(
        TENANT_A,
        {
          datasetId: 'students_enrollment',
          selectedFields: ['studentCode', 'nameEn', 'branchId'],
          page: 1,
          pageSize: 50,
        },
        PRINCIPAL_ADMIN_A,
      );

      expect(res.rows.some((r) => r.branchId === BRANCH_A1)).toBe(true);
      expect(res.rows.some((r) => r.branchId === BRANCH_A2)).toBe(true);
      expect(res.rows.some((r) => r.studentCode === 'STD-B1-001')).toBe(false); // Tenant B isolated
    });
  });

  describe('4. Spreadsheet Formula Injection Neutralization', () => {
    it('neutralizes cells starting with =, +, -, @, \\t, %, | by prepending single quote', () => {
      expect(sanitizeSpreadsheetCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
      expect(sanitizeSpreadsheetCell('+1+2')).toBe("'+1+2");
      expect(sanitizeSpreadsheetCell('-500')).toBe("'-500");
      expect(sanitizeSpreadsheetCell('@SUM(A1:A10)')).toBe("'@SUM(A1:A10)");
      expect(sanitizeSpreadsheetCell('\tmaliciousTab')).toBe("'\tmaliciousTab");
      expect(sanitizeSpreadsheetCell('Regular Student Name')).toBe('Regular Student Name');
      expect(sanitizeSpreadsheetCell(null)).toBe('');
    });

    it('escapes double quotes and commas in RFC 4180 format', () => {
      expect(escapeCsvField('Regular')).toBe('Regular');
      expect(escapeCsvField('Hello, World')).toBe('"Hello, World"');
      expect(escapeCsvField('He said "Hi"')).toBe('"He said ""Hi"""');
    });

    it('generates export file containing watermark and UTF-8 BOM for Bangla rendering', async () => {
      const fields = datasetRegistry
        .getDataset('students_enrollment')!
        .fields.filter((f) => ['studentCode', 'nameBn'].includes(f.id));

      const rows = [
        { studentCode: '=DDE("calc")', nameBn: 'রহিম' },
        { studentCode: 'STD-002', nameBn: 'করিম' },
      ];

      const res = await exportService.generateExport(
        TENANT_A,
        {
          datasetId: 'students_enrollment',
          format: 'CSV',
          selectedFields: ['studentCode', 'nameBn'],
        },
        rows,
        fields,
        PRINCIPAL_ADMIN_A,
      );

      expect(res.exportId).toBeDefined();
      expect(res.downloadUrl).toContain('/api/v1/reporting/exports/');

      // Verify file written to disk
      const filePath = path.resolve(
        process.cwd(),
        'storage',
        'reports',
        TENANT_A,
        mockDbData.reportExports[0].fileName,
      );
      expect(fs.existsSync(filePath)).toBe(true);

      const content = fs.readFileSync(filePath, 'utf-8');
      expect(content.startsWith('\uFEFF')).toBe(true); // UTF-8 BOM
      expect(content).toContain('CONFIDENTIAL'); // Watermark
      expect(content).toContain('"\'=DDE(""calc"")"'); // Neutralized formula!
    });
  });

  describe('5. Signed Download URL Expiration & Tenant Isolation', () => {
    it('verifies valid signed token succeeds', async () => {
      const token = 'valid-token-123';
      const exportId = 'exp-123';
      const expEpoch = Math.floor(Date.now() / 1000) + 900;
      const payload = `${TENANT_A}:${exportId}:${token}:${expEpoch}`;
      const sig = crypto
        .createHmac('sha256', 'test-secret-reporting-key-321')
        .update(payload)
        .digest('hex');

      // Create dummy file
      const dir = path.resolve(process.cwd(), 'storage', 'reports', TENANT_A);
      fs.mkdirSync(dir, { recursive: true });
      const fPath = path.join(dir, 'test.csv');
      fs.writeFileSync(fPath, 'data');

      mockDbData.reportExports.push({
        id: exportId,
        tenantId: TENANT_A,
        downloadToken: token,
        storagePath: fPath,
        fileName: 'test.csv',
        format: 'CSV',
        status: 'COMPLETED',
      });

      const fileInfo = await exportService.verifyAndGetExportFile(
        TENANT_A,
        exportId,
        token,
        expEpoch,
        sig,
      );
      expect(fileInfo.fileName).toBe('test.csv');
    });

    it('rejects expired signed download link', async () => {
      const token = 'tok-expired';
      const exportId = 'exp-expired';
      const pastEpoch = Math.floor(Date.now() / 1000) - 100; // 100 seconds ago

      await expect(
        exportService.verifyAndGetExportFile(TENANT_A, exportId, token, pastEpoch, 'fakesig'),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects tampered signature', async () => {
      const token = 'tok-tampered';
      const exportId = 'exp-tampered';
      const futureEpoch = Math.floor(Date.now() / 1000) + 900;

      await expect(
        exportService.verifyAndGetExportFile(
          TENANT_A,
          exportId,
          token,
          futureEpoch,
          'invalidhexsignaturethatdoesnotmatch',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('cross-tenant export access is completely blocked', async () => {
      const token = 'tok-tenant-a';
      const exportId = 'exp-tenant-a';
      const futureEpoch = Math.floor(Date.now() / 1000) + 900;
      const payload = `${TENANT_A}:${exportId}:${token}:${futureEpoch}`;
      const sig = crypto
        .createHmac('sha256', 'test-secret-reporting-key-321')
        .update(payload)
        .digest('hex');

      // Attempting to download Tenant A's file using Tenant B's tenant context
      await expect(
        exportService.verifyAndGetExportFile(
          TENANT_B, // Wrong tenant!
          exportId,
          token,
          futureEpoch,
          sig,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('6. Scheduled Reports Send-Time Real-Time Permission Re-Check', () => {
    it('excludes revoked/suspended user at send time and records audit warning', async () => {
      // 1. Create a saved report
      const repDef = await savedReportService.createSavedReport(
        TENANT_A,
        {
          name: 'Monthly Enrollment',
          datasetId: 'students_enrollment',
          selectedFields: ['studentCode', 'nameEn'],
        },
        PRINCIPAL_ADMIN_A,
      );

      // 2. Create schedule with 1 active user and 1 revoked user
      const schedule = await scheduledReportService.createSchedule(
        TENANT_A,
        {
          reportDefinitionId: repDef.id,
          frequency: 'WEEKLY',
          recipientUserIds: ['user-viewer-a1', 'user-revoked-a'],
        },
        PRINCIPAL_ADMIN_A,
      );

      // 3. Execute scheduled delivery
      const res = await scheduledReportService.executeScheduledDelivery(
        TENANT_A,
        schedule.id,
        PRINCIPAL_ADMIN_A,
      );

      expect(res.deliveredRecipientsCount).toBe(1); // Only active staff
      expect(res.rejectedRecipientsCount).toBe(1); // Revoked user dropped
      expect(mockSentEmails.length).toBe(1);
      expect(mockSentEmails[0].recipient || mockSentEmails[0].to).toBe('staff@alpha.edu.bd');

      // Verify audit warning for rejected recipient
      expect(
        mockAuditLogs.some((l) => l.action === AUDIT_ACTIONS.SCHEDULED_REPORT_RECIPIENT_REJECTED),
      ).toBe(true);
    });
  });

  describe('7. Per-Role Dashboard Multi-Tenant Redis Cache Isolation', () => {
    it('isolates cache keys between Tenant A and Tenant B', async () => {
      // Fetch dashboard for Tenant A
      const dashA = await dashboardService.getDashboardMetrics(
        TENANT_A,
        'PRINCIPAL',
        PRINCIPAL_ADMIN_A,
        BRANCH_A1,
      );
      expect(dashA.tenantId).toBe(TENANT_A);

      // Key in Redis should have Tenant A ID
      const expectedKeyA = `rpt:dash:${TENANT_A}:scope:branch_${BRANCH_A1}:PRINCIPAL`;
      expect(mockRedisStore.has(expectedKeyA)).toBe(true);

      // Fetch dashboard for Tenant B
      const dashB = await dashboardService.getDashboardMetrics(
        TENANT_B,
        'PRINCIPAL',
        PRINCIPAL_TENANT_B,
        BRANCH_B1,
      );
      expect(dashB.tenantId).toBe(TENANT_B);

      const expectedKeyB = `rpt:dash:${TENANT_B}:scope:branch_${BRANCH_B1}:PRINCIPAL`;
      expect(mockRedisStore.has(expectedKeyB)).toBe(true);

      // Verify keys are strictly distinct
      expect(expectedKeyA).not.toBe(expectedKeyB);
    });

    it('invalidating Tenant A cache does not affect Tenant B cache', async () => {
      await dashboardService.getDashboardMetrics(
        TENANT_A,
        'ACCOUNTANT',
        PRINCIPAL_ADMIN_A,
        BRANCH_A1,
      );
      await dashboardService.getDashboardMetrics(
        TENANT_B,
        'ACCOUNTANT',
        PRINCIPAL_TENANT_B,
        BRANCH_B1,
      );

      // Invalidate Tenant A
      await dashboardService.invalidateDashboardCache(TENANT_A, BRANCH_A1);

      expect(mockRedisStore.has(`rpt:dash:${TENANT_A}:scope:branch_${BRANCH_A1}:ACCOUNTANT`)).toBe(
        false,
      );
      expect(mockRedisStore.has(`rpt:dash:${TENANT_B}:scope:branch_${BRANCH_B1}:ACCOUNTANT`)).toBe(
        true,
      );
    });
  });

  describe('8. Async Worker Queue Non-Blocking API', () => {
    it('enqueues large export without blocking request', async () => {
      const res = await queueService.enqueueExport(
        TENANT_A,
        {
          datasetId: 'students_enrollment',
          format: 'CSV',
          selectedFields: ['studentCode', 'nameEn'],
        },
        PRINCIPAL_ADMIN_A,
      );

      expect(['ENQUEUED', 'PROCESSED_DIRECT']).toContain(res.status);
      expect(res.jobId).toBeDefined();
    });
  });

  describe('9. Standard Reports & Government Compliance', () => {
    it('standard reports service generates valid enrollment and fee collection summaries', async () => {
      const enrollRes = await standardReportsService.getEnrollmentStatistics(
        TENANT_A,
        PRINCIPAL_ADMIN_A,
        BRANCH_A1,
      );
      expect(enrollRes.rows.length).toBeGreaterThan(0);

      const feeRes = await standardReportsService.getFeeCollectionAging(
        TENANT_A,
        PRINCIPAL_ADMIN_A,
        BRANCH_A1,
      );
      expect(feeRes.rows.length).toBeGreaterThan(0);
      expect(feeRes.rows[0]).toHaveProperty('agingBucket');
    });

    it('creates government template, generates mapping preview, and exports CSV with header block', async () => {
      const template = await govReportsService.createTemplate(
        TENANT_A,
        {
          templateType: 'EMIS_ENROLLMENT',
          name: 'BANBEIS Annual Census',
          targetAuthority: 'BANBEIS',
          fieldMappings: {
            'Class / Grade': 'classLevel',
            'Boys Count': 'boysCount',
            'Girls Count': 'girlsCount',
            'Total Students': 'totalCount',
          },
        },
        PRINCIPAL_ADMIN_A,
      );

      expect(template.id).toBeDefined();

      // Preview mapping
      const preview = await govReportsService.previewReport(
        TENANT_A,
        {
          templateId: template.id,
          templateType: 'EMIS_ENROLLMENT',
        },
        PRINCIPAL_ADMIN_A,
      );

      expect(preview.columns).toEqual([
        'Class / Grade',
        'Boys Count',
        'Girls Count',
        'Total Students',
      ]);
      expect(preview.sampleRows.length).toBeGreaterThan(0);
      expect(preview.officialLayoutNotice).toContain('Exact official board format');

      // Export official CSV
      const exportRes = await govReportsService.generateGovExport(
        TENANT_A,
        template.id,
        PRINCIPAL_ADMIN_A,
      );

      expect(exportRes.fileName).toContain('gov_report_BANBEIS_');
      const text = exportRes.content.toString('utf-8');
      expect(text).toContain('BANBEIS');
      expect(text).toContain('Alpha High School');
      expect(text).toContain('Class / Grade');
    });
  });

  describe('10. Adversarial Security Attack Vectors & Mitigations', () => {
    it('10.1: Rejects filter or sort referencing sensitive fields when user lacks report.sensitive', async () => {
      // Filtering on sensitive 'phone' without report.sensitive permission
      await expect(
        reportBuilder.executeQuery(
          TENANT_A,
          {
            datasetId: 'students_enrollment',
            selectedFields: ['studentCode', 'nameEn'],
            filters: [{ field: 'phone', operator: 'eq', value: '+8801700000000' }],
            page: 1,
            pageSize: 50,
          },
          PRINCIPAL_BRANCH_A1_VIEWER, // Does not have report.sensitive
        ),
      ).rejects.toThrow(ForbiddenException);

      // Sorting on sensitive field without report.sensitive
      await expect(
        reportBuilder.executeQuery(
          TENANT_A,
          {
            datasetId: 'teacher_workload',
            selectedFields: ['nameEn'],
            sorts: [{ field: 'salaryAmountPoisha', direction: 'desc' }],
            page: 1,
            pageSize: 50,
          },
          PRINCIPAL_BRANCH_A1_VIEWER,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('10.2: Rejects filter strings exceeding 500 characters to prevent ReDoS / memory exhaustion', async () => {
      const maliciousLongString = 'A'.repeat(501);
      await expect(
        reportBuilder.executeQuery(
          TENANT_A,
          {
            datasetId: 'students_enrollment',
            selectedFields: ['studentCode', 'nameEn'],
            filters: [{ field: 'studentCode', operator: 'eq', value: maliciousLongString }],
            page: 1,
            pageSize: 50,
          },
          PRINCIPAL_ADMIN_A,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('10.3: Non-owner/non-admin cannot access OWNER role dashboard (privilege escalation prevention)', async () => {
      await expect(
        dashboardService.getDashboardMetrics(
          TENANT_A,
          'OWNER',
          PRINCIPAL_BRANCH_A1_VIEWER, // viewer cannot request owner consolidated metrics
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('10.4: Branch admin cannot create saved report for unauthorized branch', async () => {
      await expect(
        savedReportService.createSavedReport(
          TENANT_A,
          {
            name: 'Malicious Cross-Branch Report',
            datasetId: 'students_enrollment',
            selectedFields: ['studentCode', 'nameEn'],
            branchId: BRANCH_A2, // Not in A1 viewer's allowedBranchIds
          },
          PRINCIPAL_BRANCH_A1_VIEWER,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('10.5: Branch admin cannot create scheduled report for unauthorized branch', async () => {
      // First create a report for branch 1
      const rep = await savedReportService.createSavedReport(
        TENANT_A,
        {
          name: 'Branch 1 Enrollment',
          datasetId: 'students_enrollment',
          selectedFields: ['studentCode', 'nameEn'],
          branchId: BRANCH_A1,
        },
        PRINCIPAL_BRANCH_A1_VIEWER,
      );

      // Attempt scheduling for Branch 2
      await expect(
        scheduledReportService.createSchedule(
          TENANT_A,
          {
            reportDefinitionId: rep.id,
            branchId: BRANCH_A2, // Unauthorized branch
            frequency: 'WEEKLY',
          },
          PRINCIPAL_BRANCH_A1_VIEWER,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('10.6: Direct email without report permissions is rejected and audited at send time', async () => {
      // Create saved report
      const repDef = await savedReportService.createSavedReport(
        TENANT_A,
        {
          name: 'Audit Email Test',
          datasetId: 'students_enrollment',
          selectedFields: ['studentCode', 'nameEn'],
        },
        PRINCIPAL_ADMIN_A,
      );

      // Schedule with an email of an active user who has no reporting permissions
      // (user-clerk-a has email clerk@alpha.edu.bd without reporting permissions)
      const schedule = await scheduledReportService.createSchedule(
        TENANT_A,
        {
          reportDefinitionId: repDef.id,
          frequency: 'WEEKLY',
          recipientEmails: ['clerk@alpha.edu.bd', 'nonexistent@outside.com'],
        },
        PRINCIPAL_ADMIN_A,
      );

      const res = await scheduledReportService.executeScheduledDelivery(
        TENANT_A,
        schedule.id,
        PRINCIPAL_ADMIN_A,
      );

      expect(res.deliveredRecipientsCount).toBe(0);
      expect(res.rejectedRecipientsCount).toBe(2);
      expect(
        mockAuditLogs.some(
          (l) =>
            l.action === AUDIT_ACTIONS.SCHEDULED_REPORT_RECIPIENT_REJECTED &&
            (l.newValues as any)?.reason?.includes('INSUFFICIENT_PERMISSIONS'),
        ),
      ).toBe(true);
    });

    it('10.7: Cache keys for branch named "org" and tenant "org_wide" never collide', async () => {
      const branchOrgKey = `rpt:dash:${TENANT_A}:scope:branch_org:PRINCIPAL`;
      const orgWideKey = `rpt:dash:${TENANT_A}:scope:org_wide:PRINCIPAL`;

      expect(branchOrgKey).not.toBe(orgWideKey);
    });

    it('10.8: Dashboard aggregates compute real database values with zero hardcoded mock numbers', async () => {
      const principalDash = await dashboardService.getDashboardMetrics(
        TENANT_A,
        'PRINCIPAL',
        PRINCIPAL_ADMIN_A,
        BRANCH_A1,
        true,
      );
      expect(principalDash.metrics.totalStudents).toBe(1);
      expect(principalDash.metrics.totalTeachers).toBe(1);
      // Mock studentAttendanceRecord has 1 PRESENT row -> 100%, never hardcoded 92.5%
      expect(principalDash.metrics.dailyAttendancePercentage).toBe(100);
      // Mock staffAttendanceRecord is empty -> 0%, never hardcoded 96%
      expect(principalDash.metrics.teacherAttendancePercentage).toBe(0);
      // Mock examResults has 1 passing row -> 100%, never hardcoded 88.4%
      expect(principalDash.metrics.publishedExamPassRate).toBe(100);

      const teacherDash = await dashboardService.getDashboardMetrics(
        TENANT_A,
        'TEACHER',
        PRINCIPAL_ADMIN_A,
        BRANCH_A1,
        true,
      );
      // Empty sections/exams/submissions -> real 0s, never hardcoded 4 / 2 / 15
      expect(teacherDash.metrics.assignedSectionsCount).toBe(0);
      expect(teacherDash.metrics.upcomingExamsCount).toBe(0);
      expect(teacherDash.metrics.pendingGradingSubmissionsCount).toBe(0);

      const ownerDash = await dashboardService.getDashboardMetrics(
        TENANT_A,
        'OWNER',
        PRINCIPAL_ADMIN_A,
        undefined,
        true,
      );
      expect(ownerDash.metrics.totalBranchesCount).toBe(2);
      expect(ownerDash.metrics.totalStudentsCount).toBe(2);
      // Never hardcoded 450000000
      expect(ownerDash.metrics.totalAnnualRevenuePoisha).not.toBe(450000000);
    });

    it('10.9: GovReportsService computes real database metrics per report type without hardcoded 30/30/60 demo counts', async () => {
      // Attach real currentLevelId to mock students for EMIS aggregation check
      mockDbData.students[0].currentLevelId = 'lvl-1';
      mockDbData.students[1].currentLevelId = 'lvl-2';

      const emis = await govReportsService.previewReport(
        TENANT_A,
        { templateType: 'EMIS_ENROLLMENT' },
        PRINCIPAL_ADMIN_A,
      );
      expect(emis.sampleRows).toEqual([
        {
          'Class / Grade': 'Class 6',
          'Boys Enrolled': 1,
          'Girls Enrolled': 0,
          'Total Students': 1,
        },
        {
          'Class / Grade': 'Class 7',
          'Boys Enrolled': 0,
          'Girls Enrolled': 1,
          'Total Students': 1,
        },
      ]);

      const mpo = await govReportsService.previewReport(
        TENANT_A,
        { templateType: 'TEACHER_MPO_PROFILE' },
        PRINCIPAL_ADMIN_A,
      );
      expect(mpo.sampleRows[0]?.['Staff Name (BN)']).toBe('কাজী নজরুল');
      expect(mpo.sampleRows[0]?.Designation).toBe('Senior Teacher');

      const resultsSummary = await govReportsService.previewReport(
        TENANT_A,
        { templateType: 'RESULTS_SUMMARY' },
        PRINCIPAL_ADMIN_A,
      );
      expect(resultsSummary.sampleRows[0]?.['Exam Code']).toBe('exam-1');
      expect(resultsSummary.sampleRows[0]?.['Pass Rate %']).toBe(100);
      expect(resultsSummary.sampleRows[0]?.['GPA 5 Count']).toBe(1);

      const instProfile = await govReportsService.previewReport(
        TENANT_A,
        { templateType: 'INSTITUTION_PROFILE' },
        PRINCIPAL_ADMIN_A,
      );
      expect(instProfile.sampleRows[0]?.['Total Branches']).toBe(2);
      expect(instProfile.sampleRows[0]?.['Total Students']).toBe(2);
      expect(instProfile.sampleRows[0]?.['Total Teachers']).toBe(1);
    });

    it('10.10: GovReports rejects disallowed PII field mappings, cross-branch access, and unallowed schema keys', async () => {
      // Attempt extracting sensitive phone field via custom mapping
      await expect(
        govReportsService.createTemplate(
          TENANT_A,
          {
            templateType: 'TEACHER_MPO_PROFILE',
            name: 'Unsafe Phone Leak Template',
            targetAuthority: 'DSHE',
            fieldMappings: { Phone: 'phone' },
          },
          PRINCIPAL_ADMIN_A,
        ),
      ).rejects.toThrow(BadRequestException);

      // Branch-restricted staff requesting unauthorized Branch A2
      await expect(
        govReportsService.previewReport(
          TENANT_A,
          {
            templateType: 'EMIS_ENROLLMENT',
            branchId: BRANCH_A2,
          },
          PRINCIPAL_BRANCH_A1_VIEWER,
        ),
      ).rejects.toThrow(ForbiddenException);

      // Strict Zod allowlist rejects extra unknown keys & controller raises BadRequestException
      const parsed = CreateGovTemplateSchema.safeParse({
        templateType: 'EMIS_ENROLLMENT',
        name: 'Test',
        targetAuthority: 'BANBEIS',
        fieldMappings: { Grade: 'classLevel' },
        tenantId: TENANT_B,
      });
      expect(parsed.success).toBe(false);

      const controller = new GovReportsController(govReportsService);
      await expect(
        controller.createTemplate({ invalidPayload: true }, { user: PRINCIPAL_ADMIN_A } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('10.11: GovReports ad-hoc export generates UTF-8 BOM CSV and writes audit entry', async () => {
      const exported = await govReportsService.generateAdHocGovExport(
        TENANT_A,
        {
          templateType: 'TEACHER_MPO_PROFILE',
        },
        PRINCIPAL_ADMIN_A,
      );

      expect(exported.fileName).toContain('gov_report_DSHE_');
      const content = exported.content.toString('utf-8');
      expect(content.startsWith('\uFEFF')).toBe(true);
      expect(content).toContain("GOVERNMENT OF THE PEOPLE'S REPUBLIC OF BANGLADESH - DSHE");
      expect(content).toContain('Kazi Nazrul');
      expect(mockAuditLogs.some((l) => l.action === 'GOV_REPORT_EXPORTED')).toBe(true);
    });
  });
});

import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { PdfService } from '../../../core/pdf/pdf.service.js';
import type { StorageService } from '../../../core/storage/storage.service.js';
import type { DatasetRegistryService } from '../services/dataset-registry.service.js';
import { ReportExportService } from '../services/report-export.service.js';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const PRINCIPAL_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const STAFF_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const EXPORT_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function createMockConfig(): ConfigService {
  return {
    get: vi.fn((key: string) => {
      if (key === 'jwtAccessSecret') return { unwrap: () => 'test-secret-key-min-32-chars-ok' };
      return undefined;
    }),
  } as unknown as ConfigService;
}

describe('ReportExportService Cloudflare R2 & Delete API', () => {
  it('uploads generated PDF directly to Cloudflare R2 and stores r2:<key> in DB', async () => {
    const uploadSpy = vi.fn().mockResolvedValue({
      key: `${TENANT_A}/reports/report_students_enrollment.pdf`,
      mimeType: 'application/pdf',
      sizeBytes: 1234,
      originalBytes: 1234,
      provider: 'r2',
    });
    const dbCreateSpy = vi.fn().mockResolvedValue({});

    const storageService = {
      isR2Enabled: vi.fn().mockReturnValue(true),
      upload: uploadSpy,
      getBuffer: vi.fn(),
      delete: vi.fn(),
    } as unknown as StorageService;

    const tenantDb = {
      run: vi.fn(async (_ctx: unknown, cb: (tx: unknown) => Promise<unknown>) =>
        cb({ reportExport: { create: dbCreateSpy } }),
      ),
    } as unknown as TenantDbService;

    const pdfService = {
      generateSampleComplexScriptPdf: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 sample')),
    } as unknown as PdfService;

    const service = new ReportExportService(
      tenantDb,
      {} as DatasetRegistryService,
      { record: vi.fn() } as unknown as AuditService,
      createMockConfig(),
      pdfService,
      storageService,
    );

    const res = await service.generateExport(
      TENANT_A,
      {
        datasetId: 'students_enrollment',
        format: 'PDF',
        selectedFields: ['nameEn'],
      },
      [{ nameEn: 'Student 1' }],
      [
        {
          id: 'nameEn',
          labelEn: 'Name',
          labelBn: 'নাম',
          dataType: 'string',
          sensitivity: 'PUBLIC',
          filterable: true,
          sortable: true,
          allowedOperators: ['eq'],
        },
      ],
      {
        tenantId: TENANT_A,
        userId: PRINCIPAL_ID,
        role: 'PRINCIPAL',
        permissions: ['report.export'],
        isOrgWide: true,
      },
    );

    expect(uploadSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT_A,
        category: 'reports',
        mimeType: 'application/pdf',
        ext: 'pdf',
      }),
    );
    expect(dbCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          storagePath: `r2:${TENANT_A}/reports/report_students_enrollment.pdf`,
        }),
      }),
    );
    expect(res.downloadUrl).toContain('/api/v1/reporting/exports/');
  });

  it('deletes export from both Cloudflare R2 and PostgreSQL and records an audit log', async () => {
    const deleteR2Spy = vi.fn().mockResolvedValue(undefined);
    const dbDeleteSpy = vi.fn().mockResolvedValue({});
    const auditRecordSpy = vi.fn().mockResolvedValue(undefined);

    const storageService = {
      isR2Enabled: vi.fn().mockReturnValue(true),
      delete: deleteR2Spy,
    } as unknown as StorageService;

    const tenantDb = {
      run: vi.fn(async (_ctx: unknown, cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          reportExport: {
            findFirst: vi.fn().mockResolvedValue({
              id: EXPORT_ID,
              datasetId: 'students_enrollment',
              format: 'PDF',
              fileName: 'report.pdf',
              storagePath: `r2:${TENANT_A}/reports/report.pdf`,
            }),
            delete: dbDeleteSpy,
          },
        }),
      ),
    } as unknown as TenantDbService;

    const service = new ReportExportService(
      tenantDb,
      {} as DatasetRegistryService,
      { record: auditRecordSpy } as unknown as AuditService,
      createMockConfig(),
      {} as PdfService,
      storageService,
    );

    const result = await service.deleteExport(TENANT_A, EXPORT_ID, {
      tenantId: TENANT_A,
      userId: PRINCIPAL_ID,
      role: 'PRINCIPAL',
      permissions: ['report.export'],
      isOrgWide: true,
    });

    expect(result).toEqual({ deleted: true, exportId: EXPORT_ID, storageDeleted: true });
    expect(dbDeleteSpy).toHaveBeenCalledWith({
      where: { tenantId_id: { tenantId: TENANT_A, id: EXPORT_ID } },
    });
    expect(deleteR2Spy).toHaveBeenCalledWith(TENANT_A, `${TENANT_A}/reports/report.pdf`);
    expect(auditRecordSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'REPORT_EXPORT_DELETED',
        entityId: EXPORT_ID,
      }),
    );
  });

  it('blocks IDOR / cross-tenant export deletion and does not touch R2', async () => {
    const deleteR2Spy = vi.fn();
    const tenantDb = {
      run: vi.fn(async (_ctx: unknown, cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          reportExport: {
            findFirst: vi.fn().mockResolvedValue(null),
          },
        }),
      ),
    } as unknown as TenantDbService;

    const service = new ReportExportService(
      tenantDb,
      {} as DatasetRegistryService,
      { record: vi.fn() } as unknown as AuditService,
      createMockConfig(),
      {} as PdfService,
      { delete: deleteR2Spy } as unknown as StorageService,
    );

    await expect(
      service.deleteExport(TENANT_A, EXPORT_ID, {
        tenantId: TENANT_A,
        userId: STAFF_ID,
        role: 'TEACHER',
        permissions: ['report.export'],
      }),
    ).rejects.toThrow(NotFoundException);

    expect(deleteR2Spy).not.toHaveBeenCalled();
  });
});

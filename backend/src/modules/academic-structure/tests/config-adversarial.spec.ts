import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import {
  sanitizeIdentifierCode,
  sanitizeUnicodeText,
  safeCodeString,
  safeUnicodeString,
} from '../../../core/validation/unicode-sanitizer.js';
import { BrandingService } from '../../branding/services/branding.service.js';
import { GradeScaleService } from '../../grading/services/grade-scale.service.js';
import { FeeStructureService } from '../../fee-structure/services/fee-structure.service.js';
import { AcademicTemplateService } from '../services/template.service.js';
import { FixedPoint } from '../../grading/engine/fixed-point.js';
import { calculateOverallResult } from '../../grading/engine/gpa-calculator.js';
import { PdfService } from '../../../core/pdf/pdf.service.js';
import { I18nService } from '../../../core/i18n/i18n.service.js';
import { wrapSecret } from '../../../core/config/secret.js';

describe('Adversarial & Regression Review: Academic Structure, Grading, Fee Structure & Branding/PDF', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const _TENANT_B = '22222222-2222-2222-2222-222222222222';
  const ACTOR_ID = '33333333-3333-3333-3333-333333333333';
  const APP_SECRET = 'super-secret-key-that-is-at-least-32-characters-long';

  // ============================================================================
  // Finding 1: Path Traversal on Branding Asset URL
  // ============================================================================
  describe('Finding 1: Path Traversal on Branding Asset Retrieval', () => {
    const mockConfigService = {
      get: vi.fn((key: string) => {
        if (key === 'jwtAccessSecret') return wrapSecret(APP_SECRET);
        return undefined;
      }),
    } as unknown as ConfigService;

    const service = new BrandingService(
      {} as unknown as TenantDbService,
      {} as unknown as AuditService,
      mockConfigService,
    );

    it('rejects path traversal attempts in tenantId with BadRequestException', () => {
      expect(() => {
        service.serveSignedFile(
          '../../etc',
          'valid-logo.png',
          Math.floor(Date.now() / 1000) + 3600,
          'sig',
        );
      }).toThrow(BadRequestException);
    });

    it('rejects path traversal attempts in fileName with slashes or backslashes', () => {
      expect(() => {
        service.serveSignedFile(
          TENANT_A,
          '../../etc/passwd.png',
          Math.floor(Date.now() / 1000) + 3600,
          'sig',
        );
      }).toThrow(BadRequestException);

      expect(() => {
        service.serveSignedFile(
          TENANT_A,
          'subdir/file.png',
          Math.floor(Date.now() / 1000) + 3600,
          'sig',
        );
      }).toThrow(BadRequestException);
    });

    it('rejects non-image file extensions even if given a valid signature', () => {
      expect(() => {
        service.serveSignedFile(
          TENANT_A,
          'config.json',
          Math.floor(Date.now() / 1000) + 3600,
          'sig',
        );
      }).toThrow(BadRequestException);
    });
  });

  // ============================================================================
  // Finding 2: Cross-Tenant Foreign Key & Resource Injection in Fee Structure
  // ============================================================================
  describe('Finding 2: Cross-Tenant Resource Injection in Fee Structure', () => {
    it('rejects adding fee plan item with levelId belonging to another tenant', async () => {
      const mockTx = {
        feePlan: {
          findFirst: vi.fn(async () => ({ id: 'plan-1', isLocked: false })),
        },
        feeHead: {
          findFirst: vi.fn(async () => ({ id: 'head-1' })),
        },
        level: {
          // Returns null because levelId belongs to Tenant B
          findFirst: vi.fn(async () => null),
        },
      };

      const mockTenantDb = {
        run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => unknown) => cb(mockTx)),
      } as unknown as TenantDbService;

      const service = new FeeStructureService(mockTenantDb, {} as unknown as AuditService);

      await expect(
        service.addFeePlanItem(
          TENANT_A,
          'plan-1',
          {
            feeHeadId: '11111111-0000-0000-0000-000000000001',
            levelId: '22222222-0000-0000-0000-000000000002', // Foreign level
            amount: 50000n,
          },
          ACTOR_ID,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects discount rule referencing fee heads of another tenant in applicableFeeHeadIds', async () => {
      const mockTx = {
        feePlan: {
          findFirst: vi.fn(async () => ({ id: 'plan-1', isLocked: false })),
        },
        feeHead: {
          // Finds 0 heads because the ID belongs to Tenant B
          findMany: vi.fn(async () => []),
        },
      };

      const mockTenantDb = {
        run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => unknown) => cb(mockTx)),
      } as unknown as TenantDbService;

      const service = new FeeStructureService(mockTenantDb, {} as unknown as AuditService);

      await expect(
        service.addDiscountRule(
          TENANT_A,
          'plan-1',
          {
            name: 'Sibling Waiver',
            code: 'SIB10',
            discountType: 'PERCENT',
            discountValue: 1000n,
            priority: 1,
            minSiblings: 1,
            isStackable: false,
            category: 'SIBLING',
            applicableFeeHeadIds: ['22222222-9999-9999-9999-999999999999'], // Foreign fee head
          },
          ACTOR_ID,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ============================================================================
  // Finding 3: Grade Scale Mutation on Locked Grading Policies
  // ============================================================================
  describe('Finding 3: Grade Scale Mutation on Locked Grading Policies', () => {
    it('blocks modifying grade scale rows when referenced by a locked grading policy', async () => {
      const mockTx = {
        gradeScale: {
          findFirst: vi.fn(async () => ({ id: 'scale-1', name: 'GPA 5 Scale' })),
          update: vi.fn(async () => ({ id: 'scale-1', name: 'GPA 5 Scale' })),
        },
        gradingPolicy: {
          // Returns active locked policy
          findFirst: vi.fn(async () => ({
            id: 'policy-1',
            code: 'SSC_2026',
            version: 1,
            isLocked: true,
          })),
        },
      };

      const mockTenantDb = {
        run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => unknown) => cb(mockTx)),
      } as unknown as TenantDbService;

      const service = new GradeScaleService(mockTenantDb, {} as unknown as AuditService);

      await expect(
        service.updateGradeScale(
          TENANT_A,
          'scale-1',
          {
            rows: [
              {
                minPercentage: 5000,
                maxPercentage: 10000,
                letter: 'A+',
                gradePoint: 500,
                isFail: false,
              },
              { minPercentage: 0, maxPercentage: 4999, letter: 'F', gradePoint: 0, isFail: true },
            ],
          },
          ACTOR_ID,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ============================================================================
  // Finding 4: Template Application Institutional Identity Mismatch
  // ============================================================================
  describe('Finding 4: Template Application Identity Mismatch', () => {
    it('blocks applying POLYTECHNIC template to a SCHOOL tenant without updateTenantType', async () => {
      const mockTx = {
        tenant: {
          findUnique: vi.fn(async () => ({ id: TENANT_A, institutionType: 'SCHOOL' })),
        },
      };

      const mockTenantDb = {
        run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => unknown) => cb(mockTx)),
      } as unknown as TenantDbService;

      const service = new AcademicTemplateService(mockTenantDb, {} as unknown as AuditService);

      await expect(service.applyTemplate(TENANT_A, 'POLYTECHNIC', ACTOR_ID)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('allows applying template and updates tenant institutionType when updateTenantType is true', async () => {
      const mockTx = {
        tenant: {
          findUnique: vi.fn(async () => ({ id: TENANT_A, institutionType: 'KG' })),
          update: vi.fn(async () => ({ id: TENANT_A, institutionType: 'SCHOOL' })),
        },
        level: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async (args) => ({ id: 'lvl-1', ...args.data })),
        },
        shift: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async (args) => ({ id: 'sh-1', ...args.data })),
        },
        department: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async (args) => ({ id: 'dep-1', ...args.data })),
        },
        subjectGroup: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async (args) => ({ id: 'grp-1', ...args.data })),
        },
        subject: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async (args) => ({ id: 'sub-1', ...args.data })),
        },
        levelSubject: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async (args) => ({ id: 'ls-1', ...args.data })),
        },
        academicYear: {
          findFirst: vi.fn(async () => null),
        },
      };

      const mockTenantDb = {
        run: vi.fn(async (_tenantId: string, cb: (tx: unknown) => unknown) => cb(mockTx)),
      } as unknown as TenantDbService;

      const mockAuditService = {
        record: vi.fn(async () => {}),
      } as unknown as AuditService;

      const service = new AcademicTemplateService(mockTenantDb, mockAuditService);

      const result = await service.applyTemplate(TENANT_A, 'SCHOOL', ACTOR_ID, true);
      expect(mockTx.tenant.update).toHaveBeenCalledWith({
        where: { id: TENANT_A },
        data: { institutionType: 'SCHOOL', type: 'SCHOOL' },
      });
      expect(result.institutionType).toBe('SCHOOL');
      expect(result.success).toBe(true);
    });
  });

  // ============================================================================
  // Finding 5: Unicode Spoofing, Invisible Characters & Zero-Width Attacks
  // ============================================================================
  describe('Finding 5: Unicode Spoofing and Zero-Width Space Attacks', () => {
    it('strips zero-width spaces (\u200B) and BOM (\uFEFF) from codes and normalizes them', () => {
      const dirtyCode = 'ENG\u200B101\uFEFF';
      const clean = sanitizeIdentifierCode(dirtyCode);
      expect(clean).toBe('ENG101');
    });

    it('rejects an invisible name that contains only zero-width spaces', () => {
      const invisibleName = '\u200B\uFEFF\u200B';
      const cleaned = sanitizeUnicodeText(invisibleName);
      expect(cleaned).toBe('');

      const schema = safeUnicodeString(1, 100);
      expect(() => schema.parse(invisibleName)).toThrow();
    });

    it('sanitizes full-width and compatibility characters via NFKC', () => {
      // Full-width 'MATH' -> 'MATH'
      const fullWidth = 'ＭＡＴＨ-１０１';
      const cleaned = sanitizeIdentifierCode(fullWidth);
      expect(cleaned).toBe('MATH-101');
    });

    it('rejects invalid code characters like spaces and special punctuation', () => {
      const schema = safeCodeString(1, 50);
      expect(() => schema.parse('MATH 101')).toThrow();
      expect(() => schema.parse('MATH;DROP TABLE')).toThrow();
    });
  });

  // ============================================================================
  // Finding 6: Memory Leak & Unbounded Input in PDF Generation
  // ============================================================================
  describe('Finding 6: PDF Generation Resource Protection & DoS Prevention', () => {
    const i18nService = new I18nService();
    const pdfService = new PdfService(i18nService);

    it('rejects excessive subject count (>60) in report card to prevent DoS', async () => {
      const hugeSubjects = Array.from({ length: 100 }, (_, i) => ({
        subjectName: `Subject ${i}`,
        totalMarks: 100,
        obtainedMarks: 85,
        gradePoint: 5.0,
        letterGrade: 'A+',
        isFail: false,
      }));

      await expect(
        pdfService.generateReportCardPdf({
          tenant: {
            nameBn: 'পরীক্ষামূলক বিদ্যালয়',
            nameEn: 'Test School',
          },
          student: {
            id: 'STD-1',
            name: 'Student Name',
            rollNo: 1,
            levelName: 'Class 10',
            sessionYear: '2026',
          },
          results: hugeSubjects,
          overallGpa: 5.0,
          status: 'PASSED',
          verificationUrl: 'https://smartcampus.test/verify',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ============================================================================
  // Finding 7: Fixed-Point Accuracy & GPA Calculation Precision
  // ============================================================================
  describe('Finding 7: Fixed-Point Accuracy & Non-Floating GPA Representation', () => {
    it('converts floating-point numbers without IEEE-754 precision loss', () => {
      // 1.005 * 100 in native JS float is 100.49999999999999
      const hundredths = FixedPoint.toHundredths(1.005);
      expect(hundredths).toBe(101); // Epsilon-safe rounding
    });

    it('ensures GPA is always an integer hundredths even when roundingRule is NONE', () => {
      const mockPolicy = {
        name: 'Test Policy',
        code: 'TEST',
        version: 1,
        isLocked: false,
        passMarkPercentage: 3300,
        componentPassRequired: false,
        failAnySubjectFailsAll: false,
        optionalSubjectRule: {
          enabled: false,
          bonusThresholdGradePoint: 200,
          failingOptionalFailsOverall: false,
        },
        creditWeighted: false,
        roundingRule: 'NONE' as const,
        decimalPlaces: 2,
        tieBreakerRules: ['GPA_DESC' as const],
      };

      const mockScale = {
        name: 'Scale',
        scaleType: 'GPA_5' as const,
        rows: [
          {
            minPercentage: 8000,
            maxPercentage: 10000,
            letter: 'A+',
            gradePoint: 500,
            isFail: false,
          },
          { minPercentage: 0, maxPercentage: 7999, letter: 'F', gradePoint: 0, isFail: true },
        ],
      };

      const subjects = [
        {
          subjectId: 'sub-1',
          name: 'Subject 1',
          isOptional: false,
          creditHours: 100,
          totalMaxMarks: 10000,
          totalObtainedMarks: 8000,
          percentage: 8000,
          letter: 'A+',
          gradePoint: 450, // 4.50
          isPass: true,
          isAbsent: false,
          isWithheld: false,
          isExempt: false,
          failedComponents: [],
        },
        {
          subjectId: 'sub-2',
          name: 'Subject 2',
          isOptional: false,
          creditHours: 100,
          totalMaxMarks: 10000,
          totalObtainedMarks: 8000,
          percentage: 8000,
          letter: 'A+',
          gradePoint: 425, // 4.25
          isPass: true,
          isAbsent: false,
          isWithheld: false,
          isExempt: false,
          failedComponents: [],
        },
      ];

      const result = calculateOverallResult('std-1', subjects, mockPolicy, mockScale);
      // Average: (450 + 425) / 2 = 437.5 -> Math.round -> 438 integer hundredths
      expect(Number.isInteger(result.gpa)).toBe(true);
      expect(result.gpa).toBe(438);
    });
  });
});

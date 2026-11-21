import { describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { ScholarshipsService } from '../services/scholarships.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AccountingPublicService } from '../../accounting/accounting.public-api.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import {
  ScholarshipApplicationStatus,
  ScholarshipDiscountType,
  DisbursementMethod,
} from '@prisma/client';

describe('Scholarships Module Security & Governance Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const student1Id = '33333333-3333-3333-3333-333333333333';
  const student2Id = '44444444-4444-4444-4444-444444444444';
  const scheme1Id = '55555555-5555-5555-5555-555555555555';

  const mockAuditService: Partial<AuditService> = {
    record: vi.fn().mockResolvedValue(undefined as any),
  };

  const mockAccountingPublic: Partial<AccountingPublicService> = {
    postDomainEvent: vi.fn().mockResolvedValue({
      id: 'voucher-disb-1',
      voucherNumber: 'VCH-2026-JRN-001',
    } as any),
  };

  const student1Principal: AuthenticatedPrincipal = {
    userId: student1Id,
    tenantId: tenantA,
    role: 'STUDENT',
    permissions: ['scholarship.apply'],
  };

  const adminPrincipal: AuthenticatedPrincipal = {
    userId: 'admin-1',
    tenantId: tenantA,
    role: 'ADMIN',
    permissions: ['scholarship.manage'],
  };

  // ==========================================================================
  // 1. Eligibility Rule Enforcement
  // ==========================================================================
  describe('Eligibility Verification', () => {
    it('rejects application if student GPA is below minimum threshold', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            scholarshipScheme: {
              findFirst: vi.fn().mockResolvedValue({
                id: scheme1Id,
                tenantId: tenantA,
                name: 'Merit Scholarship',
                isActive: true,
                eligibilityRules: { minGpa: 4.8 }, // Min GPA is 4.8
              }),
            },
            scholarshipApplication: {
              findFirst: vi.fn().mockResolvedValue(null),
            },
          };
          return fn(tx);
        }),
      };

      const service = new ScholarshipsService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAccountingPublic as AccountingPublicService,
      );

      // Student applies with GPA 4.5 (< 4.8)
      await expect(
        service.submitApplication(
          tenantA,
          {
            schemeId: scheme1Id,
            studentId: student1Id,
            academicYearId: 'year-2026',
            gpa: 4.5,
            reason: 'Applying for merit scheme',
          },
          student1Principal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects application if family annual income exceeds need-based maximum', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            scholarshipScheme: {
              findFirst: vi.fn().mockResolvedValue({
                id: scheme1Id,
                tenantId: tenantA,
                name: 'Need-Based Hardship Fund',
                isActive: true,
                eligibilityRules: { maxAnnualIncomeMinorUnits: '20000000' }, // Max 200,000 BDT
              }),
            },
            scholarshipApplication: {
              findFirst: vi.fn().mockResolvedValue(null),
            },
          };
          return fn(tx);
        }),
      };

      const service = new ScholarshipsService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAccountingPublic as AccountingPublicService,
      );

      // Student declares 300,000 BDT (30,000,000 Poisha) income
      await expect(
        service.submitApplication(
          tenantA,
          {
            schemeId: scheme1Id,
            studentId: student1Id,
            academicYearId: 'year-2026',
            familyAnnualIncomeMinorUnits: '30000000',
            reason: 'Hardship request',
          },
          student1Principal,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // 2. Beneficiary Quota Limits
  // ==========================================================================
  describe('Beneficiary Quota Enforcement', () => {
    it('blocks approving application when max beneficiaries limit is reached', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            scholarshipApplication: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'app-99',
                tenantId: tenantA,
                schemeId: scheme1Id,
                academicYearId: 'year-2026',
                status: ScholarshipApplicationStatus.APPLIED,
                scheme: {
                  id: scheme1Id,
                  maxBeneficiaries: 5, // Maximum 5 students allowed
                  discountType: ScholarshipDiscountType.FIXED_AMOUNT,
                  discountValue: 100000n,
                },
              }),
              count: vi.fn().mockResolvedValue(5), // Already 5 approved!
            },
          };
          return fn(tx);
        }),
      };

      const service = new ScholarshipsService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAccountingPublic as AccountingPublicService,
      );

      await expect(
        service.reviewApplication(
          tenantA,
          'app-99',
          { status: 'APPROVED' },
          adminPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // 3. Disbursement Limits & Accounting Integration
  // ==========================================================================
  describe('Disbursement Limit Enforcement', () => {
    it('rejects disbursement exceeding approved scholarship amount', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            scholarshipApplication: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'app-approved-1',
                tenantId: tenantA,
                status: ScholarshipApplicationStatus.APPROVED,
                approvedAmountMinorUnits: 500000n, // Approved for 5,000 BDT
                disbursements: [
                  { amountMinorUnits: 300000n }, // Already disbursed 3,000 BDT
                ],
                scheme: { name: 'Welfare Stipend', fundId: null },
              }),
            },
          };
          return fn(tx);
        }),
      };

      const service = new ScholarshipsService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAccountingPublic as AccountingPublicService,
      );

      // Attempting to disburse 3,000 BDT more (total 6,000 > 5,000 approved)
      await expect(
        service.disburseScholarship(
          tenantA,
          {
            applicationId: 'app-approved-1',
            disbursementDate: '2026-08-01',
            amountMinorUnits: '300000',
            method: 'CASH_STIPEND',
          },
          adminPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects disbursement under concurrent race condition when fund balance is depleted', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            scholarshipApplication: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'app-fund-1',
                tenantId: tenantA,
                status: ScholarshipApplicationStatus.APPROVED,
                approvedAmountMinorUnits: 500000n,
                disbursements: [],
                scheme: { name: 'Zakat Scholarship', fundId: 'fund-zakat-1' },
              }),
            },
            donationFund: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'fund-zakat-1',
                name: 'Zakat Fund',
                currentBalanceMinorUnits: 500000n,
              }),
              // Simulated race: updateMany returns count 0 because another concurrent transaction already decremented the balance
              updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            },
          };
          return fn(tx);
        }),
      };

      const service = new ScholarshipsService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAccountingPublic as AccountingPublicService,
      );

      await expect(
        service.disburseScholarship(
          tenantA,
          {
            applicationId: 'app-fund-1',
            disbursementDate: '2026-08-01',
            amountMinorUnits: '500000',
            method: 'FEE_DISCOUNT',
          },
          adminPrincipal,
        ),
      ).rejects.toThrow(/Insufficient balance in scholarship fund/i);
    });
  });

  // ==========================================================================
  // 4. Object-Level IDOR Protection
  // ==========================================================================
  describe('Student Privacy & IDOR', () => {
    it('forces query filter to principal userId when student queries applications', async () => {
      let capturedWhere: any = null;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            scholarshipApplication: {
              count: vi.fn().mockResolvedValue(1),
              findMany: vi.fn().mockImplementation((args: any) => {
                capturedWhere = args.where;
                return [];
              }),
            },
          };
          return fn(tx);
        }),
      };

      const service = new ScholarshipsService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAccountingPublic as AccountingPublicService,
      );

      // Student 1 attempts to pass Student 2's id in query parameter
      await service.listApplications(
        tenantA,
        { studentId: student2Id, page: 1, limit: 20 },
        student1Principal,
      );

      // Must be scoped to student 1's userId, ignoring malicious param
      expect(capturedWhere.studentId).toBe(student1Id);
    });
  });
});

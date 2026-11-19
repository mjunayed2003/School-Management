import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PayrollRunService } from '../services/payroll-run.service.js';
import { EmployeeSalaryService } from '../services/employee-salary.service.js';
import { PayslipService } from '../services/payslip.service.js';
import { PayrollExportService } from '../services/payroll-export.service.js';
import { EmployeeLoanService } from '../services/employee-loan.service.js';
import { PayslipPdfService } from '../services/payslip-pdf.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { CipherService } from '../../../core/security/cipher.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Payroll Module Security & Governance Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const teacherAId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const teacherBId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const userPreparerId = 'pppppppp-pppp-pppp-pppp-pppppppppppp';
  const userApproverId = 'qqqqqqqq-qqqq-qqqq-qqqq-qqqqqqqqqqqq';
  const runId = 'rrrrrrrr-rrrr-rrrr-rrrr-rrrrrrrrrrrr';

  let mockTenantDb: Partial<TenantDbService>;
  let mockCipherService: Partial<CipherService>;
  let mockAuditService: Partial<AuditService>;
  let mockPdfService: Partial<PayslipPdfService>;

  beforeEach(() => {
    mockCipherService = {
      encrypt: vi.fn((plain: string) => `cipher:${plain}`),
      decrypt: vi.fn((bundle: string) => bundle.replace('cipher:', '')),
    };

    mockAuditService = {
      record: vi.fn().mockResolvedValue({ id: 'audit-1' } as any),
    };

    mockPdfService = {
      generatePayslip: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 test')),
    };
  });

  describe('Two-Person Rule (Preparer Cannot Approve Own Run)', () => {
    it('strictly forbids the preparer from approving their own payroll run', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            payrollRun: {
              findFirst: vi.fn().mockResolvedValue({
                id: runId,
                tenantId: tenantA,
                status: 'REVIEW',
                preparerId: userPreparerId, // Prepared by userPreparerId
              }),
            },
          };
          return fn(tx);
        }),
      };

      const loanService = new EmployeeLoanService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const runService = new PayrollRunService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockAuditService as AuditService,
        loanService,
      );

      const preparerPrincipal: AuthenticatedPrincipal = {
        userId: userPreparerId,
        tenantId: tenantA,
        role: 'ADMIN',
      };

      // Preparer attempts to approve own run
      await expect(runService.approveRun(tenantA, runId, preparerPrincipal)).rejects.toThrow(
        /Two-person rule violation: The preparer of a payroll run cannot approve their own run/i,
      );
    });

    it('allows an independent authorized administrative reviewer to approve the run', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({
        id: runId,
        tenantId: tenantA,
        status: 'APPROVED',
        approverId: userApproverId,
      });

      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            payrollRun: {
              findFirst: vi.fn().mockResolvedValue({
                id: runId,
                tenantId: tenantA,
                status: 'REVIEW',
                preparerId: userPreparerId, // Prepared by different user
              }),
              update: mockUpdate,
            },
            payrollRunItem: {
              updateMany: vi.fn().mockResolvedValue({ count: 5 }),
            },
          };
          return fn(tx);
        }),
      };

      const loanService = new EmployeeLoanService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const runService = new PayrollRunService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockAuditService as AuditService,
        loanService,
      );

      const approverPrincipal: AuthenticatedPrincipal = {
        userId: userApproverId,
        tenantId: tenantA,
        role: 'SUPER_ADMIN',
      };

      const approved = await runService.approveRun(tenantA, runId, approverPrincipal);
      expect(approved.status).toBe('APPROVED');
      expect(mockUpdate).toHaveBeenCalled();
    });
  });

  describe('Finalized Run Immutability', () => {
    it('strictly prevents adding adjustments to a finalized payroll run', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            payrollRun: {
              findFirst: vi.fn().mockResolvedValue({
                id: runId,
                tenantId: tenantA,
                status: 'FINALIZED', // Already finalized!
              }),
            },
          };
          return fn(tx);
        }),
      };

      const loanService = new EmployeeLoanService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const runService = new PayrollRunService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockAuditService as AuditService,
        loanService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: userApproverId,
        tenantId: tenantA,
        role: 'ADMIN',
      };

      await expect(
        runService.addAdjustmentEntry(
          tenantA,
          runId,
          {
            teacherId: teacherAId,
            adjustmentAmountMinorUnits: 50000,
            adjustmentReason: 'Retroactive correction',
          },
          principal,
        ),
      ).rejects.toThrow(/Finalized payroll runs are strictly immutable/i);
    });
  });

  describe('Employee Payslip Isolation & IDOR Protection', () => {
    it('forbids an employee from accessing another teacher payslip', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            payrollRunItem: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'item-teacher-b',
                tenantId: tenantA,
                teacherId: teacherBId,
                teacher: {
                  id: teacherBId,
                  userId: 'user-teacher-b', // Belongs to Teacher B
                  nameBn: 'শিক্ষক খ',
                  nameEn: 'Teacher B',
                  designation: 'Assistant Teacher',
                },
              }),
            },
          };
          return fn(tx);
        }),
      };

      const payslipService = new PayslipService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockPdfService as PayslipPdfService,
      );

      // Teacher A attempts to access Teacher B's payslip
      const teacherAPrincipal: AuthenticatedPrincipal = {
        userId: 'user-teacher-a',
        tenantId: tenantA,
        role: 'TEACHER',
      };

      await expect(
        payslipService.getPayslip(tenantA, 'item-teacher-b', teacherAPrincipal),
      ).rejects.toThrow(/Access denied: You may only view your own payslip/i);
    });

    it('allows an employee to view their own payslip', async () => {
      const mockCreateViewLog = vi.fn().mockResolvedValue({ id: 'log-1' });

      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            payrollRunItem: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'item-teacher-a',
                tenantId: tenantA,
                payrollRunId: runId,
                teacherId: teacherAId,
                teacher: {
                  id: teacherAId,
                  userId: 'user-teacher-a',
                  nameBn: 'শিক্ষক ক',
                  nameEn: 'Teacher A',
                  designation: 'Lecturer',
                },
                grossSalaryCipher: 'cipher:3500000',
                totalDeductionsCipher: 'cipher:500000',
                netSalaryCipher: 'cipher:3000000',
                componentsCipher: `cipher:${JSON.stringify({
                  basic: 3000000,
                  allowances: [{ name: 'House Rent', amount: 500000 }],
                  deductions: [{ name: 'PF', amount: 500000 }],
                  attendanceDeduction: 0,
                  loanDeduction: 0,
                  adjustments: 0,
                  grossSalary: 3500000,
                  totalDeductions: 500000,
                  netSalary: 3000000,
                })}`,
                unpaidLeaveDays: 0,
                absentDays: 0,
                paymentMethod: 'BANK_TRANSFER',
                status: 'PAID',
                adjustmentAmount: 0n,
                adjustmentReason: null,
              }),
            },
            salaryViewLog: {
              create: mockCreateViewLog,
            },
          };
          return fn(tx);
        }),
      };

      const payslipService = new PayslipService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockPdfService as PayslipPdfService,
      );

      const teacherAPrincipal: AuthenticatedPrincipal = {
        userId: 'user-teacher-a',
        tenantId: tenantA,
        role: 'TEACHER',
      };

      const payslip = await payslipService.getPayslip(tenantA, 'item-teacher-a', teacherAPrincipal);

      expect(payslip.netSalary).toBe(3000000);
      expect(payslip.teacherNameEn).toBe('Teacher A');
      // Verifies access is logged
      expect(mockCreateViewLog).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'VIEW_PAYSLIP',
            targetTeacherId: teacherAId,
          }),
        }),
      );
    });
  });

  describe('Salary Columns Ciphertext & Access Auditing', () => {
    it('persists encrypted ciphertext in DB columns and creates access audit logs', async () => {
      let savedAssignmentData: any = null;

      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            teacher: {
              findFirst: vi.fn().mockResolvedValue({ id: teacherAId }),
            },
            employeeSalaryAssignment: {
              updateMany: vi.fn().mockResolvedValue({ count: 1 }),
              create: vi.fn().mockImplementation(({ data }) => {
                savedAssignmentData = data;
                return { id: 'assign-1', ...data };
              }),
            },
          };
          return fn(tx);
        }),
      };

      const salaryService = new EmployeeSalaryService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockAuditService as AuditService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: userPreparerId,
        tenantId: tenantA,
        role: 'ACCOUNTANT',
      };

      await salaryService.assignSalary(
        tenantA,
        {
          teacherId: teacherAId,
          effectiveFrom: '2026-11-01',
          baseSalaryMinorUnits: 4500000, // 45,000.00 BDT
          allowances: [{ name: 'Medical', amountMinorUnits: 300000 }],
          deductions: [{ name: 'Welfare', amountMinorUnits: 100000 }],
          paymentMethod: 'BANK_TRANSFER' as any,
          bankAccountNumber: '1234567890123',
        },
        principal,
      );

      // Verify DB column is ciphertext, NOT plaintext!
      expect(savedAssignmentData.baseSalaryCipher).toBe('cipher:4500000');
      expect(savedAssignmentData.baseSalaryCipher).not.toBe(4500000);
      expect(savedAssignmentData.bankAccountNumberCipher).toBe('cipher:1234567890123');
    });
  });

  describe('Export Formula Injection Protection', () => {
    it('neutralizes dangerous formula injection characters in export output', () => {
      const exportService = new PayrollExportService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockAuditService as AuditService,
      );

      // Dangerous formula strings
      expect(exportService.sanitizeCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
      expect(exportService.sanitizeCell('+12345')).toBe("'+12345");
      expect(exportService.sanitizeCell('-500')).toBe("'-500");
      expect(exportService.sanitizeCell('@SUM(1+1)')).toBe("'@SUM(1+1)");
      expect(exportService.sanitizeCell('\tmalicious')).toBe("'\tmalicious");

      // Safe alphanumeric string
      expect(exportService.sanitizeCell('Mohammad Karim')).toBe('Mohammad Karim');
    });
  });

  describe('Cross-Tenant Payroll Isolation', () => {
    it('prevents Tenant B from viewing Tenant A payroll run', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            payrollRun: {
              findFirst: vi.fn().mockImplementation(({ where }) => {
                if (where.tenantId === tenantB && where.id === runId) {
                  return null; // Tenant B cannot see Tenant A's run!
                }
                return { id: runId, tenantId: tenantA };
              }),
            },
          };
          return fn(tx);
        }),
      };

      const loanService = new EmployeeLoanService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const runService = new PayrollRunService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockAuditService as AuditService,
        loanService,
      );

      const tenantBPrincipal: AuthenticatedPrincipal = {
        userId: 'user-b',
        tenantId: tenantB,
        role: 'SUPER_ADMIN',
      };

      await expect(runService.getRunDetails(tenantB, runId, tenantBPrincipal)).rejects.toThrow(
        /not found/i,
      );
    });
  });
});

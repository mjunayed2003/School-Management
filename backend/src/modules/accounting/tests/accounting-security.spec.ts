import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AccountingVoucherService } from '../services/accounting-voucher.service.js';
import { AccountingPeriodService } from '../services/accounting-period.service.js';
import { AccountingPostingService } from '../services/accounting-posting.service.js';
import { AccountingBudgetService } from '../services/accounting-budget.service.js';
import { AccountingReportsService } from '../services/accounting-reports.service.js';
import { AccountingCoaService } from '../services/accounting-coa.service.js';
import { AccountingReconciliationService } from '../services/accounting-reconciliation.service.js';
import { AccountingPermissionGuard } from '../guards/accounting-permission.guard.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import {
  JournalStatus,
  VoucherType,
  AccountingSourceModule,
  AccountType,
  BudgetOverspendPolicy,
} from '@prisma/client';

describe('Accounting Module Security, Double-Entry & Immutability Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const _tenantB = '22222222-2222-2222-2222-222222222222';
  const userAccountantA = '33333333-3333-3333-3333-333333333333';
  const userPrincipalA = '44444444-4444-4444-4444-444444444444';

  const accountantPrincipal: AuthenticatedPrincipal = {
    userId: userAccountantA,
    tenantId: tenantA,
    role: 'ACCOUNTANT',
    permissions: ['accounting.post', 'accounting.read'],
  };

  const approverPrincipal: AuthenticatedPrincipal = {
    userId: userPrincipalA,
    tenantId: tenantA,
    role: 'PRINCIPAL',
    permissions: ['accounting.approve', 'accounting.read'],
  };

  const mockAuditService: Partial<AuditService> = {
    record: vi.fn().mockResolvedValue(undefined as any),
  };

  // ==========================================================================
  // 1. Double-Entry Balance Check & Invariant
  // ==========================================================================
  describe('Double-Entry Balance Enforcement', () => {
    it('strictly rejects unbalanced voucher where sum(debits) != sum(credits)', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(),
      };
      const voucherService = new AccountingVoucherService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        voucherService.createVoucher(
          tenantA,
          {
            voucherType: VoucherType.JOURNAL,
            entryDate: '2026-07-15',
            description: 'Unbalanced purchase test',
            lines: [
              {
                accountId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
                debitMinorUnits: '10000', // 100 BDT
                creditMinorUnits: '0',
              },
              {
                accountId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
                debitMinorUnits: '0',
                creditMinorUnits: '8000', // Only 80 BDT! Mismatch
              },
            ],
          },
          accountantPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects vouchers with fewer than 2 lines or zero total amount', async () => {
      const mockTenantDb: Partial<TenantDbService> = { run: vi.fn() };
      const voucherService = new AccountingVoucherService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        voucherService.createVoucher(
          tenantA,
          {
            voucherType: VoucherType.RECEIPT,
            entryDate: '2026-07-15',
            description: 'One line test',
            lines: [
              {
                accountId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
                debitMinorUnits: '5000',
                creditMinorUnits: '0',
              },
            ],
          },
          accountantPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // 2. Maker-Checker Rule Enforcement
  // ==========================================================================
  describe('Maker-Checker Governance', () => {
    it('strictly forbids the voucher preparer from approving their own voucher', async () => {
      const voucherId = 'vvvvvvvv-vvvv-vvvv-vvvv-vvvvvvvvvvvv';

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            journalEntry: {
              findFirst: vi.fn().mockResolvedValue({
                id: voucherId,
                tenantId: tenantA,
                voucherNumber: 'VCH-2026-PAY-00001',
                voucherType: VoucherType.PAYMENT,
                createdById: userAccountantA, // Created by Accountant A
                status: JournalStatus.POSTED,
                lines: [],
              }),
            },
          };
          return fn(tx);
        }),
      };

      const voucherService = new AccountingVoucherService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      // Attempting to approve as userAccountantA (the maker)
      await expect(
        voucherService.approveVoucher(tenantA, voucherId, accountantPrincipal),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows distinct authorized checker (Principal) to approve voucher', async () => {
      const voucherId = 'vvvvvvvv-vvvv-vvvv-vvvv-vvvvvvvvvvvv';

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            journalEntry: {
              findFirst: vi.fn().mockResolvedValue({
                id: voucherId,
                tenantId: tenantA,
                voucherNumber: 'VCH-2026-PAY-00001',
                voucherType: VoucherType.PAYMENT,
                entryDate: new Date('2026-07-15'),
                description: 'Valid payment',
                createdById: userAccountantA, // Created by Accountant
                status: JournalStatus.DRAFT,
                totalDebitMinorUnits: 50000n,
                totalCreditMinorUnits: 50000n,
                periodId: 'pppppppp-pppp-pppp-pppp-pppppppppppp',
                lines: [],
                createdAt: new Date(),
                updatedAt: new Date(),
              }),
              update: vi.fn().mockResolvedValue({
                id: voucherId,
                tenantId: tenantA,
                voucherNumber: 'VCH-2026-PAY-00001',
                voucherType: VoucherType.PAYMENT,
                entryDate: new Date('2026-07-15'),
                description: 'Valid payment',
                createdById: userAccountantA,
                approvedById: userPrincipalA,
                status: JournalStatus.POSTED,
                totalDebitMinorUnits: 50000n,
                totalCreditMinorUnits: 50000n,
                periodId: 'pppppppp-pppp-pppp-pppp-pppppppppppp',
                lines: [],
                createdAt: new Date(),
                updatedAt: new Date(),
              }),
            },
          };
          return fn(tx);
        }),
      };

      const voucherService = new AccountingVoucherService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const approved = await voucherService.approveVoucher(tenantA, voucherId, approverPrincipal);
      expect(approved.status).toBe(JournalStatus.POSTED);
      expect(approved.approvedById).toBe(userPrincipalA);
    });
  });

  // ==========================================================================
  // 3. Period Closing & Locking Enforcement
  // ==========================================================================
  describe('Period Lock Enforcement', () => {
    it('blocks voucher posting into a closed or locked period', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            accountingPeriod: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'period-closed',
                tenantId: tenantA,
                name: 'July 2026',
                isClosed: true, // Period is closed!
                isLocked: true,
                fiscalYear: 2026,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const voucherService = new AccountingVoucherService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        voucherService.createVoucher(
          tenantA,
          {
            voucherType: VoucherType.JOURNAL,
            entryDate: '2026-07-15',
            description: 'Post into closed period',
            periodId: 'period-closed',
            lines: [
              { accountId: 'acc-1', debitMinorUnits: '1000', creditMinorUnits: '0' },
              { accountId: 'acc-2', debitMinorUnits: '0', creditMinorUnits: '1000' },
            ],
          },
          accountantPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('requires preceding periods to be closed before closing period N', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            accountingPeriod: {
              findFirst: vi
                .fn()
                .mockResolvedValueOnce({
                  id: 'period-2',
                  periodNumber: 2,
                  fiscalYear: 2026,
                  isClosed: false,
                  name: 'August 2026',
                })
                .mockResolvedValueOnce({
                  id: 'period-1',
                  periodNumber: 1,
                  fiscalYear: 2026,
                  isClosed: false, // Period 1 is still open!
                  name: 'July 2026',
                }),
            },
          };
          return fn(tx);
        }),
      };

      const periodService = new AccountingPeriodService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        periodService.closePeriod(tenantA, { periodId: 'period-2' }, approverPrincipal),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // 4. Voucher Reversal Immutability
  // ==========================================================================
  describe('Voucher Reversals', () => {
    it('creates an inverted twin voucher and marks original as REVERSED', async () => {
      const origVoucherId = 'orig-123';
      let originalStatus = JournalStatus.POSTED;
      let reversalVoucherCreated: any = null;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            journalEntry: {
              findFirst: vi.fn().mockResolvedValue({
                id: origVoucherId,
                tenantId: tenantA,
                voucherNumber: 'VCH-2026-PAY-00001',
                voucherType: VoucherType.PAYMENT,
                status: originalStatus,
                isReversal: false,
                totalDebitMinorUnits: 25000n,
                totalCreditMinorUnits: 25000n,
                description: 'Original supplier payment',
                lines: [
                  {
                    accountId: 'acc-expense',
                    debitMinorUnits: 25000n,
                    creditMinorUnits: 0n,
                    description: 'Expense line',
                    account: { code: '5010', name: 'Supplies' },
                  },
                  {
                    accountId: 'acc-bank',
                    debitMinorUnits: 0n,
                    creditMinorUnits: 25000n,
                    description: 'Bank line',
                    account: { code: '1020', name: 'Sonali Bank' },
                  },
                ],
              }),
              update: vi.fn().mockImplementation((args: any) => {
                originalStatus = args.data.status;
                return { id: origVoucherId, status: originalStatus };
              }),
              create: vi.fn().mockImplementation((args: any) => {
                reversalVoucherCreated = {
                  ...args.data,
                  id: 'rev-999',
                  createdAt: new Date(),
                  updatedAt: new Date(),
                  lines: [],
                };
                return reversalVoucherCreated;
              }),
              findFirstOrThrow: vi.fn().mockImplementation(() => ({
                ...reversalVoucherCreated,
                lines: [
                  {
                    accountId: 'acc-expense',
                    debitMinorUnits: 0n,
                    creditMinorUnits: 25000n,
                    account: { code: '5010', name: 'Supplies' },
                  },
                  {
                    accountId: 'acc-bank',
                    debitMinorUnits: 25000n,
                    creditMinorUnits: 0n,
                    account: { code: '1020', name: 'Sonali Bank' },
                  },
                ],
              })),
            },
            journalEntryLine: {
              create: vi.fn().mockResolvedValue({}),
            },
            accountingPeriod: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'period-active',
                name: 'July 2026',
                fiscalYear: 2026,
                isClosed: false,
                isLocked: false,
              }),
            },
            voucherCounter: {
              upsert: vi.fn().mockResolvedValue({ lastNumber: 2 }),
            },
          };
          return fn(tx);
        }),
      };

      const voucherService = new AccountingVoucherService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const reversal = await voucherService.reverseVoucher(
        tenantA,
        origVoucherId,
        {
          reversalDate: '2026-07-20',
          reason: 'Duplicate payment mistake corrected',
        },
        accountantPrincipal,
      );

      expect(reversal.isReversal).toBe(true);
      expect(reversal.reversedEntryId).toBe(origVoucherId);
      expect(originalStatus).toBe(JournalStatus.REVERSED);
    });
  });

  // ==========================================================================
  // 5. Automatic Event Posting Idempotency
  // ==========================================================================
  describe('Automatic Event Posting Idempotency', () => {
    it('returns existing voucher on replayed domain event without creating duplicates', async () => {
      const idempotencyKey = 'FEE-COLLECTION-RCP-9999';
      let _findCount = 0;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            journalEntry: {
              findFirst: vi.fn().mockImplementation(async (args: any) => {
                _findCount++;
                if (args.where?.idempotencyKey === idempotencyKey) {
                  return {
                    id: 'jrn-existing',
                    tenantId: tenantA,
                    voucherNumber: 'VCH-2026-REC-00055',
                    voucherType: VoucherType.RECEIPT,
                    entryDate: new Date('2026-07-15'),
                    description: 'Tuition Fee Collection Student 123',
                    status: JournalStatus.POSTED,
                    totalDebitMinorUnits: 500000n,
                    totalCreditMinorUnits: 500000n,
                    periodId: 'period-1',
                    idempotencyKey,
                    sourceModule: AccountingSourceModule.FINANCE_FEE,
                    isAutoPosted: true,
                    isReversal: false,
                    createdById: userAccountantA,
                    lines: [],
                    createdAt: new Date(),
                    updatedAt: new Date(),
                  };
                }
                return null;
              }),
            },
          };
          return fn(tx);
        }),
      };

      const voucherService = new AccountingVoucherService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const postingService = new AccountingPostingService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        voucherService,
      );

      const payload = {
        eventType: 'FEE_COLLECTED',
        sourceModule: AccountingSourceModule.FINANCE_FEE,
        sourceReference: 'RCP-9999',
        idempotencyKey,
        amountMinorUnits: '500000',
        eventDate: '2026-07-15',
        description: 'Tuition Fee Collection Student 123',
      };

      const result1 = await postingService.postDomainEvent(tenantA, payload, accountantPrincipal);
      const result2 = await postingService.postDomainEvent(tenantA, payload, accountantPrincipal);

      expect('id' in result1 && result1.id).toBe('jrn-existing');
      expect('id' in result2 && result2.id).toBe('jrn-existing');
    });
  });

  // ==========================================================================
  // 6. Property-Based Randomized Invariant: Zero-Sum Trial Balance
  // ==========================================================================
  describe('Trial Balance Invariant', () => {
    it('proves that any sequence of balanced double-entry transactions preserves zero-sum balance', async () => {
      // Generate 20 randomized double-entry transactions
      const simulatedLines: any[] = [];
      const numTransactions = 20;

      for (let t = 0; t < numTransactions; t++) {
        // Random amount between 1,000 and 500,000 Poisha
        const amount = BigInt(Math.floor(Math.random() * 499000) + 1000);
        const debitAccount = t % 2 === 0 ? 'acc-bank' : 'acc-cash';
        const creditAccount = t % 3 === 0 ? 'acc-fee-income' : 'acc-canteen-income';

        // Debit line
        simulatedLines.push({
          accountId: debitAccount,
          debitMinorUnits: amount,
          creditMinorUnits: 0n,
        });

        // Credit line
        simulatedLines.push({
          accountId: creditAccount,
          debitMinorUnits: 0n,
          creditMinorUnits: amount,
        });
      }

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            accountChart: {
              findMany: vi.fn().mockResolvedValue([
                { id: 'acc-bank', code: '1020', name: 'Bank', type: AccountType.ASSET },
                { id: 'acc-cash', code: '1010', name: 'Cash', type: AccountType.ASSET },
                { id: 'acc-fee-income', code: '4010', name: 'Tuition', type: AccountType.INCOME },
                {
                  id: 'acc-canteen-income',
                  code: '4030',
                  name: 'Canteen',
                  type: AccountType.INCOME,
                },
              ]),
            },
            journalEntryLine: {
              findMany: vi.fn().mockResolvedValue(simulatedLines),
            },
          };
          return fn(tx);
        }),
      };

      const reportsService = new AccountingReportsService(mockTenantDb as TenantDbService);

      const trialBalance = await reportsService.getTrialBalance(tenantA, {
        fiscalYear: 2026,
      });

      expect(trialBalance.isBalanced).toBe(true);
      expect(BigInt(trialBalance.totalDebitMinorUnits)).toEqual(
        BigInt(trialBalance.totalCreditMinorUnits),
      );
    });
  });

  // ==========================================================================
  // 7. Budget Overspend Policy Enforcement
  // ==========================================================================
  describe('Department Budget Overspend Enforcement', () => {
    it('blocks transactions when budget overspendAction is BLOCK', async () => {
      const mockTx = {
        departmentBudget: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'budget-1',
            tenantId: tenantA,
            department: 'SCIENCE_LAB',
            fiscalYear: 2026,
            accountId: 'acc-lab',
            allocatedMinorUnits: 100000n, // 1,000 BDT allocated
            utilizedMinorUnits: 80000n, // 800 BDT utilized
            overspendAction: BudgetOverspendPolicy.BLOCK,
          }),
        },
      };

      const budgetService = new AccountingBudgetService(
        {} as any,
        mockAuditService as AuditService,
      );

      // Attempting to spend 300 BDT (30,000 Poisha) which would exceed allocation (80k + 30k = 110k > 100k)
      await expect(
        budgetService.checkAndTrackBudget(mockTx, tenantA, 'SCIENCE_LAB', 2026, 'acc-lab', 30000n),
      ).rejects.toThrow(BadRequestException);
    });

    it('returns existing entry without failure queue insertion on replayed domain events (idempotency)', async () => {
      const existingEntry = {
        id: 'jrn-exist-1',
        tenantId: tenantA,
        voucherNumber: 'VCH-2026-REC-00001',
        voucherType: VoucherType.RECEIPT,
        entryDate: new Date('2026-07-15'),
        description: 'Fee collection auto-post',
        status: JournalStatus.POSTED,
        totalDebitMinorUnits: 50000n,
        totalCreditMinorUnits: 50000n,
        periodId: 'period-1',
        idempotencyKey: 'FEE-COLLECT-INV-1001',
        sourceModule: AccountingSourceModule.FINANCE_FEE,
        sourceReference: 'INV-1001',
        isAutoPosted: true,
        isReversal: false,
        lines: [
          {
            id: 'l1',
            accountId: 'acc-bank',
            debitMinorUnits: 50000n,
            creditMinorUnits: 0n,
            account: { code: '1020', name: 'Bank' },
          },
          {
            id: 'l2',
            accountId: 'acc-fee',
            debitMinorUnits: 0n,
            creditMinorUnits: 50000n,
            account: { code: '4010', name: 'Tuition Fee' },
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            journalEntry: {
              findFirst: vi.fn().mockResolvedValue(existingEntry),
            },
            postingFailureReview: {
              create: vi.fn(),
            },
          };
          return fn(tx);
        }),
      };

      const mockVoucherService: Partial<AccountingVoucherService> = {
        mapToDetail: vi.fn().mockImplementation((e: any) => ({
          id: e.id,
          voucherNumber: e.voucherNumber,
          totalDebitMinorUnits: e.totalDebitMinorUnits.toString(),
          totalCreditMinorUnits: e.totalCreditMinorUnits.toString(),
        })) as any,
      };

      const postingService = new AccountingPostingService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockVoucherService as any,
      );

      const res = await postingService.postDomainEvent(
        tenantA,
        {
          eventType: 'FEE_COLLECTED',
          sourceModule: AccountingSourceModule.FINANCE_FEE,
          sourceReference: 'INV-1001',
          idempotencyKey: 'FEE-COLLECT-INV-1001',
          amountMinorUnits: '50000',
          eventDate: '2026-07-15',
          description: 'Fee collection auto-post',
        },
        accountantPrincipal,
      );

      expect('voucherNumber' in res).toBe(true);
      expect((res as any).voucherNumber).toBe('VCH-2026-REC-00001');
    });
  });

  // ==========================================================================
  // 8. Manual DRAFT Status, Guard RBAC & BigInt Serialization
  // ==========================================================================
  describe('Manual DRAFT Workflow, RBAC Guard & Serialization', () => {
    it('creates manual voucher in DRAFT status requiring distinct checker approval', async () => {
      let persistedStatus: JournalStatus | undefined;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            accountingPeriod: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'period-open',
                tenantId: tenantA,
                name: 'July 2026',
                fiscalYear: 2026,
                isClosed: false,
                isLocked: false,
              }),
            },
            accountChart: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: '11111111-1111-4111-8111-111111111111',
                  code: '1010',
                  name: 'Cash',
                  isActive: true,
                  isHeader: false,
                  type: AccountType.ASSET,
                  category: 'CURRENT_ASSET',
                },
                {
                  id: '22222222-2222-4222-8222-222222222222',
                  code: '5010',
                  name: 'Stationery',
                  isActive: true,
                  isHeader: false,
                  type: AccountType.EXPENSE,
                  category: 'ADMIN',
                },
              ]),
            },
            voucherCounter: {
              upsert: vi.fn().mockResolvedValue({ lastNumber: 1 }),
            },
            journalEntry: {
              create: vi.fn().mockImplementation((args: any) => {
                persistedStatus = args.data.status;
                return {
                  ...args.data,
                  id: 'vch-draft-1',
                  createdAt: new Date(),
                  updatedAt: new Date(),
                };
              }),
              findFirstOrThrow: vi.fn().mockResolvedValue({
                id: 'vch-draft-1',
                tenantId: tenantA,
                voucherNumber: 'VCH-2026-PAY-00001',
                voucherType: VoucherType.PAYMENT,
                entryDate: new Date('2026-07-15'),
                description: 'Manual stationery expense',
                status: JournalStatus.DRAFT,
                totalDebitMinorUnits: 50000n,
                totalCreditMinorUnits: 50000n,
                periodId: 'period-open',
                sourceModule: AccountingSourceModule.MANUAL,
                isAutoPosted: false,
                isReversal: false,
                createdById: userAccountantA,
                approvedById: null,
                postedAt: null,
                lines: [],
                createdAt: new Date(),
                updatedAt: new Date(),
              }),
            },
            journalEntryLine: {
              create: vi.fn().mockResolvedValue({}),
            },
          };
          return fn(tx);
        }),
      };

      const voucherService = new AccountingVoucherService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const created = await voucherService.createVoucher(
        tenantA,
        {
          voucherType: VoucherType.PAYMENT,
          entryDate: '2026-07-15',
          description: 'Manual stationery expense',
          lines: [
            {
              accountId: '22222222-2222-4222-8222-222222222222',
              debitMinorUnits: '50000',
              creditMinorUnits: '0',
            },
            {
              accountId: '11111111-1111-4111-8111-111111111111',
              debitMinorUnits: '0',
              creditMinorUnits: '50000',
            },
          ],
        },
        accountantPrincipal,
      );

      expect(persistedStatus).toBe(JournalStatus.DRAFT);
      expect(created.status).toBe(JournalStatus.DRAFT);
      expect(() => JSON.stringify(created)).not.toThrow();
    });

    it('denies TEACHER in AccountingPermissionGuard and allows HEADMASTER/PRINCIPAL/ACCOUNTANT appropriately', () => {
      const makeGuard = (perm: string) => {
        const reflector = {
          getAllAndOverride: vi.fn().mockReturnValue(perm),
        } as any;
        return new AccountingPermissionGuard(reflector);
      };

      const makeCtx = (role?: string) =>
        ({
          getHandler: () => ({}),
          getClass: () => ({}),
          switchToHttp: () => ({
            getRequest: () => ({
              user: role ? { userId: 'u1', tenantId: tenantA, role } : undefined,
            }),
          }),
        }) as any;

      expect(() => makeGuard('accounting.read').canActivate(makeCtx(undefined))).toThrow(
        ForbiddenException,
      );
      expect(makeGuard('accounting.read').canActivate(makeCtx('TEACHER'))).toBe(false);
      expect(makeGuard('accounting.close').canActivate(makeCtx('ACCOUNTANT'))).toBe(false);
      expect(makeGuard('accounting.approve').canActivate(makeCtx('ACCOUNTANT'))).toBe(false);
      expect(makeGuard('accounting.approve').canActivate(makeCtx('HEADMASTER'))).toBe(true);
      expect(makeGuard('accounting.close').canActivate(makeCtx('HEADMASTER'))).toBe(true);
    });

    it('serializes BigInt balances cleanly in COA list and Bank Statements list', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            accountChart: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'acc-1',
                  tenantId: tenantA,
                  code: '1010',
                  name: 'Cash in Hand',
                  nameBn: 'হাতে নগদ',
                  type: AccountType.ASSET,
                  category: 'CURRENT_ASSET',
                  parentId: null,
                  isHeader: false,
                  isReconcilable: true,
                  isActive: true,
                  normalBalance: 'DEBIT',
                  institutionTypes: ['SCHOOL'],
                  description: null,
                  createdAt: new Date(),
                  updatedAt: new Date(),
                },
              ]),
            },
            journalEntryLine: {
              findMany: vi.fn().mockResolvedValue([
                {
                  accountId: 'acc-1',
                  debitMinorUnits: 750000n,
                  creditMinorUnits: 250000n,
                },
              ]),
            },
            bankAccountStatement: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'stmt-1',
                  tenantId: tenantA,
                  accountId: 'acc-1',
                  account: { code: '1010', name: 'Cash in Hand' },
                  statementDate: new Date('2026-07-31'),
                  openingBalanceMinorUnits: 100000n,
                  closingBalanceMinorUnits: 600000n,
                  fileName: 'july.csv',
                  lines: [
                    { id: 'sl-1', isReconciled: true, amountMinorUnits: 500000n },
                    { id: 'sl-2', isReconciled: false, amountMinorUnits: 100000n },
                  ],
                },
              ]),
            },
          };
          return fn(tx);
        }),
      };

      const coaService = new AccountingCoaService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );
      const reconService = new AccountingReconciliationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const coaList = await coaService.listAccounts(tenantA, {});
      expect(coaList[0]?.balanceMinorUnits).toBe('500000');
      expect(() => JSON.stringify(coaList)).not.toThrow();

      const statements = await reconService.listStatements(tenantA);
      expect(statements[0]?.closingBalanceMinorUnits).toBe('600000');
      expect(statements[0]?.unreconciledLines).toBe(1);
      expect(() => JSON.stringify(statements)).not.toThrow();
    });
  });
});

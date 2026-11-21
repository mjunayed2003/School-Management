import { describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { DonationsFundService } from '../services/donations-fund.service.js';
import { DonationsDonorService } from '../services/donations-donor.service.js';
import { DonationsReceiptService } from '../services/donations-receipt.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { PdfService } from '../../../core/pdf/pdf.service.js';
import type { AccountingPublicService } from '../../accounting/accounting.public-api.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { DonationFundType, DonationPaymentMethod } from '@prisma/client';

describe('Donations & Restricted Funds Module Security Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const accountantUser = '33333333-3333-3333-3333-333333333333';
  const publicUser = '44444444-4444-4444-4444-444444444444';

  const mockAuditService: Partial<AuditService> = {
    record: vi.fn().mockResolvedValue(undefined as any),
  };

  const mockPdfService: Partial<PdfService> = {};

  const mockAccountingPublic: Partial<AccountingPublicService> = {
    postDomainEvent: vi.fn().mockResolvedValue({
      id: 'voucher-rcp-1',
      voucherNumber: 'VCH-2026-REC-00001',
    } as any),
  };

  // Real FieldEncryptionService with test key
  const mockConfigService = {
    get: vi.fn((key: string) => {
      if (key === 'encryptionKey') {
        return '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
      }
      if (key === 'blindIndexKey') {
        return 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';
      }
      return undefined;
    }),
  } as unknown as ConfigService;

  const realEncryptionService = new FieldEncryptionService(mockConfigService);

  const accountantPrincipal: AuthenticatedPrincipal = {
    userId: accountantUser,
    tenantId: tenantA,
    role: 'ACCOUNTANT',
    permissions: ['donation.manage'],
  };

  const teacherPrincipal: AuthenticatedPrincipal = {
    userId: publicUser,
    tenantId: tenantA,
    role: 'TEACHER',
    permissions: ['donation.read'],
  };

  // ==========================================================================
  // 1. Restricted Fund Purpose Enforcement
  // ==========================================================================
  describe('Fund Restriction Enforcement', () => {
    it('strictly forbids expending restricted fund money on unauthorized purposes', async () => {
      const mockTx = {
        donationFund: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'fund-zakat',
            tenantId: tenantA,
            name: 'Madrasa Zakat Fund',
            fundType: DonationFundType.ZAKAT,
            isRestricted: true,
            allowedPurpose: 'Orphan welfare, food, clothing, and medicine only',
            isActive: true,
          }),
        },
      };

      const fundService = new DonationsFundService(
        {} as any,
        mockAuditService as AuditService,
      );

      // Attempting to spend Zakat money on building repair / infrastructure
      await expect(
        fundService.assertRestrictedPurposeCompliance(
          mockTx,
          tenantA,
          'fund-zakat',
          'Repair of administrative building roof and paint',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('allows expenditure that aligns with the restricted fund purpose', async () => {
      const mockTx = {
        donationFund: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'fund-zakat',
            tenantId: tenantA,
            name: 'Madrasa Zakat Fund',
            fundType: DonationFundType.ZAKAT,
            isRestricted: true,
            allowedPurpose: 'Orphan welfare, food, clothing, and medicine only',
            isActive: true,
          }),
        },
      };

      const fundService = new DonationsFundService(
        {} as any,
        mockAuditService as AuditService,
      );

      // Expenditure for orphan winter clothing and welfare qualifies
      await expect(
        fundService.assertRestrictedPurposeCompliance(
          mockTx,
          tenantA,
          'fund-zakat',
          'Purchase of winter clothing and warm food for orphan students',
        ),
      ).resolves.toBeUndefined();
    });
  });

  // ==========================================================================
  // 2. Donor PII AES-256-GCM Encryption & Blind Indexing
  // ==========================================================================
  describe('Donor Contact Encryption & Privacy', () => {
    it('encrypts donor phone, email, and address at rest and supports blind-index lookup', async () => {
      let savedDonorData: any = null;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            donor: {
              findFirst: vi.fn().mockResolvedValue(null),
              count: vi.fn().mockResolvedValue(0),
              create: vi.fn().mockImplementation((args: any) => {
                savedDonorData = {
                  id: 'donor-1',
                  ...args.data,
                  createdAt: new Date(),
                  updatedAt: new Date(),
                };
                return savedDonorData;
              }),
            },
          };
          return fn(tx);
        }),
      };

      const donorService = new DonationsDonorService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        realEncryptionService,
      );

      const rawPhone = '01712345678';
      const rawEmail = 'donor@example.com';
      const rawAddress = '123 Dhanmondi, Dhaka';

      await donorService.createDonor(
        tenantA,
        {
          name: 'Haji Mohammad Mohsin',
          phone: rawPhone,
          email: rawEmail,
          address: rawAddress,
          isAnonymous: false,
        },
        accountantPrincipal,
      );

      // Verify data is NOT stored in plain text
      expect(savedDonorData.phoneCipher).not.toBe(rawPhone);
      expect(savedDonorData.phoneCipher).toContain('v1:');
      expect(savedDonorData.emailCipher).not.toBe(rawEmail);
      expect(savedDonorData.addressCipher).not.toBe(rawAddress);

      // Verify blind indexes are computed
      expect(savedDonorData.phoneBidx).toBe(
        realEncryptionService.blindIndex(rawPhone, 'phone'),
      );
      expect(savedDonorData.emailBidx).toBe(
        realEncryptionService.blindIndex(rawEmail, 'email'),
      );
    });

    it('masks identity for anonymous donors when viewed by non-privileged staff', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            donor: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'donor-anon-1',
                donorNumber: 'DNR-00005',
                name: 'Secret Philanthropist',
                phoneCipher: realEncryptionService.encryptField('01899999999'),
                emailCipher: realEncryptionService.encryptField('secret@donor.org'),
                addressCipher: realEncryptionService.encryptField('Gulshan 2, Dhaka'),
                isAnonymous: true,
                createdAt: new Date(),
                updatedAt: new Date(),
                receipts: [],
              }),
            },
          };
          return fn(tx);
        }),
      };

      const donorService = new DonationsDonorService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        realEncryptionService,
      );

      const result = await donorService.getDonor(
        tenantA,
        'donor-anon-1',
        teacherPrincipal, // Non-privileged role
      );

      expect(result.name).toBe('Anonymous Donor (দাতা)');
      expect(result.phone).not.toBe('01899999999'); // Must be masked
      expect(result.address).toBeNull();
    });
  });

  // ==========================================================================
  // 3. Sequential Donation Receipts
  // ==========================================================================
  describe('Sequential Receipts & Double-Entry Ingestion', () => {
    it('issues sequentially numbered receipt and triggers double-entry GL posting', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            donationFund: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'fund-gen',
                name: 'General Fund',
                fundType: DonationFundType.GENERAL,
                isActive: true,
              }),
              update: vi.fn().mockResolvedValue({}),
            },
            donor: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'donor-2',
                name: 'Mr. Karim',
                donorNumber: 'DNR-00002',
                isAnonymous: false,
              }),
            },
            donationReceipt: {
              count: vi.fn().mockResolvedValue(15), // Already 15 receipts this year
              create: vi.fn().mockImplementation((args: any) => ({
                id: 'rcp-16',
                ...args.data,
                fund: { name: 'General Fund', fundType: DonationFundType.GENERAL },
                donor: { name: 'Mr. Karim', donorNumber: 'DNR-00002' },
                createdAt: new Date(),
              })),
            },
          };
          return fn(tx);
        }),
      };

      const receiptService = new DonationsReceiptService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockPdfService as PdfService,
        mockAccountingPublic as AccountingPublicService,
      );

      const receipt = await receiptService.createReceipt(
        tenantA,
        {
          fundId: 'fund-gen',
          donorId: 'donor-2',
          amountMinorUnits: '1000000', // 10,000 BDT
          donationDate: '2026-07-25',
          paymentMethod: DonationPaymentMethod.CASH,
          isAnonymous: false,
        },
        accountantPrincipal,
      );

      expect(receipt.receiptNumber).toBe('RCP-2026-GEN-00016');
      expect(mockAccountingPublic.postDomainEvent).toHaveBeenCalled();
    });

    it('masks donorNumber and donorId when viewing anonymous donation receipt', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            donationReceipt: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'rcp-anon-1',
                tenantId: tenantA,
                receiptNumber: 'RCP-2026-ZKT-00099',
                fundId: 'fund-zkt-1',
                fund: { name: 'Zakat Fund', fundType: 'ZAKAT' },
                donorId: 'donor-secret-uuid',
                donor: { name: 'Secret Philanthropist', donorNumber: 'DNR-00077' },
                amountMinorUnits: 50000000n,
                donationDate: new Date('2026-08-10'),
                paymentMethod: DonationPaymentMethod.BANK_TRANSFER,
                isAnonymous: true,
                createdAt: new Date(),
              }),
            },
          };
          return fn(tx);
        }),
      };

      const receiptService = new DonationsReceiptService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockPdfService as PdfService,
        mockAccountingPublic as AccountingPublicService,
      );

      const res = await receiptService.getReceipt(tenantA, 'rcp-anon-1');
      expect(res.isAnonymous).toBe(true);
      expect(res.donorName).toContain('Anonymous Donor');
      expect(res.donorNumber).toBe('[ANONYMOUS]');
      expect(res.donorId).toBe('[ANONYMIZED_DONOR_REF]');
    });
  });
});

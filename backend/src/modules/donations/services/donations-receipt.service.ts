import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { PdfService } from '../../../core/pdf/pdf.service.js';
import { AccountingPublicService } from '../../accounting/accounting.public-api.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AccountingSourceModule, DonationPaymentMethod } from '@prisma/client';
import type { CreateDonationReceiptDto, ReceiptQueryDto } from '../dto/receipt.dto.js';
import type { DonationReceiptDetail } from '../donations.types.js';

@Injectable()
export class DonationsReceiptService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(PdfService)
    private readonly pdfService: PdfService,
    @Inject(AccountingPublicService)
    private readonly accountingPublic: AccountingPublicService,
  ) {}

  async createReceipt(
    tenantId: string,
    dto: CreateDonationReceiptDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DonationReceiptDetail> {
    const amount = BigInt(dto.amountMinorUnits);
    if (amount <= 0n) {
      throw new BadRequestException('Donation amount must be greater than zero');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const [fund, donor] = await Promise.all([
        tx.donationFund.findFirst({ where: { tenantId, id: dto.fundId } }),
        tx.donor.findFirst({ where: { tenantId, id: dto.donorId } }),
      ]);

      if (!fund) throw new NotFoundException('Donation fund not found');
      if (!donor) throw new NotFoundException('Donor not found');
      if (!fund.isActive) {
        throw new BadRequestException(`Donation fund '${fund.name}' is inactive`);
      }

      // Generate sequential receipt number
      const donationDate = new Date(dto.donationDate);
      const year = donationDate.getFullYear();
      const count = await tx.donationReceipt.count({
        where: {
          tenantId,
          donationDate: { gte: new Date(`${year}-01-01`), lte: new Date(`${year}-12-31`) },
        },
      });

      const typePrefix = fund.fundType.slice(0, 3);
      const receiptNumber = `RCP-${year}-${typePrefix}-${String(count + 1).padStart(5, '0')}`;

      // Automatically post to GL
      const isBank =
        dto.paymentMethod === DonationPaymentMethod.BANK_TRANSFER ||
        dto.paymentMethod === DonationPaymentMethod.CHEQUE;

      const postingRes = await this.accountingPublic.postDomainEvent(
        tenantId,
        {
          eventType: 'DONATION_RECEIVED',
          sourceModule: AccountingSourceModule.DONATION,
          sourceReference: receiptNumber,
          idempotencyKey: `DONATION-RCP-${tenantId}-${receiptNumber}`,
          amountMinorUnits: dto.amountMinorUnits,
          eventDate: dto.donationDate,
          description: `Donation received for fund ${fund.name} (${fund.fundType}) from ${dto.isAnonymous ? 'Anonymous' : donor.name}`,
          fundId: fund.id,
        },
        principal,
      );

      const journalEntryId = 'id' in postingRes ? postingRes.id : null;
      const voucherNumber = 'voucherNumber' in postingRes ? postingRes.voucherNumber : null;

      // Update fund current balance
      await tx.donationFund.update({
        where: { id: fund.id },
        data: { currentBalanceMinorUnits: { increment: amount } },
      });

      // Compute receipt checksum
      const receiptPayload = `${tenantId}:${receiptNumber}:${dto.fundId}:${dto.donorId}:${dto.amountMinorUnits}:${dto.donationDate}`;
      const receiptPdfChecksum = createHash('sha256').update(receiptPayload).digest('hex');

      const receipt = await tx.donationReceipt.create({
        data: {
          tenantId,
          receiptNumber,
          fundId: dto.fundId,
          donorId: dto.donorId,
          amountMinorUnits: amount,
          donationDate,
          paymentMethod: dto.paymentMethod as DonationPaymentMethod,
          transactionRef: dto.transactionRef,
          isAnonymous: dto.isAnonymous || donor.isAnonymous,
          receiptPdfChecksum,
          journalEntryId,
          receivedById: principal.userId,
          remarks: dto.remarks,
        },
        include: { fund: true, donor: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DONATION_RECEIPT_ISSUED',
        entityType: 'DonationReceipt',
        entityId: receipt.id,
        newValues: {
          receiptNumber,
          fundName: fund.name,
          amountMinorUnits: dto.amountMinorUnits,
          isAnonymous: receipt.isAnonymous,
        },
      });

      return {
        id: receipt.id,
        tenantId: receipt.tenantId,
        receiptNumber: receipt.receiptNumber,
        fundId: receipt.fundId,
        fundName: receipt.fund.name,
        fundType: receipt.fund.fundType,
        donorId: receipt.isAnonymous ? '[ANONYMIZED_DONOR_REF]' : receipt.donorId,
        donorName: receipt.isAnonymous ? 'Anonymous Donor (বেনামী দাতা)' : receipt.donor.name,
        donorNumber: receipt.isAnonymous ? '[ANONYMOUS]' : receipt.donor.donorNumber,
        amountMinorUnits: receipt.amountMinorUnits.toString(),
        donationDate: receipt.donationDate.toISOString().split('T')[0]!,
        paymentMethod: receipt.paymentMethod,
        transactionRef: receipt.transactionRef,
        isAnonymous: receipt.isAnonymous,
        journalEntryId: receipt.journalEntryId,
        voucherNumber,
        receiptPdfChecksum: receipt.receiptPdfChecksum,
        receivedById: receipt.receivedById,
        remarks: receipt.remarks,
        createdAt: receipt.createdAt.toISOString(),
      };
    });
  }

  async getReceipt(tenantId: string, id: string): Promise<DonationReceiptDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const receipt = await tx.donationReceipt.findFirst({
        where: { tenantId, id },
        include: { fund: true, donor: true, journalEntry: true },
      });

      if (!receipt) throw new NotFoundException('Donation receipt not found');

      return {
        id: receipt.id,
        tenantId: receipt.tenantId,
        receiptNumber: receipt.receiptNumber,
        fundId: receipt.fundId,
        fundName: receipt.fund.name,
        fundType: receipt.fund.fundType,
        donorId: receipt.isAnonymous ? '[ANONYMIZED_DONOR_REF]' : receipt.donorId,
        donorName: receipt.isAnonymous ? 'Anonymous Donor (বেনামী দাতা)' : receipt.donor.name,
        donorNumber: receipt.isAnonymous ? '[ANONYMOUS]' : receipt.donor.donorNumber,
        amountMinorUnits: receipt.amountMinorUnits.toString(),
        donationDate: receipt.donationDate.toISOString().split('T')[0]!,
        paymentMethod: receipt.paymentMethod,
        transactionRef: receipt.transactionRef,
        isAnonymous: receipt.isAnonymous,
        journalEntryId: receipt.journalEntryId,
        voucherNumber: receipt.journalEntry?.voucherNumber,
        receiptPdfChecksum: receipt.receiptPdfChecksum,
        receivedById: receipt.receivedById,
        remarks: receipt.remarks,
        createdAt: receipt.createdAt.toISOString(),
      };
    });
  }

  async listReceipts(
    tenantId: string,
    query: ReceiptQueryDto,
  ): Promise<{ data: DonationReceiptDetail[]; total: number; page: number; limit: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query.fundId) where.fundId = query.fundId;
      if (query.donorId) where.donorId = query.donorId;
      if (query.startDate || query.endDate) {
        where.donationDate = {
          ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
          ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
        };
      }

      const [total, items] = await Promise.all([
        tx.donationReceipt.count({ where }),
        tx.donationReceipt.findMany({
          where,
          include: { fund: true, donor: true, journalEntry: true },
          orderBy: { donationDate: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      ]);

      return {
        data: items.map((r) => ({
          id: r.id,
          tenantId: r.tenantId,
          receiptNumber: r.receiptNumber,
          fundId: r.fundId,
          fundName: r.fund.name,
          fundType: r.fund.fundType,
          donorId: r.donorId,
          donorName: r.isAnonymous ? 'Anonymous Donor' : r.donor.name,
          donorNumber: r.donor.donorNumber,
          amountMinorUnits: r.amountMinorUnits.toString(),
          donationDate: r.donationDate.toISOString().split('T')[0]!,
          paymentMethod: r.paymentMethod,
          transactionRef: r.transactionRef,
          isAnonymous: r.isAnonymous,
          journalEntryId: r.journalEntryId,
          voucherNumber: r.journalEntry?.voucherNumber,
          receiptPdfChecksum: r.receiptPdfChecksum,
          receivedById: r.receivedById,
          remarks: r.remarks,
          createdAt: r.createdAt.toISOString(),
        })),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }
}

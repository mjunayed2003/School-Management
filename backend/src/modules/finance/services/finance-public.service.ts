import { Injectable } from '@nestjs/common';
import type { FinancePublicApi } from '../finance.public-api.js';
import type { StudentBalanceSummary, InvoiceSummary } from '../finance.types.js';
import { StudentLedgerService } from './student-ledger.service.js';
import { InvoiceService } from './invoice.service.js';

@Injectable()
export class FinancePublicService implements FinancePublicApi {
  constructor(
    private readonly studentLedgerService: StudentLedgerService,
    private readonly invoiceService: InvoiceService,
  ) {}

  async getStudentBalance(tenantId: string, studentId: string): Promise<StudentBalanceSummary> {
    return this.studentLedgerService.getStudentBalanceSummary(tenantId, studentId);
  }

  async getInvoiceById(tenantId: string, invoiceId: string): Promise<InvoiceSummary> {
    // When called from internal public-api without guardian context, skip guardian restriction
    return this.invoiceService.getInvoiceById(tenantId, invoiceId, {
      userId: 'system',
      tenantId,
      role: 'SUPER_ADMIN',
    });
  }

  async isInvoicePaid(tenantId: string, invoiceId: string): Promise<boolean> {
    const live = await this.studentLedgerService.getInvoiceLiveBalance(tenantId, invoiceId);
    return live.remainingDuePoisha <= 0n;
  }
}

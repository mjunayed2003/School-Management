import { Injectable, Inject } from '@nestjs/common';
import {
  AccountingPostingService,
  type DomainPostingPayload,
} from './services/accounting-posting.service.js';
import { AccountingVoucherService } from './services/accounting-voucher.service.js';
import { AccountingReportsService } from './services/accounting-reports.service.js';
import { AccountingCoaService } from './services/accounting-coa.service.js';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type { CreateJournalVoucherDto } from './dto/journal.dto.js';
import type { JournalEntryDetail } from './accounting.types.js';

@Injectable()
export class AccountingPublicService {
  constructor(
    @Inject(AccountingPostingService)
    private readonly postingService: AccountingPostingService,
    @Inject(AccountingVoucherService)
    private readonly voucherService: AccountingVoucherService,
    @Inject(AccountingReportsService)
    private readonly reportsService: AccountingReportsService,
    @Inject(AccountingCoaService)
    private readonly coaService: AccountingCoaService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Automatically posts a balanced journal entry from another module's domain event.
   */
  async postDomainEvent(
    tenantId: string,
    payload: DomainPostingPayload,
    principal: AuthenticatedPrincipal,
  ): Promise<
    JournalEntryDetail | { reviewQueueId: string; status: 'QUEUED_FOR_REVIEW'; reason: string }
  > {
    return this.postingService.postDomainEvent(tenantId, payload, principal);
  }

  /**
   * Direct creation of journal voucher (e.g. for donor receipts or scholarships).
   */
  async createVoucher(
    tenantId: string,
    dto: CreateJournalVoucherDto,
    principal: AuthenticatedPrincipal,
    options?: {
      sourceModule?: any;
      sourceReference?: string;
      idempotencyKey?: string;
      isAutoPosted?: boolean;
    },
  ): Promise<JournalEntryDetail> {
    return this.voucherService.createVoucher(tenantId, dto, principal, options);
  }

  /**
   * Looks up an account chart by code.
   */
  async getAccountByCode(tenantId: string, code: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.accountChart.findFirst({
        where: { tenantId, code, isActive: true },
      });
    });
  }

  /**
   * Seeds standard chart of accounts for a new tenant.
   */
  async seedStandardCoa(
    tenantId: string,
    institutionType: string,
    principal?: AuthenticatedPrincipal,
  ) {
    return this.coaService.seedStandardCoa(tenantId, institutionType, principal);
  }
}

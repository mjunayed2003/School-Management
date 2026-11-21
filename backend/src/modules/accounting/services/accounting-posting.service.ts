import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AccountingVoucherService } from './accounting-voucher.service.js';
import {
  AccountingSourceModule,
  PostingReviewStatus,
  VoucherType,
} from '@prisma/client';
import type { JournalEntryDetail } from '../accounting.types.js';

export interface DomainPostingPayload {
  eventType: string;
  sourceModule: AccountingSourceModule;
  sourceReference: string;
  idempotencyKey: string;
  amountMinorUnits: string; // positive integer string
  eventDate: string; // YYYY-MM-DD
  description: string;
  fundId?: string;
  department?: string;
  metadata?: Record<string, unknown>;
}

const DEFAULT_POSTING_RULES: Record<
  string,
  { debitCode: string; creditCode: string; voucherType: VoucherType }
> = {
  FEE_COLLECTED: { debitCode: '1020', creditCode: '4010', voucherType: VoucherType.RECEIPT },
  FEE_REFUNDED: { debitCode: '4010', creditCode: '1020', voucherType: VoucherType.PAYMENT },
  PAYROLL_FINALIZED: { debitCode: '5010', creditCode: '2020', voucherType: VoucherType.JOURNAL },
  CANTEEN_SALES_CLOSED: { debitCode: '1010', creditCode: '4030', voucherType: VoucherType.RECEIPT },
  INVENTORY_PURCHASED: { debitCode: '1040', creditCode: '2010', voucherType: VoucherType.PAYMENT },
  DONATION_RECEIVED: { debitCode: '1020', creditCode: '4040', voucherType: VoucherType.RECEIPT },
  SCHOLARSHIP_DISBURSED: { debitCode: '5050', creditCode: '1030', voucherType: VoucherType.JOURNAL },
};

@Injectable()
export class AccountingPostingService {
  private readonly logger = new Logger(AccountingPostingService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AccountingVoucherService)
    private readonly voucherService: AccountingVoucherService,
  ) {}

  /**
   * Posts a journal entry automatically from a domain event with idempotency and fallback queue.
   */
  async postDomainEvent(
    tenantId: string,
    payload: DomainPostingPayload,
    principal: AuthenticatedPrincipal,
  ): Promise<JournalEntryDetail | { reviewQueueId: string; status: 'QUEUED_FOR_REVIEW'; reason: string }> {
    try {
      return await this.tenantDb.run(tenantId, async (tx) => {
        // 1. Check idempotency
        const existing = await tx.journalEntry.findFirst({
          where: { tenantId, idempotencyKey: payload.idempotencyKey },
          include: {
            lines: {
              include: { account: true },
              orderBy: { lineNumber: 'asc' },
            },
          },
        });

        if (existing) {
          return this.voucherService['mapToDetail'](existing);
        }

        // 2. Determine debit and credit account codes
        const ruleConfig = await tx.postingRuleConfig.findFirst({
          where: { tenantId, eventType: payload.eventType, isActive: true },
        });

        const defaultRule = DEFAULT_POSTING_RULES[payload.eventType];
        const debitCode = ruleConfig?.debitAccountCode ?? defaultRule?.debitCode;
        const creditCode = ruleConfig?.creditAccountCode ?? defaultRule?.creditCode;
        const voucherType = defaultRule?.voucherType ?? VoucherType.JOURNAL;

        if (!debitCode || !creditCode) {
          throw new BadRequestException(
            `No posting rule found for event type '${payload.eventType}'`,
          );
        }

        const [debitAcc, creditAcc] = await Promise.all([
          tx.accountChart.findFirst({ where: { tenantId, code: debitCode, isActive: true } }),
          tx.accountChart.findFirst({ where: { tenantId, code: creditCode, isActive: true } }),
        ]);

        if (!debitAcc || !creditAcc) {
          throw new NotFoundException(
            `Posting accounts '${debitCode}' or '${creditCode}' not found or inactive for tenant`,
          );
        }

        // 3. Post voucher using voucherService
        const created = await this.voucherService.createVoucher(
          tenantId,
          {
            voucherType,
            entryDate: payload.eventDate,
            description: payload.description,
            lines: [
              {
                accountId: debitAcc.id,
                debitMinorUnits: payload.amountMinorUnits,
                creditMinorUnits: '0',
                description: payload.description,
                fundId: payload.fundId,
                department: payload.department,
              },
              {
                accountId: creditAcc.id,
                debitMinorUnits: '0',
                creditMinorUnits: payload.amountMinorUnits,
                description: payload.description,
                fundId: payload.fundId,
                department: payload.department,
              },
            ],
          },
          principal,
          {
            sourceModule: payload.sourceModule,
            sourceReference: payload.sourceReference,
            idempotencyKey: payload.idempotencyKey,
            isAutoPosted: true,
          },
        );

        return created;
      });
    } catch (err: any) {
      // If the error was due to concurrent duplicate insertion, recover existing entry
      try {
        const recovered = await this.tenantDb.run(tenantId, async (tx) => {
          return tx.journalEntry.findFirst({
            where: { tenantId, idempotencyKey: payload.idempotencyKey },
            include: {
              lines: {
                include: { account: true },
                orderBy: { lineNumber: 'asc' },
              },
            },
          });
        });

        if (recovered) {
          return this.voucherService['mapToDetail'](recovered);
        }
      } catch {
        // Fall through to failure review recording
      }

      this.logger.error(
        `Failed to post domain event ${payload.eventType} for tenant ${tenantId}: ${err.message}`,
        err.stack,
      );

      // Never drop the event: Record into PostingFailureReview queue
      return this.tenantDb.run(tenantId, async (tx) => {
        const failure = await tx.postingFailureReview.create({
          data: {
            tenantId,
            eventType: payload.eventType,
            idempotencyKey: payload.idempotencyKey,
            payload: payload as any,
            failureReason: err.message || 'Unknown posting error',
            status: PostingReviewStatus.PENDING,
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'POSTING_FAILURE_QUEUED',
          entityType: 'PostingFailureReview',
          entityId: failure.id,
          newValues: {
            eventType: payload.eventType,
            idempotencyKey: payload.idempotencyKey,
            reason: err.message,
          },
        });

        return {
          reviewQueueId: failure.id,
          status: 'QUEUED_FOR_REVIEW',
          reason: err.message,
        };
      });
    }
  }

  /**
   * Retries or dismisses a failed posting from the review queue.
   */
  async resolvePostingFailure(
    tenantId: string,
    failureId: string,
    action: 'RETRY' | 'DISMISS',
    principal: AuthenticatedPrincipal,
  ): Promise<any> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const item = await tx.postingFailureReview.findFirst({
        where: { tenantId, id: failureId },
      });
      if (!item) {
        throw new NotFoundException('Posting failure review item not found');
      }

      if (action === 'DISMISS') {
        const updated = await tx.postingFailureReview.update({
          where: { id: item.id },
          data: {
            status: PostingReviewStatus.IGNORED,
            resolvedById: principal.userId,
            resolvedAt: new Date(),
          },
        });
        return { message: 'Posting failure dismissed', item: updated };
      }

      // Retry posting
      const payload = item.payload as unknown as DomainPostingPayload;
      const res = await this.postDomainEvent(tenantId, payload, principal);

      if ('id' in res) {
        await tx.postingFailureReview.update({
          where: { id: item.id },
          data: {
            status: PostingReviewStatus.RESOLVED,
            resolvedById: principal.userId,
            resolvedAt: new Date(),
          },
        });
      } else {
        await tx.postingFailureReview.update({
          where: { id: item.id },
          data: {
            retryCount: { increment: 1 },
            failureReason: res.reason,
          },
        });
      }

      return res;
    });
  }

  async listFailedPostings(
    tenantId: string,
    status?: PostingReviewStatus,
  ): Promise<any[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.postingFailureReview.findMany({
        where: {
          tenantId,
          ...(status ? { status } : {}),
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  }
}

import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  PlatformInvoiceLineType,
  PlatformInvoiceStatus,
  PlatformLedgerEntryType,
  SubscriptionBillingCycle,
} from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { SubscriptionEventBusService } from '../events/subscription-event-bus.service.js';
import { BillingLedgerService } from './billing-ledger.service.js';
import { UsageMeteringService } from './usage-metering.service.js';
import { INVOICE_CONSTANTS, SUBSCRIPTION_AUDIT_ACTIONS } from '../subscriptions.constants.js';
import type {
  InvoiceGenerationResult,
  InvoiceLineItemDraft,
  PlanItemizedCalculation,
} from '../subscriptions.types.js';
import { PlatformInvoiceIssuedEvent } from '../events/subscription.events.js';
import type { GenerateTenantInvoiceDto } from '../dto/invoice.dto.js';

export interface CalculationInput {
  studentCount: number;
  perStudentMonthlyPoisha: number;
  minimumMonthlyFeePoisha: number;
  billingCycle: SubscriptionBillingCycle;
  annualDiscountBasisPoints?: number;
  setupFeePoisha?: number;
  smsUsagePoisha?: number;
  hardwareAddonPoisha?: number;
  taxBasisPoints?: number;
}

/**
 * Pure, deterministic calculation of itemized plan charges.
 * Operates purely in integer minor units (poisha).
 * Strictly forbids floating-point operations.
 */
export function calculatePlanItemizedInvoice(input: CalculationInput): PlanItemizedCalculation {
  const studentCount = Math.max(0, Math.floor(input.studentCount));
  const perStudentMonthlyPoisha = Math.max(0, Math.floor(input.perStudentMonthlyPoisha));
  const minimumMonthlyFeePoisha = Math.max(0, Math.floor(input.minimumMonthlyFeePoisha));
  const annualDiscountBasisPoints = Math.max(
    0,
    Math.min(10000, Math.floor(input.annualDiscountBasisPoints ?? 0)),
  );
  const setupFeePoisha = Math.max(0, Math.floor(input.setupFeePoisha ?? 0));
  const smsUsagePoisha = Math.max(0, Math.floor(input.smsUsagePoisha ?? 0));
  const hardwareAddonPoisha = Math.max(0, Math.floor(input.hardwareAddonPoisha ?? 0));
  const taxBasisPoints = Math.max(0, Math.min(10000, Math.floor(input.taxBasisPoints ?? 0)));

  // 1. Calculated student monthly charge
  const calculatedStudentChargePoisha = studentCount * perStudentMonthlyPoisha;

  // 2. Apply minimum monthly fee threshold
  const effectiveMonthlyBasePoisha = Math.max(
    calculatedStudentChargePoisha,
    minimumMonthlyFeePoisha,
  );

  // 3. Billing duration months
  const billingMonths = input.billingCycle === SubscriptionBillingCycle.ANNUAL ? 12 : 1;
  const grossAmountPoisha = effectiveMonthlyBasePoisha * billingMonths;

  // 4. Annual payment discount calculation (basis points / 10000)
  let discountPoisha = 0;
  if (input.billingCycle === SubscriptionBillingCycle.ANNUAL && annualDiscountBasisPoints > 0) {
    discountPoisha = Math.round((grossAmountPoisha * annualDiscountBasisPoints) / 10000);
  }

  const netStudentChargePoisha = grossAmountPoisha - discountPoisha;

  // 5. Subtotal with setup fee, SMS, hardware
  const subtotalPoisha =
    netStudentChargePoisha + setupFeePoisha + smsUsagePoisha + hardwareAddonPoisha;

  // 6. Tax calculation
  let taxPoisha = 0;
  if (taxBasisPoints > 0) {
    taxPoisha = Math.round((subtotalPoisha * taxBasisPoints) / 10000);
  }

  const totalNetAmountPoisha = subtotalPoisha + taxPoisha;

  return {
    studentCount,
    perStudentMonthlyPoisha,
    calculatedStudentChargePoisha,
    minimumMonthlyFeePoisha,
    effectiveMonthlyBasePoisha,
    billingMonths,
    grossAmountPoisha,
    annualDiscountBasisPoints,
    discountPoisha,
    netStudentChargePoisha,
    setupFeePoisha,
    smsUsagePoisha,
    hardwareAddonPoisha,
    subtotalPoisha,
    taxPoisha,
    totalNetAmountPoisha,
  };
}

@Injectable()
export class InvoiceGeneratorService {
  private readonly logger = new Logger(InvoiceGeneratorService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(SubscriptionEventBusService)
    private readonly eventBus: SubscriptionEventBusService,
    @Inject(BillingLedgerService)
    private readonly billingLedgerService: BillingLedgerService,
    @Inject(UsageMeteringService)
    private readonly usageMeteringService: UsageMeteringService,
  ) {}

  /**
   * Atomically generates a gap-free sequential invoice number for the specified month.
   * Pattern: PINV-YYYYMM-XXXXX (e.g. PINV-202611-00001)
   */
  async generateSequentialInvoiceNumber(
    tx: Prisma.TransactionClient,
    issueDate: Date,
  ): Promise<string> {
    const yearMonth =
      issueDate.getUTCFullYear().toString() + String(issueDate.getUTCMonth() + 1).padStart(2, '0');

    // Atomic increment using raw query on sequence table
    const result = await tx.$queryRaw<{ last_sequence: number }[]>`
      INSERT INTO platform_invoice_sequences (year_month, last_sequence, updated_at)
      VALUES (${yearMonth}, 1, NOW())
      ON CONFLICT (year_month) DO UPDATE
      SET last_sequence = platform_invoice_sequences.last_sequence + 1,
          updated_at = NOW()
      RETURNING last_sequence;
    `;

    const nextSeq = result[0]?.last_sequence ?? 1;
    const formattedSeq = String(nextSeq).padStart(5, '0');
    return `${INVOICE_CONSTANTS.INVOICE_PREFIX}-${yearMonth}-${formattedSeq}`;
  }

  /**
   * Generates a platform invoice for a tenant and billing period.
   * Enforces:
   * 1. Idempotency per tenant + billing period
   * 2. Integer minor unit arithmetic
   * 3. Gap-free sequential numbering
   * 4. Immutable ledger debit entry
   * 5. Domain event dispatch
   */
  async generateInvoice(
    dto: GenerateTenantInvoiceDto,
    actorId = 'system-invoice-worker',
  ): Promise<InvoiceGenerationResult> {
    const periodStart = new Date(dto.billingPeriodStart);
    const periodEnd = new Date(dto.billingPeriodEnd);

    if (periodEnd <= periodStart) {
      throw new BadRequestException('Billing period end must be strictly after period start');
    }

    return this.tenantDb.runPlatform(
      { reason: 'Generate tenant platform invoice', actorId },
      async (tx) => {
        // 1. Idempotency Check: if invoice already exists for this tenant & period, return it
        const existingInvoice = await tx.platformInvoice.findUnique({
          where: {
            tenantId_billingPeriodStart_billingPeriodEnd: {
              tenantId: dto.tenantId,
              billingPeriodStart: periodStart,
              billingPeriodEnd: periodEnd,
            },
          },
          include: { lines: true },
        });

        if (existingInvoice) {
          this.logger.log(
            `Invoice already exists for tenant ${dto.tenantId} for period ${dto.billingPeriodStart} to ${dto.billingPeriodEnd}. Returning existing invoice ${existingInvoice.invoiceNumber}.`,
          );
          return {
            invoiceId: existingInvoice.id,
            invoiceNumber: existingInvoice.invoiceNumber,
            tenantId: existingInvoice.tenantId,
            billingPeriodStart: existingInvoice.billingPeriodStart,
            billingPeriodEnd: existingInvoice.billingPeriodEnd,
            dueDate: existingInvoice.dueDate,
            totalNetAmountPoisha: existingInvoice.totalNetAmountPoisha,
            pdfPath: existingInvoice.pdfStoragePath ?? undefined,
            lines: existingInvoice.lines.map((l) => ({
              description: l.description,
              descriptionBn: l.descriptionBn ?? undefined,
              lineType: l.lineType,
              quantity: l.quantity,
              unitPricePoisha: l.unitPricePoisha,
              totalAmountPoisha: l.totalAmountPoisha,
            })),
          };
        }

        // 2. Fetch active tenant subscription
        const subscription = await tx.tenantSubscription.findUnique({
          where: { tenantId: dto.tenantId },
          include: {
            planVersion: {
              include: { plan: true },
            },
            tenant: true,
          },
        });

        if (!subscription) {
          throw new NotFoundException(`Tenant subscription not found for tenant '${dto.tenantId}'`);
        }

        const planVersion = subscription.planVersion;

        // 3. Obtain metered usage (snapshot student count and SMS)
        const usage = await this.usageMeteringService.meterTenantUsage(
          {
            tenantId: dto.tenantId,
            billingPeriodStart: periodStart,
            billingPeriodEnd: periodEnd,
          },
          actorId,
        );

        // 4. Calculate itemized charges
        const calc = calculatePlanItemizedInvoice({
          studentCount: usage.studentCountSnapshot,
          perStudentMonthlyPoisha: planVersion.perStudentMonthlyPoisha,
          minimumMonthlyFeePoisha: planVersion.minimumMonthlyFeePoisha,
          billingCycle: subscription.billingCycle,
          annualDiscountBasisPoints: planVersion.annualDiscountBasisPoints,
          setupFeePoisha: dto.includeSetupFee ? planVersion.oneTimeSetupFeePoisha : 0,
          hardwareAddonPoisha: dto.hardwareAddonPoisha ?? 0,
        });

        // 5. Generate gap-free sequential invoice number
        const issueDate = new Date();
        const invoiceNumber = await this.generateSequentialInvoiceNumber(tx, issueDate);

        const dueDate = new Date(issueDate);
        dueDate.setUTCDate(dueDate.getUTCDate() + INVOICE_CONSTANTS.PAYMENT_DUE_DAYS);

        // 6. Draft line items
        const lineDrafts: InvoiceLineItemDraft[] = [];

        // Base plan line
        const tierName = planVersion.plan.name;
        const cycleText =
          subscription.billingCycle === SubscriptionBillingCycle.ANNUAL ? 'Annual' : 'Monthly';
        lineDrafts.push({
          description: `${tierName} Plan (${cycleText}) - ${calc.studentCount} active students (Min: ৳${(calc.minimumMonthlyFeePoisha / 100).toFixed(0)})`,
          descriptionBn: `${planVersion.plan.nameBn} প্ল্যান (${cycleText === 'Annual' ? 'বার্ষিক' : 'মাসিক'}) - ${calc.studentCount} সক্রিয় শিক্ষার্থী`,
          lineType: PlatformInvoiceLineType.STUDENT_METERED,
          quantity: calc.billingMonths,
          unitPricePoisha: calc.effectiveMonthlyBasePoisha,
          totalAmountPoisha: calc.grossAmountPoisha,
          metadata: {
            studentCount: calc.studentCount,
            perStudentMonthlyPoisha: calc.perStudentMonthlyPoisha,
            minimumMonthlyFeePoisha: calc.minimumMonthlyFeePoisha,
          },
        });

        // Annual discount line if applicable
        if (calc.discountPoisha > 0) {
          lineDrafts.push({
            description: `Annual Prepayment Discount (${(calc.annualDiscountBasisPoints / 100).toFixed(2)}%)`,
            descriptionBn: `বার্ষিক অগ্রিম পেমেন্ট ছাড় (${(calc.annualDiscountBasisPoints / 100).toFixed(2)}%)`,
            lineType: PlatformInvoiceLineType.ANNUAL_DISCOUNT,
            quantity: 1,
            unitPricePoisha: -calc.discountPoisha,
            totalAmountPoisha: -calc.discountPoisha,
          });
        }

        // Setup fee if applicable
        if (calc.setupFeePoisha > 0) {
          lineDrafts.push({
            description: 'One-time Platform Setup & Onboarding Fee',
            descriptionBn: 'এককালীন প্ল্যাটফর্ম সেটআপ ও অনবোর্ডিং ফি',
            lineType: PlatformInvoiceLineType.SETUP_FEE,
            quantity: 1,
            unitPricePoisha: calc.setupFeePoisha,
            totalAmountPoisha: calc.setupFeePoisha,
          });
        }

        // Hardware addon if applicable
        if (calc.hardwareAddonPoisha > 0) {
          lineDrafts.push({
            description: 'Hardware Terminal Support & Integration Addon',
            descriptionBn: 'হার্ডওয়্যার টার্মিনাল সাপোর্ট ও ইন্টিগ্রেশন ফি',
            lineType: PlatformInvoiceLineType.HARDWARE_ADDON,
            quantity: 1,
            unitPricePoisha: calc.hardwareAddonPoisha,
            totalAmountPoisha: calc.hardwareAddonPoisha,
          });
        }

        // 7. Persist Platform Invoice with concurrent collision handling
        let invoice: Prisma.PlatformInvoiceGetPayload<{ include: { lines: true } }>;
        try {
          invoice = await tx.platformInvoice.create({
            data: {
              tenantId: dto.tenantId,
              subscriptionId: subscription.id,
              invoiceNumber,
              billingPeriodStart: periodStart,
              billingPeriodEnd: periodEnd,
              issueDate,
              dueDate,
              status: PlatformInvoiceStatus.ISSUED,
              currency: INVOICE_CONSTANTS.DEFAULT_CURRENCY,
              subtotalPoisha: calc.subtotalPoisha,
              discountPoisha: calc.discountPoisha,
              setupFeePoisha: calc.setupFeePoisha,
              taxPoisha: calc.taxPoisha,
              totalNetAmountPoisha: calc.totalNetAmountPoisha,
              paidAmountPoisha: 0,
              dueAmountPoisha: calc.totalNetAmountPoisha,
              pdfStoragePath: `/invoices/platform/${dto.tenantId}/${invoiceNumber}.pdf`,
              lines: {
                create: lineDrafts.map((line) => ({
                  tenantId: dto.tenantId,
                  description: line.description,
                  descriptionBn: line.descriptionBn ?? null,
                  lineType: line.lineType,
                  quantity: line.quantity,
                  unitPricePoisha: line.unitPricePoisha,
                  totalAmountPoisha: line.totalAmountPoisha,
                  metadata: (line.metadata ?? {}) as Prisma.InputJsonValue,
                })),
              },
            },
            include: { lines: true },
          });
        } catch (err: unknown) {
          if (
            typeof err === 'object' &&
            err !== null &&
            (err as { code?: string }).code === 'P2002'
          ) {
            // Concurrent execution created invoice for this period; recover existing invoice idempotently
            const conflictInvoice = await tx.platformInvoice.findUnique({
              where: {
                tenantId_billingPeriodStart_billingPeriodEnd: {
                  tenantId: dto.tenantId,
                  billingPeriodStart: periodStart,
                  billingPeriodEnd: periodEnd,
                },
              },
              include: { lines: true },
            });
            if (conflictInvoice) {
              return {
                invoiceId: conflictInvoice.id,
                invoiceNumber: conflictInvoice.invoiceNumber,
                tenantId: conflictInvoice.tenantId,
                billingPeriodStart: conflictInvoice.billingPeriodStart,
                billingPeriodEnd: conflictInvoice.billingPeriodEnd,
                dueDate: conflictInvoice.dueDate,
                totalNetAmountPoisha: conflictInvoice.totalNetAmountPoisha,
                pdfPath: conflictInvoice.pdfStoragePath ?? undefined,
                lines: conflictInvoice.lines.map((l) => ({
                  description: l.description,
                  descriptionBn: l.descriptionBn ?? undefined,
                  lineType: l.lineType,
                  quantity: l.quantity,
                  unitPricePoisha: l.unitPricePoisha,
                  totalAmountPoisha: l.totalAmountPoisha,
                })),
              };
            }
          }
          throw err;
        }

        // 8. Record immutable ledger debit entry
        await this.billingLedgerService.recordEntry(tx, {
          tenantId: dto.tenantId,
          invoiceId: invoice.id,
          entryType: PlatformLedgerEntryType.INVOICE_ISSUED,
          debitPoisha: invoice.totalNetAmountPoisha,
          creditPoisha: 0,
          reason: `Subscription invoice issued: ${invoice.invoiceNumber}`,
          makerUserId: actorId,
        });

        // 9. Update tenant subscription period timestamps if applicable
        await tx.tenantSubscription.update({
          where: { id: subscription.id },
          data: {
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            updatedAt: new Date(),
          },
        });

        // 10. Audit log
        await this.auditService.record(tx, {
          tenantId: dto.tenantId,
          userId: actorId,
          action: SUBSCRIPTION_AUDIT_ACTIONS.INVOICE_GENERATED,
          entityType: 'platform_invoices',
          entityId: invoice.id,
          newValues: {
            invoiceNumber: invoice.invoiceNumber,
            totalNetAmountPoisha: invoice.totalNetAmountPoisha,
            dueDate: invoice.dueDate.toISOString(),
          },
        });

        // 11. Dispatch domain event
        await this.eventBus.emit(
          new PlatformInvoiceIssuedEvent(
            invoice.id,
            invoice.invoiceNumber,
            dto.tenantId,
            invoice.totalNetAmountPoisha,
            invoice.dueDate,
          ),
        );

        return {
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          tenantId: invoice.tenantId,
          billingPeriodStart: invoice.billingPeriodStart,
          billingPeriodEnd: invoice.billingPeriodEnd,
          dueDate: invoice.dueDate,
          totalNetAmountPoisha: invoice.totalNetAmountPoisha,
          pdfPath: invoice.pdfStoragePath ?? undefined,
          lines: lineDrafts,
        };
      },
    );
  }

  /**
   * Generates invoices in batch for all active and trial subscriptions for a period.
   */
  async generateBatchInvoices(
    periodStart: Date,
    periodEnd: Date,
    actorId = 'system-batch-worker',
  ): Promise<{
    processed: number;
    generated: number;
    errors: { tenantId: string; error: string }[];
  }> {
    const subscriptions = await this.tenantDb.runPlatform(
      { reason: 'Fetch active subscriptions for invoice batch', actorId },
      async (tx) => {
        return tx.tenantSubscription.findMany({
          where: {
            status: { in: ['ACTIVE', 'TRIAL', 'PAST_DUE'] },
          },
          select: { tenantId: true },
        });
      },
    );

    let generated = 0;
    const errors: { tenantId: string; error: string }[] = [];

    for (const sub of subscriptions) {
      try {
        await this.generateInvoice(
          {
            tenantId: sub.tenantId,
            billingPeriodStart: periodStart.toISOString(),
            billingPeriodEnd: periodEnd.toISOString(),
            includeSetupFee: false,
          },
          actorId,
        );
        generated++;
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        this.logger.error(`Failed to generate invoice for tenant ${sub.tenantId}: ${errorMsg}`);
        errors.push({ tenantId: sub.tenantId, error: errorMsg });
      }
    }

    return {
      processed: subscriptions.length,
      generated,
      errors,
    };
  }

  /**
   * Retrieves an invoice by ID with strict tenant boundary or platform scope.
   */
  async getInvoiceById(invoiceId: string, tenantId?: string) {
    if (tenantId) {
      return this.tenantDb.run(tenantId, async (tx) => {
        const invoice = await tx.platformInvoice.findUnique({
          where: {
            tenantId_id: {
              tenantId,
              id: invoiceId,
            },
          },
          include: { lines: true, payments: true },
        });

        if (!invoice) {
          throw new NotFoundException(`Invoice '${invoiceId}' not found for tenant`);
        }
        return invoice;
      });
    }

    return this.tenantDb.runPlatform(
      { reason: 'Fetch platform invoice by id', actorId: 'system' },
      async (tx) => {
        const invoice = await tx.platformInvoice.findUnique({
          where: { id: invoiceId },
          include: { lines: true, payments: true, tenant: true },
        });

        if (!invoice) {
          throw new NotFoundException(`Platform invoice '${invoiceId}' not found`);
        }
        return invoice;
      },
    );
  }

  /**
   * Lists invoices for a tenant.
   */
  async listTenantInvoices(tenantId: string, limit = 20) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.platformInvoice.findMany({
        where: { tenantId },
        include: { lines: true },
        orderBy: { issueDate: 'desc' },
        take: limit,
      });
    });
  }

  /**
   * Lists all platform invoices across tenants (with payments and tenant info) for super admin review.
   */
  async listPlatformInvoices(
    actorId: string,
    query?: { status?: string | undefined; page?: number | undefined; limit?: number | undefined },
  ) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query?.limit) || 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.runPlatform(
      { reason: 'Platform: List all platform invoices', actorId },
      async (tx) => {
        const where: Prisma.PlatformInvoiceWhereInput = query?.status
          ? { status: query.status as PlatformInvoiceStatus }
          : {};

        const [total, items] = await Promise.all([
          tx.platformInvoice.count({ where }),
          tx.platformInvoice.findMany({
            where,
            skip,
            take: limit,
            orderBy: { issueDate: 'desc' },
            include: {
              tenant: {
                select: {
                  id: true,
                  name: true,
                  nameBn: true,
                  subdomain: true,
                },
              },
              payments: {
                orderBy: { createdAt: 'desc' },
              },
            },
          }),
        ]);

        return {
          items,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        };
      },
    );
  }
}

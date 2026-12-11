import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  FinancePermissionGuard,
  RequireFinancePermission,
} from './guards/finance-permission.guard.js';
import {
  generateBulkInvoicesSchema,
  collectPaymentSchema,
  createAdjustmentRequestSchema,
  reviewAdjustmentRequestSchema,
  closeCashBookSchema,
  dueListQuerySchema,
  dailyCollectionQuerySchema,
} from './dto/finance.dto.js';
import { InvoiceService } from './services/invoice.service.js';
import { PaymentCollectionService } from './services/payment-collection.service.js';
import { MakerCheckerService } from './services/maker-checker.service.js';
import { CashBookService } from './services/cash-book.service.js';
import { FinanceReportService } from './services/finance-report.service.js';
import { LateFineJobService } from './services/late-fine-job.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

function serializeBigInt(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'bigint') return obj.toString();
  if (Array.isArray(obj)) return obj.map(serializeBigInt);
  if (typeof obj === 'object') {
    if (obj instanceof Date) return obj.toISOString();
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj)) {
      result[key] = serializeBigInt(val);
    }
    return result;
  }
  return obj;
}

@Controller(['finance', 'api/v1/finance'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, FinancePermissionGuard)
export class FinanceController {
  constructor(
    @Inject(InvoiceService)
    private readonly invoiceService: InvoiceService,
    @Inject(PaymentCollectionService)
    private readonly paymentCollectionService: PaymentCollectionService,
    @Inject(MakerCheckerService)
    private readonly makerCheckerService: MakerCheckerService,
    @Inject(CashBookService)
    private readonly cashBookService: CashBookService,
    @Inject(FinanceReportService)
    private readonly financeReportService: FinanceReportService,
    @Inject(LateFineJobService)
    private readonly lateFineJobService: LateFineJobService,
  ) {}

  // ============================================================================
  // INVOICES
  // ============================================================================

  @Post('invoices/generate')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('invoice.generate')
  @RateLimit({ ttlMs: 60000, max: 20 })
  async generateInvoices(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = generateBulkInvoicesSchema.parse(body);
    const result = await this.invoiceService.generateBulkInvoices(
      principal.tenantId,
      dto,
      principal,
    );

    if ('previews' in result) {
      const generatedCount = result.previews.filter((p) => p.willCreate).length;
      const skippedCount = result.previews.length - generatedCount;
      const totalAmountPoisha = result.previews
        .filter((p) => p.willCreate)
        .reduce((acc, p) => acc + p.netAmountPoisha, 0n);

      return {
        generatedCount,
        skippedCount,
        totalAmountPoisha: totalAmountPoisha.toString(),
        previews: serializeBigInt(result.previews),
      };
    }

    return {
      ...(serializeBigInt(result) as Record<string, unknown>),
      totalAmountPoisha: result.totalNetPoisha.toString(),
    };
  }

  @Get('invoices/:id')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('invoice.read')
  async getInvoiceById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    const invoice = await this.invoiceService.getInvoiceById(principal.tenantId, id, principal);
    return serializeBigInt(invoice);
  }

  // ============================================================================
  // PAYMENT COLLECTION & RECEIPTS
  // ============================================================================

  @Post('payments/collect')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('payment.collect')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async collectPayment(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const parsed = collectPaymentSchema.parse(body);

    const allocations =
      parsed.allocations && parsed.allocations.length > 0
        ? parsed.allocations.map((a) => ({
            invoiceId:
              ((a as Record<string, unknown>).invoiceId as string | undefined) ||
              parsed.invoiceId ||
              '',
            amountPoisha: a.amountPoisha,
          }))
        : parsed.invoiceId
          ? [{ invoiceId: parsed.invoiceId, amountPoisha: parsed.amountPoisha }]
          : [];

    return this.paymentCollectionService.collectPayment(
      principal.tenantId,
      {
        studentId: parsed.studentId,
        amountPoisha: parsed.amountPoisha,
        method: parsed.paymentMethod,
        paidAt: parsed.paidAt,
        transactionRef: parsed.referenceNumber,
        idempotencyKey: parsed.idempotencyKey,
        notes: parsed.notes,
        allocations,
      },
      principal,
    );
  }

  @Get('payments/:id')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('payment.collect')
  async getPaymentById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.paymentCollectionService.getPaymentById(principal.tenantId, id);
  }

  @Get('payments/:id/receipt-pdf')
  @RequireFinancePermission('payment.collect')
  async getReceiptPdf(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Query('locale') locale: 'bn' | 'en' | 'ar' = 'bn',
    @Res() res: Response,
  ) {
    const principal = req.user!;
    const { buffer, fileName } = await this.paymentCollectionService.generateReceiptPdfBuffer(
      principal.tenantId,
      id,
      locale,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buffer);
  }

  // ============================================================================
  // MAKER-CHECKER ADJUSTMENTS (DISCOUNTS / REFUNDS)
  // ============================================================================

  @Post('adjustments')
  @HttpCode(HttpStatus.CREATED)
  @RequireFinancePermission('payment.refund')
  async createAdjustmentRequest(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const parsed = createAdjustmentRequestSchema.parse(body);
    return this.makerCheckerService.createAdjustmentRequest(
      principal.tenantId,
      {
        invoiceId: parsed.invoiceId,
        type: parsed.type,
        amountPoisha: parsed.amountPoisha,
        reason: parsed.reason,
      },
      principal,
    );
  }

  @Get('adjustments')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('payment.approve')
  async listAdjustmentRequests(
    @Req() req: RequestWithPrincipal,
    @Query('status') status?: 'PENDING' | 'APPROVED' | 'REJECTED',
  ) {
    const principal = req.user!;
    return this.makerCheckerService.listAdjustmentRequests(principal.tenantId, status);
  }

  @Post('adjustments/:id/review')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('payment.approve')
  async reviewAdjustmentRequest(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const parsed = reviewAdjustmentRequestSchema.parse(body);
    return this.makerCheckerService.reviewAdjustmentRequest(
      principal.tenantId,
      id,
      {
        status: parsed.status,
        reviewNote: parsed.reviewNote,
      },
      principal,
    );
  }

  // ============================================================================
  // CASH BOOK
  // ============================================================================

  @Post('cash-book/close')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('payment.collect')
  async closeCashBook(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const parsed = closeCashBookSchema.parse(body);
    return this.cashBookService.closeCashBook(
      principal.tenantId,
      {
        closingDate: parsed.date,
        notes: parsed.notes,
      },
      principal,
    );
  }

  @Get('cash-book/summary')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('report.finance')
  async getCashBookSummary(
    @Req() req: RequestWithPrincipal,
    @Query('date') date: string,
    @Query('accountantId') accountantId?: string,
  ) {
    const principal = req.user!;
    return this.cashBookService.getDailySummary(
      principal.tenantId,
      date || new Date().toISOString(),
      accountantId,
    );
  }

  // ============================================================================
  // REPORTS
  // ============================================================================

  @Get('reports/due-list')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('report.finance')
  async getDueList(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const parsed = dueListQuerySchema.parse(query);
    return this.financeReportService.getDueList(
      principal.tenantId,
      {
        studentId: parsed.studentId,
        academicYearId: parsed.academicYearId,
        sectionId: parsed.sectionId,
        period: parsed.period,
        overdueOnly: parsed.overdueOnly,
        page: parsed.page,
        limit: parsed.limit,
      },
      principal,
    );
  }

  @Get('reports/defaulters')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('report.finance')
  async getDefaulters(
    @Req() req: RequestWithPrincipal,
    @Query('daysThreshold') daysThreshold?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const principal = req.user!;
    return this.financeReportService.getDefaulterReport(
      principal.tenantId,
      {
        daysOverdueThreshold: daysThreshold ? parseInt(daysThreshold, 10) : 0,
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 20,
      },
      principal,
    );
  }

  @Get('reports/daily-collection')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('report.finance')
  async getDailyCollectionReport(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const parsed = dailyCollectionQuerySchema.parse(query);
    return this.financeReportService.getDailyCollectionReport(principal.tenantId, {
      date: parsed.date,
      accountantId: parsed.accountantId,
    });
  }

  // ============================================================================
  // BACKGROUND / SCHEDULED JOBS
  // ============================================================================

  @Post('jobs/late-fines')
  @HttpCode(HttpStatus.OK)
  @RequireFinancePermission('invoice.generate')
  async runLateFinesJob(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.lateFineJobService.processOverdueInvoices(principal.tenantId);
  }
}

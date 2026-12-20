import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { RequestWithPrincipal } from '../subscriptions.types.js';
import { PlatformCorsGuard } from '../../platform/guards/platform-cors.guard.js';
import { SuperAdminGuard } from '../../platform/guards/super-admin.guard.js';
import { SuperAdminBillingGuard } from '../guards/super-admin-billing.guard.js';
import { PlansService } from '../services/plans.service.js';
import { TenantSubscriptionsService } from '../services/tenant-subscriptions.service.js';
import { InvoiceGeneratorService } from '../services/invoice-generator.service.js';
import { PlatformPaymentsService } from '../services/platform-payments.service.js';
import { DunningService } from '../services/dunning.service.js';
import { createPlanSchema, createPlanVersionSchema } from '../dto/plan.dto.js';
import { dunningOverrideSchema } from '../dto/subscription.dto.js';
import { generateInvoiceBatchSchema } from '../dto/invoice.dto.js';
import { approvePaymentSchema, rejectPaymentSchema } from '../dto/payment.dto.js';
import { approveRefundSchema, rejectRefundSchema } from '../dto/refund.dto.js';

@Controller('platform/subscriptions')
@UseGuards(PlatformCorsGuard, SuperAdminGuard, SuperAdminBillingGuard)
export class PlatformSubscriptionsController {
  constructor(
    @Inject(PlansService)
    private readonly plansService: PlansService,
    @Inject(TenantSubscriptionsService)
    private readonly tenantSubscriptionsService: TenantSubscriptionsService,
    @Inject(InvoiceGeneratorService)
    private readonly invoiceGeneratorService: InvoiceGeneratorService,
    @Inject(PlatformPaymentsService)
    private readonly platformPaymentsService: PlatformPaymentsService,
    @Inject(DunningService)
    private readonly dunningService: DunningService,
  ) {}

  @Post('plans')
  async createPlan(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = createPlanSchema.parse(body);
    return this.plansService.createPlan(validated, req.user?.userId ?? 'super-admin');
  }

  @Post('plan-versions')
  async createPlanVersion(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = createPlanVersionSchema.parse(body);
    return this.plansService.createPlanVersion(validated, req.user?.userId ?? 'super-admin');
  }

  @Get('plans')
  async listPlans() {
    return this.plansService.listPlans();
  }

  @Get('tenants')
  async listTenantSubscriptions() {
    return this.tenantSubscriptionsService.listAllTenantSubscriptions();
  }

  @Get('tenants/:tenantId')
  async getTenantSubscription(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.tenantSubscriptionsService.getTenantSubscription(tenantId);
  }

  @Post('tenants/:tenantId/override')
  async applySuperAdminOverride(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = dunningOverrideSchema.parse(body);
    return this.dunningService.applySuperAdminOverride(
      tenantId,
      validated.reason,
      validated.extensionDays,
      req.user?.userId ?? 'super-admin',
    );
  }

  @Get('invoices')
  async listPlatformInvoices(
    @Req() req: RequestWithPrincipal,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.invoiceGeneratorService.listPlatformInvoices(req.user?.userId ?? 'super-admin', {
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post('invoices/generate-batch')
  async generateBatchInvoices(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = generateInvoiceBatchSchema.parse(body);
    return this.invoiceGeneratorService.generateBatchInvoices(
      new Date(validated.billingPeriodStart),
      new Date(validated.billingPeriodEnd),
      req.user?.userId ?? 'super-admin',
    );
  }

  @Post('payments/:paymentId/approve')
  async approvePayment(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = approvePaymentSchema.parse(body ?? {});
    return this.platformPaymentsService.approveManualPayment(
      paymentId,
      req.user?.userId ?? 'super-admin',
      validated.notes,
    );
  }

  @Post('payments/:paymentId/reject')
  async rejectPayment(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = rejectPaymentSchema.parse(body);
    return this.platformPaymentsService.rejectManualPayment(
      paymentId,
      req.user?.userId ?? 'super-admin',
      validated.rejectionReason,
    );
  }

  @Post('refunds/:refundId/approve')
  async approveRefund(
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = approveRefundSchema.parse(body ?? {});
    return this.platformPaymentsService.approveRefund(
      refundId,
      req.user?.userId ?? 'super-admin',
      validated.notes,
    );
  }

  @Post('refunds/:refundId/reject')
  async rejectRefund(
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = rejectRefundSchema.parse(body);
    return this.platformPaymentsService.rejectRefund(
      refundId,
      req.user?.userId ?? 'super-admin',
      validated.rejectionReason,
    );
  }

  @Post('dunning/run-cycle')
  async runDunningCycle(@Req() req: RequestWithPrincipal) {
    return this.dunningService.runDunningCycle(new Date(), req.user?.userId ?? 'super-admin');
  }
}

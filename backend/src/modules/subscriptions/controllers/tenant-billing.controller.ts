import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { RequestWithPrincipal } from '../subscriptions.types.js';
import {
  BillingPermissionGuard,
  RequireBillingPermission,
} from '../guards/billing-permission.guard.js';
import { SUBSCRIPTION_PERMISSIONS } from '../subscriptions.constants.js';
import { TenantSubscriptionsService } from '../services/tenant-subscriptions.service.js';
import { InvoiceGeneratorService } from '../services/invoice-generator.service.js';
import { PlatformPaymentsService } from '../services/platform-payments.service.js';
import { BillingLedgerService } from '../services/billing-ledger.service.js';
import {
  type UpgradeSubscriptionDto,
  upgradeSubscriptionSchema,
  type ScheduleDowngradeDto,
  scheduleDowngradeSchema,
} from '../dto/subscription.dto.js';
import {
  type SubmitManualPaymentDto,
  submitManualPaymentSchema,
  type PaymentWebhookDto,
  paymentWebhookSchema,
} from '../dto/payment.dto.js';
import {
  type CreateRefundRequestDto,
  createRefundRequestSchema,
} from '../dto/refund.dto.js';

@Controller('api/v1/billing')
@UseGuards(BillingPermissionGuard)
export class TenantBillingController {
  constructor(
    private readonly subscriptionsService: TenantSubscriptionsService,
    private readonly invoiceGeneratorService: InvoiceGeneratorService,
    private readonly platformPaymentsService: PlatformPaymentsService,
    private readonly billingLedgerService: BillingLedgerService,
  ) {}

  @Get('subscription')
  @RequireBillingPermission(SUBSCRIPTION_PERMISSIONS.BILLING_VIEW)
  async getSubscription(@Req() req: RequestWithPrincipal) {
    return this.subscriptionsService.getTenantSubscription(req.user!.tenantId);
  }

  @Get('invoices')
  @RequireBillingPermission(SUBSCRIPTION_PERMISSIONS.BILLING_VIEW)
  async listInvoices(@Req() req: RequestWithPrincipal) {
    return this.invoiceGeneratorService.listTenantInvoices(req.user!.tenantId);
  }

  @Get('invoices/:id')
  @RequireBillingPermission(SUBSCRIPTION_PERMISSIONS.BILLING_VIEW)
  async getInvoice(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RequestWithPrincipal,
  ) {
    return this.invoiceGeneratorService.getInvoiceById(id, req.user!.tenantId);
  }

  @Get('ledger')
  @RequireBillingPermission(SUBSCRIPTION_PERMISSIONS.BILLING_VIEW)
  async getLedgerStatement(@Req() req: RequestWithPrincipal) {
    return this.billingLedgerService.listLedgerEntries(req.user!.tenantId);
  }

  @Post('payments/manual')
  @RequireBillingPermission(SUBSCRIPTION_PERMISSIONS.BILLING_PAY)
  async submitManualPayment(
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = submitManualPaymentSchema.parse(body);
    return this.platformPaymentsService.submitManualPayment(
      req.user!.tenantId,
      validated,
      req.user!.userId,
    );
  }

  @Post('payments/sandbox')
  @RequireBillingPermission(SUBSCRIPTION_PERMISSIONS.BILLING_PAY)
  async payWithSandbox(
    @Body() body: { invoiceId: string; amountPoisha: number },
    @Req() req: RequestWithPrincipal,
  ) {
    return this.platformPaymentsService.payWithSandboxGateway(
      req.user!.tenantId,
      body.invoiceId,
      body.amountPoisha,
      req.user!.userId,
    );
  }

  @Post('payments/webhook')
  @HttpCode(HttpStatus.OK)
  async handleGatewayWebhook(@Body() body: unknown) {
    const validated = paymentWebhookSchema.parse(body);
    return this.platformPaymentsService.handleWebhookPayment(validated);
  }

  @Post('upgrade')
  @RequireBillingPermission(SUBSCRIPTION_PERMISSIONS.BILLING_PAY)
  async upgradeSubscription(
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = upgradeSubscriptionSchema.parse(body);
    return this.subscriptionsService.upgradeSubscription(
      req.user!.tenantId,
      validated,
      req.user!.userId,
    );
  }

  @Post('downgrade')
  @RequireBillingPermission(SUBSCRIPTION_PERMISSIONS.BILLING_PAY)
  async scheduleDowngrade(
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = scheduleDowngradeSchema.parse(body);
    return this.subscriptionsService.scheduleDowngrade(
      req.user!.tenantId,
      validated,
      req.user!.userId,
    );
  }

  @Post('refunds')
  @RequireBillingPermission(SUBSCRIPTION_PERMISSIONS.BILLING_PAY)
  async createRefundRequest(
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = createRefundRequestSchema.parse(body);
    return this.platformPaymentsService.createRefundRequest(
      req.user!.tenantId,
      validated,
      req.user!.userId,
    );
  }
}

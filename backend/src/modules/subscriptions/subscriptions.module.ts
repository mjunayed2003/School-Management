import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { PlatformModule } from '../platform/platform.module.js';
import { SubscriptionEventBusService } from './events/subscription-event-bus.service.js';
import { BillingLedgerService } from './services/billing-ledger.service.js';
import { PlansService } from './services/plans.service.js';
import { UsageMeteringService } from './services/usage-metering.service.js';
import { InvoiceGeneratorService } from './services/invoice-generator.service.js';
import { PlatformPaymentsService } from './services/platform-payments.service.js';
import { DunningService } from './services/dunning.service.js';
import { TenantSubscriptionsService } from './services/tenant-subscriptions.service.js';
import { SubscriptionsPublicServiceImpl } from './subscriptions.public-api.js';
import { PlatformSubscriptionsController } from './controllers/platform-subscriptions.controller.js';
import { TenantBillingController } from './controllers/tenant-billing.controller.js';
import { BillingPermissionGuard } from './guards/billing-permission.guard.js';
import { SuperAdminBillingGuard } from './guards/super-admin-billing.guard.js';

@Module({
  imports: [DatabaseModule, AuditModule, PlatformModule],
  controllers: [PlatformSubscriptionsController, TenantBillingController],
  providers: [
    SubscriptionEventBusService,
    BillingLedgerService,
    PlansService,
    UsageMeteringService,
    InvoiceGeneratorService,
    PlatformPaymentsService,
    DunningService,
    TenantSubscriptionsService,
    BillingPermissionGuard,
    SuperAdminBillingGuard,
    {
      provide: 'SubscriptionsPublicService',
      useClass: SubscriptionsPublicServiceImpl,
    },
    SubscriptionsPublicServiceImpl,
  ],
  exports: [
    'SubscriptionsPublicService',
    SubscriptionsPublicServiceImpl,
    SubscriptionEventBusService,
    BillingLedgerService,
    InvoiceGeneratorService,
    UsageMeteringService,
    TenantSubscriptionsService,
    DunningService,
  ],
})
export class SubscriptionsModule {}

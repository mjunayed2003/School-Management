import { Inject, Injectable } from '@nestjs/common';
import type { ProvisionTenantDto } from './dto/provision-tenant.dto.js';
import { DemoTenantService } from './services/demo-tenant.service.js';
import { OnboardingWizardService } from './services/onboarding-wizard.service.js';

export type { ProvisionTenantDto };

@Injectable()
export class OnboardingPublicApi {
  constructor(
    @Inject(OnboardingWizardService)
    private readonly wizardService: OnboardingWizardService,
    @Inject(DemoTenantService)
    private readonly demoService: DemoTenantService,
  ) {}

  /**
   * Provisions a new tenant with default trial subscription, initial branch and principal invitation.
   */
  async provisionTenant(adminUserId: string, dto: ProvisionTenantDto) {
    return this.wizardService.provisionTenant(adminUserId, dto);
  }

  /**
   * Checks whether a tenant is in demo sandbox mode.
   */
  async isDemoTenant(tenantId: string): Promise<boolean> {
    return this.demoService.isDemoTenant(tenantId);
  }

  /**
   * Asserts whether outbound real SMS is allowed (blocks demo tenants).
   */
  async assertSmsAllowed(tenantId: string, isReal = true): Promise<void> {
    return this.demoService.assertSmsDispatchAllowed(tenantId, isReal);
  }

  /**
   * Asserts whether real payment gateway charges are allowed (blocks demo tenants).
   */
  async assertPaymentAllowed(tenantId: string, isReal = true): Promise<void> {
    return this.demoService.assertPaymentChargeAllowed(tenantId, isReal);
  }

  /**
   * Retrieves tenant onboarding checklist summary.
   */
  async getChecklistSummary(tenantId: string) {
    return this.wizardService.getChecklist(tenantId);
  }
}

import { Module } from '@nestjs/common';
import { AuditModule } from '../../core/audit/audit.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { AcademicStructureModule } from '../academic-structure/academic-structure.module.js';
import { FinanceModule } from '../finance/finance.module.js';
import { PlatformModule } from '../platform/platform.module.js';
import { PlatformOnboardingController } from './controllers/platform-onboarding.controller.js';
import { TenantOnboardingController } from './controllers/tenant-onboarding.controller.js';
import { OnboardingEventBusService } from './events/onboarding-event-bus.service.js';
import { OnboardingPermissionGuard } from './guards/onboarding-permission.guard.js';
import { PlatformProvisionGuard } from './guards/platform-provision.guard.js';
import { OnboardingPublicApi } from './onboarding.public-api.js';
import { DemoTenantService } from './services/demo-tenant.service.js';
import { LegacyMigrationService } from './services/legacy-migration.service.js';
import { OnboardingWizardService } from './services/onboarding-wizard.service.js';
import { TenantOffboardingService } from './services/tenant-offboarding.service.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    AcademicStructureModule,
    FinanceModule,
    PlatformModule,
  ],
  controllers: [TenantOnboardingController, PlatformOnboardingController],
  providers: [
    OnboardingEventBusService,
    OnboardingWizardService,
    LegacyMigrationService,
    DemoTenantService,
    TenantOffboardingService,
    OnboardingPermissionGuard,
    PlatformProvisionGuard,
    OnboardingPublicApi,
  ],
  exports: [
    OnboardingPublicApi,
    OnboardingWizardService,
    LegacyMigrationService,
    DemoTenantService,
    TenantOffboardingService,
  ],
})
export class OnboardingModule {}

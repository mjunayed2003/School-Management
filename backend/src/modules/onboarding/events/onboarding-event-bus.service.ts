import { Injectable } from '@nestjs/common';
import { appLogger } from '../../../core/logging/pino.logger.js';
import type {
  AcademicTemplateAppliedEvent,
  DemoTenantResetEvent,
  GoLiveApprovedEvent,
  GoLiveSubmittedEvent,
  MigrationBatchCommittedEvent,
  MigrationBatchRolledBackEvent,
  OnboardingStepCompletedEvent,
  TenantDeletedEvent,
  TenantOffboardingInitiatedEvent,
  TenantProvisionedEvent,
} from './onboarding.events.js';

@Injectable()
export class OnboardingEventBusService {
  emitTenantProvisioned(event: TenantProvisionedEvent): void {
    appLogger.info({ event }, 'Event: Tenant Provisioned');
  }

  emitStepCompleted(event: OnboardingStepCompletedEvent): void {
    appLogger.info({ event }, 'Event: Onboarding Step Completed');
  }

  emitTemplateApplied(event: AcademicTemplateAppliedEvent): void {
    appLogger.info({ event }, 'Event: Academic Template Applied');
  }

  emitGoLiveSubmitted(event: GoLiveSubmittedEvent): void {
    appLogger.info({ event }, 'Event: Go Live Submitted for Review');
  }

  emitGoLiveApproved(event: GoLiveApprovedEvent): void {
    appLogger.info({ event }, 'Event: Go Live Approved');
  }

  emitMigrationCommitted(event: MigrationBatchCommittedEvent): void {
    appLogger.info({ event }, 'Event: Migration Batch Committed');
  }

  emitMigrationRolledBack(event: MigrationBatchRolledBackEvent): void {
    appLogger.info({ event }, 'Event: Migration Batch Rolled Back');
  }

  emitDemoReset(event: DemoTenantResetEvent): void {
    appLogger.info({ event }, 'Event: Demo Tenant Reset');
  }

  emitOffboardingInitiated(event: TenantOffboardingInitiatedEvent): void {
    appLogger.info({ event }, 'Event: Tenant Offboarding Initiated');
  }

  emitTenantDeleted(event: TenantDeletedEvent): void {
    appLogger.info({ event }, 'Event: Tenant Permanently Deleted with Verification Certificate');
  }
}

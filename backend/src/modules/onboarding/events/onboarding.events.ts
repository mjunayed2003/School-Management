import type { OnboardingStepType, MigrationEntityTypeEnum } from '../onboarding.constants.js';

export class TenantProvisionedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly slug: string,
    public readonly name: string,
    public readonly isDemo: boolean,
    public readonly principalUserId: string,
  ) {}
}

export class OnboardingStepCompletedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly step: OnboardingStepType,
    public readonly completedByUserId: string,
  ) {}
}

export class AcademicTemplateAppliedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly templateName: string,
    public readonly appliedByUserId: string,
  ) {}
}

export class GoLiveSubmittedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly checklistId: string,
    public readonly submittedByUserId: string,
  ) {}
}

export class GoLiveApprovedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly approvedByUserId: string,
  ) {}
}

export class MigrationBatchCommittedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly batchId: string,
    public readonly entityType: MigrationEntityTypeEnum,
    public readonly importedRows: number,
    public readonly committedByUserId: string,
  ) {}
}

export class MigrationBatchRolledBackEvent {
  constructor(
    public readonly tenantId: string,
    public readonly batchId: string,
    public readonly rolledBackByUserId: string,
    public readonly reason: string,
  ) {}
}

export class DemoTenantResetEvent {
  constructor(
    public readonly tenantId: string,
    public readonly resetByUserId: string,
  ) {}
}

export class TenantOffboardingInitiatedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly retentionEndsAt: Date,
    public readonly initiatedByUserId: string,
  ) {}
}

export class TenantDeletedEvent {
  constructor(
    public readonly targetTenantId: string,
    public readonly tenantSlug: string,
    public readonly executedByUserId: string,
    public readonly certificateId: string,
  ) {}
}

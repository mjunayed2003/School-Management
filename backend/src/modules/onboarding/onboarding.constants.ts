export const ONBOARDING_STEPS = {
  BRANDING: 'BRANDING',
  ACADEMIC_TEMPLATE: 'ACADEMIC_TEMPLATE',
  GRADING_SYSTEM: 'GRADING_SYSTEM',
  FEE_STRUCTURE: 'FEE_STRUCTURE',
  DATA_IMPORT: 'DATA_IMPORT',
  SMS_WALLET: 'SMS_WALLET',
  TEST_NOTIFICATION: 'TEST_NOTIFICATION',
  GO_LIVE_REVIEW: 'GO_LIVE_REVIEW',
} as const;

export type OnboardingStepType = (typeof ONBOARDING_STEPS)[keyof typeof ONBOARDING_STEPS];

export const ONBOARDING_STATUS = {
  IN_PROGRESS: 'IN_PROGRESS',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;

export type OnboardingStatusType = (typeof ONBOARDING_STATUS)[keyof typeof ONBOARDING_STATUS];

export const MIGRATION_ENTITY_TYPES = {
  STUDENTS: 'STUDENTS',
  TEACHERS: 'TEACHERS',
  GUARDIANS: 'GUARDIANS',
  OPENING_FEES: 'OPENING_FEES',
  PREVIOUS_RESULTS: 'PREVIOUS_RESULTS',
} as const;

export type MigrationEntityTypeEnum =
  (typeof MIGRATION_ENTITY_TYPES)[keyof typeof MIGRATION_ENTITY_TYPES];

export const MIGRATION_BATCH_STATUS = {
  VALIDATING: 'VALIDATING',
  DRY_RUN_PASSED: 'DRY_RUN_PASSED',
  DRY_RUN_FAILED: 'DRY_RUN_FAILED',
  COMMITTING: 'COMMITTING',
  COMPLETED: 'COMPLETED',
  ROLLED_BACK: 'ROLLED_BACK',
  FAILED: 'FAILED',
} as const;

export type MigrationBatchStatusType =
  (typeof MIGRATION_BATCH_STATUS)[keyof typeof MIGRATION_BATCH_STATUS];

export const OFFBOARDING_STATUS = {
  REQUESTED: 'REQUESTED',
  EXPORT_GENERATED: 'EXPORT_GENERATED',
  RETENTION_PENDING: 'RETENTION_PENDING',
  DELETION_IN_PROGRESS: 'DELETION_IN_PROGRESS',
  DELETED: 'DELETED',
  CANCELLED: 'CANCELLED',
} as const;

export type OffboardingStatusType = (typeof OFFBOARDING_STATUS)[keyof typeof OFFBOARDING_STATUS];

export const ONBOARDING_PERMISSIONS = {
  MANAGE: 'onboarding.manage',
  PROVISION: 'platform.tenant.provision',
  EXPORT: 'platform.tenant.export',
  OFFBOARD: 'platform.tenant.offboard',
} as const;

export const ONBOARDING_AUDIT_ACTIONS = {
  CHECKLIST_INITIALIZED: 'onboarding.checklist.initialized',
  STEP_UPDATED: 'onboarding.step.updated',
  TEMPLATE_PREVIEWED: 'onboarding.template.previewed',
  TEMPLATE_APPLIED: 'onboarding.template.applied',
  TEST_NOTIFICATION_SENT: 'onboarding.notification.test_sent',
  GO_LIVE_SUBMITTED: 'onboarding.go_live.submitted',
  GO_LIVE_APPROVED: 'onboarding.go_live.approved',
  GO_LIVE_REJECTED: 'onboarding.go_live.rejected',
  MIGRATION_DRY_RUN: 'onboarding.migration.dry_run',
  MIGRATION_COMMITTED: 'onboarding.migration.committed',
  MIGRATION_ROLLED_BACK: 'onboarding.migration.rolled_back',
  DEMO_PROVISIONED: 'onboarding.demo.provisioned',
  DEMO_RESET: 'onboarding.demo.reset',
  TENANT_EXPORTED: 'onboarding.tenant.exported',
  OFFBOARD_INITIATED: 'onboarding.offboard.initiated',
  TENANT_DELETED: 'onboarding.tenant.deleted',
} as const;

export const DEFAULT_OFFBOARDING_RETENTION_DAYS = 30;
export const ROLLBACK_WINDOW_HOURS = 24;

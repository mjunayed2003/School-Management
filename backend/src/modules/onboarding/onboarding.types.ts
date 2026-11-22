import type {
  MigrationBatchStatusType,
  MigrationEntityTypeEnum,
  OffboardingStatusType,
  OnboardingStatusType,
  OnboardingStepType,
} from './onboarding.constants.js';

export interface OnboardingStepState {
  step: OnboardingStepType;
  titleEn: string;
  titleBn: string;
  isCompleted: boolean;
  data: Record<string, any>;
  completedAt?: string | null;
}

export interface OnboardingChecklistSummary {
  id: string;
  tenantId: string;
  currentStep: OnboardingStepType;
  status: OnboardingStatusType;
  completedSteps: OnboardingStepType[];
  stepData: Record<string, any>;
  progressPercentage: number;
  submittedForReviewAt?: Date | null;
  reviewedByUserId?: string | null;
  reviewedAt?: Date | null;
  rejectionReason?: string | null;
  steps: OnboardingStepState[];
}

export interface LegacyColumnDef {
  key: string;
  labelEn: string;
  labelBn: string;
  description: string;
  required: boolean;
  sampleValue: string;
}

export interface LegacyTemplateDefinition {
  entityType: MigrationEntityTypeEnum;
  fileName: string;
  titleEn: string;
  titleBn: string;
  columns: LegacyColumnDef[];
  sampleRows: Record<string, string>[];
}

export interface LegacyValidationError {
  rowNumber: number;
  field: string;
  value: any;
  messageEn: string;
  messageBn: string;
  code: string;
}

export interface LegacyDryRunResult {
  batchId?: string;
  entityType: MigrationEntityTypeEnum;
  fileName: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  errors: LegacyValidationError[];
  preview: Record<string, any>[];
  passed: boolean;
}

export interface LegacyCommitResult {
  batchId: string;
  entityType: MigrationEntityTypeEnum;
  importedRows: number;
  rollbackWindowExpiresAt: Date;
  status: MigrationBatchStatusType;
}

export interface LegacyRollbackResult {
  batchId: string;
  rolledBackRows: number;
  isRolledBack: boolean;
  rolledBackAt: Date;
}

export interface TenantExportSummary {
  exportId: string;
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  generatedAt: Date;
  expiresAt: Date;
  downloadUrl: string;
  checksumSha256: string;
  encryptionKeyId: string;
  tableRowCounts: Record<string, number>;
  totalRows: number;
}

export interface DeletionCertificate {
  certificateId: string;
  targetTenantId: string;
  tenantSlug: string;
  tenantName: string;
  deletedAt: Date;
  tablesWiped: Record<string, number>;
  totalRowsDeleted: number;
  storageDirectoriesPurged: string[];
  executedByUserId: string;
  auditSignatureSha256: string;
  issuer: string;
  status: 'VERIFIED_PERMANENT_DELETION';
}

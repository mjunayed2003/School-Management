import type { Prisma } from '@prisma/client';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

export type FieldSensitivity = 'PUBLIC' | 'INTERNAL' | 'SENSITIVE' | 'RESTRICTED';

export type FieldDataType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'enum';

export type FilterOperator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'in'
  | 'between'
  | 'is_null';

export interface DatasetFieldDefinition {
  id: string;
  labelBn: string;
  labelEn: string;
  dataType: FieldDataType;
  sensitivity: FieldSensitivity;
  requiredPermission?: string;
  filterable: boolean;
  sortable: boolean;
  allowedOperators: FilterOperator[];
}

export interface ReportFilterCriterion {
  field: string;
  operator: FilterOperator;
  value?: unknown;
}

export interface ReportSortCriterion {
  field: string;
  direction: 'asc' | 'desc';
}

export interface DatasetQueryParams {
  tenantId: string;
  branchIds?: string[];
  activeBranchId?: string;
  isOrgWide?: boolean;
  selectedFields: string[];
  filters?: ReportFilterCriterion[];
  sorts?: ReportSortCriterion[];
  limit: number;
  offset: number;
  principal: AuthenticatedPrincipal;
}

export interface DatasetQueryResult {
  rows: Record<string, unknown>[];
  totalCount: number;
  hasMore: boolean;
}

export interface PredefinedDataset {
  datasetId: string;
  nameBn: string;
  nameEn: string;
  description: string;
  category: string;
  fields: DatasetFieldDefinition[];
  defaultFields: string[];
  resolveQuery: (
    tx: Prisma.TransactionClient,
    params: DatasetQueryParams,
  ) => Promise<DatasetQueryResult>;
}

export type DashboardRoleType =
  | 'PRINCIPAL'
  | 'ACCOUNTANT'
  | 'TEACHER'
  | 'BRANCH_HEAD'
  | 'OWNER';

export interface DashboardMetricSummary {
  role: DashboardRoleType;
  tenantId: string;
  branchId?: string | null;
  cachedAt: string;
  metrics: Record<string, unknown>;
}

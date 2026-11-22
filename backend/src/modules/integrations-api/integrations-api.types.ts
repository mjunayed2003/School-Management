import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type { ApiKeyScope, WebhookEventType } from './integrations-api.constants.js';

export interface ApiKeyPrincipal extends AuthenticatedPrincipal {
  type: 'API_KEY';
  apiKeyId: string;
  keyPrefix: string;
  scopes: ApiKeyScope[];
  isSandbox: boolean;
  branchId?: string | null;
}

export interface ApiKeyCreatedResult {
  id: string;
  tenantId: string;
  name: string;
  keyPrefix: string;
  apiKey: string; // The plaintext secret key (shown ONCE to caller)
  scopes: ApiKeyScope[];
  ipAllowlist: string[];
  isSandbox: boolean;
  rateLimitRpm: number;
  monthlyQuota?: number | null;
  expiresAt?: Date | null;
  createdAt: Date;
}

export interface ApiKeyRotateResult {
  id: string;
  name: string;
  keyPrefix: string;
  newApiKey: string; // The newly rotated secret key (shown ONCE to caller)
  rotatedAt: Date;
}

export interface WebhookDeliveryPayload {
  id: string;
  event: WebhookEventType;
  tenantId: string;
  timestamp: string;
  data: Record<string, any>;
}

export interface SsrfValidationResult {
  isAllowed: boolean;
  resolvedIp?: string;
  error?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: string;
}

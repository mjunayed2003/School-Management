import type { AuthenticatedPrincipal } from '../tenancy/tenant-context.interface.js';

export type AccessAction = 'READ' | 'CREATE' | 'UPDATE' | 'DELETE' | 'LIST' | 'EXPORT' | 'MANAGE';

export type AccessScopeType = 'ALL' | 'RESTRICTED' | 'NONE';

/**
 * Encapsulates the resolved scope for querying and filtering a resource type.
 * Ensures repository and service-layer list operations apply filtering at the
 * database query level, rather than post-filtering in memory.
 */
export interface AccessScope<TFilter = any> {
  readonly type: AccessScopeType;
  /**
   * Database query filter fragment (e.g. Prisma `where` clause).
   * - 'ALL': unrestricted within the tenant context (e.g. `{}`)
   * - 'RESTRICTED': constrained to authorized IDs, relationships, or sections
   * - 'NONE': guaranteed to return zero rows (impossible condition)
   */
  readonly filter: TFilter;
  readonly reason?: string | undefined;
}

/**
 * Contract for a resource-specific object-level access policy.
 */
export interface ResourceAccessPolicy<TResource = any, TFilter = any> {
  readonly resourceType: string;

  /**
   * Generates query-level scope filter for lists and repository queries.
   */
  getScope(principal: AuthenticatedPrincipal, action: AccessAction): Promise<AccessScope<TFilter>>;

  /**
   * Evaluates whether the principal has permission to access an individual loaded resource.
   */
  canAccess(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
    resource: TResource,
  ): Promise<boolean>;
}

/**
 * Interface for domain scope providers exposed via public-api services.
 * Allows domain modules (e.g. Students, Academics, Staff) to supply relationship
 * lookups (e.g. linked children for a guardian, assigned classes for a teacher)
 * without `core` ever importing domain repositories or Prisma tables directly.
 */
export interface DomainScopeProvider {
  readonly domainName: string;
}

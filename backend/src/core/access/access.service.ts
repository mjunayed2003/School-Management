import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { appLogger } from '../logging/pino.logger.js';
import type { AuthenticatedPrincipal } from '../tenancy/tenant-context.interface.js';
import type { AccessAction, AccessScope, ResourceAccessPolicy } from './access.types.js';

@Injectable()
export class AccessService {
  private readonly policies = new Map<string, ResourceAccessPolicy<any, any>>();

  /**
   * Registers a resource access policy.
   */
  registerPolicy<TResource = any, TFilter = any>(
    policy: ResourceAccessPolicy<TResource, TFilter>,
  ): void {
    const key = policy.resourceType.toLowerCase();
    this.policies.set(key, policy);
    appLogger.debug({ resourceType: policy.resourceType }, 'Registered ResourceAccessPolicy');
  }

  /**
   * Retrieves a registered policy by resource type name.
   */
  getPolicy<TResource = any, TFilter = any>(
    resourceType: string,
  ): ResourceAccessPolicy<TResource, TFilter> | undefined {
    return this.policies.get(resourceType.toLowerCase()) as
      ResourceAccessPolicy<TResource, TFilter> | undefined;
  }

  /**
   * Enforces object-level access policy on an in-memory loaded resource.
   *
   * SECURITY RULE:
   * When access is denied, ALWAYS throws NotFoundException (404), NEVER ForbiddenException (403).
   * This strictly prevents IDOR ID existence enumeration and information disclosure.
   */
  async enforce<TResource>(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
    resourceType: string,
    resource: TResource,
  ): Promise<TResource> {
    const policy = this.getPolicy<TResource>(resourceType);
    if (!policy) {
      throw new ForbiddenException(
        `Access denied: No policy defined for resource '${resourceType}'`,
      );
    }

    const isAllowed = await policy.canAccess(principal, action, resource);
    if (!isAllowed) {
      appLogger.warn(
        {
          securityEvent: 'OBJECT_ACCESS_DENIED',
          userId: principal.userId,
          tenantId: principal.tenantId,
          role: principal.role,
          resourceType,
          action,
        },
        `[ACCESS DENIED] Object-level access denied for ${principal.userId} on ${resourceType}. Returning 404 to prevent IDOR enumeration.`,
      );
      // Return 404 to avoid leaking existence of out-of-scope resources
      throw new NotFoundException(`${resourceType} not found`);
    }

    return resource;
  }

  /**
   * Retrieves the query-level scope filter for lists and repository find operations.
   *
   * SECURITY RULE:
   * Scope must be applied at the database query level (e.g. Prisma `where`),
   * NEVER post-filtered in memory.
   */
  async getQueryScope<TFilter = Record<string, unknown>>(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
    resourceType: string,
  ): Promise<AccessScope<TFilter>> {
    const policy = this.getPolicy<any, TFilter>(resourceType);
    if (!policy) {
      throw new ForbiddenException(
        `Access denied: No policy defined for resource '${resourceType}'`,
      );
    }

    return policy.getScope(principal, action);
  }

  /**
   * Helper that executes the resource loader within the tenant context,
   * then verifies object-level access policy. Returns 404 if not found or denied.
   */
  async authorizeAndLoad<TResource>(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
    resourceType: string,
    loader: () => Promise<TResource | null>,
  ): Promise<TResource> {
    const resource = await loader();
    if (!resource) {
      throw new NotFoundException(`${resourceType} not found`);
    }

    return this.enforce(principal, action, resourceType, resource);
  }
}

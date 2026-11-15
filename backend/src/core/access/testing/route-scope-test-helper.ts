import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { expect } from 'vitest';
import { RouteScopeChecklist } from './route-scope-checklist.js';

export interface RouteScopeMatrixOptions {
  /**
   * Normalized route string e.g. 'GET /students/:id' or 'DELETE /auth/sessions/:id'.
   */
  routeName: string;
  /**
   * Function invoking the route as a principal from another tenant.
   * Expected outcome: Throws cross-tenant denial (ForbiddenException, UnauthorizedException, or NotFoundException).
   */
  executeAsOtherTenant: () => Promise<unknown>;
  /**
   * Function invoking the route as a principal from the same tenant possessing the permission/role,
   * but targeting an object outside their authorized scope (e.g. Guardian accessing another family's child).
   *
   * SECURITY RULE: MUST throw NotFoundException (404), NEVER ForbiddenException (403),
   * to strictly eliminate IDOR existence enumeration side-channels.
   */
  executeAsSameTenantWrongScope: () => Promise<unknown>;
  /**
   * Function invoking the route as a principal lacking permission (e.g. Librarian accessing student personal info).
   * Expected outcome: Throws denial (ForbiddenException, UnauthorizedException, or NotFoundException).
   */
  executeAsNoPermission: () => Promise<unknown>;
}

/**
 * Universal Test Helper:
 * Evaluates the required three-way denial matrix for a route with resource IDs.
 * Automatically marks the route as tested in RouteScopeChecklist.
 */
export async function assertRouteAccessMatrix(options: RouteScopeMatrixOptions): Promise<void> {
  // 1. Cross-Tenant Attack Assertion: Must be denied
  await expect(options.executeAsOtherTenant()).rejects.toSatisfy((err: unknown) => {
    return (
      err instanceof ForbiddenException ||
      err instanceof UnauthorizedException ||
      err instanceof NotFoundException
    );
  });

  // 2. Same-Tenant Wrong Scope Attack Assertion: MUST throw 404 (NotFoundException)
  // This verifies that IDOR existence enumeration is blocked
  await expect(options.executeAsSameTenantWrongScope()).rejects.toSatisfy((err: unknown) => {
    return err instanceof NotFoundException;
  });

  // 3. Unauthorized Role Attack Assertion: Must be denied
  await expect(options.executeAsNoPermission()).rejects.toSatisfy((err: unknown) => {
    return (
      err instanceof ForbiddenException ||
      err instanceof UnauthorizedException ||
      err instanceof NotFoundException
    );
  });

  // Register in checklist that this route has passed its scope matrix verification
  RouteScopeChecklist.registerScopeTest(options.routeName);
}

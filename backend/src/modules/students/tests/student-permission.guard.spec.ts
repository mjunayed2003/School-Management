import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { StudentPermissionGuard } from '../guards/student-permission.guard.js';

describe('StudentPermissionGuard (PermissionsGuard Mutation Test)', () => {
  let guard: StudentPermissionGuard;
  let reflector: Reflector;
  let mockTenantDb: TenantDbService;

  function createMockContext(user?: AuthenticatedPrincipal): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    reflector = new Reflector();
    mockTenantDb = {
      runWithTenant: vi.fn(),
    } as unknown as TenantDbService;
    guard = new StudentPermissionGuard(reflector, mockTenantDb);
  });

  it('rejects unauthenticated requests with 403 Forbidden', async () => {
    const ctx = createMockContext(undefined);
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('allows administrative roles (SUPER_ADMIN, PRINCIPAL, ADMIN, OWNER) unconditionally', async () => {
    const adminRoles = ['SUPER_ADMIN', 'PRINCIPAL', 'ADMIN', 'OWNER'];
    for (const role of adminRoles) {
      const ctx = createMockContext({
        tenantId: '11111111-1111-1111-1111-111111111111',
        userId: 'admin-1',
        role,
      });
      const allowed = await guard.canActivate(ctx);
      expect(allowed).toBe(true);
    }
  });

  it('allows read action for default academic roles (TEACHER, GUARDIAN, STUDENT)', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue('read');

    for (const role of ['TEACHER', 'GUARDIAN', 'STUDENT', 'ACCOUNTANT']) {
      const ctx = createMockContext({
        tenantId: '11111111-1111-1111-1111-111111111111',
        userId: 'user-1',
        role,
      });
      const allowed = await guard.canActivate(ctx);
      expect(allowed).toBe(true);
    }
  });

  it('blocks write actions (create/update/delete) for non-admin roles without DB permission', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue('create');
    (mockTenantDb.runWithTenant as any).mockResolvedValue(false);

    const ctx = createMockContext({
      tenantId: '11111111-1111-1111-1111-111111111111',
      userId: 'teacher-1',
      role: 'TEACHER',
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      "Access denied: Missing 'student.create' permission",
    );
  });

  it('grants write action when DB permission query resolves positive', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue('delete');
    (mockTenantDb.runWithTenant as any).mockResolvedValue(true);

    const ctx = createMockContext({
      tenantId: '11111111-1111-1111-1111-111111111111',
      userId: 'staff-with-perm',
      role: 'CLERK',
    });

    const allowed = await guard.canActivate(ctx);
    expect(allowed).toBe(true);
  });
});

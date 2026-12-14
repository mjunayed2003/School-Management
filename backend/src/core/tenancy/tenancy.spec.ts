import { type ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { TenantDbService } from '../database/tenant-db.service.js';
import { TenantAuthGuard } from './tenant-auth.guard.js';
import { DeadLetterJobError, executeTenantJob } from './tenant-job.wrapper.js';
import { TenantResolverService } from './tenant-resolver.service.js';
import { TEST_TENANT_A, TEST_TENANT_B, createMockRequest } from './test-utils/tenant-fixture.js';

describe('Core Tenancy - Security & Resolution Guarantees', () => {
  describe('TenantAuthGuard & Client Override Prevention', () => {
    const guard = new TenantAuthGuard();

    function createMockContext(req: unknown): ExecutionContext {
      return {
        switchToHttp: () => ({
          getRequest: () => req,
        }),
      } as unknown as ExecutionContext;
    }

    it('rejects unauthenticated request lacking principal token', () => {
      const req = createMockRequest(undefined);
      expect(() => guard.canActivate(createMockContext(req))).toThrowError(UnauthorizedException);
    });

    it('allows request when principal is present and no client override attempted', () => {
      const req = createMockRequest(TEST_TENANT_A.user);
      expect(guard.canActivate(createMockContext(req))).toBe(true);
    });

    it('rejects request when tenant_id in body attempts to override token tenant', () => {
      const req = createMockRequest(TEST_TENANT_A.user, {
        tenantId: TEST_TENANT_B.tenantId, // Attacker sends Tenant B's ID in body
        name: 'Injected Student',
      });

      expect(() => guard.canActivate(createMockContext(req))).toThrowError(ForbiddenException);
    });

    it('rejects request when tenant_id in query attempts to override token tenant', () => {
      const req = createMockRequest(
        TEST_TENANT_A.user,
        undefined,
        { tenant_id: TEST_TENANT_B.tenantId }, // Injected query parameter
      );

      expect(() => guard.canActivate(createMockContext(req))).toThrowError(ForbiddenException);
    });

    it('rejects request when x-tenant-id header attempts to override token tenant', () => {
      const req = createMockRequest(
        TEST_TENANT_A.user,
        undefined,
        undefined,
        { 'x-tenant-id': TEST_TENANT_B.tenantId }, // Injected header
      );

      expect(() => guard.canActivate(createMockContext(req))).toThrowError(ForbiddenException);
    });
  });

  describe('Pre-Login Host Resolution & Domain Allowlist', () => {
    const mockTenantDb = {
      runPlatform: vi.fn(),
    } as unknown as TenantDbService;

    const resolver = new TenantResolverService(mockTenantDb);

    it('resolves valid institution subdomain on softdhara.com', () => {
      const slug = resolver.resolveSlugFromHost('dhaka-ideal.softdhara.com');
      expect(slug).toBe('dhaka-ideal');
    });

    it('returns null on platform subdomain education.softdhara.com (never treated as tenant)', () => {
      const slug = resolver.resolveSlugFromHost('education.softdhara.com');
      expect(slug).toBeNull();
    });

    it('resolves subdomain on localhost with port', () => {
      const slug = resolver.resolveSlugFromHost('baitul-hikmah.localhost:3000');
      expect(slug).toBe('baitul-hikmah');
    });

    it('returns null on apex base domain (no tenant)', () => {
      const slug = resolver.resolveSlugFromHost('softdhara.com');
      expect(slug).toBeNull();
    });

    it('rejects nested subdomains and spoofed base domains', () => {
      expect(() => resolver.resolveSlugFromHost('evil.dhaka-ideal.softdhara.com')).toThrowError(
        /Nested or invalid subdomain/,
      );
      expect(() => resolver.resolveSlugFromHost('dhaka-ideal.malicious-phishing.com')).toThrowError(
        /not in allowed base domains/,
      );
    });
  });

  describe('Background Jobs & Dead-Letter Routing', () => {
    it('executes job when valid tenant_id is carried in job data', async () => {
      const mockTenantDb = {
        run: vi.fn(async (_ctx, handler) => handler({ tx: true })),
      } as unknown as TenantDbService;

      const job = {
        id: 'job-101',
        name: 'generate-monthly-fees',
        data: { tenantId: TEST_TENANT_A.tenantId, invoiceMonth: '2026-11' },
      };

      const result = await executeTenantJob(mockTenantDb, job, async (tx, data) => {
        expect(tx).toBeDefined();
        return { processed: true, tenant: data.tenantId };
      });

      expect(result.processed).toBe(true);
      expect(result.tenant).toBe(TEST_TENANT_A.tenantId);
      expect(mockTenantDb.run).toHaveBeenCalledWith(
        { tenantId: TEST_TENANT_A.tenantId, requestId: 'job-101' },
        expect.any(Function),
      );
    });

    it('routes job to dead-letter queue if tenant_id is missing', async () => {
      const mockTenantDb = { run: vi.fn() } as unknown as TenantDbService;

      const jobWithoutTenant = {
        id: 'job-corrupt-001',
        name: 'send-parent-sms',
        data: { message: 'Campus announcement' },
      };

      await expect(
        executeTenantJob(mockTenantDb, jobWithoutTenant, async () => ({})),
      ).rejects.toThrowError(DeadLetterJobError);

      expect(mockTenantDb.run).not.toHaveBeenCalled();
    });

    it('routes job to dead-letter queue if tenant_id is not a valid UUID', async () => {
      const mockTenantDb = { run: vi.fn() } as unknown as TenantDbService;

      const jobWithInvalidTenant = {
        id: 'job-corrupt-002',
        name: 'send-parent-sms',
        data: { tenantId: 'not-a-valid-uuid', message: 'Campus announcement' },
      };

      await expect(
        executeTenantJob(mockTenantDb, jobWithInvalidTenant, async () => ({})),
      ).rejects.toThrowError(DeadLetterJobError);

      expect(mockTenantDb.run).not.toHaveBeenCalled();
    });
  });
});

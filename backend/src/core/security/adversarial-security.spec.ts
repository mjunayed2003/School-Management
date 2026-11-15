import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { AuditService } from '../audit/audit.service.js';
import type { TenantDbService } from '../database/tenant-db.service.js';
import { TenantAuthGuard } from '../tenancy/tenant-auth.guard.js';
import { TenantResolverService } from '../tenancy/tenant-resolver.service.js';
import { TEST_TENANT_A, TEST_TENANT_B } from '../tenancy/test-utils/tenant-fixture.js';

describe('Adversarial Security Review & Regression Test Suite', () => {
  describe('Finding 3: Parameter & Header Smuggling in TenantAuthGuard', () => {
    const guard = new TenantAuthGuard();

    function createMockExecutionContext(req: Record<string, unknown>) {
      return {
        switchToHttp: () => ({
          getRequest: () => req,
        }),
      } as never;
    }

    it('blocks header array smuggling where attacker sends duplicate X-Tenant-Id headers', () => {
      // Node/Express creates an array when duplicate headers are received
      const maliciousRequest = {
        user: { tenantId: TEST_TENANT_A.tenantId },
        headers: {
          'x-tenant-id': [TEST_TENANT_A.tenantId, TEST_TENANT_B.tenantId],
        },
        query: {},
        body: {},
      };

      expect(() => guard.canActivate(createMockExecutionContext(maliciousRequest))).toThrowError(
        ForbiddenException,
      );
    });

    it('blocks query array smuggling where attacker sends duplicate query parameters', () => {
      const maliciousRequest = {
        user: { tenantId: TEST_TENANT_A.tenantId },
        headers: {},
        query: {
          tenant_id: [TEST_TENANT_A.tenantId, TEST_TENANT_B.tenantId],
        },
        body: {},
      };

      expect(() => guard.canActivate(createMockExecutionContext(maliciousRequest))).toThrowError(
        ForbiddenException,
      );
    });

    it('detects and blocks alternate header variants like x-tenant_id and tenant-id', () => {
      const variants = ['x-tenant_id', 'tenant-id', 'tenant_id'];

      for (const variant of variants) {
        const maliciousRequest = {
          user: { tenantId: TEST_TENANT_A.tenantId },
          headers: {
            [variant]: TEST_TENANT_B.tenantId,
          },
          query: {},
          body: {},
        };

        expect(() => guard.canActivate(createMockExecutionContext(maliciousRequest))).toThrowError(
          ForbiddenException,
        );
      }
    });

    it('tolerates case differences for legitimate token tenant IDs', () => {
      const legitimateRequest = {
        user: { tenantId: TEST_TENANT_A.tenantId.toLowerCase() },
        headers: {
          'x-tenant-id': TEST_TENANT_A.tenantId.toUpperCase(),
        },
        query: {},
        body: {},
      };

      expect(guard.canActivate(createMockExecutionContext(legitimateRequest))).toBe(true);
    });
  });

  describe('Finding 1: Audit Log Concurrent Sequence Contention & Advisory Locking', () => {
    it('executes pg_advisory_xact_lock to serialize hash chain sequence allocation', async () => {
      const executedSql: string[] = [];

      const fakeTx = {
        $executeRaw: vi.fn(async (strings: TemplateStringsArray) => {
          executedSql.push(strings.join(''));
          return 1;
        }),
        auditLog: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
            id: 'audit-seq-1',
            ...data,
          })),
        },
      } as unknown as Prisma.TransactionClient;

      const mockTenantDb = {
        runWithTenant: vi.fn(async (_tenant, handler) => handler(fakeTx)),
      } as unknown as TenantDbService;

      const auditService = new AuditService(mockTenantDb);

      await auditService.record(fakeTx, {
        tenantId: TEST_TENANT_A.tenantId,
        action: 'TEST_CONCURRENCY',
        entityType: 'Test',
        entityId: 'id-01',
      });

      // Verify transaction advisory lock was acquired as the first statement
      expect(fakeTx.$executeRaw).toHaveBeenCalled();
      expect(executedSql[0]).toContain('pg_advisory_xact_lock');
    });
  });

  describe('Finding 4: Host Header Parsing & IPv6 Handling in TenantResolverService', () => {
    const mockTenantDb = {
      runPlatform: vi.fn(),
    } as unknown as TenantDbService;

    const resolver = new TenantResolverService(mockTenantDb);
    resolver.setAllowedBaseDomains(['smartcampus.edu.bd', 'localhost']);

    it('rejects nested subdomains or host header spoofing outside base domain', () => {
      expect(() =>
        resolver.resolveSlugFromHost('evil.attacker.com.smartcampus.edu.bd.evil.com'),
      ).toThrowError(/not in allowed base domains/);
    });

    it('returns null on apex base domain without throwing', () => {
      expect(resolver.resolveSlugFromHost('smartcampus.edu.bd')).toBeNull();
    });

    it('handles empty or missing host header safely', () => {
      expect(resolver.resolveSlugFromHost(undefined)).toBeNull();
      expect(resolver.resolveSlugFromHost('')).toBeNull();
    });
  });
});

import {
  ForbiddenException,
  HttpException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiKeyAuthService } from '../services/api-key-auth.service.js';
import { ApiKeysController } from '../controllers/api-keys.controller.js';
import { ApiKeyGuard } from '../guards/api-key.guard.js';
import { RestrictedDataInterceptor } from '../guards/restricted-data.interceptor.js';
import { of } from 'rxjs';

describe('API Key Authentication, Scopes & Security Isolation Tests', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';
  const USER_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const MASTER_PEPPER = 'test-master-pepper-for-api-keys-32c!';

  let mockTenantDb: any;
  let mockAuditService: any;
  let mockConfigService: any;
  let authService: ApiKeyAuthService;

  beforeEach(() => {
    mockTenantDb = {
      run: vi.fn().mockResolvedValue(undefined),
      runPlatform: vi.fn(),
    };
    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };
    mockConfigService = {
      get: vi.fn().mockReturnValue({ unwrap: () => MASTER_PEPPER }),
    };

    authService = new ApiKeyAuthService(mockTenantDb, mockAuditService, mockConfigService);
  });

  describe('1. Key Generation, Hashing & Display Rules', () => {
    it('creates API key, displays plaintext key ONCE, and stores only HMAC hash in database', async () => {
      let capturedInsertData: any = null;

      const mockTx = {
        apiKey: {
          create: vi.fn().mockImplementation((args) => {
            capturedInsertData = args.data;
            return Promise.resolve({
              id: 'key-uuid-1',
              tenantId: TENANT_A,
              name: 'Attendance Integration',
              keyPrefix: args.data.keyPrefix,
              isSandbox: false,
              rateLimitRpm: 60,
              createdAt: new Date(),
            });
          }),
        },
      };

      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      const result = await authService.createApiKey(TENANT_A, USER_ID, {
        name: 'Attendance Integration',
        scopes: ['attendance:write', 'students:read'] as any,
      });

      // Plaintext key returned to caller
      expect(result.apiKey).toBeDefined();
      expect(result.apiKey.startsWith('sc_live_')).toBe(true);
      expect(result.keyPrefix).toBe(result.apiKey.slice(0, 16));

      // Assert database record DOES NOT contain plaintext key
      expect(capturedInsertData.keyHash).toBeDefined();
      expect(capturedInsertData.keyHash).not.toEqual(result.apiKey);
      expect(capturedInsertData.keyHash).toHaveLength(64); // 64 hex chars (256-bit SHA-256 HMAC)
      expect(mockAuditService.record).toHaveBeenCalled();
    });

    it('generates sandbox key with sc_test_ prefix when isSandbox is true', async () => {
      const mockTx = {
        apiKey: {
          create: vi.fn().mockImplementation((args) =>
            Promise.resolve({
              id: 'key-uuid-2',
              tenantId: TENANT_A,
              name: 'Sandbox Key',
              keyPrefix: args.data.keyPrefix,
              isSandbox: true,
              rateLimitRpm: 60,
              createdAt: new Date(),
            }),
          ),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      const result = await authService.createApiKey(TENANT_A, USER_ID, {
        name: 'Sandbox Key',
        scopes: ['students:read'] as any,
        isSandbox: true,
      });

      expect(result.apiKey.startsWith('sc_test_')).toBe(true);
      expect(result.isSandbox).toBe(true);
    });
  });

  describe('2. Revocation & Expiry', () => {
    it('instantly revokes an API key and blocks subsequent validations (401 Unauthorized)', async () => {
      const mockTx = {
        apiKey: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'key-uuid-1',
            tenantId: TENANT_A,
            name: 'Active Key',
            revokedAt: null,
          }),
          update: vi.fn().mockResolvedValue({
            id: 'key-uuid-1',
            name: 'Active Key',
            revokedAt: new Date(),
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      const revokeRes = await authService.revokeApiKey(TENANT_A, USER_ID, 'key-uuid-1', {
        reason: 'Compromised token',
      });
      expect(revokeRes.isRevoked).toBe(true);

      // Now attempt validation: database findFirst returns null because revokedAt IS NOT NULL
      mockTenantDb.runPlatform.mockImplementation(async (ctx: any, fn: any) => {
        return fn({
          apiKey: {
            findFirst: vi.fn().mockResolvedValue(null),
          },
        });
      });

      await expect(
        authService.validateApiKey(
          'sc_live_0123456789abcdef0123456789abcdef0123456789abcdef',
          '127.0.0.1',
        ),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects an expired API key (401 Unauthorized)', async () => {
      const expiredDate = new Date(Date.now() - 3600 * 1000); // 1 hour ago
      const plaintext = 'sc_live_expired00000000000000000000000000000000000000000';
      const keyHash = (authService as any).hashKey(plaintext);

      mockTenantDb.runPlatform.mockImplementation(async (ctx: any, fn: any) => {
        return fn({
          apiKey: {
            findFirst: vi.fn().mockResolvedValue({
              id: 'expired-key-id',
              tenantId: TENANT_A,
              keyPrefix: plaintext.slice(0, 16),
              keyHash,
              expiresAt: expiredDate,
              revokedAt: null,
              scopes: ['students:read'],
              ipAllowlist: [],
              rateLimitRpm: 60,
            }),
          },
        });
      });

      await expect(authService.validateApiKey(plaintext, '127.0.0.1')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('3. IP Allowlists & Rate Limiting', () => {
    it('enforces IP allowlist: permits allowed CIDR and blocks unauthorized IPs (403 Forbidden)', async () => {
      const plaintext = 'sc_live_allowlist000000000000000000000000000000000000000';
      const keyHash = (authService as any).hashKey(plaintext);

      mockTenantDb.runPlatform.mockImplementation(async (ctx: any, fn: any) => {
        return fn({
          apiKey: {
            findFirst: vi.fn().mockResolvedValue({
              id: 'allowlist-key-id',
              tenantId: TENANT_A,
              keyPrefix: plaintext.slice(0, 16),
              keyHash,
              revokedAt: null,
              scopes: ['students:read'],
              ipAllowlist: ['103.145.10.0/24', '192.0.2.55'],
              rateLimitRpm: 60,
            }),
          },
        });
      });

      // Authorized IP in CIDR: 103.145.10.42
      const principal = await authService.validateApiKey(plaintext, '103.145.10.42');
      expect(principal.tenantId).toBe(TENANT_A);

      // Unauthorized IP: 203.0.113.99 -> 403 Forbidden
      await expect(authService.validateApiKey(plaintext, '203.0.113.99')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('enforces rate limits per key, returning 429 Too Many Requests when RPM is exceeded', async () => {
      const plaintext = 'sc_live_ratelimit000000000000000000000000000000000000000';
      const keyHash = (authService as any).hashKey(plaintext);

      mockTenantDb.runPlatform.mockImplementation(async (ctx: any, fn: any) => {
        return fn({
          apiKey: {
            findFirst: vi.fn().mockResolvedValue({
              id: 'ratelimit-key-id',
              tenantId: TENANT_A,
              keyPrefix: plaintext.slice(0, 16),
              keyHash,
              revokedAt: null,
              scopes: ['students:read'],
              ipAllowlist: [],
              rateLimitRpm: 2, // Tiny limit for test
            }),
          },
        });
      });

      // Request 1: OK
      await expect(authService.validateApiKey(plaintext, '127.0.0.1')).resolves.toBeDefined();
      // Request 2: OK
      await expect(authService.validateApiKey(plaintext, '127.0.0.1')).resolves.toBeDefined();
      // Request 3: Exceeded -> 429 Too Many Requests
      await expect(authService.validateApiKey(plaintext, '127.0.0.1')).rejects.toThrow(
        HttpException,
      );
    });
  });

  describe('4. Hard Security Boundaries: Platform Block & Restricted Data Filter', () => {
    it('ApiKeyGuard strictly prevents API keys from accessing /platform routes (403 Forbidden)', async () => {
      const reflectorMock = { getAllAndOverride: vi.fn().mockReturnValue(null) };
      const guard = new ApiKeyGuard(reflectorMock as any, authService);

      const platformContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            path: '/platform/tenants/provision',
            headers: { 'x-api-key': 'sc_live_1234567890123456' },
          }),
        }),
      } as any;

      await expect(guard.canActivate(platformContext)).rejects.toThrow(ForbiddenException);
    });

    it('ApiKeyGuard rejects out-of-scope requests with 403 Forbidden', async () => {
      const reflectorMock = { getAllAndOverride: vi.fn().mockReturnValue('fees:write') }; // requires fees:write
      const guard = new ApiKeyGuard(reflectorMock as any, authService);

      // Key only has students:read
      const plaintext = 'sc_live_scopetest000000000000000000000000000000000000000';
      const keyHash = (authService as any).hashKey(plaintext);
      mockTenantDb.runPlatform.mockImplementation(async (ctx: any, fn: any) => {
        return fn({
          apiKey: {
            findFirst: vi.fn().mockResolvedValue({
              id: 'scope-key-id',
              tenantId: TENANT_A,
              keyPrefix: plaintext.slice(0, 16),
              keyHash,
              revokedAt: null,
              scopes: ['students:read'], // Lacks fees:write
              ipAllowlist: [],
              rateLimitRpm: 60,
            }),
          },
        });
      });

      const requestContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            path: '/api/v1/integrations/fees/invoices',
            headers: { 'x-api-key': plaintext },
            socket: { remoteAddress: '127.0.0.1' },
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      } as any;

      await expect(guard.canActivate(requestContext)).rejects.toThrow(ForbiddenException);
    });

    it('RestrictedDataInterceptor scrubs sensitive fields (NID, BRN, health, salary, counseling) from response', async () => {
      const interceptor = new RestrictedDataInterceptor();

      const mockExecutionContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { type: 'API_KEY', tenantId: TENANT_A },
          }),
        }),
      } as any;

      const rawBackendOutput = {
        id: 'student-uuid-1',
        nameEn: 'Tariq Rahman',
        nid: '19901234567890', // Restricted
        birthRegNo: '20121234567890123', // Restricted
        health: { allergies: 'Peanuts', bloodPressure: '120/80' }, // Restricted
        counseling: 'Confidential psychological evaluation', // Restricted
        salary: 4500000, // Restricted
        status: 'ENROLLED',
      };

      const nextHandler = {
        handle: () => of(rawBackendOutput),
      };

      const result$ = interceptor.intercept(mockExecutionContext, nextHandler);

      result$.subscribe((scrubbed) => {
        expect(scrubbed.id).toBe('student-uuid-1');
        expect(scrubbed.nameEn).toBe('Tariq Rahman');
        expect(scrubbed.status).toBe('ENROLLED');

        // Verify restricted fields were completely removed
        expect(scrubbed.nid).toBeUndefined();
        expect(scrubbed.birthRegNo).toBeUndefined();
        expect(scrubbed.health).toBeUndefined();
        expect(scrubbed.counseling).toBeUndefined();
        expect(scrubbed.salary).toBeUndefined();
      });
    });

    it('cross-tenant isolation: API key of Tenant A cannot modify Tenant B key', async () => {
      const mockTx = {
        apiKey: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'key-of-tenant-a',
            tenantId: TENANT_A,
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      // Tenant B attempts to revoke Tenant A's key
      await expect(
        authService.revokeApiKey(TENANT_B, USER_ID, 'key-of-tenant-a', {
          reason: 'Unauthorized revoke',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('5. Controller Authorization, Strict Validation & Bounded Listing', () => {
    const principal = (role: string, permissions: string[] = []) =>
      ({ user: { tenantId: TENANT_A, userId: USER_ID, role, permissions } }) as any;

    it('rejects TEACHER without apikey.manage on every endpoint (403)', async () => {
      const controller = new ApiKeysController(authService);
      const req = principal('TEACHER');
      await expect(controller.listApiKeys(req)).rejects.toThrow(ForbiddenException);
      await expect(
        controller.createApiKey({ name: 'abc', scopes: ['students:read'] }, req),
      ).rejects.toThrow(ForbiddenException);
      await expect(controller.revokeApiKey(USER_ID, {}, req)).rejects.toThrow(ForbiddenException);
    });

    it('rejects unknown fields and unknown scopes on create (strict allowlist schema)', async () => {
      const controller = new ApiKeysController(authService);
      const req = principal('ADMIN');
      await expect(
        controller.createApiKey(
          { name: 'Gate', scopes: ['students:read'], tenantId: TENANT_B },
          req,
        ),
      ).rejects.toThrow();
      await expect(
        controller.createApiKey({ name: 'Gate', scopes: ['platform:admin'] }, req),
      ).rejects.toThrow();
      expect(mockTenantDb.run).not.toHaveBeenCalled();
    });

    it('lists keys scoped to the caller tenant, capped, and never selects keyHash', async () => {
      let findManyArgs: any;
      const mockTx = {
        apiKey: {
          findMany: vi.fn().mockImplementation((args) => {
            findManyArgs = args;
            return Promise.resolve([]);
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (_t: string, fn: any) => fn(mockTx));
      await authService.listApiKeys(TENANT_A);
      expect(findManyArgs.where).toEqual({ tenantId: TENANT_A });
      expect(findManyArgs.take).toBe(200);
      expect(findManyArgs.select.keyHash).toBeUndefined();
    });
  });
});

import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WebhooksController } from '../controllers/webhooks.controller.js';
import { SsrfProtectionService } from '../services/ssrf-protection.service.js';
import { WebhookDispatcherService } from '../services/webhook-dispatcher.service.js';
import { WebhookDeliveryStatus } from '@prisma/client';

describe('Webhook SSRF Protections, HMAC-SHA256 & Delivery Resilience Tests', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const USER_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const SHARED_SECRET = 'whsec_7f8b9e1a2c3d4e5f6a7b8c9d0e1f2a3b';

  let ssrfService: SsrfProtectionService;
  let dispatcherService: WebhookDispatcherService;
  let mockTenantDb: any;
  let mockAuditService: any;

  beforeEach(() => {
    ssrfService = new SsrfProtectionService();
    mockTenantDb = {
      run: vi.fn(),
      runPlatform: vi.fn(),
    };
    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };
    dispatcherService = new WebhookDispatcherService(mockTenantDb, mockAuditService, ssrfService);
  });

  describe('1. SSRF Protection Engine & Internal Range Blocking', () => {
    it('blocks localhost and loopback IPv4 addresses (127.0.0.1)', async () => {
      const res1 = await ssrfService.validateUrl('https://127.0.0.1/webhook', true);
      expect(res1.isAllowed).toBe(false);
      expect(res1.error).toContain('Blocked private or link-local IPv4 range');

      const res2 = await ssrfService.validateUrl('https://localhost:8080/webhook', true);
      expect(res2.isAllowed).toBe(false);
      expect(res2.error).toContain('internal hostnames are prohibited');
    });

    it('blocks AWS/GCP cloud metadata IP (169.254.169.254)', async () => {
      const res = await ssrfService.validateUrl('https://169.254.169.254/latest/meta-data', true);
      expect(res.isAllowed).toBe(false);
      expect(res.error).toContain('Link-local / Cloud Metadata');
    });

    it('blocks RFC 1918 private subnets (10.0.0.1, 172.16.5.10, 192.168.1.100)', async () => {
      const res10 = await ssrfService.validateUrl('https://10.0.0.5/api', true);
      const res172 = await ssrfService.validateUrl('https://172.16.5.10/api', true);
      const res192 = await ssrfService.validateUrl('https://192.168.1.100/api', true);

      expect(res10.isAllowed).toBe(false);
      expect(res172.isAllowed).toBe(false);
      expect(res192.isAllowed).toBe(false);
    });

    it('blocks IPv6 loopback (::1) and IPv4-mapped loopback', () => {
      const resIpv6 = ssrfService.checkIp('::1');
      expect(resIpv6.isAllowed).toBe(false);
      expect(resIpv6.error).toContain('Blocked private or loopback IPv6 address');

      const resMapped = ssrfService.checkIp('::ffff:127.0.0.1');
      expect(resMapped.isAllowed).toBe(false);

      // IPv4-mapped RFC 1918 Class B
      const resMapped172 = ssrfService.checkIp('::ffff:172.16.0.1');
      expect(resMapped172.isAllowed).toBe(false);
      expect(resMapped172.error).toContain('Blocked IPv4-mapped IPv6 address');

      // IPv4-mapped Carrier-Grade NAT
      const resMappedCGNAT = ssrfService.checkIp('::ffff:100.64.0.1');
      expect(resMappedCGNAT.isAllowed).toBe(false);
      expect(resMappedCGNAT.error).toContain('Blocked IPv4-mapped IPv6 address');
    });

    it('blocks insecure HTTP protocol when allowHttpForTesting is false', async () => {
      const res = await ssrfService.validateUrl(
        'http://public-api.smartcampus.edu.bd/webhook',
        false,
      );
      expect(res.isAllowed).toBe(false);
      expect(res.error).toContain('Insecure protocol');
    });

    it('allows valid public HTTPS destination (e.g., 93.184.216.34 - example.com)', async () => {
      const res = ssrfService.checkIp('93.184.216.34');
      expect(res.isAllowed).toBe(true);
    });
  });

  describe('2. HMAC-SHA256 Signature & Replay Prevention', () => {
    it('generates valid HMAC-SHA256 signature and verifies successfully', () => {
      const payload = JSON.stringify({ event: 'student.created', studentId: 'stu-1' });
      const { headerValue } = dispatcherService.generateSignatureHeader(payload, SHARED_SECRET);

      expect(headerValue.startsWith('t=')).toBe(true);
      expect(headerValue).toContain(',v1=');

      // Consumer verification
      const isValid = dispatcherService.verifySignature(headerValue, payload, SHARED_SECRET);
      expect(isValid).toBe(true);
    });

    it('rejects signature if payload is tampered with', () => {
      const originalPayload = JSON.stringify({ event: 'student.created', studentId: 'stu-1' });
      const { headerValue } = dispatcherService.generateSignatureHeader(
        originalPayload,
        SHARED_SECRET,
      );

      const tamperedPayload = JSON.stringify({
        event: 'student.created',
        studentId: 'stu-TAMPERED-99',
      });

      const isValid = dispatcherService.verifySignature(
        headerValue,
        tamperedPayload,
        SHARED_SECRET,
      );
      expect(isValid).toBe(false);
    });

    it('rejects signature if wrong secret is supplied', () => {
      const payload = JSON.stringify({ event: 'student.created', studentId: 'stu-1' });
      const { headerValue } = dispatcherService.generateSignatureHeader(payload, SHARED_SECRET);

      const isValid = dispatcherService.verifySignature(
        headerValue,
        payload,
        'whsec_WRONG_SECRET_HERE',
      );
      expect(isValid).toBe(false);
    });

    it('enforces replay window: rejects deliveries older than 300 seconds (5 minutes)', () => {
      const payload = JSON.stringify({ event: 'payment.received', invoiceId: 'inv-1' });
      const staleTimestamp = Math.floor(Date.now() / 1000) - 305; // 5 minutes and 5 seconds ago

      const { headerValue } = dispatcherService.generateSignatureHeader(
        payload,
        SHARED_SECRET,
        staleTimestamp,
      );

      const isValid = dispatcherService.verifySignature(headerValue, payload, SHARED_SECRET, 300);
      expect(isValid).toBe(false);
    });

    it('rejects malformed signature headers, non-hex signatures, and truncated values gracefully', () => {
      const payload = JSON.stringify({ event: 'student.created' });
      const now = Math.floor(Date.now() / 1000);

      // Non-hex signature
      expect(
        dispatcherService.verifySignature(
          `t=${now},v1=non_hex_characters_here_which_are_invalid!`,
          payload,
          SHARED_SECRET,
        ),
      ).toBe(false);

      // Short / truncated signature (< 64 chars)
      expect(
        dispatcherService.verifySignature(`t=${now},v1=abcd1234`, payload, SHARED_SECRET),
      ).toBe(false);

      // Empty or missing components
      expect(dispatcherService.verifySignature('', payload, SHARED_SECRET)).toBe(false);
      expect(dispatcherService.verifySignature(`t=${now}`, payload, SHARED_SECRET)).toBe(false);
      expect(dispatcherService.verifySignature('v1=1234', payload, SHARED_SECRET)).toBe(false);
    });
  });

  describe('3. Minimal Payload Architecture & Auto-Disable', () => {
    it('sanitizes outgoing payload, stripping sensitive fields (NID, BRN, health, salary, counseling)', () => {
      const rawData = {
        studentId: 'stu-uuid-1',
        nameEn: 'Sultana Razia',
        nid: '19951234567890', // Restricted
        birthRegNo: '20121234567890123', // Restricted
        health: { condition: 'Asthma' }, // Restricted
        salary: 5000000, // Restricted
        counseling: 'Private session record', // Restricted
        attendanceStatus: 'ABSENT',
      };

      const sanitized = dispatcherService.sanitizePayload(rawData);

      expect(sanitized.studentId).toBe('stu-uuid-1');
      expect(sanitized.nameEn).toBe('Sultana Razia');
      expect(sanitized.attendanceStatus).toBe('ABSENT');

      expect(sanitized.nid).toBeUndefined();
      expect(sanitized.birthRegNo).toBeUndefined();
      expect(sanitized.health).toBeUndefined();
      expect(sanitized.salary).toBeUndefined();
      expect(sanitized.counseling).toBeUndefined();
    });

    it('schedules retries with exponential backoff on delivery failure', async () => {
      const mockTx = {
        webhookDelivery: {
          update: vi.fn().mockResolvedValue({ id: 'del-1' }),
        },
        webhookEndpoint: {
          update: vi.fn().mockResolvedValue({ id: 'ep-1' }),
        },
      };

      // Mock safePost failure
      vi.spyOn(ssrfService, 'safePost').mockRejectedValue(new Error('Connection refused'));

      const endpoint = {
        id: 'ep-1',
        tenantId: TENANT_A,
        url: 'https://external-service.com/webhook',
        secret: SHARED_SECRET,
        failureCount: 2,
      };

      await dispatcherService.executeDelivery(mockTx as any, endpoint, 'del-1', '{}', 1);

      expect(mockTx.webhookDelivery.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: WebhookDeliveryStatus.RETRYING,
            attemptNumber: 1,
            nextRetryAt: expect.any(Date),
          }),
        }),
      );

      expect(mockTx.webhookEndpoint.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            failureCount: 3,
          }),
        }),
      );
    });

    it('auto-disables endpoint after 10 consecutive delivery failures', async () => {
      const mockTx = {
        webhookDelivery: {
          update: vi.fn().mockResolvedValue({ id: 'del-1' }),
        },
        webhookEndpoint: {
          update: vi.fn().mockResolvedValue({ id: 'ep-1' }),
        },
      };

      vi.spyOn(ssrfService, 'safePost').mockRejectedValue(new Error('500 Internal Server Error'));

      const endpoint = {
        id: 'ep-1',
        tenantId: TENANT_A,
        url: 'https://broken-service.com/webhook',
        secret: SHARED_SECRET,
        failureCount: 9, // Next failure makes 10!
      };

      await dispatcherService.executeDelivery(mockTx as any, endpoint, 'del-1', '{}', 5);

      expect(mockTx.webhookEndpoint.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            failureCount: 10,
            isActive: false,
            disabledAt: expect.any(Date),
          }),
        }),
      );
    });
  });

  describe('5. Controller RBAC, Strict DTOs, Secret Redaction & Targeted Test Delivery', () => {
    const TENANT_B = '22222222-2222-2222-2222-222222222222';
    const principal = (role: string, permissions: string[] = []) =>
      ({ user: { tenantId: TENANT_A, userId: USER_ID, role, permissions } }) as any;

    it('rejects TEACHER without webhook.manage on all controller endpoints (403)', async () => {
      const controller = new WebhooksController(dispatcherService);
      const req = principal('TEACHER');
      await expect(controller.listEndpoints(req)).rejects.toThrow(ForbiddenException);
      await expect(controller.listDeliveries(req)).rejects.toThrow(ForbiddenException);
      await expect(
        controller.createEndpoint(
          { url: 'https://example.com/hook', events: ['student.created'] },
          req,
        ),
      ).rejects.toThrow(ForbiddenException);
      await expect(controller.rotateSecret(USER_ID, req)).rejects.toThrow(ForbiddenException);
      await expect(controller.testEndpoint(USER_ID, {}, req)).rejects.toThrow(ForbiddenException);
    });

    it('rejects unknown fields (.strict()) and invalid event types on create and update', async () => {
      const controller = new WebhooksController(dispatcherService);
      const req = principal('ADMIN');
      await expect(
        controller.createEndpoint(
          { url: 'https://example.com/hook', events: ['student.created'], tenantId: TENANT_B },
          req,
        ),
      ).rejects.toThrow();
      await expect(
        controller.createEndpoint(
          { url: 'https://example.com/hook', events: ['system.drop_all'] },
          req,
        ),
      ).rejects.toThrow();
      await expect(
        controller.updateEndpoint(USER_ID, { isActive: true, secret: 'whsec_override' }, req),
      ).rejects.toThrow();
      expect(mockTenantDb.run).not.toHaveBeenCalled();
    });

    it('never selects secret in updateEndpoint or listEndpoints and caps listEndpoints at 200', async () => {
      let updateArgs: any;
      let findManyArgs: any;
      const mockTx = {
        webhookEndpoint: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'ep-1',
            tenantId: TENANT_A,
            url: 'https://example.com/hook',
            events: ['student.created'],
            isActive: true,
            failureCount: 0,
            disabledAt: null,
            description: null,
          }),
          update: vi.fn().mockImplementation((args) => {
            updateArgs = args;
            return Promise.resolve({
              id: 'ep-1',
              url: 'https://example.com/hook',
              isActive: false,
            });
          }),
          findMany: vi.fn().mockImplementation((args) => {
            findManyArgs = args;
            return Promise.resolve([]);
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (_t: string, fn: any) => fn(mockTx));

      await dispatcherService.updateEndpoint(TENANT_A, USER_ID, 'ep-1', { isActive: false });
      expect(updateArgs.select.secret).toBeUndefined();

      await dispatcherService.listEndpoints(TENANT_A);
      expect(findManyArgs.where).toEqual({ tenantId: TENANT_A });
      expect(findManyArgs.take).toBe(200);
      expect(findManyArgs.select.secret).toBeUndefined();
    });

    it('sendTestEvent rejects cross-tenant endpoint IDs (404) and disabled endpoints (400)', async () => {
      const mockTxForeign = {
        webhookEndpoint: {
          findUnique: vi.fn().mockResolvedValue({ id: 'ep-b', tenantId: TENANT_B, isActive: true }),
        },
      };
      mockTenantDb.run.mockImplementationOnce(async (_t: string, fn: any) => fn(mockTxForeign));

      await expect(
        dispatcherService.sendTestEvent(TENANT_A, 'ep-b', 'student.created'),
      ).rejects.toThrow(NotFoundException);

      const mockTxDisabled = {
        webhookEndpoint: {
          findUnique: vi
            .fn()
            .mockResolvedValue({ id: 'ep-a', tenantId: TENANT_A, isActive: false }),
        },
      };
      mockTenantDb.run.mockImplementationOnce(async (_t: string, fn: any) => fn(mockTxDisabled));

      await expect(
        dispatcherService.sendTestEvent(TENANT_A, 'ep-a', 'student.created'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});

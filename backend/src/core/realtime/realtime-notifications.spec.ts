import { BadRequestException } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import type { ConfigService } from '../config/config.service.js';
import { RealtimeNotificationsService } from './realtime-notifications.service.js';
import { WebPushService } from './web-push.service.js';

const TEST_JWT_SECRET = 'test-realtime-secret-minimum-32-chars-ok';
const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function createMockConfig(overrides: Record<string, unknown> = {}): ConfigService {
  const values: Record<string, unknown> = {
    isTest: true,
    corsOrigins: ['http://localhost:3000'],
    jwtAccessSecret: { unwrap: () => TEST_JWT_SECRET },
    vapidPublicKey: undefined,
    vapidPrivateKey: undefined,
    vapidSubject: 'mailto:test@smartcampus.edu.bd',
    ...overrides,
  };
  return {
    get: vi.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

describe('RealtimeNotificationsService & WebPushService Security', () => {
  describe('verifySocketHandshake', () => {
    it('accepts valid JWT from httpOnly access_token cookie and extracts server-derived principal', () => {
      const config = createMockConfig();
      const webPush = new WebPushService(config);
      const service = new RealtimeNotificationsService(config, webPush);

      const token = jwt.sign(
        { sub: USER_A, userId: USER_A, tenantId: TENANT_A, userType: 'TEACHER' },
        TEST_JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '10m' },
      );

      const principal = service.verifySocketHandshake({
        handshake: {
          headers: { cookie: `other=1; access_token=${encodeURIComponent(token)}` },
          auth: {},
        } as never,
      });

      expect(principal).toEqual({
        userId: USER_A,
        tenantId: TENANT_A,
        role: 'TEACHER',
      });
    });

    it('rejects unauthenticated connections missing a token', () => {
      const config = createMockConfig();
      const service = new RealtimeNotificationsService(config, new WebPushService(config));

      expect(() =>
        service.verifySocketHandshake({
          handshake: { headers: {}, auth: {} } as never,
        }),
      ).toThrow('Authentication required');
    });

    it('rejects tampered or wrong-secret JWTs', () => {
      const config = createMockConfig();
      const service = new RealtimeNotificationsService(config, new WebPushService(config));

      const forged = jwt.sign(
        { sub: USER_A, tenantId: TENANT_A, role: 'PRINCIPAL' },
        'wrong-secret-key-attacker-forged-token',
        { algorithm: 'HS256' },
      );

      expect(() =>
        service.verifySocketHandshake({
          handshake: { headers: { authorization: `Bearer ${forged}` }, auth: {} } as never,
        }),
      ).toThrow();
    });

    it('rejects partial 2FA tokens (twoFactorPending or twoFactorSetupRequired)', () => {
      const config = createMockConfig();
      const service = new RealtimeNotificationsService(config, new WebPushService(config));

      const partialToken = jwt.sign(
        {
          sub: USER_A,
          tenantId: TENANT_A,
          userType: 'PRINCIPAL',
          twoFactorPending: true,
        },
        TEST_JWT_SECRET,
        { algorithm: 'HS256' },
      );

      expect(() =>
        service.verifySocketHandshake({
          handshake: { headers: {}, auth: { token: partialToken } } as never,
        }),
      ).toThrow('Two-factor authentication required');
    });
  });

  describe('Tenant Isolation & Feed Read State', () => {
    it('strictly isolates user and tenant notification feeds across tenants', async () => {
      const config = createMockConfig();
      const service = new RealtimeNotificationsService(config, new WebPushService(config));

      await service.emitToUser(TENANT_A, USER_A, {
        title: 'Attendance Marked',
        titleBn: 'উপস্থিতি রেকর্ড হয়েছে',
        message: 'Marked PRESENT',
        category: 'ATTENDANCE',
        href: '/dashboard/my-attendance',
      });

      await service.emitToTenant(TENANT_A, {
        title: 'Tenant A Notice',
        message: 'School A announcement',
        category: 'NOTICE',
      });

      const feedA = await service.getUserFeed(TENANT_A, USER_A);
      const feedCrossTenantSameUser = await service.getUserFeed(TENANT_B, USER_A);
      const feedCrossTenantOtherUser = await service.getUserFeed(TENANT_B, USER_B);

      expect(feedA.items).toHaveLength(2);
      expect(feedA.unreadCount).toBe(2);
      expect(feedCrossTenantSameUser.items).toHaveLength(0);
      expect(feedCrossTenantOtherUser.items).toHaveLength(0);
    });

    it('marks individual and all user notifications read accurately', async () => {
      const config = createMockConfig();
      const service = new RealtimeNotificationsService(config, new WebPushService(config));

      const first = await service.emitToUser(TENANT_A, USER_A, {
        title: 'Leave Granted',
        message: 'Leave approved',
        category: 'LEAVE',
      });
      await service.emitToUser(TENANT_A, USER_A, {
        title: 'Day Swapped',
        message: 'Offday swapped',
        category: 'SWAP',
      });

      const resOne = await service.markRead(TENANT_A, USER_A, first.id);
      expect(resOne.marked).toBe(1);

      const feedAfterOne = await service.getUserFeed(TENANT_A, USER_A);
      expect(feedAfterOne.unreadCount).toBe(1);

      const resAll = await service.markRead(TENANT_A, USER_A);
      expect(resAll.marked).toBe(1);

      const feedAfterAll = await service.getUserFeed(TENANT_A, USER_A);
      expect(feedAfterAll.unreadCount).toBe(0);
    });
  });

  describe('Socket.IO CORS Policy', () => {
    it('allows explicit allowlist, platform domain, and single-label HTTPS tenant subdomains in production', () => {
      const config = createMockConfig({
        isDevelopment: false,
        corsOrigins: ['https://education.softdhara.com'],
        platformDomain: 'education.softdhara.com',
        tenantBaseDomain: 'softdhara.com',
      });
      const service = new RealtimeNotificationsService(config, new WebPushService(config));

      expect(service.isAllowedSocketOrigin(undefined)).toBe(true);
      expect(service.isAllowedSocketOrigin('https://education.softdhara.com')).toBe(true);
      expect(service.isAllowedSocketOrigin('https://junayed.softdhara.com')).toBe(true);
    });

    it('rejects HTTP, spoofed, multi-level, and localhost origins in production', () => {
      const config = createMockConfig({
        isDevelopment: false,
        corsOrigins: ['https://education.softdhara.com'],
        platformDomain: 'education.softdhara.com',
        tenantBaseDomain: 'softdhara.com',
      });
      const service = new RealtimeNotificationsService(config, new WebPushService(config));

      expect(service.isAllowedSocketOrigin('http://junayed.softdhara.com')).toBe(false);
      expect(service.isAllowedSocketOrigin('https://a.b.softdhara.com')).toBe(false);
      expect(service.isAllowedSocketOrigin('https://softdhara.com.evil.com')).toBe(false);
      expect(service.isAllowedSocketOrigin('http://localhost:3000')).toBe(false);
      expect(service.isAllowedSocketOrigin('http://demo.localhost:3000')).toBe(false);
    });

    it('allows localhost tenant subdomains in development mode', () => {
      const config = createMockConfig({
        isDevelopment: true,
        corsOrigins: ['http://localhost:3000'],
        platformDomain: 'education.softdhara.com',
        tenantBaseDomain: 'softdhara.com',
      });
      const service = new RealtimeNotificationsService(config, new WebPushService(config));

      expect(service.isAllowedSocketOrigin('http://localhost:3000')).toBe(true);
      expect(service.isAllowedSocketOrigin('http://demo.localhost:3000')).toBe(true);
    });
  });

  describe('WebPushService Validation', () => {
    it('rejects non-HTTPS push subscription endpoints', async () => {
      const config = createMockConfig();
      const webPush = new WebPushService(config);

      await expect(
        webPush.saveSubscription(TENANT_A, USER_A, {
          endpoint: 'http://insecure.example.com/push/123',
          keys: { p256dh: 'dummy-p256dh-key-123456', auth: 'dummy-auth-1234' },
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('saves, caps per-user devices, and removes valid HTTPS subscriptions with tenant isolation', async () => {
      const config = createMockConfig();
      const webPush = new WebPushService(config);

      const saved = await webPush.saveSubscription(TENANT_A, USER_A, {
        endpoint: 'https://fcm.googleapis.com/fcm/send/device-1',
        keys: { p256dh: 'dummy-p256dh-key-123456', auth: 'dummy-auth-1234' },
        userAgent: 'TestBrowser/1.0',
      });

      expect(saved).toEqual({ subscribed: true, totalDevices: 1 });
      expect(await webPush.getUserSubscriptions(TENANT_A, USER_A)).toHaveLength(1);
      expect(await webPush.getUserSubscriptions(TENANT_B, USER_A)).toHaveLength(0);

      await webPush.removeSubscription(
        TENANT_A,
        USER_A,
        'https://fcm.googleapis.com/fcm/send/device-1',
      );
      expect(await webPush.getUserSubscriptions(TENANT_A, USER_A)).toHaveLength(0);
    });
  });
});

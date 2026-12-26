import { BadRequestException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { AuthController } from '../auth.controller.js';
import type { AuthService } from '../auth.service.js';
import type { TwoFactorService } from '../two-factor.service.js';

function createMockResponse(): Response {
  return {
    cookie: vi.fn(),
    clearCookie: vi.fn(),
  } as unknown as Response;
}

describe('AuthController — Mobile Bearer Token Mode & Tenant Slug Security', () => {
  const dummyTokens = {
    accessToken: 'dummy.access.jwt.token',
    refreshToken: 'dummy-refresh-token-value',
  };

  const dummyUser = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'guardian@example.edu.bd',
    fullName: 'Dummy Guardian',
    role: 'GUARDIAN',
    tenantId: '22222222-2222-4222-8222-222222222222',
  };

  function setupController() {
    const authService = {
      login: vi.fn().mockResolvedValue({ user: dummyUser, tokens: dummyTokens }),
      demoLogin: vi.fn().mockResolvedValue({ user: dummyUser, tokens: dummyTokens }),
      verifyTwoFactorLogin: vi.fn().mockResolvedValue({ user: dummyUser, tokens: dummyTokens }),
      confirmTwoFactorEnrollment: vi.fn().mockResolvedValue({
        message: '2FA enabled',
        user: dummyUser,
        tokens: dummyTokens,
      }),
      rotateRefreshToken: vi.fn().mockResolvedValue({
        accessToken: 'rotated.access.jwt',
        refreshToken: 'rotated-refresh-token',
        role: 'GUARDIAN',
      }),
    } as unknown as AuthService;

    const twoFactorService = {} as unknown as TwoFactorService;
    const controller = new AuthController(authService, twoFactorService);
    return { controller, authService };
  }

  it('returns Bearer tokens in JSON body and skips cookies when X-Client-Type is mobile', async () => {
    const { controller, authService } = setupController();
    const res = createMockResponse();

    const result = await controller.login(
      'api.softdhara.com',
      undefined,
      'SmartCampusMobile/1.0 (Android)',
      '127.0.0.1',
      { email: 'guardian@example.edu.bd', password: 'DummyPassword123!' } as any,
      res,
      'mobile',
      'al-noor',
    );

    expect(authService.login).toHaveBeenCalledWith(
      'al-noor.softdhara.com',
      expect.objectContaining({ email: 'guardian@example.edu.bd' }),
      '127.0.0.1',
      'SmartCampusMobile/1.0 (Android)',
    );
    expect(res.cookie).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      success: true,
      user: dummyUser,
      tokens: {
        accessToken: dummyTokens.accessToken,
        refreshToken: dummyTokens.refreshToken,
        tokenType: 'Bearer',
      },
    });
  });

  it('NEGATIVE: never leaks tokens in JSON body for web browser logins (sets httpOnly cookies only)', async () => {
    const { controller } = setupController();
    const res = createMockResponse();

    const result = await controller.login(
      'al-noor.softdhara.com',
      undefined,
      'Mozilla/5.0',
      '127.0.0.1',
      { email: 'guardian@example.edu.bd', password: 'DummyPassword123!' } as any,
      res,
    );

    expect(res.cookie).toHaveBeenCalled();
    expect('tokens' in result).toBe(false);
  });

  it('NEGATIVE: rejects malformed or traversal X-Tenant-Slug headers from mobile clients', async () => {
    const { controller, authService } = setupController();
    const res = createMockResponse();

    for (const badSlug of ['../admin', 'a.b.c', 'demo;DROP TABLE', '-invalid', 'space slug']) {
      await expect(
        controller.login(
          'api.softdhara.com',
          undefined,
          'SmartCampusMobile/1.0',
          '127.0.0.1',
          { email: 'guardian@example.edu.bd', password: 'DummyPassword123!' } as any,
          res,
          'mobile',
          badSlug,
        ),
      ).rejects.toThrow(BadRequestException);
    }

    expect(authService.login).not.toHaveBeenCalled();
  });

  it('rotates tokens in JSON body for mobile refresh and keeps web refresh cookie-only', async () => {
    const { controller } = setupController();
    const mobileRes = createMockResponse();
    const webRes = createMockResponse();
    const req = { cookies: {} } as unknown as Request;

    const mobileResult = await controller.refresh(
      req as any,
      'SmartCampusMobile/1.0',
      '127.0.0.1',
      { refreshToken: 'dummy-refresh-token-value' },
      mobileRes,
      'mobile',
    );

    expect(mobileRes.cookie).not.toHaveBeenCalled();
    expect(mobileResult).toMatchObject({
      success: true,
      tokens: {
        accessToken: 'rotated.access.jwt',
        refreshToken: 'rotated-refresh-token',
        tokenType: 'Bearer',
      },
    });

    const webResult = await controller.refresh(
      req as any,
      'Mozilla/5.0',
      '127.0.0.1',
      { refreshToken: 'dummy-refresh-token-value' },
      webRes,
    );

    expect(webRes.cookie).toHaveBeenCalled();
    expect('tokens' in webResult).toBe(false);
  });

  it('returns Bearer tokens for mobile 2FA verify without setting cookies', async () => {
    const { controller } = setupController();
    const res = createMockResponse();

    const result = await controller.verifyTwoFactor(
      'SmartCampusMobile/1.0',
      '127.0.0.1',
      { twoFactorToken: 'a'.repeat(32), code: '123456' },
      res,
      'mobile',
    );

    expect(res.cookie).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      success: true,
      tokens: {
        accessToken: dummyTokens.accessToken,
        refreshToken: dummyTokens.refreshToken,
        tokenType: 'Bearer',
      },
    });
  });
});

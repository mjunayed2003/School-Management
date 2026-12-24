import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { AuthController } from '../auth.controller.js';
import type { AuthService } from '../auth.service.js';
import type { TwoFactorService } from '../two-factor.service.js';

describe('AuthController Session Cookies Scoping', () => {
  it('sets only the 4 platform cookies on SUPER_ADMIN login (no duplicate tenant cookies)', async () => {
    const mockAuthService = {
      login: vi.fn().mockResolvedValue({
        tokens: {
          accessToken: 'jwt-platform-access-token',
          refreshToken: 'jwt-platform-refresh-token',
          sessionId: 'sess-1',
        },
        user: {
          id: 'sa-1',
          email: 'root@example.com',
          role: 'SUPER_ADMIN',
        },
      }),
    } as unknown as AuthService;

    const mockTwoFactorService = {} as TwoFactorService;
    const controller = new AuthController(mockAuthService, mockTwoFactorService);

    const cookieSpy = vi.fn();
    const res = { cookie: cookieSpy } as unknown as Response;

    await controller.login(
      'education.softdhara.com',
      undefined,
      'test-agent',
      '127.0.0.1',
      { email: 'root@example.com', password: 'DummyPassword123!@#' },
      res,
    );

    const emittedCookieNames = cookieSpy.mock.calls.map((call) => call[0]);
    expect(emittedCookieNames).toEqual([
      'sc_plat_access_token',
      'sc_plat_refresh_token',
      'auth_role',
      'platform_token',
    ]);
    expect(emittedCookieNames).not.toContain('access_token');
    expect(emittedCookieNames).not.toContain('accessToken');
    expect(emittedCookieNames).not.toContain('refresh_token');
    expect(emittedCookieNames).not.toContain('refreshToken');
  });

  it('rotates platform cookies when refresh receives sc_plat_refresh_token', async () => {
    const mockAuthService = {
      rotateRefreshToken: vi.fn().mockResolvedValue({
        accessToken: 'jwt-platform-access-next',
        refreshToken: 'jwt-platform-refresh-next',
        role: 'SUPER_ADMIN',
      }),
    } as unknown as AuthService;

    const controller = new AuthController(mockAuthService, {} as TwoFactorService);

    const cookieSpy = vi.fn();
    const res = { cookie: cookieSpy } as unknown as Response;
    const req = {
      cookies: { sc_plat_refresh_token: 'old-platform-refresh-jwt' },
    } as unknown as Request;

    await controller.refresh(req as never, 'test-agent', '127.0.0.1', {}, res);

    expect(mockAuthService.rotateRefreshToken).toHaveBeenCalledWith(
      'old-platform-refresh-jwt',
      '127.0.0.1',
      'test-agent',
    );
    const emittedCookieNames = cookieSpy.mock.calls.map((call) => call[0]);
    expect(emittedCookieNames).toEqual([
      'sc_plat_access_token',
      'sc_plat_refresh_token',
      'auth_role',
      'platform_token',
    ]);
  });
});

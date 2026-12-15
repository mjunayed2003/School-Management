import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getServerApiBaseUrl } from '@/lib/api-url';

export async function POST(request: NextRequest) {
  // 1. Forward logout to NestJS backend if reachable
  const backendUrl = getServerApiBaseUrl();

  try {
    const cookieHeader = request.headers.get('cookie') || '';
    const authHeader = request.headers.get('authorization') || '';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (cookieHeader) headers['cookie'] = cookieHeader;
    if (authHeader) headers['authorization'] = authHeader;

    await fetch(`${backendUrl}/auth/logout`, {
      method: 'POST',
      headers,
    }).catch(() => {});
  } catch {
    // Ignore backend fetch errors; client logout MUST proceed
  }

  // 2. Prepare JSON response
  const response = NextResponse.json({
    success: true,
    message: 'Logged out successfully',
  });

  // 3. Forcefully delete EVERY authentication and platform cookie on the browser
  const cookiesToClear = [
    'access_token',
    'accessToken',
    'refresh_token',
    'refreshToken',
    'session_id',
    'sessionId',
    'auth_role',
    'platform_token',
    'sc_plat_access_token',
    'sc_plat_refresh_token',
    'csrf_token',
  ];

  for (const cookieName of cookiesToClear) {
    response.cookies.set(cookieName, '', {
      path: '/',
      maxAge: 0,
      expires: new Date(0),
      sameSite: 'strict',
    });
  }

  return response;
}

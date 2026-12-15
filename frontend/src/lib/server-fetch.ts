import { cookies, headers } from 'next/headers';
import { getServerApiBaseUrl } from './api-url';
import type { CurrentUser } from './auth/types';

export interface ServerRequestContext {
  cookieHeader: string;
  hostHeader: string | null;
  hasAccessCookie: boolean;
  hasRefreshCookie: boolean;
  hasAnyAuthCookie: boolean;
  hasPlatformAuthCookie: boolean;
  authRole: string;
}

export async function getServerRequestContext(): Promise<ServerRequestContext> {
  const cookieStore = await cookies();
  const headerStore = await headers();

  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');
  const hostHeader = headerStore.get('x-forwarded-host') || headerStore.get('host');
  const authRole = (cookieStore.get('auth_role')?.value ?? '').toUpperCase();

  const hasAccessCookie = Boolean(
    cookieStore.get('access_token')?.value ||
    cookieStore.get('accessToken')?.value ||
    cookieStore.get('sc_plat_access_token')?.value,
  );
  const hasRefreshCookie = Boolean(
    cookieStore.get('refresh_token')?.value ||
    cookieStore.get('refreshToken')?.value ||
    cookieStore.get('sc_plat_refresh_token')?.value,
  );
  const hasPlatformAuthCookie = Boolean(
    cookieStore.get('sc_plat_access_token')?.value ||
    cookieStore.get('sc_plat_refresh_token')?.value ||
    cookieStore.get('platform_token')?.value ||
    (hasAccessCookie && authRole === 'SUPER_ADMIN'),
  );

  return {
    cookieHeader,
    hostHeader,
    hasAccessCookie,
    hasRefreshCookie,
    hasAnyAuthCookie: hasAccessCookie || hasRefreshCookie,
    hasPlatformAuthCookie,
    authRole,
  };
}

export async function serverFetchApi<T>(
  path: string,
  ctx: ServerRequestContext,
): Promise<T | null> {
  if (!ctx.cookieHeader) {
    return null;
  }

  const baseUrl = getServerApiBaseUrl();
  const reqHeaders: Record<string, string> = {
    Accept: 'application/json',
    Cookie: ctx.cookieHeader,
  };
  if (ctx.hostHeader) {
    reqHeaders['X-Forwarded-Host'] = ctx.hostHeader;
  }

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: reqHeaders,
      cache: 'no-store',
    });
    if (!res.ok) {
      return null;
    }
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchServerCurrentUser(existingCtx?: ServerRequestContext): Promise<{
  hydratedFromServer: boolean;
  user: CurrentUser | null;
}> {
  const ctx = existingCtx ?? (await getServerRequestContext());

  // No auth cookies present: skip backend call completely (avoids 401 noise on public pages)
  if (!ctx.hasAnyAuthCookie) {
    return { hydratedFromServer: true, user: null };
  }

  // Only attempt SSR /auth/me when an access token cookie is present
  if (!ctx.hasAccessCookie) {
    return { hydratedFromServer: false, user: null };
  }

  const res = await serverFetchApi<{ user?: CurrentUser }>('/auth/me', ctx);
  if (res?.user) {
    return { hydratedFromServer: true, user: res.user };
  }

  // Access token may be expired while refresh token exists; allow single client silent refresh
  return { hydratedFromServer: !ctx.hasRefreshCookie, user: null };
}

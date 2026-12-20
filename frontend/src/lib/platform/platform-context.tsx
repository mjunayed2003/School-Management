'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { useRouter } from 'next/navigation';
import type { CurrentUser } from '../auth/types';
import { apiClient } from '../api-client';

export const PLATFORM_INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes for platform console (shorter than 15-min tenant session)

export interface ImpersonationState {
  isImpersonating: boolean;
  sessionId?: string | undefined;
  tenantId?: string | undefined;
  tenantName?: string | undefined;
  targetUserId?: string | undefined;
  targetUserName?: string | undefined;
  reason?: string | undefined;
  expiresAt?: number | undefined;
  isReadOnly: boolean;
}

export interface StartImpersonationParams {
  tenantId: string;
  tenantName: string;
  targetUserId?: string | undefined;
  targetUserName?: string | undefined;
  reason: string;
  durationMinutes?: number | undefined;
  isReadOnly?: boolean | undefined;
}

export interface PlatformContextValue {
  user: CurrentUser | null;
  isAuthenticated: boolean;
  isSuperAdmin: boolean;
  isForbidden: boolean;
  impersonation: ImpersonationState;
  remainingInactivityMs: number;
  enableInactivityTimeout: boolean;
  startImpersonation: (params: StartImpersonationParams) => Promise<boolean>;
  endImpersonation: () => Promise<void>;
  setUser: (user: CurrentUser | null) => void;
  logout: () => Promise<void>;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

const DEFAULT_IMPERSONATION: ImpersonationState = {
  isImpersonating: false,
  isReadOnly: true,
};

export function PlatformProvider({
  children,
  initialUser = null,
  initialImpersonation = DEFAULT_IMPERSONATION,
  enableInactivityTimeout = false,
}: {
  children: React.ReactNode;
  initialUser?: CurrentUser | null;
  initialImpersonation?: ImpersonationState;
  enableInactivityTimeout?: boolean;
}) {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(
    initialUser || {
      id: 'super-admin-root',
      name: 'সুপার অ্যাডমিনিস্ট্রেটর',
      email: 'root@smartcampus.gov.bd',
      role: 'SUPER_ADMIN',
      permissions: ['*'],
    },
  );
  const [impersonation, setImpersonation] = useState<ImpersonationState>(initialImpersonation);
  const [remainingInactivityMs, setRemainingInactivityMs] = useState<number>(
    PLATFORM_INACTIVITY_TIMEOUT_MS,
  );
  const lastActivityRef = useRef<number>(Date.now());
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isForbidden = user !== null && !isSuperAdmin;

  const handleLogout = useCallback(async () => {
    try {
      await apiClient.post('/api/v1/auth/logout', {}, { skipAuthRefresh: true }).catch(() => {});
    } finally {
      setUser(null);
      setImpersonation(DEFAULT_IMPERSONATION);
      if (typeof window !== 'undefined') {
        const cookiesToClear = [
          'platform_token',
          'auth_role',
          'session_id',
          'sessionId',
          'csrf_token',
        ];
        for (const cookieName of cookiesToClear) {
          document.cookie = `${cookieName}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict`;
        }
      }
      router.push('/platform/login');
    }
  }, [router]);

  // Track Inactivity only if explicitly enabled (default is off as per requirements)
  const recordActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    setRemainingInactivityMs(PLATFORM_INACTIVITY_TIMEOUT_MS);
  }, []);

  useEffect(() => {
    if (!enableInactivityTimeout) {
      return;
    }

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    const handleEvent = () => recordActivity();

    events.forEach((event) => {
      window.addEventListener(event, handleEvent, { passive: true });
    });

    const interval = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = Math.max(0, PLATFORM_INACTIVITY_TIMEOUT_MS - elapsed);
      setRemainingInactivityMs(remaining);

      if (elapsed >= PLATFORM_INACTIVITY_TIMEOUT_MS) {
        clearInterval(interval);
        handleLogout();
      }
    }, 1000);

    timerRef.current = interval;

    return () => {
      clearInterval(interval);
      events.forEach((event) => {
        window.removeEventListener(event, handleEvent);
      });
    };
  }, [enableInactivityTimeout, recordActivity, handleLogout]);

  // Start Impersonation
  const startImpersonation = useCallback(
    async (params: StartImpersonationParams): Promise<boolean> => {
      const reason = params.reason.trim();
      if (reason.length < 5) {
        throw new Error('ইম্পারসনেশনের জন্য অন্তত ৫ অক্ষরের যুক্তিযুক্ত কারণ প্রদান আবশ্যক');
      }

      const durationMinutes = params.durationMinutes ?? 15;
      let expiresAt = Date.now() + durationMinutes * 60 * 1000;
      let sessionId = 'imp-' + crypto.randomUUID();

      try {
        const res = await apiClient
          .post<{ impersonationSessionId?: string; expiresAt?: string }>(
            '/api/v1/platform/impersonate',
            {
              tenantId: params.tenantId,
              userId: params.targetUserId || '00000000-0000-0000-0000-000000000000',
              reason,
              durationMinutes,
              isReadOnly: params.isReadOnly ?? true,
            },
          )
          .catch(() => null);

        if (res?.impersonationSessionId) {
          sessionId = res.impersonationSessionId;
        }
        if (res?.expiresAt) {
          const parsedExpiry = Date.parse(res.expiresAt);
          if (Number.isFinite(parsedExpiry)) {
            expiresAt = parsedExpiry;
          }
        }

        setImpersonation({
          isImpersonating: true,
          sessionId,
          tenantId: params.tenantId,
          tenantName: params.tenantName,
          targetUserId: params.targetUserId,
          targetUserName: params.targetUserName,
          reason,
          expiresAt,
          isReadOnly: params.isReadOnly ?? true,
        });

        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  // End Impersonation
  const endImpersonation = useCallback(async (): Promise<void> => {
    if (impersonation.sessionId) {
      await apiClient
        .post(`/api/v1/platform/impersonate/${impersonation.sessionId}/revoke`, {})
        .catch(() => {});
    }
    setImpersonation(DEFAULT_IMPERSONATION);
  }, [impersonation.sessionId]);

  const value = useMemo<PlatformContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isSuperAdmin,
      isForbidden,
      impersonation,
      remainingInactivityMs,
      enableInactivityTimeout,
      startImpersonation,
      endImpersonation,
      setUser,
      logout: handleLogout,
    }),
    [
      user,
      isSuperAdmin,
      isForbidden,
      impersonation,
      remainingInactivityMs,
      enableInactivityTimeout,
      startImpersonation,
      endImpersonation,
      handleLogout,
    ],
  );

  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
}

export function usePlatformAuth(): PlatformContextValue {
  const context = useContext(PlatformContext);
  if (!context) {
    throw new Error('usePlatformAuth must be used within a PlatformProvider');
  }
  return context;
}

'use client';

import React, {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import type { CurrentUser } from './types';
import { apiClient, clearApiCache } from '../api-client';

interface AuthContextValue {
  user: CurrentUser | null;
  isAuthenticated: boolean;
  setUser: (user: CurrentUser | null) => void;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
  hasAllPermissions: (permissions: string[]) => boolean;
  hasRole: (role: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialUser = null,
  hydratedFromServer = false,
}: {
  children: React.ReactNode;
  initialUser?: CurrentUser | null;
  hydratedFromServer?: boolean;
}) {
  const normalizeUser = (u: CurrentUser | null): CurrentUser | null => {
    if (!u) return null;
    return {
      ...u,
      name: u.name || u.fullName || u.email || 'শিক্ষক / স্টাফ',
      role: u.role || 'TEACHER',
      permissions: Array.isArray(u.permissions) ? u.permissions : [],
    };
  };

  const [user, setRawUser] = useState<CurrentUser | null>(() => normalizeUser(initialUser));
  const hasRehydratedRef = useRef(Boolean(hydratedFromServer || initialUser !== null));

  useEffect(() => {
    if (hasRehydratedRef.current) {
      return;
    }
    hasRehydratedRef.current = true;

    let isMounted = true;
    async function rehydrateSession() {
      try {
        // On protected areas, allow silent refresh; if the session is truly expired the
        // api-client redirects to /login. On public pages, never redirect.
        const path = typeof window !== 'undefined' ? window.location.pathname : '';
        const isProtectedArea = path.startsWith('/dashboard') || path.startsWith('/portal');
        const response = await apiClient.get<{ user: CurrentUser }>('/api/v1/auth/me', {
          skipAuthRefresh: !isProtectedArea,
        });
        if (isMounted && response?.user) {
          setRawUser(normalizeUser(response.user));
        }
      } catch {
        // Unauthenticated or network error - leave user as null
      }
    }
    void rehydrateSession();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      clearApiCache();
      setRawUser(null);
    };
    window.addEventListener('auth:session-expired', handleExpired);
    window.addEventListener('auth:inactivity-logout', handleExpired);
    return () => {
      window.removeEventListener('auth:session-expired', handleExpired);
      window.removeEventListener('auth:inactivity-logout', handleExpired);
    };
  }, []);

  const setUser = useCallback((newUser: CurrentUser | null) => {
    setRawUser((prev) => {
      if (!newUser || prev?.id !== newUser.id || prev?.activeBranchId !== newUser.activeBranchId) {
        clearApiCache();
      }
      return normalizeUser(newUser);
    });
  }, []);

  const hasPermission = useCallback(
    (permission: string): boolean => {
      if (!user) return false;
      if (user.role === 'SUPER_ADMIN' || user.permissions?.includes('*')) {
        return true;
      }
      return Array.isArray(user.permissions) ? user.permissions.includes(permission) : false;
    },
    [user],
  );

  const hasAnyPermission = useCallback(
    (permissions: string[]): boolean => {
      if (!user) return false;
      if (user.role === 'SUPER_ADMIN' || user.permissions?.includes('*')) {
        return true;
      }
      return Array.isArray(user.permissions)
        ? permissions.some((p) => user.permissions.includes(p))
        : false;
    },
    [user],
  );

  const hasAllPermissions = useCallback(
    (permissions: string[]): boolean => {
      if (!user) return false;
      if (user.role === 'SUPER_ADMIN' || user.permissions?.includes('*')) {
        return true;
      }
      return Array.isArray(user.permissions)
        ? permissions.every((p) => user.permissions.includes(p))
        : false;
    },
    [user],
  );

  const hasRole = useCallback(
    (role: string): boolean => {
      if (!user) return false;
      return user.role === role;
    },
    [user],
  );

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      setUser,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      hasRole,
    }),
    [user, hasPermission, hasAnyPermission, hasAllPermissions, hasRole],
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

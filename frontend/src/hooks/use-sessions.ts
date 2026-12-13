'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient, clearApiCache } from '../lib/api-client';

const SESSIONS_ENDPOINT = '/api/v1/auth/sessions';

export interface ActiveSession {
  id: string;
  device: string;
  ipAddress: string;
  lastActiveAt: string;
  isCurrent: boolean;
  userAgent?: string | undefined;
}

interface RawSessionRecord {
  id: string;
  device?: string | null;
  deviceInfo?: string | null;
  userAgent?: string | null;
  ipAddress?: string | null;
  lastActiveAt?: string | null;
  lastUsedAt?: string | null;
  createdAt?: string | null;
  isCurrent?: boolean;
}

export function normalizeSessions(res: unknown): ActiveSession[] {
  let list: RawSessionRecord[] = [];
  if (Array.isArray(res)) {
    list = res as RawSessionRecord[];
  } else if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.sessions)) {
      list = obj.sessions as RawSessionRecord[];
    } else if (Array.isArray(obj.data)) {
      list = obj.data as RawSessionRecord[];
    }
  }

  return list.map((s) => ({
    id: s.id,
    device: s.device || s.deviceInfo || s.userAgent || '',
    ipAddress: s.ipAddress || '-',
    lastActiveAt: s.lastActiveAt || s.lastUsedAt || s.createdAt || '',
    isCurrent: Boolean(s.isCurrent),
    ...(s.userAgent ? { userAgent: s.userAgent } : {}),
  }));
}

export function useSessions(enabled = true) {
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiClient.get<{ sessions?: RawSessionRecord[] } | RawSessionRecord[]>(
        SESSIONS_ENDPOINT,
      );
      setSessions(normalizeSessions(data));
    } catch (err: unknown) {
      setSessions([]);
      setError((err as Error)?.message || 'সেশন তালিকা লোড করা সম্ভব হয়নি।');
    } finally {
      setIsLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  const refresh = useCallback(async () => {
    clearApiCache(SESSIONS_ENDPOINT);
    await fetchSessions();
  }, [fetchSessions]);

  const revokeSession = async (sessionId: string) => {
    setActionLoadingId(sessionId);
    try {
      await apiClient.delete(`${SESSIONS_ENDPOINT}/${sessionId}`);
      clearApiCache(SESSIONS_ENDPOINT);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch (err: unknown) {
      throw new Error((err as Error)?.message || 'সেশন বাতিল করতে ব্যর্থ হয়েছে।');
    } finally {
      setActionLoadingId(null);
    }
  };

  const revokeAllOtherSessions = async () => {
    setActionLoadingId('all-other');
    try {
      const otherIds = sessions.filter((s) => !s.isCurrent).map((s) => s.id);
      await Promise.all(otherIds.map((id) => apiClient.delete(`${SESSIONS_ENDPOINT}/${id}`)));
      clearApiCache(SESSIONS_ENDPOINT);
      setSessions((prev) => prev.filter((s) => s.isCurrent));
    } catch (err: unknown) {
      throw new Error((err as Error)?.message || 'অন্যান্য সেশন বাতিল করতে ব্যর্থ হয়েছে।');
    } finally {
      setActionLoadingId(null);
    }
  };

  return {
    sessions,
    isLoading,
    error,
    actionLoadingId,
    refresh,
    revokeSession,
    revokeAllOtherSessions,
  };
}

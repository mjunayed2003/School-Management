'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../lib/api-client.js';

export interface ActiveSession {
  id: string;
  device: string;
  ipAddress: string;
  lastActiveAt: string;
  isCurrent: boolean;
  userAgent?: string;
}

export function useSessions() {
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiClient.get<ActiveSession[]>('/api/auth/sessions');
      setSessions(data || []);
    } catch (err: unknown) {
      setError((err as Error)?.message || 'সেশন তালিকা লোড করা সম্ভব হয়নি।');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const revokeSession = async (sessionId: string) => {
    setActionLoadingId(sessionId);
    try {
      await apiClient.delete(`/api/auth/sessions/${sessionId}`);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch (err: unknown) {
      throw new Error((err as Error)?.message || 'সেশন বাতিল করতে ব্যর্থ হয়েছে।');
    } finally {
      setActionLoadingId(null);
    }
  };

  const revokeAllOtherSessions = async () => {
    setActionLoadingId('all-other');
    try {
      await apiClient.post('/api/auth/sessions/revoke-others', {});
      setSessions((prev) => prev.filter((s) => s.isCurrent));
    } catch (err: unknown) {
      throw new Error((err as Error)?.message || 'অন্যান্য সেশন বাতিল করতে ব্যর্থ হয়েছে।');
    } finally {
      setActionLoadingId(null);
    }
  };

  return {
    sessions,
    isLoading,
    error,
    actionLoadingId,
    refresh: fetchSessions,
    revokeSession,
    revokeAllOtherSessions,
  };
}

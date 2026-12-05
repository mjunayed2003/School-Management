'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';

export interface LiveResourceResult<T> {
  data: T | null;
  count: number | null;
  loading: boolean;
  synced: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

function extractCount(payload: unknown): number | null {
  if (Array.isArray(payload)) return payload.length;
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (typeof obj['total'] === 'number') return obj['total'];
    if (Array.isArray(obj['data'])) return obj['data'].length;
    if (Array.isArray(obj['items'])) return obj['items'].length;
    if (Array.isArray(obj['steps'])) return obj['steps'].length;
    if (Array.isArray(obj['records'])) return obj['records'].length;
  }
  return null;
}

export function useLiveResource<T = unknown>(endpoint: string | null): LiveResourceResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [synced, setSynced] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!endpoint) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<T>(endpoint);
      setData(res);
      setCount(extractCount(res));
      setSynced(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        // Ignore 403/404 gracefully if institution type or feature flag restricts endpoint
        if (err.status !== 403 && err.status !== 404) {
          setError(err.userMessage);
        }
      }
      setSynced(false);
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    let active = true;
    if (!endpoint) return;
    void (async () => {
      if (!active) return;
      await refresh();
    })();
    return () => {
      active = false;
    };
  }, [endpoint, refresh]);

  return { data, count, loading, synced, error, refresh };
}

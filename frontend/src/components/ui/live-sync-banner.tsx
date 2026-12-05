'use client';

import React from 'react';
import { useLiveResource } from '@/hooks/use-live-resource';

export function LiveApiSyncBadge({ endpoint, label }: { endpoint: string; label?: string }) {
  const { count, loading, synced, error, refresh } = useLiveResource(endpoint);

  return (
    <div
      data-testid="live-api-sync-badge"
      className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            loading ? 'bg-amber-500 animate-pulse' : synced ? 'bg-emerald-500' : 'bg-slate-400'
          }`}
        />
        <span className="font-medium text-slate-700 truncate">{label || endpoint}</span>
        {synced && count !== null && (
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono font-semibold text-[11px]">
            {count} live
          </span>
        )}
        {error && <span className="text-rose-600 truncate">{error}</span>}
      </div>
      <button
        type="button"
        onClick={() => void refresh()}
        disabled={loading}
        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer disabled:opacity-50"
      >
        {loading ? 'Syncing...' : 'Sync Live'}
      </button>
    </div>
  );
}

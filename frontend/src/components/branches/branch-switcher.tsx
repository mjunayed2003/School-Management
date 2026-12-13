'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface BranchOption {
  id: string;
  nameBn: string;
  nameEn: string;
  code: string;
  isDefault: boolean;
  status: string;
}

export function BranchSwitcher() {
  const { user, setUser } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const router = useRouter();
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Load allowed branches from server
  useEffect(() => {
    let isMounted = true;
    async function loadAllowedBranches() {
      try {
        setLoading(true);
        const data = await apiClient.get<BranchOption[]>('/api/v1/branches');
        if (isMounted) {
          setBranches(Array.isArray(data) ? data : []);
        }
      } catch {
        // Fallback to user.branches if already loaded in session
        if (isMounted && user?.branches) {
          setBranches(user.branches as BranchOption[]);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    if (user) {
      loadAllowedBranches();
    }
  }, [user]);

  const activeBranchId =
    user?.activeBranchId || branches.find((b) => b.isDefault)?.id || branches[0]?.id;

  const handleBranchChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const targetBranchId = e.target.value;
    if (!targetBranchId || targetBranchId === activeBranchId) return;

    setErrorMsg(null);
    setSwitching(true);

    try {
      // Authoritative server-side switch: client NEVER dictates branch scope unilaterally
      const result = await apiClient.post<{ activeBranchId: string; message?: string }>(
        '/api/v1/branches/switch',
        { targetBranchId },
      );

      clearApiCache();

      if (user) {
        setUser({
          ...user,
          activeBranchId: result.activeBranchId || targetBranchId,
        });
      }

      startTransition(() => {
        router.refresh();
      });
    } catch (err: unknown) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : bi(
              'Failed to switch branch. You may not have sufficient permissions.',
              'শাখা পরিবর্তন করতে ব্যর্থ হয়েছে। আপনার পর্যাপ্ত অনুমতি নাও থাকতে পারে।',
            );
      setErrorMsg(msg);
    } finally {
      setSwitching(false);
    }
  };

  if (loading && branches.length === 0) {
    return (
      <div className="flex items-center space-x-2 text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded">
        <span className="w-2 h-2 rounded-full bg-slate-300 animate-pulse" />
        <span>{bi('Loading branches...', 'শাখা লোড হচ্ছে...')}</span>
      </div>
    );
  }

  // Single-branch tenant or user with only 1 allowed branch
  if (branches.length <= 1) {
    const current = branches[0];
    return (
      <div
        data-testid="single-branch-badge"
        className="flex items-center space-x-1.5 rtl:space-x-reverse bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-md text-xs font-medium"
      >
        <span className="w-2 h-2 rounded-full bg-emerald-500" />
        <span className="font-semibold">
          {current
            ? locale === 'bn'
              ? current.nameBn || current.nameEn
              : current.nameEn || current.nameBn
            : bi('Main Campus', 'প্রধান ক্যাম্পাস')}
        </span>
        {current?.code && (
          <span className="text-[10px] text-slate-500 bg-slate-200 px-1 rounded">
            {current.code}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col relative" data-testid="branch-switcher-container">
      <div className="flex items-center space-x-1.5 rtl:space-x-reverse bg-slate-50 hover:bg-slate-100 border border-slate-300 focus-within:border-brand-primary focus-within:ring-1 focus-within:ring-brand-primary rounded-lg px-2.5 py-1 text-xs transition-colors">
        <svg
          className="w-3.5 h-3.5 text-slate-500 flex-shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
          />
        </svg>

        <label htmlFor="header-branch-select" className="sr-only">
          {bi('Select campus or branch', 'ক্যাম্পাস বা শাখা নির্বাচন করুন')}
        </label>
        <select
          id="header-branch-select"
          data-testid="header-branch-select"
          value={activeBranchId || ''}
          onChange={handleBranchChange}
          disabled={switching || isPending}
          className="bg-transparent text-slate-800 font-semibold focus:outline-none cursor-pointer pr-4"
        >
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {locale === 'bn' ? b.nameBn || b.nameEn : b.nameEn || b.nameBn} ({b.code}){' '}
              {b.isDefault ? '★' : ''}
            </option>
          ))}
        </select>

        {switching && (
          <span className="w-3 h-3 border-2 border-brand-primary border-t-transparent rounded-full animate-spin flex-shrink-0" />
        )}
      </div>

      {errorMsg && (
        <div
          data-testid="branch-switch-error"
          className="absolute top-full mt-1 z-50 bg-rose-50 border border-rose-200 text-rose-700 text-[11px] p-2 rounded shadow-md max-w-xs"
        >
          <div className="flex items-start justify-between">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="ml-1 text-rose-500 hover:text-rose-700"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

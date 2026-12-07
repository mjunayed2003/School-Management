'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export function DashboardSecurityFooter() {
  const { user, hasPermission } = useAuth();
  const { bi } = useDashboardI18n();
  const canViewAudit =
    hasPermission('security.manage') ||
    ['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'HEADMASTER', 'ADMIN'].includes(
      (user?.role ?? '').toUpperCase(),
    );

  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-3">
      <div className="flex items-center space-x-2">
        <span>🛡️</span>
        <span>
          {bi('Security Layer:', 'নিরাপত্তা স্তর:')}{' '}
          <strong className="text-slate-700">
            {bi('RLS Isolation & Audit Logging Active', 'RLS আইসোলেশন ও অডিট লগিং সক্রিয়')}
          </strong>
        </span>
      </div>
      <div className="flex items-center space-x-3">
        {canViewAudit && (
          <>
            <Link href="/dashboard/users" className="text-amber-800 font-semibold hover:underline">
              {bi('View Audit Trail', 'অডিট ট্রেইল দেখুন')}
            </Link>
            <span>•</span>
          </>
        )}
        <Link
          href="/dashboard/settings/sessions"
          className="text-amber-800 font-semibold hover:underline"
        >
          {bi('Active Sessions', 'সক্রিয় সেশন')}
        </Link>
        <span>•</span>
        <Link
          href="/dashboard/settings/security"
          className="text-amber-800 font-semibold hover:underline"
        >
          {bi('Security Settings', 'নিরাপত্তা সেটিংস')}
        </Link>
      </div>
    </div>
  );
}

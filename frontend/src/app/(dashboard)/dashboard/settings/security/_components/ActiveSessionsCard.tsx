'use client';

import React from 'react';
import { CARD_CLASS, DANGER_BTN_CLASS, OUTLINE_BTN_CLASS, type SessionInfoItem } from './types';

interface ActiveSessionsCardProps {
  sessions: SessionInfoItem[];
  isLoading: boolean;
  revokingId: string | null;
  signingOutAll: boolean;
  dateLocale: string;
  bi: (en: string, bn: string) => string;
  onRefresh: () => void;
  onRevokeSession: (sessionId: string) => void;
  onLogoutAll: () => void;
}

export function ActiveSessionsCard({
  sessions,
  isLoading,
  revokingId,
  signingOutAll,
  dateLocale,
  bi,
  onRefresh,
  onRevokeSession,
  onLogoutAll,
}: ActiveSessionsCardProps) {
  const fmt = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleString(dateLocale, { timeZone: 'Asia/Dhaka' }) : '—';

  return (
    <div className={`${CARD_CLASS} overflow-hidden`}>
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Active Sessions & Devices', 'সক্রিয় সেশন ও ডিভাইসসমূহ')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Review signed-in devices and revoke any unrecognized session immediately',
              'সাইন-ইন করা ডিভাইসগুলো পর্যালোচনা করুন এবং অপরিচিত সেশন তাৎক্ষণিকভাবে বাতিল করুন',
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className={OUTLINE_BTN_CLASS}
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </button>
          <button
            type="button"
            disabled={signingOutAll || sessions.length === 0}
            onClick={onLogoutAll}
            className={DANGER_BTN_CLASS}
            data-testid="logout-all-sessions-btn"
          >
            {signingOutAll
              ? bi('Signing out...', 'সাইন-আউট হচ্ছে...')
              : bi('Sign Out All Devices', 'সব ডিভাইস থেকে সাইন-আউট')}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        {isLoading ? (
          <p className="p-6 text-center text-xs text-slate-500">
            {bi('Loading active sessions...', 'সক্রিয় সেশন লোড হচ্ছে...')}
          </p>
        ) : sessions.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            {bi('No active sessions found.', 'কোনো সক্রিয় সেশন পাওয়া যায়নি।')}
          </p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">{bi('Device / Browser', 'ডিভাইস / ব্রাউজার')}</th>
                <th className="py-2.5 px-4">{bi('IP Address', 'আইপি ঠিকানা')}</th>
                <th className="py-2.5 px-4">{bi('Last Active', 'সর্বশেষ সক্রিয়')}</th>
                <th className="py-2.5 px-4 text-right">{bi('Action', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.map((s) => (
                <tr key={s.id} className="hover:bg-[#EDF7EE]/50">
                  <td className="py-2.5 px-4">
                    <span className="font-medium text-slate-900">
                      {s.deviceInfo || bi('Unknown Device', 'অজানা ডিভাইস')}
                    </span>
                    {s.isCurrent ? (
                      <span className="ml-2 px-1.5 py-0.5 text-[10px] font-bold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
                        {bi('Current', 'বর্তমান')}
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{s.ipAddress || '—'}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-500">
                    {fmt(s.lastUsedAt || s.createdAt)}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {s.isCurrent ? (
                      <span className="text-[11px] text-slate-400">
                        {bi('This device', 'এই ডিভাইস')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={revokingId === s.id}
                        onClick={() => onRevokeSession(s.id)}
                        data-testid={`revoke-session-${s.id}`}
                        className={OUTLINE_BTN_CLASS}
                      >
                        {revokingId === s.id
                          ? bi('Revoking...', 'বাতিল হচ্ছে...')
                          : bi('Revoke', 'বাতিল করুন')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

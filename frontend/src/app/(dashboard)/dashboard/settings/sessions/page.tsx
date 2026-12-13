'use client';

import React, { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/index';
import { AlertTriangleIcon, LockIcon, PhoneIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { useSessions, type ActiveSession } from '@/hooks/use-sessions';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDhakaDate } from '@/lib/i18n/formatters';
import { useToast } from '@/components/ui/toast';

const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
const OUTLINE_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
const DANGER_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export default function ActiveSessionsPage() {
  const toast = useToast();
  const { user, isAuthenticated } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const {
    sessions,
    isLoading,
    error,
    actionLoadingId,
    refresh,
    revokeSession,
    revokeAllOtherSessions,
  } = useSessions(isAuthenticated);

  const [sessionToRevoke, setSessionToRevoke] = useState<ActiveSession | null>(null);
  const [showRevokeAllConfirm, setShowRevokeAllConfirm] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isAuthenticated || !user) {
    return (
      <div className={`${CARD_CLASS} p-8 text-center space-y-2 max-w-xl mx-auto`}>
        <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
          <LockIcon className="w-5 h-5 text-slate-600" />
        </div>
        <h1 className="text-base font-bold text-slate-900">
          {bi('Authentication Required', 'লগইন প্রয়োজন')}
        </h1>
        <p className="text-xs text-slate-500">
          {bi(
            'Please sign in to view and manage your active sessions.',
            'আপনার সক্রিয় সেশন দেখতে ও পরিচালনা করতে অনুগ্রহ করে সাইন-ইন করুন।',
          )}
        </p>
      </div>
    );
  }

  const handleConfirmRevokeOne = async () => {
    if (!sessionToRevoke) return;
    setIsProcessing(true);
    try {
      await revokeSession(sessionToRevoke.id);
      toast.success(bi('Session revoked successfully.', 'সেশনটি সফলভাবে বাতিল করা হয়েছে।'));
      setSessionToRevoke(null);
    } catch {
      toast.error(bi('Failed to revoke session.', 'সেশন বাতিল করতে সমস্যা হয়েছে।'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmRevokeAllOther = async () => {
    setIsProcessing(true);
    try {
      await revokeAllOtherSessions();
      toast.success(
        bi(
          'All other device sessions have been signed out.',
          'অন্যান্য সকল ডিভাইসের সেশন বন্ধ করা হয়েছে।',
        ),
      );
      setShowRevokeAllConfirm(false);
    } catch {
      toast.error(bi('Failed to revoke session.', 'সেশন বাতিল করতে সমস্যা হয়েছে।'));
    } finally {
      setIsProcessing(false);
    }
  };

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div
        className={`${CARD_CLASS} p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4`}
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center shrink-0">
            <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Active Sessions', 'সক্রিয় সেশনসমূহ')}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'List of devices where your account is currently signed in',
                'যেসব ডিভাইসে আপনার অ্যাকাউন্ট বর্তমানে লগইন রয়েছে সেগুলোর তালিকা',
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={isLoading}
            className={OUTLINE_BTN_CLASS}
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </button>
          {otherSessionsCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowRevokeAllConfirm(true)}
              className={DANGER_BTN_CLASS}
              data-testid="revoke-all-other-sessions-btn"
            >
              {bi(
                `Revoke All Other Sessions (${otherSessionsCount})`,
                `অন্যান্য সব সেশন বন্ধ করুন (${otherSessionsCount})`,
              )}
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="p-3 bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-center gap-2"
        >
          <AlertTriangleIcon className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className={`${CARD_CLASS} p-4 animate-pulse h-20`} />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className={`${CARD_CLASS} p-10 text-center`}>
          <p className="text-xs font-semibold text-slate-600">
            {bi('No active sessions found', 'কোনো সক্রিয় সেশন পাওয়া যায়নি')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <div
              key={session.id}
              className={`${CARD_CLASS} p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-[#EDF7EE]/40 transition-colors`}
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32] shrink-0 mt-0.5">
                  {session.device?.toLowerCase().includes('mobile') ||
                  session.device?.toLowerCase().includes('android') ||
                  session.device?.toLowerCase().includes('iphone') ? (
                    <PhoneIcon className="w-4 h-4" />
                  ) : (
                    <ShieldCheckIcon className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      {session.device || bi('Unknown Device', 'অজানা ডিভাইস')}
                    </h2>
                    {session.isCurrent ? (
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
                        {bi('Current Device', 'বর্তমান ডিভাইস')}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {bi('IP Address:', 'আইপি এড্রেস:')}{' '}
                    <code className="font-mono text-slate-700">{session.ipAddress}</code>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {bi('Last active:', 'সর্বশেষ সক্রিয়:')}{' '}
                    {session.lastActiveAt
                      ? formatDhakaDate(
                          session.lastActiveAt,
                          {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          },
                          locale,
                        )
                      : bi('Recently', 'সম্প্রতি')}
                  </p>
                </div>
              </div>

              {!session.isCurrent ? (
                <button
                  type="button"
                  disabled={actionLoadingId === session.id}
                  onClick={() => setSessionToRevoke(session)}
                  data-testid={`revoke-session-${session.id}`}
                  className={OUTLINE_BTN_CLASS}
                >
                  {actionLoadingId === session.id
                    ? bi('Revoking...', 'বাতিল হচ্ছে...')
                    : bi('Revoke Session', 'সেশন বাতিল')}
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(sessionToRevoke)}
        title={bi('Confirm Session Revocation', 'সেশন বাতিল নিশ্চিত করুন')}
        message={bi(
          `Are you sure you want to revoke the session for "${sessionToRevoke?.device || 'this device'}"? The user will need to sign in again.`,
          `আপনি কি নিশ্চিতভাবে "${sessionToRevoke?.device || 'এই ডিভাইস'}" এর সেশনটি বাতিল করতে চান? ব্যবহারকারীকে পুনরায় লগইন করতে হবে।`,
        )}
        confirmLabel={bi('Yes, Revoke', 'হ্যাঁ, বাতিল করুন')}
        cancelLabel={bi('No, Keep', 'না, রাখুন')}
        isDestructive={true}
        isLoading={isProcessing}
        onConfirm={() => void handleConfirmRevokeOne()}
        onCancel={() => setSessionToRevoke(null)}
      />

      <ConfirmDialog
        isOpen={showRevokeAllConfirm}
        title={bi('Confirm Revoking All Other Sessions', 'অন্যান্য সকল সেশন বাতিল নিশ্চিত করুন')}
        message={bi(
          'Are you sure you want to revoke all active sessions except your current device?',
          'আপনি কি নিশ্চিতভাবে বর্তমান ডিভাইস ছাড়া অন্য সকল ডিভাইসের সেশন বাতিল করতে চান?',
        )}
        confirmLabel={bi('Yes, Revoke All', 'হ্যাঁ, সকল সেশন বন্ধ করুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={true}
        isLoading={isProcessing}
        onConfirm={() => void handleConfirmRevokeAllOther()}
        onCancel={() => setShowRevokeAllConfirm(false)}
      />
    </div>
  );
}

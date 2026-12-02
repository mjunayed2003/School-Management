'use client';

import React, { useState } from 'react';
import { Button, ConfirmDialog } from '@/components/ui/index';
import { useSessions, type ActiveSession } from '@/hooks/use-sessions';
import { formatDhakaDate } from '@/lib/i18n/formatters';
import { useToast } from '@/components/ui/toast';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export default function ActiveSessionsPage() {
  const toast = useToast();
  const { locale, bi } = useDashboardI18n();
  const { sessions, isLoading, error, actionLoadingId, revokeSession, revokeAllOtherSessions } =
    useSessions();

  const [sessionToRevoke, setSessionToRevoke] = useState<ActiveSession | null>(null);
  const [showRevokeAllConfirm, setShowRevokeAllConfirm] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleConfirmRevokeOne = async () => {
    if (!sessionToRevoke) return;
    setIsProcessing(true);
    try {
      await revokeSession(sessionToRevoke.id);
      toast.success(bi('Session revoked successfully.', 'সেশনটি সফলভাবে বাতিল করা হয়েছে।'));
      setSessionToRevoke(null);
    } catch {
      toast.error(bi('Failed to revoke session.', 'সেশন বাতিল করতে সমস্যা হয়েছে।'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmRevokeAllOther = async () => {
    setIsProcessing(true);
    try {
      await revokeAllOtherSessions();
      toast.success(
        bi('All other device sessions have been signed out.', 'অন্যান্য সকল ডিভাইসের সেশন বন্ধ করা হয়েছে।'),
      );
      setShowRevokeAllConfirm(false);
    } catch {
      toast.error(bi('Failed to revoke session.', 'সেশন বাতিল করতে সমস্যা হয়েছে।'));
    } finally {
      setIsProcessing(false);
    }
  };

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{bi('Active Sessions', 'সক্রিয় সেশনসমূহ')}</h2>
          <p className="text-xs text-slate-500 mt-1">
            {bi(
              'List of devices where your account is currently signed in',
              'যেসব ডিভাইসে আপনার অ্যাকাউন্ট বর্তমানে লগইন রয়েছে সেগুলোর তালিকা',
            )}
          </p>
        </div>

        {otherSessionsCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowRevokeAllConfirm(true)}
            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
          >
            {bi(
              `Revoke All Other Sessions (${otherSessionsCount})`,
              `অন্যান্য সব সেশন বন্ধ করুন (${otherSessionsCount})`,
            )}
          </Button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="p-4 bg-white rounded-xl border border-slate-200 animate-pulse h-20"
            />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-dashed border-slate-200 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {bi('No active sessions found', 'কোনো সক্রিয় সেশন পাওয়া যায়নি')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <div
              key={session.id}
              className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-4 transition-all hover:border-slate-300"
            >
              <div className="flex items-start space-x-3.5 rtl:space-x-reverse">
                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-lg text-slate-600 flex-shrink-0 mt-0.5">
                  {session.device?.toLowerCase().includes('mobile') ? '📱' : '💻'}
                </div>
                <div>
                  <div className="flex items-center space-x-2 rtl:space-x-reverse">
                    <h3 className="text-sm font-bold text-slate-900">
                      {session.device || bi('Unknown Device', 'অজানা ডিভাইস')}
                    </h3>
                    {session.isCurrent && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {bi('Current Device', 'বর্তমান ডিভাইস')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {bi('IP Address:', 'আইপি এড্রেস:')}{' '}
                    <code className="font-mono text-slate-700">{session.ipAddress}</code>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {bi('Last active:', 'সর্বশেষ সক্রিয়:')}{' '}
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

              {!session.isCurrent && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSessionToRevoke(session)}
                  isLoading={actionLoadingId === session.id}
                  className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200 text-xs"
                >
                  {bi('Revoke Session', 'সেশন বাতিল')}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Confirmation Dialog for single session revocation */}
      <ConfirmDialog
        isOpen={Boolean(sessionToRevoke)}
        title={bi('Confirm Session Revocation', 'সেশন বাতিল নিশ্চিত করুন')}
        message={bi(
          `Are you sure you want to revoke the session for "${sessionToRevoke?.device || 'this device'}"? The user will need to sign in again.`,
          `আপনি কি নিশ্চিতভাবে "${sessionToRevoke?.device || 'এই ডিভাইস'}" এর সেশনটি বাতিল করতে চান? ব্যবহারকারীকে পুনরায় লগইন করতে হবে।`,
        )}
        confirmLabel={bi('Yes, Revoke', 'হ্যাঁ, বাতিল করুন')}
        cancelLabel={bi('No, Keep', 'না, রাখুন')}
        isDestructive={true}
        isLoading={isProcessing}
        onConfirm={handleConfirmRevokeOne}
        onCancel={() => setSessionToRevoke(null)}
      />

      {/* Confirmation Dialog for all other sessions revocation */}
      <ConfirmDialog
        isOpen={showRevokeAllConfirm}
        title={bi('Confirm Revoking All Other Sessions', 'অন্যান্য সকল সেশন বাতিল নিশ্চিত করুন')}
        message={bi(
          'Are you sure you want to revoke all active sessions except your current device?',
          'আপনি কি নিশ্চিতভাবে বর্তমান ডিভাইস ছাড়া অন্য সকল ডিভাইসের সেশন বাতিল করতে চান?',
        )}
        confirmLabel={bi('Yes, Revoke All', 'হ্যাঁ, সকল সেশন বন্ধ করুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={true}
        isLoading={isProcessing}
        onConfirm={handleConfirmRevokeAllOther}
        onCancel={() => setShowRevokeAllConfirm(false)}
      />
    </div>
  );
}

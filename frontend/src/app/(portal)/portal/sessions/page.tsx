'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Button, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

interface PortalSession {
  id: string;
  ipAddress?: string;
  userAgent?: string;
  isCurrent?: boolean;
  createdAt?: string;
  lastUsedAt?: string;
}

export default function PortalSessionsPage() {
  const [sessions, setSessions] = useState<PortalSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [showRevokeAllConfirm, setShowRevokeAllConfirm] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get<
        PortalSession[] | { sessions?: PortalSession[]; data?: PortalSession[] }
      >('/api/v1/auth/sessions');
      const list = Array.isArray(res)
        ? res
        : Array.isArray(res?.sessions)
          ? res.sessions
          : Array.isArray(res?.data)
            ? res.data
            : [];
      setSessions(list);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('সক্রিয় সেশন তালিকা লোড করা যায়নি।');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const handleRevokeSingle = async (sessionId: string) => {
    setErrorMessage(null);
    try {
      await apiClient.delete(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setSuccessMessage('সেশনটি সফলভাবে বাতিল (Revoked) করা হয়েছে।');
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError ? err.userMessage : 'সেশন বাতিল করতে সমস্যা হয়েছে।',
      );
    } finally {
      setRevokingSessionId(null);
    }
  };

  const handleRevokeAllOther = async () => {
    setErrorMessage(null);
    try {
      const others = sessions.filter((s) => !s.isCurrent);
      await Promise.all(
        others.map((s) => apiClient.delete(`/api/v1/auth/sessions/${encodeURIComponent(s.id)}`)),
      );
      setSessions((prev) => prev.filter((s) => s.isCurrent));
      setSuccessMessage('বর্তমান ডিভাইস ব্যতীত অন্য সকল সক্রিয় সেশন বাতিল করা হয়েছে।');
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError ? err.userMessage : 'সেশনগুলো বাতিল করতে সমস্যা হয়েছে।',
      );
    } finally {
      setShowRevokeAllConfirm(false);
    }
  };

  return (
    <div className="space-y-5 max-w-lg mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            সক্রিয় লগইন সেশন ও ডিভাইস
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            আপনার অ্যাকাউন্টে লগইন থাকা ডিভাইস পর্যালোচনা ও বাতিল করুন
          </p>
        </div>
        <Link
          href="/portal/profile"
          className="text-xs text-brand-primary font-bold hover:underline"
        >
          ← প্রোফাইল
        </Link>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl"
        >
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-medium">
          {successMessage}
        </div>
      )}

      {/* Sessions List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs divide-y divide-slate-100 overflow-hidden">
        {isLoading ? (
          <p className="p-6 text-center text-xs text-slate-400">সেশন লোড হচ্ছে...</p>
        ) : sessions.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">কোনো সক্রিয় সেশন পাওয়া যায়নি।</p>
        ) : (
          sessions.map((sess) => (
            <div key={sess.id} className="p-4 flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center space-x-2 rtl:space-x-reverse">
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {sess.userAgent || 'Unknown Device'}
                  </span>
                  {sess.isCurrent && (
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full shrink-0">
                      বর্তমান
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 font-mono">
                  আইপি: {sess.ipAddress || '-'} •{' '}
                  {sess.lastUsedAt || sess.createdAt
                    ? new Date(sess.lastUsedAt || sess.createdAt!).toLocaleString('bn-BD', {
                        timeZone: 'Asia/Dhaka',
                      })
                    : '-'}
                </p>
              </div>

              {!sess.isCurrent && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 flex-shrink-0"
                  onClick={() => setRevokingSessionId(sess.id)}
                >
                  বাতিল করুন
                </Button>
              )}
            </div>
          ))
        )}
      </div>

      {sessions.filter((s) => !s.isCurrent).length > 0 && (
        <Button
          type="button"
          variant="outline"
          className="w-full text-rose-600 hover:text-rose-700 min-h-[44px]"
          onClick={() => setShowRevokeAllConfirm(true)}
        >
          অন্য সকল ডিভাইস থেকে লগআউট করুন
        </Button>
      )}

      <ConfirmDialog
        isOpen={Boolean(revokingSessionId)}
        onCancel={() => setRevokingSessionId(null)}
        onConfirm={() => revokingSessionId && void handleRevokeSingle(revokingSessionId)}
        title="সেশন বাতিল নিশ্চিতকরণ"
        message="আপনি কি নিশ্চিতভাবে এই ডিভাইস থেকে লগআউট করতে চান? ব্যবহারকারীকে পুনরায় পাসওয়ার্ড দিয়ে প্রবেশ করতে হবে।"
        confirmLabel="হ্যাঁ, বাতিল করুন"
        cancelLabel="ফিরে যান"
        isDestructive={true}
      />

      <ConfirmDialog
        isOpen={showRevokeAllConfirm}
        onCancel={() => setShowRevokeAllConfirm(false)}
        onConfirm={() => void handleRevokeAllOther()}
        title="অন্য সকল ডিভাইস থেকে লগআউট"
        message="বর্তমান ডিভাইস ছাড়া অন্য সমস্ত মোবাইল ও কম্পিউটার সেশন অবিলম্বে নিষ্ক্রিয় করা হবে। আপনি কি নিশ্চিত?"
        confirmLabel="হ্যাঁ, সব বাতিল করুন"
        cancelLabel="ফিরে যান"
        isDestructive={true}
      />
    </div>
  );
}

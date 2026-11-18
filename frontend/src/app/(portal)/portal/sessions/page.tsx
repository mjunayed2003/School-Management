'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

interface PortalSession {
  id: string;
  ip: string;
  device: string;
  isCurrent: boolean;
  lastActive: string;
}

export default function PortalSessionsPage() {
  const [sessions, setSessions] = useState<PortalSession[]>([
    {
      id: 'sess-current',
      ip: '103.145.23.45',
      device: 'Chrome Mobile / Android (বর্তমান ডিভাইস)',
      isCurrent: true,
      lastActive: 'আজ দুপুর ৩:২০',
    },
    {
      id: 'sess-old-1',
      ip: '103.145.23.12',
      device: 'Safari / iOS iPhone',
      isCurrent: false,
      lastActive: 'গতকাল রাত ৮:১৫',
    },
  ]);

  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [showRevokeAllConfirm, setShowRevokeAllConfirm] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleRevokeSingle = (sessionId: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    setRevokingSessionId(null);
    setSuccessMessage('সেশনটি সফলভাবে বাতিল (Revoked) করা হয়েছে।');
  };

  const handleRevokeAllOther = () => {
    setSessions((prev) => prev.filter((s) => s.isCurrent));
    setShowRevokeAllConfirm(false);
    setSuccessMessage('বর্তমান ডিভাইস ব্যতীত অন্য সকল সক্রিয় সেশন বাতিল করা হয়েছে।');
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

      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-medium">
          {successMessage}
        </div>
      )}

      {/* Sessions List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs divide-y divide-slate-100 overflow-hidden">
        {sessions.map((sess) => (
          <div key={sess.id} className="p-4 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <span className="text-xs font-bold text-slate-900">{sess.device}</span>
                {sess.isCurrent && (
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                    বর্তমান
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 font-mono">
                আইপি: {sess.ip} • {sess.lastActive}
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
        ))}
      </div>

      {/* Bulk Revoke Button */}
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

      {/* Confirm Single Revoke */}
      <ConfirmDialog
        isOpen={Boolean(revokingSessionId)}
        onCancel={() => setRevokingSessionId(null)}
        onConfirm={() => revokingSessionId && handleRevokeSingle(revokingSessionId)}
        title="সেশন বাতিল নিশ্চিতকরণ"
        message="আপনি কি নিশ্চিতভাবে এই ডিভাইস থেকে লগআউট করতে চান? ব্যবহারকারীকে পুনরায় পাসওয়ার্ড দিয়ে প্রবেশ করতে হবে।"
        confirmLabel="হ্যাঁ, বাতিল করুন"
        cancelLabel="ফিরে যান"
        isDestructive={true}
      />

      {/* Confirm Revoke All */}
      <ConfirmDialog
        isOpen={showRevokeAllConfirm}
        onCancel={() => setShowRevokeAllConfirm(false)}
        onConfirm={handleRevokeAllOther}
        title="অন্য সকল ডিভাইস থেকে লগআউট"
        message="বর্তমান ডিভাইস ছাড়া অন্য সমস্ত মোবাইল ও কম্পিউটার সেশন অবিলম্বে নিষ্ক্রিয় করা হবে। আপনি কি নিশ্চিত?"
        confirmLabel="হ্যাঁ, সব বাতিল করুন"
        cancelLabel="ফিরে যান"
        isDestructive={true}
      />
    </div>
  );
}

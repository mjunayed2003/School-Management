'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { AlertTriangleIcon, CheckCircleIcon } from '@/components/ui/icons';
import {
  INPUT_CLASS,
  LABEL_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type OnboardingChecklistResponse,
  type OnboardingStepKey,
} from './types';

interface OnboardingFinalStepsProps {
  currentStep: number;
  dateLocale: string;
  bi: (en: string, bn: string) => string;
  isSaving: boolean;
  walletBalancePoisha: number | null;
  checklist: OnboardingChecklistResponse | null;
  completedSet: Set<OnboardingStepKey>;
  stepsSummary: Array<{ key: OnboardingStepKey; title: string }>;
  onSetStep: (stepNum: number) => void;
  onSaveStep: (
    step: OnboardingStepKey,
    data: Record<string, unknown>,
    nextStepNum: number,
  ) => Promise<void>;
  onError: (msg: string) => void;
  onNotify: (msg: string) => void;
  onReloadState: () => Promise<void>;
}

export function OnboardingFinalSteps({
  currentStep,
  dateLocale,
  bi,
  isSaving,
  walletBalancePoisha,
  checklist,
  completedSet,
  stepsSummary,
  onSetStep,
  onSaveStep,
  onError,
  onNotify,
  onReloadState,
}: OnboardingFinalStepsProps) {
  const [channel, setChannel] = useState<'SMS' | 'EMAIL'>('SMS');
  const [testMobile, setTestMobile] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [testSent, setTestSent] = useState(
    Boolean(checklist?.stepData?.TEST_NOTIFICATION?.testedAt),
  );
  const [goLiveNotes, setGoLiveNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const goLiveRequested =
    checklist?.status === 'PENDING_APPROVAL' ||
    checklist?.status === 'SUBMITTED_FOR_REVIEW' ||
    checklist?.status === 'APPROVED' ||
    Boolean(checklist?.submittedForReviewAt);

  const isRejected = checklist?.status === 'REJECTED';

  const handleSendTest = async () => {
    if (channel === 'SMS' && !testMobile.trim()) return;
    if (channel === 'EMAIL' && !testEmail.trim()) return;
    setBusy(true);
    try {
      await apiClient.post('/api/v1/onboarding/test-notification', {
        channel,
        ...(channel === 'SMS'
          ? { recipientPhone: testMobile.trim() }
          : { recipientEmail: testEmail.trim() }),
      });
      setTestSent(true);
      onNotify(
        bi(`Test ${channel} dispatched successfully.`, `টেস্ট ${channel} সফলভাবে প্রেরণ করা হয়েছে।`),
      );
      await onReloadState();
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : bi('Failed to send test notification.', 'টেস্ট নোটিফিকেশন পাঠাতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitGoLive = async () => {
    setBusy(true);
    try {
      await apiClient.post('/api/v1/onboarding/go-live/submit', {
        ...(goLiveNotes.trim() ? { notes: goLiveNotes.trim() } : {}),
      });
      onNotify(
        bi(
          'Go-Live review request has been submitted to the Platform Super Admin.',
          'গো-লাইভ রিভিউ অনুরোধ প্ল্যাটফর্ম সুপার অ্যাডমিনের নিকট দাখিল করা হয়েছে।',
        ),
      );
      await onReloadState();
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : bi('Failed to submit Go-Live request.', 'গো-লাইভ অনুরোধ দাখিল করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setBusy(false);
    }
  };

  if (currentStep === 6) {
    return (
      <div className="space-y-4 max-w-xl">
        <h3 className="text-base font-bold text-slate-900">
          {bi('6. SMS Wallet Recharge & Masking', '৬. এসএমএস ওয়ালেট রিচার্জ ও মাস্কিং')}
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          {bi(
            'Add SMS balance to send urgent notices, attendance alerts, and exam results to guardians and teachers.',
            'অভিভাবক ও শিক্ষকদের জরুরি নোটিশ, হাজিরা এবং পরীক্ষার ফলাফল প্রেরণের জন্য এসএমএস ব্যালেন্স যুক্ত করুন।',
          )}
        </p>
        <div className="p-4 bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <div className="flex justify-between">
            <span>{bi('Current Live Wallet Balance:', 'বর্তমান লাইভ ওয়ালেট ব্যালেন্স:')}</span>
            <span className="font-bold text-[#2E7D32] font-mono">
              {walletBalancePoisha !== null
                ? `৳ ${(walletBalancePoisha / 100).toLocaleString(dateLocale, {
                    minimumFractionDigits: 2,
                  })}`
                : '—'}
            </span>
          </div>
          <div className="pt-1">
            <Link
              href="/dashboard/notifications"
              className="text-xs font-semibold text-[#2E7D32] hover:underline"
            >
              {bi('Manage SMS Wallet & Top-up →', 'এসএমএস ওয়ালেট ও রিচার্জ পরিচালনা →')}
            </Link>
          </div>
        </div>
        <div className="pt-4 flex justify-between">
          <button type="button" onClick={() => onSetStep(5)} className={OUTLINE_BTN_CLASS}>
            ← {bi('Previous', 'পূর্ববর্তী')}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() =>
              void onSaveStep('SMS_WALLET', { walletBalancePoisha: walletBalancePoisha ?? 0 }, 7)
            }
            className={PRIMARY_BTN_CLASS}
          >
            {bi('Save & Next Step →', 'সংরক্ষণ ও পরবর্তী ধাপ →')}
          </button>
        </div>
      </div>
    );
  }

  if (currentStep === 7) {
    return (
      <div className="space-y-4 max-w-xl">
        <h3 className="text-base font-bold text-slate-900">
          {bi('7. Verify Test Notification Delivery', '৭. টেস্ট নোটিফিকেশন ডেলিভারি যাচাই')}
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          {bi(
            'Dispatch a test SMS or Email to verify that your institution notification channel is active:',
            'সিস্টেম নোটিফিকেশন চ্যানেল সক্রিয় রয়েছে কিনা তা নিশ্চিত করতে একটি পরীক্ষামূলক এসএমএস বা ইমেইল প্রেরণ করুন:',
          )}
        </p>

        <div className="flex gap-2">
          {(['SMS', 'EMAIL'] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannel(ch)}
              className={`px-3 py-1.5 text-xs font-semibold border rounded-none ${
                channel === ch
                  ? 'bg-[#EDF7EE] border-[#2E7D32] text-[#2E7D32]'
                  : 'bg-white border-slate-300 text-slate-700'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>

        {channel === 'SMS' ? (
          <div>
            <label htmlFor="testMobile" className={LABEL_CLASS}>
              {bi('Test Mobile Number (Bangladeshi 11-digit)', 'পরীক্ষামূলক মোবাইল নম্বর (১১ সংখ্যার)')}
            </label>
            <input
              id="testMobile"
              type="tel"
              value={testMobile}
              onChange={(e) => setTestMobile(e.target.value)}
              placeholder="017XXXXXXXX"
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>
        ) : (
          <div>
            <label htmlFor="testEmail" className={LABEL_CLASS}>
              {bi('Test Email Address', 'পরীক্ষামূলক ইমেইল ঠিকানা')}
            </label>
            <input
              id="testEmail"
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="admin@school.edu.bd"
              className={INPUT_CLASS}
            />
          </div>
        )}

        {testSent ? (
          <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs flex items-center gap-2">
            <CheckCircleIcon className="w-4 h-4 shrink-0" />
            <span>
              {bi(
                'Test notification request recorded successfully.',
                'টেস্ট নোটিফিকেশন অনুরোধ সফলভাবে সম্পন্ন হয়েছে।',
              )}
            </span>
          </div>
        ) : null}

        <div className="pt-4 flex justify-between">
          <button type="button" onClick={() => onSetStep(6)} className={OUTLINE_BTN_CLASS}>
            ← {bi('Previous', 'পূর্ববর্তী')}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={
                isSaving || busy || (channel === 'SMS' ? !testMobile.trim() : !testEmail.trim())
              }
              onClick={() => void handleSendTest()}
              className={OUTLINE_BTN_CLASS}
            >
              {bi(`Send Test ${channel}`, `টেস্ট ${channel} পাঠান`)}
            </button>
            <button type="button" onClick={() => onSetStep(8)} className={PRIMARY_BTN_CLASS}>
              {bi('Next Step →', 'পরবর্তী ধাপ →')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <h3 className="text-base font-bold text-slate-900">
        {bi('8. Go-Live Review & Activation Request', '৮. গো-লাইভ রিভিউ ও সক্রিয়করণ অনুরোধ')}
      </h3>

      {isRejected && checklist?.rejectionReason ? (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 text-xs space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangleIcon className="w-4 h-4 text-red-600" />
            <span>
              {bi(
                'Previous Go-Live Request Returned for Corrections:',
                'পূর্ববর্তী গো-লাইভ অনুরোধ সংশোধনের জন্য ফেরত পাঠানো হয়েছে:',
              )}
            </span>
          </div>
          <p>{checklist.rejectionReason}</p>
        </div>
      ) : null}

      <div className="p-4 bg-slate-50 border border-slate-200 space-y-2 text-xs">
        <span className="font-bold text-slate-800 block">
          {bi('Live Onboarding Checklist Status:', 'লাইভ অনবোর্ডিং চেকলিস্ট অবস্থা:')}
        </span>
        {stepsSummary.slice(0, 7).map((st) => {
          const done = completedSet.has(st.key);
          return (
            <p key={st.key} className={done ? 'text-[#2E7D32] font-medium' : 'text-slate-500'}>
              {done ? '✓' : '○'} {st.title}
            </p>
          );
        })}
      </div>

      {goLiveRequested ? (
        <div className="p-4 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <CheckCircleIcon className="w-4 h-4" />
            <span>
              {checklist?.status === 'APPROVED'
                ? bi('Institution Approved & Active!', 'প্রতিষ্ঠান অনুমোদিত ও লাইভ হয়েছে!')
                : bi('Go-Live review submitted!', 'গো-লাইভ রিভিউ অনুরোধ জমা দেওয়া হয়েছে!')}
            </span>
          </div>
          <p className="text-slate-700">
            {checklist?.status === 'APPROVED'
              ? bi(
                  'Your institution has been approved and is live on Smart Campus.',
                  'আপনার প্রতিষ্ঠান সফলভাবে অনুমোদিত ও লাইভ রয়েছে।',
                )
              : bi(
                  'Your request has been submitted to the Platform Super Admin. Once approved, your institution will go live.',
                  'আপনার অনুরোধটি প্ল্যাটফর্ম সুপার অ্যাডমিনের নিকট দাখিল করা হয়েছে। অনুমোদন সম্পন্ন হলে আপনার প্রতিষ্ঠান লাইভ হবে।',
                )}
          </p>
        </div>
      ) : (
        <>
          <div>
            <label htmlFor="goLiveNotes" className={LABEL_CLASS}>
              {bi('Notes for Platform Admin (Optional)', 'প্ল্যাটফর্ম অ্যাডমিনের জন্য নোট (ঐচ্ছিক)')}
            </label>
            <input
              id="goLiveNotes"
              type="text"
              value={goLiveNotes}
              onChange={(e) => setGoLiveNotes(e.target.value)}
              placeholder={bi('Any remarks before going live...', 'লাইভ হওয়ার আগে কোনো মন্তব্য...')}
              className={INPUT_CLASS}
            />
          </div>
          <div className="pt-4 flex justify-between">
            <button type="button" onClick={() => onSetStep(7)} className={OUTLINE_BTN_CLASS}>
              ← {bi('Previous', 'পূর্ববর্তী')}
            </button>
            <button
              type="button"
              disabled={isSaving || busy}
              onClick={() => void handleSubmitGoLive()}
              className={PRIMARY_BTN_CLASS}
            >
              {isSaving || busy
                ? bi('Submitting...', 'দাখিল হচ্ছে...')
                : bi('Submit Go-Live Request', 'গো-লাইভ অনুরোধ দাখিল করুন')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface OutpassRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentRoll: number;
  reason: string;
  destination: string;
  outTime: string;
  expectedReturnTime: string;
  actualReturnTime?: string;
  isGuardianConfirmed: boolean;
  guardianConfirmedAt?: string;
  status:
    | 'PENDING_GUARDIAN'
    | 'GUARDIAN_CONFIRMED'
    | 'APPROVED'
    | 'CHECKED_OUT'
    | 'RETURNED'
    | 'REJECTED';
  approvedByStaffName?: string;
  gateCheckedOutAt?: string;
  gateCheckedInAt?: string;
}

export interface OutpassApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  outpass: OutpassRecord;
  onApprove: (outpassId: string, notes?: string) => Promise<void> | void;
  onReject: (outpassId: string, reason: string) => Promise<void> | void;
  onGateCheck?: (outpassId: string, type: 'OUT' | 'IN') => Promise<void> | void;
}

export function OutpassApprovalModal({
  isOpen,
  onClose,
  outpass,
  onApprove,
  onReject,
  onGateCheck,
}: OutpassApprovalModalProps) {
  const { bi } = useDashboardI18n();
  const [staffNotes, setStaffNotes] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canApprove = outpass.isGuardianConfirmed;

  const handleApprove = async () => {
    if (!canApprove) return;
    setErrorMessage(null);
    setIsProcessing(true);
    try {
      await onApprove(outpass.id, staffNotes);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to approve outpass.', 'আউটপাস অনুমোদন ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!staffNotes.trim()) {
      setErrorMessage(bi('Please enter a reason for rejection.', 'প্রত্যাখ্যানের কারণ লিখুন।'));
      return;
    }
    setErrorMessage(null);
    setIsProcessing(true);
    try {
      await onReject(outpass.id, staffNotes);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to reject outpass.', 'আউটপাস প্রত্যাখ্যান ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGateAction = async (type: 'OUT' | 'IN') => {
    if (!onGateCheck) return;
    setIsProcessing(true);
    try {
      await onGateCheck(outpass.id, type);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to record gate entry.', 'গেইট এন্ট্রি রেকর্ড ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={bi(
        'Hostel Outpass Approval & Gate Pass',
        'হোস্টেল আউটপাস অনুমোদন ও গেইট পাস (Hostel Outpass Approval)',
      )}
      description={bi(
        `Exit permission for ${outpass.studentName} (Roll ${outpass.studentRoll})`,
        `${outpass.studentName} (রোল ${outpass.studentRoll}) এর বাইরে যাওয়ার অনুমতি`,
      )}
      size="lg"
    >
      <div className="space-y-4">
        {errorMessage && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-lg text-xs font-semibold">
            {errorMessage}
          </div>
        )}

        {/* Guardian Confirmation Status Banner (Security Rule: Guardian must confirm first!) */}
        <div
          data-testid="guardian-confirmation-banner"
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
            outpass.isGuardianConfirmed
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{outpass.isGuardianConfirmed ? '✅' : '⏳'}</span>
            <div>
              <p className="text-xs font-bold">
                {outpass.isGuardianConfirmed
                  ? bi(
                      'Guardian Confirmed',
                      'অভিভাবক কর্তৃক সমর্থিত ও নিশ্চিতকৃত (Guardian Confirmed)',
                    )
                  : bi(
                      'Awaiting Guardian Confirmation',
                      'অভিভাবকের সম্মতি এখনও অপেক্ষমাণ (Awaiting Guardian Confirmation)',
                    )}
              </p>
              <p className="text-[11px] opacity-90">
                {outpass.isGuardianConfirmed
                  ? bi(
                      `Confirmed at: ${outpass.guardianConfirmedAt || 'Today'}`,
                      `নিশ্চিতকরণের সময়: ${outpass.guardianConfirmedAt || 'আজ'}`,
                    )
                  : bi(
                      'Security Policy: Hostel super cannot approve an outpass without guardian confirmation.',
                      'নিরাপত্তা নীতি: অভিভাবকের সম্মতি ব্যতিরেকে হোস্টেল সুপার আউটপাস অনুমোদন করতে পারবেন না।',
                    )}
              </p>
            </div>
          </div>

          <span
            className={`text-xs font-extrabold px-2.5 py-1 rounded-full ${
              outpass.isGuardianConfirmed ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
            }`}
          >
            {outpass.isGuardianConfirmed ? 'CONFIRMED' : 'WAITING'}
          </span>
        </div>

        {/* Details Grid */}
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-slate-500 font-medium">
              {bi('Reason for Leaving:', 'বাইরে যাওয়ার কারণ:')}
            </span>
            <p className="font-bold text-slate-800 mt-0.5">{outpass.reason}</p>
          </div>
          <div>
            <span className="text-slate-500 font-medium">
              {bi('Destination:', 'গন্তব্যস্থল:')}
            </span>
            <p className="font-bold text-slate-800 mt-0.5">{outpass.destination}</p>
          </div>
          <div>
            <span className="text-slate-500 font-medium">
              {bi('Scheduled Departure:', 'প্রস্থান সময় (নির্ধারিত):')}
            </span>
            <p className="font-bold text-slate-800 mt-0.5">{outpass.outTime}</p>
          </div>
          <div>
            <span className="text-slate-500 font-medium">
              {bi('Expected Return:', 'প্রত্যাশিত ফেরার সময়:')}
            </span>
            <p className="font-bold text-slate-800 mt-0.5">{outpass.expectedReturnTime}</p>
          </div>
        </div>

        {/* Gate Actions if already approved */}
        {outpass.status === 'APPROVED' && onGateCheck && (
          <div className="bg-blue-50 border border-blue-200 p-3 rounded-xl flex items-center justify-between">
            <span className="text-xs text-blue-900 font-bold">
              {bi('Gate Check Option (Security Guard):', 'গেইট চেকিং অপশন (নিরাপত্তা প্রহরী):')}
            </span>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => handleGateAction('OUT')}
              isLoading={isProcessing}
            >
              {bi('🚪 Record Gate Check-Out', '🚪 গেইট প্রস্থান রেকর্ড করুন (Check-Out)')}
            </Button>
          </div>
        )}

        {outpass.status === 'CHECKED_OUT' && onGateCheck && (
          <div className="bg-indigo-50 border border-indigo-200 p-3 rounded-xl flex items-center justify-between">
            <span className="text-xs text-indigo-900 font-bold">
              {bi('Student returned to campus:', 'শিক্ষার্থী ক্যাম্পাসে ফিরেছে:')}
            </span>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={() => handleGateAction('IN')}
              isLoading={isProcessing}
            >
              {bi('🏠 Record Gate Check-In', '🏠 গেইট প্রত্যাবর্তন রেকর্ড করুন (Check-In)')}
            </Button>
          </div>
        )}

        {/* Staff remarks / reject reason */}
        <div>
          <Textarea
            label={bi(
              'Remarks by Super or Authorized Officer',
              'সুপার বা দায়িত্বপ্রাপ্ত কর্মকর্তার মন্তব্য',
            )}
            value={staffNotes}
            onChange={(e) => setStaffNotes(e.target.value)}
            rows={2}
            placeholder={bi(
              'Enter necessary instructions or reason if rejected...',
              'প্রয়োজনীয় নির্দেশনা বা প্রত্যাখ্যাত হলে তার কারণ লিখুন...',
            )}
          />
        </div>

        {/* Modal Buttons */}
        <div className="flex justify-between items-center pt-2 border-t border-slate-200">
          <Button type="button" variant="danger" onClick={handleReject} disabled={isProcessing}>
            {bi('Reject', 'প্রত্যাখ্যান করুন (Reject)')}
          </Button>

          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isProcessing}>
              {bi('Close', 'বন্ধ করুন')}
            </Button>
            <Button
              type="button"
              variant="primary"
              data-testid="approve-outpass-btn"
              onClick={handleApprove}
              disabled={!canApprove || isProcessing}
              isLoading={isProcessing}
              title={
                !canApprove
                  ? bi(
                      'Outpass cannot be approved without guardian confirmation',
                      'অভিভাবকের সম্মতি ছাড়া আউটপাস অনুমোদন করা যাবে না',
                    )
                  : bi('Approve Outpass', 'আউটপাস অনুমোদন করুন')
              }
            >
              {canApprove
                ? bi('✓ Approve Outpass', '✓ আউটপাস অনুমোদন করুন (Approve)')
                : bi(
                    '🔒 Prohibited Without Guardian Consent',
                    '🔒 অভিভাবক সম্মতি ছাড়া নিষিদ্ধ',
                  )}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

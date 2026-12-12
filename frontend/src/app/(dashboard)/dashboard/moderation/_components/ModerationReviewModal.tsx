'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheckIcon, XIcon } from '@/components/ui/icons';
import {
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type BiHelper,
  type ModerationBackendAction,
  type ModerationReportRecord,
} from './types';

interface Props {
  report: ModerationReportRecord | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (payload: {
    reportId: string;
    action: ModerationBackendAction;
    notes: string;
  }) => Promise<void>;
  bi: BiHelper;
}

export function ModerationReviewModal({ report, submitting, onClose, onConfirm, bi }: Props) {
  const [action, setAction] = useState<ModerationBackendAction>('MESSAGE_DELETED');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (report) {
      setAction('MESSAGE_DELETED');
      setNotes('');
    }
  }, [report]);

  if (!report) return null;

  const messageText = report.message?.content ?? report.messagePreview ?? '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirm({
      reportId: report.id,
      action,
      notes,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={bi('Moderation Action Decision', 'মডারেশন সিদ্ধান্ত')}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-white border border-slate-200 rounded-none shadow-lg overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
            <h2 className="text-base font-bold text-slate-900">
              {bi('Take Moderation Action', 'মডারেশন ব্যবস্থা গ্রহণ')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bi('Close modal', 'বন্ধ করুন')}
            className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3 bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
            <div className="font-semibold text-slate-900">
              {bi('Reason:', 'কারণ:')} {report.reason}
            </div>
            <p className="whitespace-pre-wrap break-words">&ldquo;{messageText}&rdquo;</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Enforcement Action', 'কার্যকরী ব্যবস্থা')}
            </label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value as ModerationBackendAction)}
              className={INPUT_CLASS}
            >
              <option value="MESSAGE_DELETED">
                {bi('Delete Flagged Message', 'চিহ্নিত বার্তাটি মুছে ফেলুন')}
              </option>
              <option value="USER_WARNED">
                {bi('Warn Sender & Hide Message', 'প্রেরককে সতর্ক করুন ও বার্তা লুকান')}
              </option>
              <option value="USER_BLOCKED">
                {bi('Block User & Lock Conversation', 'ব্যবহারকারীকে ব্লক ও কথোপকথন বন্ধ করুন')}
              </option>
              <option value="NONE">
                {bi('Mark Violation Without Deletion', 'মুছে না ফেলে লঙ্ঘন নথিভুক্ত করুন')}
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Audit Review Notes', 'পর্যালোচনা নোট (অডিট লগের জন্য)')}
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              placeholder={bi(
                'Describe the decision rationale for the institutional audit log...',
                'প্রতিষ্ঠানের অডিট লগের জন্য সিদ্ধান্তের কারণ লিখুন...',
              )}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className={OUTLINE_BTN_CLASS}
          >
            {bi('Cancel', 'বাতিল')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={action === 'USER_BLOCKED' ? DANGER_BTN_CLASS : PRIMARY_BTN_CLASS}
          >
            {submitting ? bi('Submitting...', 'সম্পন্ন হচ্ছে...') : bi('Confirm Action', 'নিশ্চিত করুন')}
          </button>
        </div>
      </form>
    </div>
  );
}

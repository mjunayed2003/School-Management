'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { LockIcon, XIcon } from '@/components/ui/icons';
import {
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDate,
  getSeverityBadgeClass,
  type BiHelper,
  type DisciplineIncidentDetail,
} from './types';

interface Props {
  incident: DisciplineIncidentDetail;
  submitting: boolean;
  onClose: () => void;
  onUpdate: (
    id: string,
    payload: {
      actionTaken?: string;
      followUp?: string;
      internalNotes?: string;
      notifyGuardian: boolean;
    },
  ) => Promise<void>;
  onDelete: (id: string, incidentNumber: string) => Promise<void>;
  bi: BiHelper;
}

export function DisciplineDetailModal({
  incident,
  submitting,
  onClose,
  onUpdate,
  onDelete,
  bi,
}: Props) {
  const [actionTaken, setActionTaken] = useState(incident.actionTaken ?? '');
  const [followUp, setFollowUp] = useState(incident.followUp ?? '');
  const [internalNotes, setInternalNotes] = useState(incident.internalNotes ?? '');
  const [notifyGuardian, setNotifyGuardian] = useState(incident.notifyGuardian);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdate(incident.id, {
      ...(actionTaken.trim().length >= 3 ? { actionTaken: actionTaken.trim() } : {}),
      followUp: followUp.trim(),
      internalNotes: internalNotes.trim(),
      notifyGuardian,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={bi(
        `Incident Details: ${incident.incidentNumber}`,
        `ঘটনার বিস্তারিত: ${incident.incidentNumber}`,
      )}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-none p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {bi(
                `Incident Details: ${incident.incidentNumber}`,
                `ঘটনার বিস্তারিত: ${incident.incidentNumber}`,
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi('Access logged to welfare audit ledger', 'ওয়েলফেয়ার অডিট লগে সংরক্ষিত হয়েছে')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200">
          <div>
            <p className="font-bold text-sm text-slate-900">{incident.studentName}</p>
            <p className="text-xs text-slate-500">
              {bi('Date:', 'তারিখ:')} {formatDhakaDate(incident.incidentDate)} ·{' '}
              {bi('Reported by:', 'রিপোর্টকারী:')} {incident.reportedByName || '—'}
            </p>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-none border text-[11px] font-bold ${getSeverityBadgeClass(incident.severity)}`}
          >
            {incident.severity}
          </span>
        </div>

        <div>
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center gap-1.5">
            <LockIcon className="w-3.5 h-3.5 text-[#2E7D32]" />
            {bi(
              'Incident Description (AES-256-GCM Decrypted)',
              'ঘটনার বিবরণ (AES-256-GCM ডিক্রিপ্টেড)',
            )}
          </h4>
          <p className="text-sm text-slate-800 bg-slate-50 p-3 border border-slate-200 leading-relaxed whitespace-pre-wrap">
            {incident.description}
          </p>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <Can permission="discipline.write">
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div>
                <label
                  htmlFor="edit-action-taken"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {bi('Action Taken', 'গৃহীত পদক্ষেপ')}
                </label>
                <textarea
                  id="edit-action-taken"
                  rows={2}
                  value={actionTaken}
                  onChange={(e) => setActionTaken(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="edit-follow-up"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {bi('Follow-up Plan', 'ফলো-আপ নোট')}
                </label>
                <textarea
                  id="edit-follow-up"
                  rows={2}
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200">
                <label
                  htmlFor="edit-internal-notes"
                  className="block text-xs font-semibold text-amber-950 mb-1"
                >
                  {bi(
                    'Internal Staff Notes (Encrypted, never visible to students/guardians)',
                    'অভ্যন্তরীণ স্টাফ নোট (শিক্ষার্থী ও অভিভাবক থেকে সম্পূর্ণ গোপনীয়)',
                  )}
                </label>
                <textarea
                  id="edit-internal-notes"
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyGuardian}
                  onChange={(e) => setNotifyGuardian(e.target.checked)}
                  className="w-4 h-4 accent-[#2E7D32]"
                />
                <span>
                  {bi('Visible in Guardian Notice tab', 'অভিভাবক নোটিশ ট্যাবে প্রদর্শিত হবে')}
                </span>
              </label>
            </div>
          </Can>

          <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-slate-200">
            <Can permission="discipline.write">
              {!confirmArchive ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmArchive(true)}
                  className={`${OUTLINE_BTN_CLASS} text-rose-700 border-rose-200 hover:bg-rose-50`}
                >
                  {bi('Archive Incident', 'আর্কাইভ করুন')}
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void onDelete(incident.id, incident.incidentNumber)}
                    className={DANGER_BTN_CLASS}
                  >
                    {bi('Confirm Archive', 'আর্কাইভ নিশ্চিত করুন')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmArchive(false)}
                    className={OUTLINE_BTN_CLASS}
                  >
                    {bi('Cancel', 'বাতিল')}
                  </button>
                </div>
              )}
            </Can>

            <div className="flex gap-2 ml-auto">
              <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
                {bi('Close', 'বন্ধ করুন')}
              </button>
              <Can permission="discipline.write">
                <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                  {submitting
                    ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Save Updates', 'আপডেট সংরক্ষণ করুন')}
                </button>
              </Can>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

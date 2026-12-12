'use client';

import React, { useEffect, useState } from 'react';
import { LockIcon, ShieldCheckIcon, XIcon } from '@/components/ui/icons';
import {
  ASSIGNED_ROLE_OPTIONS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDateTime,
  getComplaintNotes,
  type BiHelper,
  type ComplaintAssignedRole,
  type ComplaintStatus,
  type StaffComplaintItem,
} from './types';

interface Props {
  complaint: StaffComplaintItem | null;
  submitting: boolean;
  onClose: () => void;
  onAddNote: (complaintId: string, note: string) => Promise<void>;
  onUpdateStatus: (payload: {
    complaintId: string;
    status: ComplaintStatus;
    assignedRole: string;
    resolutionSummary: string;
  }) => Promise<void>;
  bi: BiHelper;
}

export function ComplaintInvestigateModal({
  complaint,
  submitting,
  onClose,
  onAddNote,
  onUpdateStatus,
  bi,
}: Props) {
  const [noteInput, setNoteInput] = useState('');
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>('IN_PROGRESS');
  const [assignedRole, setAssignedRole] = useState<string>('PRINCIPAL');
  const [resolutionSummary, setResolutionSummary] = useState('');

  useEffect(() => {
    if (!complaint) return;
    setNextStatus(complaint.status);
    setAssignedRole(complaint.assignedRole || 'PRINCIPAL');
    setResolutionSummary(complaint.resolutionSummary ?? '');
    setNoteInput('');
  }, [complaint]);

  if (!complaint) return null;

  const notes = getComplaintNotes(complaint);

  const handleNoteSubmit = async () => {
    if (!noteInput.trim()) return;
    await onAddNote(complaint.id, noteInput.trim());
    setNoteInput('');
  };

  const handleStatusFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateStatus({
      complaintId: complaint.id,
      status: nextStatus,
      assignedRole,
      resolutionSummary,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${bi('Investigate:', 'তদন্ত:')} ${complaint.trackingCode}`}
    >
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-none shadow-lg overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
            <h2 className="text-base font-bold text-slate-900">
              {bi('Investigate:', 'তদন্ত:')} {complaint.trackingCode}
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

        <div className="p-5 space-y-5 overflow-y-auto">
          <div className="p-3.5 bg-slate-50 border border-slate-200 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-700">
              <span>{complaint.category}</span>
              <span>·</span>
              <span>{complaint.priority}</span>
              {complaint.dueDate && (
                <>
                  <span>·</span>
                  <span>
                    {bi('SLA:', 'এসএলএ:')} {formatDhakaDateTime(complaint.dueDate)}
                  </span>
                </>
              )}
            </div>
            <p className="text-sm font-bold text-slate-900">{complaint.title}</p>
            <p className="text-slate-600 whitespace-pre-wrap">{complaint.description}</p>
          </div>

          {/* Internal Investigation Notes */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold text-amber-900 uppercase inline-flex items-center gap-1.5">
              <LockIcon className="w-3.5 h-3.5" />
              {bi('Internal Staff Notes (Hidden from Submitter)', 'অভ্যন্তরীণ তদন্ত নোট')}
            </h4>

            {notes.length === 0 ? (
              <p className="text-xs text-slate-400">
                {bi('No internal notes added yet.', 'এখনো কোনো অভ্যন্তরীণ নোট যোগ করা হয়নি।')}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="p-2.5 bg-amber-50 border border-amber-200 text-xs rounded-none"
                  >
                    <p className="text-amber-950 whitespace-pre-wrap">{n.note}</p>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      {n.author?.fullName || n.authorName || bi('Staff', 'কর্মকর্তা')} ·{' '}
                      {formatDhakaDateTime(n.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Add Internal Note', 'নতুন অভ্যন্তরীণ নোট')}
                </label>
                <input
                  type="text"
                  placeholder={bi('Investigation update...', 'তদন্তের অগ্রগতি লিখুন...')}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <button
                type="button"
                disabled={submitting || !noteInput.trim()}
                onClick={() => void handleNoteSubmit()}
                className={OUTLINE_BTN_CLASS}
              >
                {bi('Add', 'যোগ')}
              </button>
            </div>
          </div>

          {/* Update Status & Routing Form */}
          <form
            onSubmit={(e) => void handleStatusFormSubmit(e)}
            className="space-y-3 pt-4 border-t border-slate-200"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Update Status *', 'অবস্থা আপডেট করুন *')}
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                  className={INPUT_CLASS}
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Assigned Role', 'দায়িত্বপ্রাপ্ত পদবি')}
                </label>
                <select
                  value={assignedRole}
                  onChange={(e) => setAssignedRole(e.target.value as ComplaintAssignedRole)}
                  className={INPUT_CLASS}
                >
                  {ASSIGNED_ROLE_OPTIONS.map((roleOpt) => (
                    <option key={roleOpt} value={roleOpt}>
                      {roleOpt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Resolution Summary (Visible to Submitter)', 'নিষ্পত্তির সারাংশ')}
              </label>
              <textarea
                rows={3}
                value={resolutionSummary}
                onChange={(e) => setResolutionSummary(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className={OUTLINE_BTN_CLASS}
              >
                {bi('Close', 'বন্ধ করুন')}
              </button>
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting
                  ? bi('Updating...', 'আপডেট হচ্ছে...')
                  : bi('Update Status', 'অবস্থা সংরক্ষণ করুন')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

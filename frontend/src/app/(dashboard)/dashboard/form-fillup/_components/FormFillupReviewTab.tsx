'use client';

import React, { useMemo, useState } from 'react';
import { Can } from '@/components/auth/can';
import { CheckIcon, XIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  SECTION_HEADER_CLASS,
  formatBdtFromPoisha,
  formatDateDhaka,
  getFormStatusBadge,
  type ExamFormFillup,
  type FormFillupWindow,
} from './types';

interface FormFillupReviewTabProps {
  bi: (en: string, bn: string) => string;
  loading: boolean;
  forms: ExamFormFillup[];
  windows: FormFillupWindow[];
  submittingId: string | null;
  onReviewForm: (
    formId: string,
    decision: 'APPROVE' | 'REJECT',
    rejectionReason?: string,
  ) => Promise<void>;
  onRecordPayment: (formId: string, paymentReference: string) => Promise<void>;
}

export function FormFillupReviewTab({
  bi,
  loading,
  forms,
  windows,
  submittingId,
  onReviewForm,
  onRecordPayment,
}: FormFillupReviewTabProps) {
  const [windowFilter, setWindowFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [rejectTarget, setRejectTarget] = useState<ExamFormFillup | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [payTarget, setPayTarget] = useState<ExamFormFillup | null>(null);
  const [paymentReference, setPaymentReference] = useState<string>('');

  const filteredForms = useMemo(() => {
    return forms.filter((f) => {
      if (windowFilter !== 'ALL' && f.windowId !== windowFilter) return false;
      if (statusFilter !== 'ALL' && f.status !== statusFilter) return false;
      return true;
    });
  }, [forms, statusFilter, windowFilter]);

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || !rejectReason.trim()) return;
    await onReviewForm(rejectTarget.id, 'REJECT', rejectReason.trim());
    setRejectTarget(null);
    setRejectReason('');
  };

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || !paymentReference.trim()) return;
    await onRecordPayment(payTarget.id, paymentReference.trim());
    setPayTarget(null);
    setPaymentReference('');
  };

  return (
    <div className={CARD_CLASS}>
      <div className={SECTION_HEADER_CLASS}>
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Form Fill-Up Review Queue', 'ফর্ম ফিলাপ যাচাই ও অনুমোদন তালিকা')}
          </h2>
          <p className="text-xs text-slate-500">
            {bi(
              'Review student eligibility, approve/reject submissions, and record fee clearance.',
              'শিক্ষার্থীর যোগ্যতা যাচাই, অনুমোদন/বাতিল এবং ফি পরিশোধ রেকর্ড করুন।',
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={bi('Filter by window', 'উইন্ডো ফিল্টার')}
            value={windowFilter}
            onChange={(e) => setWindowFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="ALL">{bi('All Windows', 'সকল উইন্ডো')}</option>
            {windows.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title} ({w.examType})
              </option>
            ))}
          </select>
          <select
            aria-label={bi('Filter by status', 'অবস্থা ফিল্টার')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="ALL">{bi('All Statuses', 'সকল অবস্থা')}</option>
            <option value="SUBMITTED">{bi('Submitted', 'জমাকৃত')}</option>
            <option value="APPROVED">{bi('Approved', 'অনুমোদিত')}</option>
            <option value="PAID">{bi('Paid', 'পরিশোধিত')}</option>
            <option value="ADMIT_ISSUED">{bi('Admit Issued', 'প্রবেশপত্র ইস্যু')}</option>
            <option value="REJECTED">{bi('Rejected', 'বাতিল')}</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">
          {bi('Loading submissions...', 'আবেদন তালিকা লোড হচ্ছে...')}
        </div>
      ) : filteredForms.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          {bi(
            'No form fill-up submissions match your filters.',
            'নির্বাচিত ফিল্টারে কোনো ফর্ম ফিলাপ আবেদন পাওয়া যায়নি।',
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">
                  {bi('Student & Exam Window', 'শিক্ষার্থী ও পরীক্ষার উইন্ডো')}
                </th>
                <th className="px-4 py-3 text-left font-semibold">
                  {bi('Stream / Group', 'বিভাগ / গুচ্ছ')}
                </th>
                <th className="px-4 py-3 text-left font-semibold">
                  {bi('Attendance & Dues', 'উপস্থিতি ও বকেয়া')}
                </th>
                <th className="px-4 py-3 text-left font-semibold">
                  {bi('Fee & Payment', 'ফি ও পরিশোধ')}
                </th>
                <th className="px-4 py-3 text-left font-semibold">{bi('Status', 'অবস্থা')}</th>
                <th className="px-4 py-3 text-right font-semibold">{bi('Actions', 'কার্যক্রম')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredForms.map((f) => {
                const badge = getFormStatusBadge(f.status);
                const canReview =
                  f.status === 'SUBMITTED' || f.status === 'REJECTED' || f.status === 'DRAFT';
                const canRecordPayment = f.paymentStatus !== 'PAID' && f.status !== 'REJECTED';
                const isBusy = submittingId === f.id;

                return (
                  <tr key={f.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="font-mono text-[11px] font-semibold text-slate-900">
                        {f.studentId}
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        {f.window ? `${f.window.title} (${f.window.examType})` : f.windowId}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {bi('Submitted:', 'দাখিল:')} {formatDateDhaka(f.submittedAt || f.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {f.combination?.nameEn || f.combination?.code || '—'}
                      </div>
                      {f.combination?.nameBn ? (
                        <div className="text-[11px] text-slate-500">{f.combination.nameBn}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {f.attendancePercentage !== null && f.attendancePercentage !== undefined
                          ? `${Number(f.attendancePercentage).toFixed(1)}%`
                          : '—'}
                      </div>
                      <div
                        className={`text-[11px] font-medium ${f.duesCleared ? 'text-[#2E7D32]' : 'text-red-600'}`}
                      >
                        {f.duesCleared
                          ? bi('Dues Cleared', 'বকেয়া পরিশোধিত')
                          : bi('Dues Pending', 'বকেয়া রয়েছে')}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {formatBdtFromPoisha(f.feeAmountPoisha)}
                      </div>
                      {f.lateFeeApplied ? (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          {bi('Late Fee', 'বিলম্ব ফি')}
                        </span>
                      ) : null}
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {f.paymentStatus}
                        {f.paymentReference ? ` • ${f.paymentReference}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold border ${badge.className}`}
                      >
                        {bi(badge.labelEn, badge.labelBn)}
                      </span>
                      {f.rejectionReason ? (
                        <p className="mt-1 text-[11px] text-red-600 max-w-xs">
                          {f.rejectionReason}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Can permission="formfillup.review">
                          {canReview ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void onReviewForm(f.id, 'APPROVE')}
                                className={PRIMARY_BTN_CLASS}
                              >
                                <CheckIcon className="w-3.5 h-3.5" />
                                {bi('Approve', 'অনুমোদন')}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectTarget(f);
                                  setRejectReason('');
                                }}
                                className={DANGER_BTN_CLASS}
                              >
                                <XIcon className="w-3.5 h-3.5" />
                                {bi('Reject', 'বাতিল')}
                              </button>
                            </>
                          ) : null}
                          {canRecordPayment ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setPayTarget(f);
                                setPaymentReference('');
                              }}
                              className={OUTLINE_BTN_CLASS}
                            >
                              {bi('Record Payment', 'ফি পরিশোধ')}
                            </button>
                          ) : null}
                        </Can>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {rejectTarget ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-none shadow-lg">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Reject Form Fill-Up', 'ফর্ম আবেদন বাতিল করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmReject} className="p-4 space-y-3">
              <p className="text-xs text-slate-600">
                {bi('Student ID:', 'শিক্ষার্থী আইডি:')}{' '}
                <span className="font-mono font-semibold">{rejectTarget.studentId}</span>
              </p>
              <div>
                <label className={LABEL_CLASS} htmlFor="reject-reason-input">
                  {bi('Rejection Reason (Required)', 'বাতিলের কারণ (বাধ্যতামূলক)')}
                </label>
                <textarea
                  id="reject-reason-input"
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder={bi(
                    'e.g., Missing guardian signature or pending practical clearance...',
                    'যেমন: অসম্পূর্ণ বিষয় নির্বাচন বা উপস্থিতি ঘাটতি...',
                  )}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className={OUTLINE_BTN_CLASS}
                >
                  {bi('Cancel', 'বন্ধ করুন')}
                </button>
                <button
                  type="submit"
                  disabled={!rejectReason.trim() || submittingId === rejectTarget.id}
                  className={DANGER_BTN_CLASS}
                >
                  {bi('Confirm Reject', 'বাতিল নিশ্চিত করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {payTarget ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-none shadow-lg">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Record Exam Fee Payment', 'পরীক্ষার ফি পরিশোধ রেকর্ড করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmPay} className="p-4 space-y-3">
              <div className="text-xs text-slate-600 space-y-1">
                <div>
                  {bi('Student ID:', 'শিক্ষার্থী আইডি:')}{' '}
                  <span className="font-mono font-semibold">{payTarget.studentId}</span>
                </div>
                <div>
                  {bi('Fee Amount:', 'নির্ধারিত ফি:')}{' '}
                  <span className="font-bold text-slate-900">
                    {formatBdtFromPoisha(payTarget.feeAmountPoisha)}
                  </span>
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="payment-ref-input">
                  {bi('Receipt / Transaction Reference', 'রসিদ / ট্রানজেকশন নম্বর')}
                </label>
                <input
                  id="payment-ref-input"
                  type="text"
                  required
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder={bi('e.g., RCPT-2026-00412', 'যেমন: RCPT-2026-00412')}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className={OUTLINE_BTN_CLASS}
                >
                  {bi('Cancel', 'বন্ধ করুন')}
                </button>
                <button
                  type="submit"
                  disabled={!paymentReference.trim() || submittingId === payTarget.id}
                  className={PRIMARY_BTN_CLASS}
                >
                  {bi('Confirm Payment', 'পরিশোধ নিশ্চিত করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

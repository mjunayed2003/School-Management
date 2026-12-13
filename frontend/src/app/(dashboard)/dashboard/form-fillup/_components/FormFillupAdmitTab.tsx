'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { CheckCircleIcon, FileTextIcon, XIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  SECTION_HEADER_CLASS,
  formatBdtFromPoisha,
  getFormStatusBadge,
  type ExamFormFillup,
} from './types';

interface FormFillupAdmitTabProps {
  bi: (en: string, bn: string) => string;
  loading: boolean;
  forms: ExamFormFillup[];
  submittingId: string | null;
  onIssueAdmitCard: (
    formFillupId: string,
    centerName?: string,
    centerCode?: string,
  ) => Promise<void>;
  onReissueAdmitCard: (admitCardId: string, reason: string) => Promise<void>;
}

export function FormFillupAdmitTab({
  bi,
  loading,
  forms,
  submittingId,
  onIssueAdmitCard,
  onReissueAdmitCard,
}: FormFillupAdmitTabProps) {
  const [issueTarget, setIssueTarget] = useState<ExamFormFillup | null>(null);
  const [centerName, setCenterName] = useState('');
  const [centerCode, setCenterCode] = useState('');

  const [reissueTarget, setReissueTarget] = useState<{
    form: ExamFormFillup;
    admitCardId: string;
    admitCardNumber: string;
  } | null>(null);
  const [reissueReason, setReissueReason] = useState('');

  const eligibleOrIssuedForms = forms.filter(
    (f) => f.status === 'PAID' || f.status === 'ADMIT_ISSUED' || Boolean(f.admitCard?.id),
  );

  const handleConfirmIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueTarget) return;
    await onIssueAdmitCard(
      issueTarget.id,
      centerName.trim() || undefined,
      centerCode.trim() || undefined,
    );
    setIssueTarget(null);
    setCenterName('');
    setCenterCode('');
  };

  const handleConfirmReissue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reissueTarget || !reissueReason.trim()) return;
    await onReissueAdmitCard(reissueTarget.admitCardId, reissueReason.trim());
    setReissueTarget(null);
    setReissueReason('');
  };

  return (
    <div className={CARD_CLASS}>
      <div className={SECTION_HEADER_CLASS}>
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Admit Card Issuance & PDF Register', 'প্রবেশপত্র ইস্যু ও PDF ব্যবস্থাপনা')}
          </h2>
          <p className="text-xs text-slate-500">
            {bi(
              'Only fee-paid candidates appear here. Issue sequential QR-verified admit cards or audit reissues.',
              'কেবল ফি পরিশোধিত শিক্ষার্থীরাই এখানে প্রদর্শিত হয়। সিরিয়াল নম্বর ও QR কোডসহ প্রবেশপত্র ইস্যু বা পুনঃইস্যু করুন।',
            )}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">
          {bi('Loading paid candidates...', 'তালিকা লোড হচ্ছে...')}
        </div>
      ) : eligibleOrIssuedForms.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          {bi(
            'No paid candidates pending admit card issuance.',
            'ফি পরিশোধিত বা প্রবেশপত্র ইস্যুর উপযোগী কোনো আবেদন নেই।',
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">
                  {bi('Student & Exam Window', 'শিক্ষার্থী ও পরীক্ষা')}
                </th>
                <th className="px-4 py-3 text-left font-semibold">
                  {bi('Fee Status', 'ফি অবস্থা')}
                </th>
                <th className="px-4 py-3 text-left font-semibold">
                  {bi('Admit Card No. & Center', 'প্রবেশপত্র নং ও কেন্দ্র')}
                </th>
                <th className="px-4 py-3 text-left font-semibold">{bi('Status', 'অবস্থা')}</th>
                <th className="px-4 py-3 text-right font-semibold">{bi('Actions', 'কার্যক্রম')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {eligibleOrIssuedForms.map((f) => {
                const badge = getFormStatusBadge(f.status);
                const card = f.admitCard;
                const isBusy =
                  submittingId === f.id || (card?.id ? submittingId === card.id : false);

                return (
                  <tr key={f.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="font-mono text-[11px] font-semibold text-slate-900">
                        {f.studentId}
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        {f.window ? `${f.window.title} (${f.window.examType})` : f.windowId}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {formatBdtFromPoisha(f.feeAmountPoisha)}
                      </div>
                      <div className="text-[11px] text-[#2E7D32] font-medium">
                        {f.paymentStatus}
                        {f.paymentReference ? ` • ${f.paymentReference}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {card ? (
                        <div>
                          <div className="font-mono font-bold text-[#2E7D32]">
                            {card.admitCardNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {card.centerName || bi('Institutional Campus', 'প্রতিষ্ঠান ক্যাম্পাস')}
                            {card.centerCode ? ` (${card.centerCode})` : ''}
                            {card.reissueCount > 0
                              ? ` • ${bi('Reissued', 'পুনঃইস্যু')}: #${card.reissueCount}`
                              : ''}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">{bi('Not issued yet', 'ইস্যু হয়নি')}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold border ${badge.className}`}
                      >
                        {bi(badge.labelEn, badge.labelBn)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {card?.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                window.open(
                                  `/api/v1/form-fillup/admit-cards/${encodeURIComponent(card.id)}/pdf`,
                                  '_blank',
                                  'noopener,noreferrer',
                                )
                              }
                              className={OUTLINE_BTN_CLASS}
                            >
                              <FileTextIcon className="w-3.5 h-3.5" />
                              {bi('Download PDF', 'PDF ডাউনলোড')}
                            </button>
                            <Can permission="admitcard.issue">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setReissueTarget({
                                    form: f,
                                    admitCardId: card.id,
                                    admitCardNumber: card.admitCardNumber,
                                  });
                                  setReissueReason('');
                                }}
                                className={OUTLINE_BTN_CLASS}
                              >
                                {bi('Reissue', 'পুনঃইস্যু')}
                              </button>
                            </Can>
                          </>
                        ) : (
                          <Can permission="admitcard.issue">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setIssueTarget(f);
                                setCenterName('');
                                setCenterCode('');
                              }}
                              className={PRIMARY_BTN_CLASS}
                            >
                              <CheckCircleIcon className="w-3.5 h-3.5" />
                              {bi('Issue Admit Card', 'প্রবেশপত্র ইস্যু করুন')}
                            </button>
                          </Can>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {issueTarget ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-none shadow-lg">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Issue Verified Admit Card', 'ভেরিফায়েড প্রবেশপত্র ইস্যু করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setIssueTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmIssue} className="p-4 space-y-3">
              <p className="text-xs text-slate-600">
                {bi('Student ID:', 'শিক্ষার্থী আইডি:')}{' '}
                <span className="font-mono font-semibold">{issueTarget.studentId}</span>
              </p>
              <div>
                <label className={LABEL_CLASS} htmlFor="admit-center-name">
                  {bi('Exam Center Name (Optional)', 'পরীক্ষা কেন্দ্রের নাম (ঐচ্ছিক)')}
                </label>
                <input
                  id="admit-center-name"
                  type="text"
                  value={centerName}
                  onChange={(e) => setCenterName(e.target.value)}
                  placeholder={bi('e.g., Dhaka College Campus', 'যেমন: ঢাকা কলেজ কেন্দ্র')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="admit-center-code">
                  {bi('Center Code (Optional)', 'কেন্দ্র কোড (ঐচ্ছিক)')}
                </label>
                <input
                  id="admit-center-code"
                  type="text"
                  value={centerCode}
                  onChange={(e) => setCenterCode(e.target.value)}
                  placeholder={bi('e.g., DHK-101', 'যেমন: DHK-101')}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIssueTarget(null)}
                  className={OUTLINE_BTN_CLASS}
                >
                  {bi('Cancel', 'বন্ধ করুন')}
                </button>
                <button
                  type="submit"
                  disabled={submittingId === issueTarget.id}
                  className={PRIMARY_BTN_CLASS}
                >
                  {bi('Issue & Generate QR', 'ইস্যু ও QR তৈরি করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {reissueTarget ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-none shadow-lg">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {bi(
                  'Reissue Admit Card (Rotates QR Token)',
                  'প্রবেশপত্র পুনঃইস্যু (QR টোকেন পরিবর্তন হবে)',
                )}
              </h3>
              <button
                type="button"
                onClick={() => setReissueTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmReissue} className="p-4 space-y-3">
              <p className="text-xs text-slate-600">
                {bi('Admit Card No:', 'প্রবেশপত্র নং:')}{' '}
                <span className="font-mono font-bold text-[#2E7D32]">
                  {reissueTarget.admitCardNumber}
                </span>
              </p>
              <div>
                <label className={LABEL_CLASS} htmlFor="reissue-reason-input">
                  {bi('Audit Reason for Reissue (Required)', 'পুনঃইস্যুর কারণ (অডিট লগ বাধ্যতামূলক)')}
                </label>
                <textarea
                  id="reissue-reason-input"
                  rows={3}
                  required
                  value={reissueReason}
                  onChange={(e) => setReissueReason(e.target.value)}
                  placeholder={bi(
                    'e.g., Original printed admit card lost by student',
                    'যেমন: মূল প্রিন্ট কপি হারিয়ে গেছে',
                  )}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReissueTarget(null)}
                  className={OUTLINE_BTN_CLASS}
                >
                  {bi('Cancel', 'বন্ধ করুন')}
                </button>
                <button
                  type="submit"
                  disabled={!reissueReason.trim() || submittingId === reissueTarget.admitCardId}
                  className={PRIMARY_BTN_CLASS}
                >
                  {bi('Confirm Reissue', 'পুনঃইস্যু নিশ্চিত করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

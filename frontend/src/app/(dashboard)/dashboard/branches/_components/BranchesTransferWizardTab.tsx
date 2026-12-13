'use client';

import React, { useState } from 'react';
import { AlertTriangleIcon, CheckCircleIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type BranchItem,
} from './types';

export interface TransferSubmitPayload {
  studentId: string;
  fromBranchId: string;
  toBranchId: string;
  reason: string;
  carryOverDues: boolean;
}

interface BranchesTransferWizardTabProps {
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
  branches: BranchItem[];
  transferring: boolean;
  transferError: string | null;
  transferSuccess: boolean;
  onSubmitTransfer: (payload: TransferSubmitPayload) => Promise<void>;
  onResetSuccess: () => void;
}

export function BranchesTransferWizardTab({
  locale,
  bi,
  branches,
  transferring,
  transferError,
  transferSuccess,
  onSubmitTransfer,
  onResetSuccess,
}: BranchesTransferWizardTabProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [form, setForm] = useState<TransferSubmitPayload>({
    studentId: '',
    fromBranchId: '',
    toBranchId: '',
    reason: '',
    carryOverDues: true,
  });

  const handleReset = () => {
    setStep(1);
    setForm({
      studentId: '',
      fromBranchId: branches[0]?.id || '',
      toBranchId: branches[1]?.id || '',
      reason: '',
      carryOverDues: true,
    });
    onResetSuccess();
  };

  const renderBranchLabel = (branchId: string) => {
    const found = branches.find((b) => b.id === branchId);
    if (!found) return branchId;
    return locale === 'bn' ? found.nameBn : found.nameEn || found.nameBn;
  };

  return (
    <div
      className={`${CARD_CLASS} p-6 max-w-3xl mx-auto space-y-6`}
      data-testid="transfer-wizard-container"
    >
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-base font-bold text-slate-900">
          {bi('Cross-Branch Student Transfer Wizard', 'আন্তঃশাখা শিক্ষার্থী বদলি উইজার্ড')}
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          {bi(
            'Transfer a student from one branch to another. All transfers are permanently recorded in the audit log.',
            'এক শাখা থেকে অন্য শাখায় শিক্ষার্থী স্থানান্তর করুন। সকল বদলি অডিট লগে স্থায়ীভাবে সংরক্ষিত হয়।',
          )}
        </p>
      </div>

      <div className="flex items-center justify-between text-xs font-semibold text-slate-500 px-2">
        <span className={step >= 1 ? 'text-[#2E7D32] font-bold' : ''}>
          {bi('1. Student', '১. শিক্ষার্থী')}
        </span>
        <span>&gt;</span>
        <span className={step >= 2 ? 'text-[#2E7D32] font-bold' : ''}>
          {bi('2. Select Campuses', '২. ক্যাম্পাস নির্বাচন')}
        </span>
        <span>&gt;</span>
        <span className={step >= 3 ? 'text-[#2E7D32] font-bold' : ''}>
          {bi('3. Reason', '৩. কারণ')}
        </span>
        <span>&gt;</span>
        <span className={step >= 4 ? 'text-[#2E7D32] font-bold' : ''}>
          {bi('4. Dues Policy', '৪. বকেয়া নীতি')}
        </span>
        <span>&gt;</span>
        <span className={step === 5 ? 'text-[#2E7D32] font-bold' : ''}>
          {bi('5. Confirm', '৫. নিশ্চিতকরণ')}
        </span>
      </div>

      {transferError ? (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-600" />
          <span>{transferError}</span>
        </div>
      ) : null}

      {transferSuccess ? (
        <div className="p-6 text-center space-y-4">
          <div className="w-10 h-10 bg-[#EDF7EE] text-[#2E7D32] flex items-center justify-center mx-auto">
            <CheckCircleIcon className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            {bi('Student transfer completed successfully!', 'শিক্ষার্থী বদলি সফলভাবে সম্পন্ন হয়েছে!')}
          </h3>
          <p className="text-xs text-slate-600">
            {bi(
              "The student's branch has been updated and previous section assignment has been reset.",
              'শিক্ষার্থীর শাখা পরিবর্তন করা হয়েছে এবং পূর্ববর্তী সেকশন অ্যাসাইনমেন্ট রিসেট করা হয়েছে।',
            )}
          </p>
          <button type="button" onClick={handleReset} className={PRIMARY_BTN_CLASS}>
            {bi('Transfer Another Student', 'আরেকটি বদলি করুন')}
          </button>
        </div>
      ) : (
        <div className="space-y-6 pt-2">
          {step === 1 ? (
            <div className="space-y-4">
              <label htmlFor="transfer-student-id" className={LABEL_CLASS}>
                {bi(
                  'Student ID or Code (Student ID / UUID)',
                  'শিক্ষার্থী আইডি বা কোড (Student ID / UUID)',
                )}
              </label>
              <input
                id="transfer-student-id"
                type="text"
                data-testid="transfer-student-id-input"
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                placeholder="e.g. 11111111-1111-4111-a111-111111111101"
                className={INPUT_CLASS}
              />
              <p className="text-xs text-slate-500">
                {bi(
                  "Enter the student's unique UUID from the student profile.",
                  'শিক্ষার্থীর প্রোফাইলের অনন্য সিস্টেম UUID প্রদান করুন।',
                )}
              </p>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={!form.studentId.trim()}
                  onClick={() => setStep(2)}
                  className={PRIMARY_BTN_CLASS}
                >
                  {bi('Next Step >', 'পরবর্তী ধাপ >')}
                </button>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="transfer-from-branch" className={LABEL_CLASS}>
                    {bi('Current Campus (From Branch)', 'বর্তমান ক্যাম্পাস (From Branch)')}
                  </label>
                  <select
                    id="transfer-from-branch"
                    data-testid="transfer-from-branch-select"
                    value={form.fromBranchId}
                    onChange={(e) => setForm({ ...form, fromBranchId: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    <option value="">{bi('Select Campus', 'ক্যাম্পাস নির্বাচন করুন')}</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {locale === 'bn' ? b.nameBn : b.nameEn || b.nameBn} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="transfer-to-branch" className={LABEL_CLASS}>
                    {bi('Destination Campus (To Branch)', 'গন্তব্য ক্যাম্পাস (To Branch)')}
                  </label>
                  <select
                    id="transfer-to-branch"
                    data-testid="transfer-to-branch-select"
                    value={form.toBranchId}
                    onChange={(e) => setForm({ ...form, toBranchId: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    <option value="">{bi('Select Campus', 'ক্যাম্পাস নির্বাচন করুন')}</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {locale === 'bn' ? b.nameBn : b.nameEn || b.nameBn} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {form.fromBranchId && form.toBranchId && form.fromBranchId === form.toBranchId ? (
                <p className="text-xs text-red-600 font-semibold">
                  {bi(
                    'Current branch and destination branch cannot be identical!',
                    'বর্তমান শাখা ও গন্তব্য শাখা অভিন্ন হতে পারে না!',
                  )}
                </p>
              ) : null}

              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(1)} className={OUTLINE_BTN_CLASS}>
                  {bi('< Previous', '< পূর্ববর্তী')}
                </button>
                <button
                  type="button"
                  disabled={
                    !form.fromBranchId || !form.toBranchId || form.fromBranchId === form.toBranchId
                  }
                  onClick={() => setStep(3)}
                  className={PRIMARY_BTN_CLASS}
                >
                  {bi('Next Step >', 'পরবর্তী ধাপ >')}
                </button>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <label htmlFor="transfer-reason" className={LABEL_CLASS}>
                {bi('Transfer Reason', 'বদলির কারণ (Transfer Reason)')}
              </label>
              <textarea
                id="transfer-reason"
                rows={3}
                data-testid="transfer-reason-input"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder={bi(
                  'Enter specific reason for transfer (e.g. family relocation)...',
                  'বদলির সুনির্দিষ্ট কারণ লিখুন (যেমন: পারিবারিক বাসস্থান স্থানান্তর)...',
                )}
                className={INPUT_CLASS}
              />
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(2)} className={OUTLINE_BTN_CLASS}>
                  {bi('< Previous', '< পূর্ববর্তী')}
                </button>
                <button
                  type="button"
                  disabled={form.reason.trim().length < 3}
                  onClick={() => setStep(4)}
                  className={PRIMARY_BTN_CLASS}
                >
                  {bi('Next Step >', 'পরবর্তী ধাপ >')}
                </button>
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              <div className="border border-slate-200 p-4 bg-slate-50">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="transfer-carry-dues-checkbox"
                    checked={form.carryOverDues}
                    onChange={(e) => setForm({ ...form, carryOverDues: e.target.checked })}
                    className="mt-1 w-4 h-4 accent-[#2E7D32]"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      {bi(
                        'Carry over due fees to new branch',
                        'বকেয়া ফি নতুন শাখায় স্থানান্তর করুন (Carry Over Dues)',
                      )}
                    </span>
                    <span className="text-xs text-slate-600 block mt-0.5">
                      {bi(
                        "When enabled, all unpaid invoices and dues from the student's previous campus will automatically remain linked at the new campus.",
                        'সক্রিয় থাকলে শিক্ষার্থীর পূর্ববর্তী ক্যাম্পাসের সকল অপরিশোধিত ইনভয়েস ও বকেয়া ফি স্বয়ংক্রিয়ভাবে নতুন ক্যাম্পাসের সাথে যুক্ত থাকবে।',
                      )}
                    </span>
                  </div>
                </label>
              </div>

              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(3)} className={OUTLINE_BTN_CLASS}>
                  {bi('< Previous', '< পূর্ববর্তী')}
                </button>
                <button type="button" onClick={() => setStep(5)} className={PRIMARY_BTN_CLASS}>
                  {bi('Next Step >', 'পরবর্তী ধাপ >')}
                </button>
              </div>
            </div>
          ) : null}

          {step === 5 ? (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3.5 text-xs space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangleIcon className="w-4 h-4 text-amber-700" />
                  <span>{bi('Important Notice:', 'গুরুত্বপূর্ণ সতর্কতা:')}</span>
                </div>
                <p>
                  {bi(
                    "After transfer, the student's previous branch section assignment will be automatically cleared. The new campus admin must assign the student to an appropriate section.",
                    'বদলির পর শিক্ষার্থীর পূর্ববর্তী শাখার সেকশন অ্যাসাইনমেন্ট স্বয়ংক্রিয়ভাবে মুছে যাবে। নতুন ক্যাম্পাসের অ্যাডমিনকে শিক্ষার্থীকে উপযুক্ত সেকশনে যুক্ত করতে হবে।',
                  )}
                </p>
              </div>

              <div className="bg-slate-50 p-4 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">{bi('Student ID:', 'শিক্ষার্থী আইডি:')}</span>
                  <span className="font-mono font-semibold text-slate-900">{form.studentId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{bi('Current Campus:', 'বর্তমান ক্যাম্পাস:')}</span>
                  <span className="font-semibold text-slate-900">
                    {renderBranchLabel(form.fromBranchId)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    {bi('Destination Campus:', 'গন্তব্য ক্যাম্পাস:')}
                  </span>
                  <span className="font-semibold text-[#2E7D32]">
                    {renderBranchLabel(form.toBranchId)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{bi('Reason:', 'কারণ:')}</span>
                  <span className="font-semibold text-slate-900">{form.reason}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{bi('Dues Transfer:', 'বকেয়া স্থানান্তর:')}</span>
                  <span className="font-semibold text-slate-900">
                    {form.carryOverDues
                      ? bi('Yes (Carry over dues)', 'হ্যাঁ (বকেয়া বহন হবে)')
                      : bi('No', 'না')}
                  </span>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  disabled={transferring}
                  onClick={() => setStep(4)}
                  className={OUTLINE_BTN_CLASS}
                >
                  {bi('< Previous', '< পূর্ববর্তী')}
                </button>
                <button
                  type="button"
                  data-testid="transfer-submit-btn"
                  disabled={transferring}
                  onClick={() => void onSubmitTransfer(form)}
                  className={PRIMARY_BTN_CLASS}
                >
                  {transferring
                    ? bi('Processing transfer...', 'বদলি প্রসেস হচ্ছে...')
                    : bi('Confirm Transfer', 'বদলি নিশ্চিত করুন')}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

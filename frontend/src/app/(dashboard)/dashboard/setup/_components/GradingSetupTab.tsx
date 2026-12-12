'use client';

import React, { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/index';
import { CheckCircleIcon, LockIcon, ShieldCheckIcon, XIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type BiHelper,
  type GradePresetSummary,
  type GradeScaleRecord,
  type GradingPolicyRecord,
} from './types';

interface Props {
  gradeScales: GradeScaleRecord[];
  gradingPolicies: GradingPolicyRecord[];
  presets: GradePresetSummary[];
  submitting: boolean;
  onInitializePreset: (presetKey: 'GPA_5' | 'CGPA_4' | 'PERCENTAGE') => Promise<void>;
  onDeleteScale: (scaleId: string) => Promise<void>;
  onCreatePolicy: (payload: {
    name: string;
    code: string;
    gradeScaleId: string;
    passMarkPercentage: number;
    componentPassRequired: boolean;
    failAnySubjectFailsAll: boolean;
    roundingRule: 'HALF_UP' | 'FLOOR' | 'CEIL' | 'NONE';
    isDefault: boolean;
  }) => Promise<void>;
  bi: BiHelper;
}

export function GradingSetupTab({
  gradeScales,
  gradingPolicies,
  presets,
  submitting,
  onInitializePreset,
  onDeleteScale,
  onCreatePolicy,
  bi,
}: Props) {
  const [selectedScaleId, setSelectedScaleId] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<GradeScaleRecord | null>(null);
  const [showPolicyForm, setShowPolicyForm] = useState(false);

  const [policyName, setPolicyName] = useState('');
  const [policyCode, setPolicyCode] = useState('');
  const [passMarkPct, setPassMarkPct] = useState(33);
  const [componentPassRequired, setComponentPassRequired] = useState(true);
  const [failAnyFailsAll, setFailAnyFailsAll] = useState(true);
  const [roundingRule, setRoundingRule] = useState<'HALF_UP' | 'FLOOR' | 'CEIL' | 'NONE'>(
    'HALF_UP',
  );

  const activeScale =
    gradeScales.find((s) => s.id === selectedScaleId) ??
    gradeScales.find((s) => s.isDefault) ??
    gradeScales[0] ??
    null;

  const activePolicy = gradingPolicies.find((p) => p.isDefault) ?? gradingPolicies[0] ?? null;

  const handlePolicySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeScale || !policyName.trim() || !policyCode.trim()) return;
    await onCreatePolicy({
      name: policyName.trim(),
      code: policyCode.trim().toUpperCase(),
      gradeScaleId: activeScale.id,
      passMarkPercentage: Math.round(Number(passMarkPct) * 100),
      componentPassRequired,
      failAnySubjectFailsAll: failAnyFailsAll,
      roundingRule,
      isDefault: true,
    });
    setShowPolicyForm(false);
    setPolicyName('');
    setPolicyCode('');
  };

  return (
    <div className="space-y-6">
      {/* Grade Scales Card */}
      <div className={`${CARD_CLASS} p-6 space-y-5`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32] shrink-0">
              <ShieldCheckIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {bi('Grade Scales & Point Matrix', 'গ্রেডিং স্কেল ও নম্বর বিভাজন')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Live PostgreSQL grade scales stored with fixed-point precision (1/100th percent & GPA hundredths).',
                  'প্রতিষ্ঠানের ডেটাবেসে সংরক্ষিত প্রমিত গ্রেডিং স্কেল ও গ্রেড পয়েন্ট সীমা।',
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(presets.length > 0
              ? presets
              : [
                  {
                    key: 'GPA_5' as const,
                    name: 'GPA 5.0 (NCTB)',
                    scaleType: 'GPA_5',
                    rowCount: 7,
                  },
                  { key: 'CGPA_4' as const, name: 'CGPA 4.0', scaleType: 'CGPA_4', rowCount: 10 },
                  {
                    key: 'PERCENTAGE' as const,
                    name: 'Percentage',
                    scaleType: 'PERCENTAGE',
                    rowCount: 4,
                  },
                ]
            ).map((preset) => (
              <button
                key={preset.key}
                type="button"
                disabled={submitting}
                onClick={() => void onInitializePreset(preset.key)}
                className={OUTLINE_BTN_CLASS}
              >
                + {preset.key} ({preset.rowCount})
              </button>
            ))}
          </div>
        </div>

        {gradeScales.length === 0 ? (
          <div className="p-8 border border-slate-200 bg-slate-50 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-800">
              {bi(
                'No grade scales configured in database',
                'ডেটাবেসে কোনো গ্রেডিং স্কেল সংরক্ষিত নেই',
              )}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {bi(
                'Initialize a board-standard scale (GPA 5.0 for School/Madrasa/College or CGPA 4.0 for Polytechnic) to enable exam grading.',
                'পরীক্ষার ফলাফল গণনার জন্য শিক্ষা বোর্ড অনুমোদিত GPA 5.0 বা CGPA 4.0 স্কেল যুক্ত করুন।',
              )}
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void onInitializePreset('GPA_5')}
              className={PRIMARY_BTN_CLASS}
            >
              {bi('+ Initialize Bangladesh Board GPA 5.0', '+ জাতীয় শিক্ষা বোর্ড GPA 5.0 যুক্ত করুন')}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {gradeScales.map((scale) => {
                  const selected = activeScale?.id === scale.id;
                  return (
                    <button
                      key={scale.id}
                      type="button"
                      onClick={() => setSelectedScaleId(scale.id)}
                      className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                        selected
                          ? 'border-[#2E7D32] bg-[#EDF7EE] text-[#2E7D32]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {scale.name} ({scale.scaleType})
                    </button>
                  );
                })}
              </div>

              {activeScale && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setDeleteTarget(activeScale)}
                  className={DANGER_BTN_CLASS}
                >
                  <XIcon className="w-3.5 h-3.5" />
                  {bi('Delete Scale', 'স্কেল মুছুন')}
                </button>
              )}
            </div>

            {activeScale && (
              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Letter Grade', 'লেটার গ্রেড')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Grade Point', 'গ্রেড পয়েন্ট')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Marks Range (%)', 'নম্বর শতকরা সীমা (%)')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">{bi('Status', 'অবস্থা')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {activeScale.rows.map((row, idx) => (
                      <tr key={row.id || `${row.letter}-${idx}`} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-bold text-slate-900">{row.letter}</td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-700">
                          {(row.gradePoint / 100).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">
                          {(row.minPercentage / 100).toFixed(2)}% –{' '}
                          {(row.maxPercentage / 100).toFixed(2)}%
                        </td>
                        <td className="py-2.5 px-4 text-xs">
                          {row.isFail ? (
                            <span className="px-2 py-0.5 bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                              {bi('Fail', 'অকৃতকার্য')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-[#EDF7EE] border border-[#2E7D32]/20 text-[#2E7D32] font-semibold">
                              {row.description || bi('Passed', 'উত্তীর্ণ')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Grading Policies Card */}
      <div className={`${CARD_CLASS} p-6 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {bi('Institutional Grading Policies', 'প্রতিষ্ঠানের গ্রেডিং নীতি ও সংস্করণ')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Policies lock automatically once used by published exam results to ensure historical immutability.',
                'প্রকাশিত পরীক্ষার ফলাফলে ব্যবহৃত নীতিগুলো স্বয়ংক্রিয়ভাবে লক থাকে।',
              )}
            </p>
          </div>
          {activeScale && (
            <button
              type="button"
              onClick={() => setShowPolicyForm((v) => !v)}
              className={PRIMARY_BTN_CLASS}
            >
              {showPolicyForm
                ? bi('Cancel New Policy', 'বাতিল করুন')
                : bi('+ Create Grading Policy', '+ নতুন নীতি তৈরি করুন')}
            </button>
          )}
        </div>

        {showPolicyForm && activeScale && (
          <form
            onSubmit={(e) => void handlePolicySubmit(e)}
            className="p-4 border border-slate-200 bg-slate-50 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Policy Name *', 'নীতির নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={policyName}
                  onChange={(e) => setPolicyName(e.target.value)}
                  placeholder="NCTB Secondary 2026"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Code *', 'কোড *')}
                </label>
                <input
                  type="text"
                  required
                  value={policyCode}
                  onChange={(e) => setPolicyCode(e.target.value)}
                  placeholder="NCTB_2026"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Pass Mark (%)', 'পাস নম্বর (%)')}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={passMarkPct}
                  onChange={(e) => setPassMarkPct(Number(e.target.value))}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Rounding Rule', 'রাউন্ডিং নিয়ম')}
                </label>
                <select
                  value={roundingRule}
                  onChange={(e) =>
                    setRoundingRule(e.target.value as 'HALF_UP' | 'FLOOR' | 'CEIL' | 'NONE')
                  }
                  className={INPUT_CLASS}
                >
                  <option value="HALF_UP">HALF_UP</option>
                  <option value="FLOOR">FLOOR</option>
                  <option value="CEIL">CEIL</option>
                  <option value="NONE">NONE</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={componentPassRequired}
                  onChange={(e) => setComponentPassRequired(e.target.checked)}
                  className="w-4 h-4 accent-[#2E7D32]"
                />
                {bi(
                  'Require pass per component (CQ/MCQ/Practical)',
                  'প্রতি অংশে আলাদা পাস বাধ্যতামূলক',
                )}
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={failAnyFailsAll}
                  onChange={(e) => setFailAnyFailsAll(e.target.checked)}
                  className="w-4 h-4 accent-[#2E7D32]"
                />
                {bi(
                  'Failing any compulsory subject fails overall GPA',
                  'এক বিষয়ে অকৃতকার্য হলে মোট জিপিএ ০',
                )}
              </label>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Grading Policy', 'নীতি সংরক্ষণ করুন')}
              </button>
            </div>
          </form>
        )}

        {gradingPolicies.length === 0 ? (
          <p className="text-xs text-slate-500">
            {bi(
              'No grading policy configured yet. Create a policy linked to a grade scale above.',
              'কোনো গ্রেডিং নীতি তৈরি করা নেই।',
            )}
          </p>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200">
            {gradingPolicies.map((pol) => (
              <div
                key={pol.id}
                className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 text-sm">{pol.name}</span>
                    <span className="font-mono px-1.5 py-0.5 bg-slate-100 border border-slate-200 text-slate-700">
                      {pol.code} v{pol.version}
                    </span>
                    {pol.id === activePolicy?.id && (
                      <span className="px-2 py-0.5 bg-[#EDF7EE] border border-[#2E7D32]/25 text-[#2E7D32] font-bold inline-flex items-center gap-1">
                        <CheckCircleIcon className="w-3 h-3" />
                        {bi('Default', 'ডিফল্ট')}
                      </span>
                    )}
                    {pol.isLocked && (
                      <span className="px-2 py-0.5 bg-amber-50 border border-amber-200 text-amber-800 font-semibold inline-flex items-center gap-1">
                        <LockIcon className="w-3 h-3" />
                        {bi('Locked', 'লককৃত')}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-500">
                    {bi('Pass Mark:', 'পাস নম্বর:')} {(pol.passMarkPercentage / 100).toFixed(0)}% •{' '}
                    {bi('Rounding:', 'রাউন্ডিং:')} {pol.roundingRule} •{' '}
                    {pol.componentPassRequired
                      ? bi('Component Pass Required', 'অংশভিত্তিক পাস বাধ্যতামূলক')
                      : bi('Total Pass Only', 'মোট নম্বরে পাস')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={bi('Delete Grade Scale', 'গ্রেডিং স্কেল মুছুন')}
        message={bi(
          `Delete grade scale "${deleteTarget?.name ?? ''}"? Scales referenced by active grading policies cannot be deleted.`,
          `আপনি কি "${deleteTarget?.name ?? ''}" স্কেলটি মুছে ফেলতে চান?`,
        )}
        confirmLabel={bi('Delete', 'মুছুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive
        isLoading={submitting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const id = deleteTarget.id;
          setDeleteTarget(null);
          void onDeleteScale(id);
        }}
      />
    </div>
  );
}

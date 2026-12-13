'use client';

import React from 'react';
import Link from 'next/link';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  formatDhakaDate,
  getRiskBadgeClass,
  resolveRiskScore,
  type BiHelper,
  type RiskSnapshot,
  type StudentDirectoryItem,
} from './types';

interface Props {
  student: StudentDirectoryItem;
  snapshot?: RiskSnapshot | undefined;
  locale: string;
  busy: boolean;
  onRecalculate: (studentId: string) => Promise<void>;
  bi: BiHelper;
}

export function RiskStudentCard({ student, snapshot, locale, busy, onRecalculate, bi }: Props) {
  const displayName =
    locale === 'bn'
      ? student.nameBn || student.nameEn || 'Student'
      : student.nameEn || student.nameBn || 'Student';
  const score = resolveRiskScore(snapshot);

  return (
    <div className={`${CARD_CLASS} p-5 space-y-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-slate-900">{displayName}</h3>
            {student.studentCode && (
              <span className="text-xs font-mono px-2 py-0.5 rounded-none border border-slate-200 bg-slate-50 text-slate-700">
                {student.studentCode}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {snapshot ? (
            <>
              <div className="text-right">
                <p className="text-[11px] uppercase tracking-wider text-slate-500">
                  {bi('Risk Score', 'ঝুঁকি স্কোর')}
                </p>
                <p
                  data-testid={`risk-score-${student.id}`}
                  className="text-lg font-bold font-mono text-slate-900"
                >
                  {Math.round(score)}/100
                </p>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-none border ${getRiskBadgeClass(snapshot.riskLevel)}`}
              >
                {snapshot.riskLevel}
              </span>
            </>
          ) : (
            <span className="text-xs text-slate-500">
              {bi('Not calculated yet', 'এখনো হিসাব করা হয়নি')}
            </span>
          )}
        </div>
      </div>

      {snapshot && (snapshot.factors?.length ?? 0) > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            {bi('Detected Factors (Explainable Factors)', 'সনাক্তকৃত কারণসমূহ')}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {snapshot.factors.map((f, idx) => (
              <div
                key={`${student.id}-factor-${idx}`}
                className="p-3 bg-amber-50/80 border border-amber-200 text-xs"
              >
                <p className="font-semibold text-slate-900">
                  •{' '}
                  {locale === 'bn'
                    ? f.descriptionBn || f.explanation || f.factor
                    : f.descriptionEn || f.explanation || f.factor}
                </p>
                <p className="text-slate-600 mt-0.5">
                  {bi('Score impact:', 'প্রভাব স্কোর:')} +{Math.round(f.impactScore ?? f.score ?? 0)}{' '}
                  {bi('points', 'পয়েন্ট')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
        <span className="text-xs text-slate-500 font-mono">
          {snapshot?.calculatedAt || snapshot?.lastCalculatedAt
            ? `${bi('Last calculated:', 'সর্বশেষ হিসাব:')} ${formatDhakaDate(
                snapshot.calculatedAt || snapshot.lastCalculatedAt,
              )}`
            : bi(
                'Click Recalculate to run in-process risk check.',
                'হিসাব করতে Recalculate ক্লিক করুন।',
              )}
        </span>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onRecalculate(student.id)}
            className={OUTLINE_BTN_CLASS}
          >
            {busy
              ? bi('Calculating...', 'হিসাব হচ্ছে...')
              : bi('Recalculate Risk', 'ঝুঁকি পুনঃগণনা করুন')}
          </button>
          <Link
            href="/dashboard/welfare/counseling"
            className="inline-flex items-center px-3 py-2 rounded-none bg-[#EDF7EE] border border-[#2E7D32]/25 hover:bg-[#2E7D32] hover:text-white text-[#2E7D32] text-xs font-semibold transition-colors"
          >
            {bi('Counseling Notes →', 'কাউন্সেলিং নোট →')}
          </Link>
        </div>
      </div>
    </div>
  );
}

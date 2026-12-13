'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { CARD_CLASS, type BiHelper, type ClassAnalyticsSummary, type RiskSnapshot } from './types';

interface Props {
  totalStudents: number;
  snapshots: Record<string, RiskSnapshot>;
  classAnalytics: ClassAnalyticsSummary | null;
  bi: BiHelper;
}

export function RiskSummaryCards({ totalStudents, snapshots, classAnalytics, bi }: Props) {
  const snapshotList = Object.values(snapshots);
  const highRiskCount =
    classAnalytics !== null
      ? classAnalytics.highRiskStudentCount
      : snapshotList.filter((s) => s.riskLevel === 'HIGH').length;
  const mediumRiskCount =
    classAnalytics !== null
      ? classAnalytics.mediumRiskStudentCount
      : snapshotList.filter((s) => s.riskLevel === 'MEDIUM').length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Students in View', 'শিক্ষার্থী তালিকা')}
          </p>
          <p data-testid="risk-students-count" className="mt-1 text-2xl font-bold text-[#2E7D32]">
            {classAnalytics ? classAnalytics.totalStudents : totalStudents}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi(
              `${snapshotList.length} risk snapshots loaded`,
              `${snapshotList.length}টি স্ন্যাপশট লোড`,
            )}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <FileTextIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('High Risk Alerts', 'উচ্চ ঝুঁকিপূর্ণ')}
          </p>
          <p data-testid="risk-high-count" className="mt-1 text-2xl font-bold text-rose-700">
            {highRiskCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Recommended counselor check-in', 'কাউন্সেলিং ও তদারকি প্রয়োজন')}
          </p>
        </div>
        <div className="w-10 h-10 bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
          <AlertTriangleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Medium Risk Watch', 'মাঝারি পর্যবেক্ষণ')}
          </p>
          <p data-testid="risk-medium-count" className="mt-1 text-2xl font-bold text-amber-700">
            {mediumRiskCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Early academic/attendance trend', 'উপস্থিতি ও পরীক্ষার প্রাথমিক প্রবণতা')}
          </p>
        </div>
        <div className="w-10 h-10 bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Engine Governance', 'হিসাব পদ্ধতি')}
          </p>
          <p className="mt-1 text-sm font-bold text-slate-900">In-Process Rules</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Zero external AI or sensitive data', 'এক্সটার্নাল এআই ও সংবেদনশীল তথ্য মুক্ত')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <ShieldCheckIcon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import {
  CheckCircleIcon,
  FileTextIcon,
  SettingsIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import {
  CARD_CLASS,
  type AcademicYear,
  type BiHelper,
  type DbFeePlan,
  type GradeScaleRecord,
  type Level,
  type Subject,
} from './types';

interface Props {
  academicYears: AcademicYear[];
  levels: Level[];
  subjects: Subject[];
  gradeScales: GradeScaleRecord[];
  feePlans: DbFeePlan[];
  bi: BiHelper;
}

export function SetupSummaryCards({
  academicYears,
  levels,
  subjects,
  gradeScales,
  feePlans,
  bi,
}: Props) {
  const activeYear = academicYears.find((y) => y.isCurrent) ?? academicYears[0];
  const totalSections = levels.reduce((acc, lvl) => acc + (lvl.sectionsCount || 0), 0);
  const activeScale = gradeScales.find((g) => g.isDefault) ?? gradeScales[0];
  const activePlan = feePlans.find((p) => p.isDefault) ?? feePlans[0];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Academic Session', 'চলতি শিক্ষাবর্ষ')}
          </p>
          <p className="mt-1 text-xl font-bold text-[#2E7D32]" data-testid="setup-active-year">
            {activeYear ? activeYear.name : bi('Not Set', 'নির্ধারিত নয়')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {academicYears.length} {bi('configured session(s)', 'টি শিক্ষাবর্ষ সংরক্ষিত')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Classes & Sections', 'শ্রেণি ও শাখা')}
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900" data-testid="setup-levels-count">
            {levels.length} / {totalSections}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi(`${subjects.length} active subjects`, `${subjects.length} টি সক্রিয় বিষয়`)}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <FileTextIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Grading Scale', 'গ্রেডিং স্কেল')}
          </p>
          <p
            className="mt-1 text-base font-bold text-slate-900 truncate max-w-[160px]"
            data-testid="setup-grading-scale"
          >
            {activeScale ? activeScale.name : bi('Unconfigured', 'অনির্ধারিত')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {gradeScales.length} {bi('scale(s) in database', 'টি স্কেল ডেটাবেসে')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <ShieldCheckIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Active Fee Plan', 'সক্রিয় ফি প্ল্যান')}
          </p>
          <p
            className="mt-1 text-base font-bold text-slate-900 truncate max-w-[160px]"
            data-testid="setup-fee-plan"
          >
            {activePlan ? activePlan.name : bi('Not Initialized', 'প্রস্তুত নয়')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {feePlans.length} {bi('plan(s) saved', 'টি প্ল্যান সংরক্ষিত')}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <SettingsIcon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

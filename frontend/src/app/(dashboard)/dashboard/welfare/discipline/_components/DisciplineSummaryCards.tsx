'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { CARD_CLASS, type BiHelper, type DisciplineIncidentSummary } from './types';

interface Props {
  incidents: DisciplineIncidentSummary[];
  totalIncidents: number;
  studentsCount: number;
  bi: BiHelper;
}

export function DisciplineSummaryCards({ incidents, totalIncidents, studentsCount, bi }: Props) {
  const highSeverityCount = incidents.filter(
    (item) => item.severity === 'CRITICAL' || item.severity === 'HIGH',
  ).length;
  const guardianNotifiedCount = incidents.filter((item) => item.notifyGuardian).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Recorded Incidents', 'নথিভুক্ত ঘটনা')}
          </p>
          <p
            data-testid="discipline-total-count"
            className="mt-1 text-2xl font-bold text-[#2E7D32]"
          >
            {totalIncidents}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Need-to-know authorized view', 'অনুমোদিত তালিকা অনুযায়ী')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <FileTextIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('High / Critical', 'জরুরি ও উচ্চ তীব্রতা')}
          </p>
          <p data-testid="discipline-high-count" className="mt-1 text-2xl font-bold text-rose-700">
            {highSeverityCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Priority supervision cases', 'অগ্রাধিকারমূলক তদারকি')}
          </p>
        </div>
        <div className="w-10 h-10 bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
          <AlertTriangleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Guardian Notified', 'অভিভাবক অবহিত')}
          </p>
          <p
            data-testid="discipline-notified-count"
            className="mt-1 text-2xl font-bold text-slate-900"
          >
            {guardianNotifiedCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Boilerplate notices without internal notes', 'গোপনীয় নোটবিহীন সতর্কবার্তা')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Active Roster Pool', 'সক্রিয় শিক্ষার্থী সংখ্যা')}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{studentsCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('AES-256-GCM encrypted records', 'AES-256-GCM এনক্রিপ্টেড')}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <ShieldCheckIcon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

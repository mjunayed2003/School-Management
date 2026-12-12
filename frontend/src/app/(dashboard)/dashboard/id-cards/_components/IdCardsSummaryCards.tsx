'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { CARD_CLASS, type BiHelper, type IssuedIdCardRecord } from './types';

interface Props {
  cards: IssuedIdCardRecord[];
  totalCardsInDb: number;
  studentsCount: number;
  activeYearName?: string | undefined;
  bi: BiHelper;
}

export function IdCardsSummaryCards({
  cards,
  totalCardsInDb,
  studentsCount,
  activeYearName,
  bi,
}: Props) {
  const activeCount = cards.filter((c) => c.status === 'ACTIVE').length;
  const inactiveCount = cards.filter(
    (c) => c.status === 'DEACTIVATED' || c.status === 'REPLACED',
  ).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Active ID Cards', 'সক্রিয় আইডি কার্ড')}
          </p>
          <p className="mt-1 text-2xl font-bold text-[#2E7D32]" data-testid="idcards-active-count">
            {activeCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {totalCardsInDb} {bi('total records', 'টি মোট রেকর্ড')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Section Preview', 'নির্বাচিত শিক্ষার্থী')}
          </p>
          <p
            className="mt-1 text-2xl font-bold text-slate-900"
            data-testid="idcards-students-count"
          >
            {studentsCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Enrolled in selected class', 'শ্রেণিতে নিবন্ধিত')}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <FileTextIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Revoked / Replaced', 'বাতিল বা পুনঃইস্যু')}
          </p>
          <p
            className="mt-1 text-2xl font-bold text-amber-700"
            data-testid="idcards-inactive-count"
          >
            {inactiveCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Opaque QR rejected', 'পুরোনো কিউআর অকার্যকর')}
          </p>
        </div>
        <div className="w-10 h-10 bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
          <AlertTriangleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Academic Session', 'শিক্ষাবর্ষ')}
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900" data-testid="idcards-year-label">
            {activeYearName || bi('Unselected', 'অনির্বাচিত')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('CR80 PVC Duplex Ready', 'CR80 পিভিসি প্রিন্ট')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <ShieldCheckIcon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

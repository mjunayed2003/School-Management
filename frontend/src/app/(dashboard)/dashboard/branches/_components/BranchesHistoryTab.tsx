'use client';

import React from 'react';
import {
  CARD_CLASS,
  SECTION_HEADER_CLASS,
  formatDateTimeDhaka,
  type TransferRecord,
} from './types';

interface BranchesHistoryTabProps {
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
  loading: boolean;
  historyList: TransferRecord[];
}

export function BranchesHistoryTab({ locale, bi, loading, historyList }: BranchesHistoryTabProps) {
  return (
    <div className={CARD_CLASS} data-testid="transfer-history-section">
      <div className={SECTION_HEADER_CLASS}>
        <div>
          <h2 className="font-bold text-slate-900 text-sm">
            {bi('Cross-Branch Student Transfer Records', 'আন্তঃশাখা শিক্ষার্থী বদলির রেকর্ড')}
          </h2>
          <p className="text-xs text-slate-500">
            {bi(
              'Immutable audit trail from PostgreSQL transfer ledger.',
              'ডেটাবেজ ট্রান্সফার লেজার থেকে প্রাপ্ত অডিট ইতিহাস।',
            )}
          </p>
        </div>
        <span className="text-xs text-slate-500 font-semibold">
          {bi('Audit History', 'অডিট হিস্ট্রি')}
        </span>
      </div>

      {loading ? (
        <div className="p-8 text-center text-slate-500 text-xs">
          {bi('Loading transfer history...', 'বদলির ইতিহাস লোড হচ্ছে...')}
        </div>
      ) : historyList.length === 0 ? (
        <div className="p-8 text-center text-slate-500 text-xs">
          {bi('No cross-branch transfers recorded yet.', 'এখনও কোনো আন্তঃশাখা বদলি রেকর্ড হয়নি।')}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase">
              <tr>
                <th className="py-3 px-4">{bi('Student', 'শিক্ষার্থী')}</th>
                <th className="py-3 px-4">{bi('Source Branch', 'উৎপত্তি শাখা')}</th>
                <th className="py-3 px-4">{bi('Destination Branch', 'গন্তব্য শাখা')}</th>
                <th className="py-3 px-4">{bi('Carried Dues', 'বহনকৃত বকেয়া')}</th>
                <th className="py-3 px-4">{bi('Reason', 'কারণ')}</th>
                <th className="py-3 px-4">{bi('Transferred At (Dhaka)', 'তারিখ (ঢাকা)')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {historyList.map((rec) => {
                const studentLabel = rec.student
                  ? `${locale === 'bn' ? rec.student.nameBn || rec.student.nameEn : rec.student.nameEn || rec.student.nameBn} (${rec.student.studentCode || rec.studentId})`
                  : rec.studentId;

                const fromLabel = rec.fromBranch
                  ? `${locale === 'bn' ? rec.fromBranch.nameBn || rec.fromBranch.nameEn : rec.fromBranch.nameEn || rec.fromBranch.nameBn} (${rec.fromBranch.code})`
                  : rec.fromBranchName || rec.fromBranchId;

                const toLabel = rec.toBranch
                  ? `${locale === 'bn' ? rec.toBranch.nameBn || rec.toBranch.nameEn : rec.toBranch.nameEn || rec.toBranch.nameBn} (${rec.toBranch.code})`
                  : rec.toBranchName || rec.toBranchId;

                const duesMinor = rec.duesCarriedOverMinor ?? rec.carriedOverDuesMinorUnits ?? 0;

                return (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {studentLabel}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{fromLabel}</td>
                    <td className="py-3 px-4 font-semibold text-[#2E7D32]">{toLabel}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      ৳{Math.round(duesMinor / 100)}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{rec.reason}</td>
                    <td className="py-3 px-4 text-slate-500">
                      {formatDateTimeDhaka(rec.transferredAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

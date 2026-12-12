'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { CARD_CLASS, type BiHelper, type CertificateRecord } from './types';

interface Props {
  certificates: CertificateRecord[];
  bi: BiHelper;
}

export function CertificatesSummaryCards({ certificates, bi }: Props) {
  const pendingApproval = certificates.filter((c) =>
    ['REQUESTED', 'PENDING', 'REVIEWED'].includes(c.status),
  ).length;
  const readyToIssue = certificates.filter((c) => c.status === 'APPROVED').length;
  const issuedCount = certificates.filter((c) => c.status === 'ISSUED').length;
  const revokedCount = certificates.filter((c) => c.status === 'REVOKED').length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Pending Approval', 'অনুমোদনের অপেক্ষায়')}
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700" data-testid="cert-pending-count">
            {pendingApproval}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Maker-checker verification', 'মেকার-চেকার যাচাই')}
          </p>
        </div>
        <div className="w-10 h-10 bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
          <FileTextIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Approved / To Issue', 'ইস্যুর জন্য প্রস্তুত')}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900" data-testid="cert-approved-count">
            {readyToIssue}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Awaiting serial issuance', 'ক্রমিক নম্বর ইস্যু বাকি')}
          </p>
        </div>
        <div className="w-10 h-10 bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
          <ShieldCheckIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Issued Valid', 'সক্রিয় ইস্যুকৃত')}
          </p>
          <p className="mt-1 text-2xl font-bold text-[#2E7D32]" data-testid="cert-issued-count">
            {issuedCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('QR & serial verified', 'কিউআর ও ক্রমিক যাচাইকৃত')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Revoked', 'বাতিলকৃত')}
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-700" data-testid="cert-revoked-count">
            {revokedCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Invalidated via audit', 'অডিটসহ বাতিলকৃত')}
          </p>
        </div>
        <div className="w-10 h-10 bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
          <AlertTriangleIcon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

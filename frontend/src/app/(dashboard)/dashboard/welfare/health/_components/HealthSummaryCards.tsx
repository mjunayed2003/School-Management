'use client';

import React from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { CARD_CLASS, type BiHelper } from './types';

interface Props {
  studentsCount: number;
  loadedEmergencyCount: number;
  pendingRequestsCount: number;
  canWrite: boolean;
  bi: BiHelper;
}

export function HealthSummaryCards({
  studentsCount,
  loadedEmergencyCount,
  pendingRequestsCount,
  canWrite,
  bi,
}: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Enrolled Students', 'শিক্ষার্থী তালিকা')}
          </p>
          <p data-testid="health-students-count" className="mt-1 text-2xl font-bold text-[#2E7D32]">
            {studentsCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Ready for emergency triage', 'জরুরি ট্রায়াজের জন্য প্রস্তুত')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <FileTextIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Loaded Emergency Cards', 'প্রদর্শিত জরুরি কার্ড')}
          </p>
          <p
            data-testid="health-emergency-count"
            className="mt-1 text-2xl font-bold text-slate-900"
          >
            {loadedEmergencyCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Allergy & guardian contact only', 'শুধু এলার্জি ও জরুরি যোগাযোগ')}
          </p>
        </div>
        <div className="w-10 h-10 bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
          <AlertTriangleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Pending Guardian Requests', 'অপেক্ষমাণ আবেদন')}
          </p>
          <p data-testid="health-requests-count" className="mt-1 text-2xl font-bold text-amber-700">
            {canWrite ? pendingRequestsCount : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {canWrite
              ? bi('Requires health staff review', 'স্বাস্থ্য স্টাফ অনুমোদন সাপেক্ষ')
              : bi('Health officer scope only', 'স্বাস্থ্য কর্মকর্তা নির্ধারিত')}
          </p>
        </div>
        <div className="w-10 h-10 bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
          <CheckCircleIcon className="w-5 h-5" />
        </div>
      </div>

      <div className={`${CARD_CLASS} p-4 flex items-center justify-between`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {bi('Cipher & Access Control', 'সুরক্ষা ও এনক্রিপশন')}
          </p>
          <p className="mt-1 text-sm font-bold text-slate-900">AES-256-GCM</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {bi('Zero cache on student clinical reads', 'ক্লিনিক্যাল রিডে ক্যাশ নিষ্ক্রিয়')}
          </p>
        </div>
        <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
          <ShieldCheckIcon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

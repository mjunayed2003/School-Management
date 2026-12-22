'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { getTenantBaseDomain } from '@/lib/host-config';
import { formatDhakaDate, type LivePlanRequest } from './types';

interface PlanRequestsSectionProps {
  requests: LivePlanRequest[];
  isRefreshing: boolean;
  processingRequestId: string | null;
  onRefresh: () => void;
  onApprove: (reqId: string) => void;
  onReject: (reqId: string, reviewNote: string) => void;
}

export function PlanRequestsSection({
  requests,
  isRefreshing,
  processingRequestId,
  onRefresh,
  onApprove,
  onReject,
}: PlanRequestsSectionProps) {
  const [rejectTarget, setRejectTarget] = useState<LivePlanRequest | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    onReject(rejectTarget.id, rejectNote.trim());
    setRejectTarget(null);
    setRejectNote('');
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200/80 text-indigo-800 text-[11px] font-bold">
            <span>🔔</span>
            <span>
              ইনস্টিটিউট আপগ্রেড অনুরোধ
              {pendingCount > 0 ? ` (${pendingCount.toLocaleString('bn-BD')} পেন্ডিং)` : ''}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1.5">
            প্রতিষ্ঠানের প্ল্যান ও কারিকুলাম প্যাকেজ পরিবর্তনের অনুরোধ
          </h3>
          <p className="text-xs text-slate-500">
            প্রিন্সিপাল বা শিক্ষা প্রতিষ্ঠান কর্তৃক অনুরোধকৃত প্যাকেজ অনুমোদন করলে তাদের পোর্টালে উক্ত কারিকুলাম
            সক্রিয় হবে।
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="text-xs rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold"
        >
          {isRefreshing ? 'লোড হচ্ছে...' : '🔄 রিফ্রেশ'}
        </Button>
      </div>

      {requests.length === 0 ? (
        <div className="p-6 bg-slate-50/80 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
          বর্তমানে কোনো পেন্ডিং বা পূর্বের প্ল্যান অনুরোধ নেই।
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200/70">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200/80 font-bold text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">প্রতিষ্ঠান</th>
                <th className="py-3 px-4">বর্তমান কাঠামো</th>
                <th className="py-3 px-4">অনুরোধকৃত কাঠামো</th>
                <th className="py-3 px-4">আবেদনের কারণ</th>
                <th className="py-3 px-4">তারিখ (ঢাকা)</th>
                <th className="py-3 px-4">অবস্থা</th>
                <th className="py-3 px-4 text-right">পদক্ষেপ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map((req) => (
                <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4">
                    <p className="font-bold text-slate-900">
                      {req.tenant?.nameBn || req.tenant?.name || 'শিক্ষাপ্রতিষ্ঠান'}
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono">
                      {req.tenant?.subdomain || 'unknown'}.{getTenantBaseDomain()}
                    </p>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium whitespace-nowrap">
                      {req.currentType} ({req.currentPlan})
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-900 font-bold whitespace-nowrap">
                      {req.requestedType} ({req.requestedPlan})
                    </span>
                  </td>
                  <td className="py-3 px-4 max-w-xs text-slate-600">
                    {req.reason || 'কোনো বিবরণ প্রদান করা হয়নি'}
                  </td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                    {formatDhakaDate(req.createdAt, true)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {req.status === 'PENDING' && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold border border-amber-200">
                        অপেক্ষমান (Pending)
                      </span>
                    )}
                    {req.status === 'APPROVED' && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                        অনুমোদিত (Approved)
                      </span>
                    )}
                    {req.status === 'REJECTED' && (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold border border-rose-200">
                        বাতিল (Rejected)
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {req.status === 'PENDING' ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => onApprove(req.id)}
                          disabled={processingRequestId === req.id}
                          className="text-xs py-1 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold"
                        >
                          {processingRequestId === req.id ? '...' : 'অনুমোদন দিন'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRejectTarget(req);
                            setRejectNote('');
                          }}
                          disabled={processingRequestId === req.id}
                          className="text-xs py-1 px-2.5 text-rose-700 border-rose-200 hover:bg-rose-50 rounded-lg font-semibold"
                        >
                          বাতিল
                        </Button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 font-medium">নিষ্পন্ন</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rejectTarget && (
        <Modal
          isOpen={true}
          onClose={() => setRejectTarget(null)}
          title="প্ল্যান অনুরোধ প্রত্যাখ্যান করুন"
        >
          <form onSubmit={handleConfirmReject} className="space-y-4 text-xs">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
              <p className="font-bold text-slate-900">
                {rejectTarget.tenant?.nameBn || rejectTarget.tenant?.name || 'শিক্ষাপ্রতিষ্ঠান'}
              </p>
              <p className="text-slate-500">
                অনুরোধ: {rejectTarget.requestedType} ({rejectTarget.requestedPlan})
              </p>
            </div>

            <div>
              <label
                htmlFor="reject-plan-request-note"
                className="block text-slate-700 font-bold mb-1.5"
              >
                প্রত্যাখ্যানের কারণ (ঐচ্ছিক)
              </label>
              <textarea
                id="reject-plan-request-note"
                rows={3}
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="যেমন: অসম্পূর্ণ তথ্য অথবা বকেয়া বিল..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border-slate-200 text-slate-700 font-semibold"
              >
                বন্ধ করুন
              </Button>
              <Button
                type="submit"
                size="sm"
                variant="primary"
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
              >
                প্রত্যাখ্যান নিশ্চিত করুন
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}

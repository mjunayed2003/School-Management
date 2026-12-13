'use client';

import React from 'react';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDate,
  type BiHelper,
  type HealthRequestItem,
} from './types';

interface Props {
  requests: HealthRequestItem[];
  submitting: boolean;
  onReview: (id: string, status: 'APPROVED' | 'REJECTED') => Promise<void>;
  bi: BiHelper;
}

export function HealthRequestsTab({ requests, submitting, onReview, bi }: Props) {
  return (
    <div className={`${CARD_CLASS} p-5 space-y-4`}>
      <div className="border-b border-slate-200 pb-3">
        <h2 className="text-sm font-bold text-slate-900">
          {bi('Guardian Health Update Requests', 'অভিভাবকের স্বাস্থ্য তথ্য সংশোধনের আবেদন')}
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {bi(
            'Guardian proposals never overwrite clinical records directly until approved by designated health staff.',
            'স্বাস্থ্য স্টাফদের যাচাই ও অনুমোদনের আগে অভিভাবকের পাঠানো তথ্য মূল রেকর্ডে যুক্ত হয় না।',
          )}
        </p>
      </div>

      {requests.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 text-sm text-slate-500">
          {bi('No guardian update requests submitted yet.', 'এখনো কোনো আবেদন জমা পড়েনি।')}
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {requests.map((req) => (
            <div
              key={req.id}
              className="py-4 flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center"
            >
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-slate-900">{req.studentName}</span>
                  <span className="text-xs text-slate-500">
                    ({req.requestedByName} · {formatDhakaDate(req.createdAt)})
                  </span>
                </div>

                {Object.keys(req.proposedChanges).length > 0 && (
                  <div className="text-xs text-amber-950 bg-amber-50 p-3 border border-amber-200 space-y-1">
                    {Object.entries(req.proposedChanges).map(([k, v]) => (
                      <p key={k}>
                        <strong className="capitalize">{k}:</strong> {String(v)}
                      </p>
                    ))}
                  </div>
                )}

                {req.reviewNotes && (
                  <p className="text-xs text-slate-600">
                    {bi('Notes:', 'নোট:')} {req.reviewNotes}
                  </p>
                )}
              </div>

              <div className="flex gap-2 shrink-0">
                {req.status === 'PENDING' ? (
                  <>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void onReview(req.id, 'REJECTED')}
                      className={`${OUTLINE_BTN_CLASS} text-rose-700 border-rose-200 hover:bg-rose-50`}
                    >
                      {bi('Reject', 'প্রত্যাখ্যান')}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void onReview(req.id, 'APPROVED')}
                      className={PRIMARY_BTN_CLASS}
                    >
                      {bi('Approve & Merge', 'অনুমোদন ও সংরক্ষণ')}
                    </button>
                  </>
                ) : (
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-none border ${
                      req.status === 'APPROVED'
                        ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/25'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {req.status}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

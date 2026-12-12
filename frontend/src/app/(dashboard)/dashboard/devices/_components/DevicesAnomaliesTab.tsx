'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { formatDateTimeDhaka, type DeviceAnomaly } from './types';

interface DevicesAnomaliesTabProps {
  anomalies: DeviceAnomaly[];
  loading: boolean;
  busyAnomalyId: string | null;
  searchQuery: string;
  statusFilter: string;
  severityFilter: string;
  onSearchQueryChange: (val: string) => void;
  onStatusFilterChange: (val: string) => void;
  onSeverityFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onReviewAnomaly: (
    anomalyId: string,
    status: 'DISMISSED' | 'CONFIRMED_ANOMALY' | 'RESOLVED',
    reviewNotes?: string,
  ) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

export function DevicesAnomaliesTab({
  anomalies,
  loading,
  busyAnomalyId,
  searchQuery,
  statusFilter,
  severityFilter,
  onSearchQueryChange,
  onStatusFilterChange,
  onSeverityFilterChange,
  onApplyFilters,
  onReviewAnomaly,
  bi,
}: DevicesAnomaliesTabProps) {
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  return (
    <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-slate-900">
          {bi(
            `Punch Anomalies & Security Alerts (${anomalies.length})`,
            `অস্বাভাবিক পাঞ্চ ও নিরাপত্তা সতর্কতা (${anomalies.length})`,
          )}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onApplyFilters();
              }
            }}
            placeholder={bi('Search person ID or terminal...', 'আইডি বা ডিভাইস খুঁজুন...')}
            className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-48 focus:outline-none focus:border-[#2E7D32]"
          />
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="">{bi('All Statuses', 'সব স্ট্যাটাস')}</option>
            <option value="PENDING_REVIEW">PENDING_REVIEW</option>
            <option value="CONFIRMED_ANOMALY">CONFIRMED_ANOMALY</option>
            <option value="DISMISSED">DISMISSED</option>
            <option value="RESOLVED">RESOLVED</option>
          </select>
          <select
            value={severityFilter}
            onChange={(e) => onSeverityFilterChange(e.target.value)}
            className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="">{bi('All Severities', 'সব গুরুত্ব')}</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
          <button
            type="button"
            onClick={onApplyFilters}
            className="px-3 py-1.5 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold cursor-pointer"
          >
            {bi('Filter', 'ফিল্টার')}
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 py-4">{bi('Loading anomalies...', 'লোড হচ্ছে...')}</p>
      ) : anomalies.length === 0 ? (
        <p className="text-xs text-[#2E7D32] py-4">
          {bi('No punch anomalies detected.', 'কোনো অস্বাভাবিক পাঞ্চ শনাক্ত হয়নি।')}
        </p>
      ) : (
        <div className="space-y-3">
          {anomalies.map((a) => {
            const reasonText = a.details?.reason || a.description || '';
            const status = a.status || 'PENDING_REVIEW';
            const severity = a.severity || 'MEDIUM';
            return (
              <div
                key={a.id}
                className="p-4 rounded-none border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">{a.anomalyType || 'ANOMALY'}</span>
                      <span
                        className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                          severity === 'HIGH'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {severity}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                          status === 'RESOLVED' || status === 'DISMISSED'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {status}
                      </span>
                    </div>
                    {reasonText && <p className="text-slate-700 mt-1">{reasonText}</p>}
                    <p className="text-[11px] text-slate-500 mt-1">
                      {a.device?.name ? `${a.device.name} (${a.device.location || '-'}) • ` : ''}
                      {a.personId ? `PIN: ${a.personId} • ` : ''}
                      {formatDateTimeDhaka(a.eventTime || a.detectedAt || a.createdAt)}
                    </p>
                    {a.reviewNotes && (
                      <p className="text-[11px] text-slate-600 mt-1 italic">
                        {bi('Review Note:', 'মন্তব্য:')} {a.reviewNotes}
                      </p>
                    )}
                  </div>
                </div>

                <Can anyPermissions={['device.events.review', 'device.manage', 'devices.manage']}>
                  {status === 'PENDING_REVIEW' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                      <input
                        type="text"
                        value={notesById[a.id] ?? ''}
                        onChange={(e) =>
                          setNotesById((prev) => ({ ...prev, [a.id]: e.target.value }))
                        }
                        placeholder={bi('Optional review notes...', 'পর্যালোচনা নোট (ঐচ্ছিক)...')}
                        className="px-2.5 py-1 rounded-none border border-slate-300 bg-white text-xs flex-1 min-w-[180px]"
                      />
                      <button
                        type="button"
                        disabled={busyAnomalyId === a.id}
                        onClick={() =>
                          void onReviewAnomaly(
                            a.id,
                            'RESOLVED',
                            notesById[a.id]?.trim() || undefined,
                          )
                        }
                        className="px-3 py-1 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {bi('Resolve', 'সমাধান করুন')}
                      </button>
                      <button
                        type="button"
                        disabled={busyAnomalyId === a.id}
                        onClick={() =>
                          void onReviewAnomaly(
                            a.id,
                            'DISMISSED',
                            notesById[a.id]?.trim() || undefined,
                          )
                        }
                        className="px-3 py-1 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {bi('Dismiss', 'খারিজ করুন')}
                      </button>
                      <button
                        type="button"
                        disabled={busyAnomalyId === a.id}
                        onClick={() =>
                          void onReviewAnomaly(
                            a.id,
                            'CONFIRMED_ANOMALY',
                            notesById[a.id]?.trim() || undefined,
                          )
                        }
                        className="px-3 py-1 rounded-none border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {bi('Confirm Anomaly', 'অ্যানোমালি নিশ্চিত')}
                      </button>
                    </div>
                  )}
                </Can>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

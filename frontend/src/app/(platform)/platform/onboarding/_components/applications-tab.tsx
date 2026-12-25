'use client';

import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PlatformApplication } from './types';

interface ApplicationsTabProps {
  applications: PlatformApplication[];
  statusFilter: string;
  searchQuery: string;
  isRefreshing: boolean;
  onStatusFilterChange: (status: string) => void;
  onSearchQueryChange: (query: string) => void;
  onOpenDetails: (app: PlatformApplication) => void;
  onMarkContacted: (app: PlatformApplication) => void;
  onOpenApprove: (app: PlatformApplication) => void;
  onOpenReject: (app: PlatformApplication) => void;
}

const STATUS_FILTERS = [
  { key: 'ALL', label: 'সকল আবেদন' },
  { key: 'PENDING', label: 'অপেক্ষমাণ (Pending)' },
  { key: 'CONTACTED', label: 'যোগাযোগ সম্পন্ন' },
  { key: 'APPROVED', label: 'অনুমোদিত' },
  { key: 'REJECTED', label: 'বাতিল' },
];

function getStatusBadge(status: PlatformApplication['status']) {
  if (status === 'APPROVED') {
    return {
      label: 'অনুমোদিত (Approved)',
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (status === 'CONTACTED') {
    return {
      label: 'যোগাযোগ সম্পন্ন',
      color: 'bg-blue-50 text-blue-700 border-blue-200',
    };
  }
  if (status === 'REJECTED') {
    return {
      label: 'বাতিল (Rejected)',
      color: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }
  if (status === 'SPAM') {
    return {
      label: 'স্প্যাম (Spam)',
      color: 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }
  return {
    label: 'অপেক্ষমাণ (Pending)',
    color: 'bg-amber-50 text-amber-800 border-amber-200',
  };
}

export function ApplicationsTab({
  applications,
  statusFilter,
  searchQuery,
  isRefreshing,
  onStatusFilterChange,
  onSearchQueryChange,
  onOpenDetails,
  onMarkContacted,
  onOpenApprove,
  onOpenReject,
}: ApplicationsTabProps) {
  return (
    <div className="space-y-5">
      {/* Filters Bar */}
      <div className="p-4 sm:p-5 bg-white rounded-2xl border border-slate-200/70 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => onStatusFilterChange(f.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                statusFilter === f.key
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="w-full md:w-64">
          <Input
            placeholder="প্রতিষ্ঠান বা জেলা খুঁজুন..."
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            className="h-9 text-xs bg-slate-50 border-slate-200 rounded-xl"
          />
        </div>
      </div>

      {/* Applications List */}
      {isRefreshing && applications.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200/70 shadow-sm">
          <p className="text-xs font-bold text-slate-500">আবেদনসমূহ লোড করা হচ্ছে...</p>
        </div>
      ) : applications.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200/70 shadow-sm">
          <span className="text-4xl block mb-2">📋</span>
          <h4 className="text-base font-bold text-slate-800">কোনো আবেদন পাওয়া যায়নি</h4>
          <p className="text-xs text-slate-500 mt-1">
            পাবলিক পোর্টাল (
            <Link href="/apply" className="text-blue-600 underline font-semibold">
              /apply
            </Link>
            ) থেকে প্রতিষ্ঠান আবেদন করলে এখানে প্রদর্শিত হবে।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {applications.map((app) => {
            const statusBadge = getStatusBadge(app.status);
            return (
              <div
                key={app.id}
                className="p-6 bg-white rounded-2xl border border-slate-200/70 shadow-sm space-y-4 hover:border-slate-300 transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-slate-900">
                        {app.nameBn || app.nameEn}
                      </h4>
                      {(app.institutionTypes && app.institutionTypes.length > 0
                        ? app.institutionTypes
                        : [app.institutionType]
                      ).map((typeCode) => (
                        <span
                          key={typeCode}
                          className="text-[10px] px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold"
                        >
                          {typeCode}
                        </span>
                      ))}
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${statusBadge.color}`}
                      >
                        {statusBadge.label}
                      </span>
                    </div>
                    {app.nameEn && app.nameBn && (
                      <p className="text-xs text-slate-400 font-medium mt-0.5">{app.nameEn}</p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenDetails(app)}
                      className="h-8 text-xs font-semibold rounded-xl border-slate-200 text-slate-700"
                    >
                      বিস্তারিত ও যোগাযোগ
                    </Button>

                    {app.status === 'PENDING' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onMarkContacted(app)}
                        className="h-8 text-xs font-bold rounded-xl text-blue-700 border-blue-200 bg-blue-50/50 hover:bg-blue-50"
                      >
                        যোগাযোগ চিহ্নিত করুন
                      </Button>
                    )}

                    {(app.status === 'PENDING' || app.status === 'CONTACTED') && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => onOpenApprove(app)}
                          className="h-8 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                        >
                          ✓ অনুমোদন ও টেন্যান্ট তৈরি
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onOpenReject(app)}
                          className="h-8 text-xs font-bold rounded-xl text-rose-700 border-rose-200 hover:bg-rose-50"
                        >
                          বাতিল করুন
                        </Button>
                      </>
                    )}

                    {app.status === 'APPROVED' && (
                      <Link
                        href="/platform/tenants"
                        className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold inline-flex items-center gap-1"
                      >
                        <span>সক্রিয় টেন্যান্ট দেখুন</span>
                        <span>&rarr;</span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200/60 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[11px]">জেলা</span>
                    <span className="font-bold text-slate-800">{app.district || 'উল্লেখ নেই'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">শিক্ষার্থী সংখ্যা</span>
                    <span className="font-bold font-mono text-slate-800">
                      {app.studentCountEstimate ? `${app.studentCountEstimate} জন` : 'নির্দিষ্ট নয়'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">যোগাযোগকারী</span>
                    <span className="font-bold text-slate-800">
                      {app.contactName} ({app.contactRole})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">পছন্দের প্যাকেজ</span>
                    <span className="font-bold text-blue-700 uppercase">{app.preferredPlan}</span>
                  </div>
                </div>

                {app.rejectionReason && (
                  <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-800">
                    <span className="font-bold">বাতিলের কারণ: </span>
                    <span>{app.rejectionReason}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

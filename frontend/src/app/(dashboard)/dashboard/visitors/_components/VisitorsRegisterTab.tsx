'use client';

import React from 'react';
import { Can } from '@/components/auth/can';
import {
  formatTimeShort,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type VisitorLogItem,
} from './types';

interface VisitorsRegisterTabProps {
  visitors: VisitorLogItem[];
  loading: boolean;
  submitting: boolean;
  searchQuery: string;
  statusFilter: string;
  dateFilter: string;
  onSearchQueryChange: (val: string) => void;
  onStatusFilterChange: (val: string) => void;
  onDateFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onResetFilters: () => void;
  onOpenCheckIn: (visitor: VisitorLogItem) => void;
  onCheckOut: (visitorId: string) => Promise<void>;
  onCancelVisitor: (visitorId: string) => Promise<void>;
  onOpenBadge: (visitorId: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'CHECKED_IN':
      return 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30';
    case 'PRE_REGISTERED':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'DENIED':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'CANCELLED':
      return 'bg-slate-100 text-slate-500 border-slate-300';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function VisitorsRegisterTab({
  visitors,
  loading,
  submitting,
  searchQuery,
  statusFilter,
  dateFilter,
  onSearchQueryChange,
  onStatusFilterChange,
  onDateFilterChange,
  onApplyFilters,
  onResetFilters,
  onOpenCheckIn,
  onCheckOut,
  onCancelVisitor,
  onOpenBadge,
  bi,
}: VisitorsRegisterTabProps) {
  return (
    <div className="space-y-4">
      {/* Search & Filter Strip */}
      <div className="bg-white p-4 rounded-none border border-slate-200 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
          <div>
            <label
              htmlFor="visitor-search-input"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {bi('Search Visitor', 'দর্শনার্থী খুঁজুন')}
            </label>
            <input
              id="visitor-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onApplyFilters();
                }
              }}
              placeholder={bi('Name, phone, badge, purpose...', 'নাম, ফোন, ব্যাজ বা উদ্দেশ্য...')}
              className="w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#2E7D32]"
            />
          </div>

          <div>
            <label
              htmlFor="visitor-status-filter"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {bi('Status Filter', 'অবস্থা ফিল্টার')}
            </label>
            <select
              id="visitor-status-filter"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="ALL">{bi('All', 'সকল')}</option>
              <option value="PRE_REGISTERED">{bi('Pre-Registered', 'পূর্ব-নিবন্ধিত')}</option>
              <option value="CHECKED_IN">{bi('Checked In', 'ভেতরে')}</option>
              <option value="CHECKED_OUT">{bi('Checked Out', 'প্রস্থান')}</option>
              <option value="DENIED">{bi('Denied (Blacklisted)', 'প্রবেশ নিষিদ্ধ')}</option>
              <option value="CANCELLED">{bi('Cancelled', 'বাতিল')}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="visitor-date-filter"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {bi('Date Filter', 'তারিখ ফিল্টার')}
            </label>
            <input
              id="visitor-date-filter"
              type="date"
              value={dateFilter}
              onChange={(e) => onDateFilterChange(e.target.value)}
              className="w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#2E7D32]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={onApplyFilters} className={PRIMARY_BTN_CLASS}>
            {bi('Filter', 'খুঁজুন')}
          </button>
          {(searchQuery || statusFilter !== 'ALL' || dateFilter) && (
            <button type="button" onClick={onResetFilters} className={OUTLINE_BTN_CLASS}>
              {bi('Reset', 'রিসেট')}
            </button>
          )}
        </div>
      </div>

      {/* Visitors Table */}
      <div className="bg-white rounded-none border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            {bi('Loading visitor register...', 'দর্শনার্থী রেজিস্টার লোড হচ্ছে...')}
          </div>
        ) : visitors.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            {bi(
              'No visitors recorded yet. Click "+ New Walk-in Visitor" to register a visitor.',
              'এখনো কোনো দর্শনার্থী নিবন্ধিত হয়নি। নতুন দর্শনার্থী যোগ করতে "+ নতুন ওয়াক-ইন দর্শনার্থী" ক্লিক করুন।',
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">{bi('Visitor Details', 'দর্শনার্থীর তথ্য')}</th>
                  <th className="py-2.5 px-3">{bi('Purpose & Host', 'উদ্দেশ্য ও হোস্ট')}</th>
                  <th className="py-2.5 px-3">{bi('Entry / Exit Time', 'প্রবেশ / প্রস্থান')}</th>
                  <th className="py-2.5 px-3">{bi('Status', 'অবস্থা')}</th>
                  <th className="py-2.5 px-3">{bi('Badge ID', 'ব্যাজ আইডি')}</th>
                  <th className="py-2.5 px-3 text-right">{bi('Actions', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visitors.map((v) => (
                  <tr key={v.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3">
                      <p className="font-bold text-slate-900">{v.visitorName}</p>
                      <p className="text-[11px] text-slate-600 font-mono">{v.phone}</p>
                      {v.maskedIdNumber && (
                        <p className="text-[10px] text-slate-400">
                          {v.idType || 'ID'}: {v.maskedIdNumber}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-slate-800">{v.purpose}</p>
                      {(v.hostName || v.hostDepartment) && (
                        <p className="text-[11px] text-slate-500">
                          {[v.hostName, v.hostDepartment].filter(Boolean).join(' • ')}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-600">
                      <p>
                        {bi('In:', 'প্রবেশ:')} {formatTimeShort(v.checkedInAt)}
                      </p>
                      <p>
                        {bi('Out:', 'প্রস্থান:')} {formatTimeShort(v.checkedOutAt)}
                      </p>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 border text-[10px] font-bold rounded-none ${getStatusBadgeClass(
                          v.status,
                        )}`}
                      >
                        {v.status === 'CHECKED_IN'
                          ? bi('Checked In (Inside)', 'ভেতরে (Checked In)')
                          : v.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#2E7D32]">
                      {v.badgeNumber || bi('Not Issued', 'ইস্যু হয়নি')}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {v.status === 'PRE_REGISTERED' && (
                          <>
                            <Can anyPermissions={['visitor.log']}>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => onOpenCheckIn(v)}
                                className="px-2.5 py-1 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {bi('Check In', 'প্রবেশ করান')}
                              </button>
                            </Can>
                            <Can anyPermissions={['visitor.log', 'visitor.manage']}>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void onCancelVisitor(v.id)}
                                className="px-2.5 py-1 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {bi('Cancel', 'বাতিল')}
                              </button>
                            </Can>
                          </>
                        )}
                        {v.status === 'CHECKED_IN' && (
                          <>
                            {v.badgeNumber && (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void onOpenBadge(v.id)}
                                className="px-2.5 py-1 rounded-none border border-[#2E7D32]/30 bg-[#EDF7EE] hover:bg-emerald-100 text-[#2E7D32] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {bi('Badge', 'ব্যাজ')}
                              </button>
                            )}
                            <Can anyPermissions={['visitor.log']}>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void onCheckOut(v.id)}
                                className="px-2.5 py-1 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {bi('Check Out', 'প্রস্থান করান')}
                              </button>
                            </Can>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

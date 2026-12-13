'use client';

import React from 'react';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  SECTION_HEADER_CLASS,
  formatDateTimeDhaka,
  type TicketItem,
  type TicketStatus,
} from './types';

interface SupportTicketsTableProps {
  bi: (en: string, bn: string) => string;
  tickets: TicketItem[];
  total: number;
  page: number;
  totalPages: number;
  statusFilter: string;
  categoryFilter: string;
  isLoading: boolean;
  onStatusFilterChange: (next: string) => void;
  onCategoryFilterChange: (next: string) => void;
  onPageChange: (nextPage: number) => void;
  onOpenConversation: (ticket: TicketItem) => void;
  onOpenRating: (ticket: TicketItem) => void;
}

export function SupportTicketsTable({
  bi,
  tickets,
  total,
  page,
  totalPages,
  statusFilter,
  categoryFilter,
  isLoading,
  onStatusFilterChange,
  onCategoryFilterChange,
  onPageChange,
  onOpenConversation,
  onOpenRating,
}: SupportTicketsTableProps) {
  const renderStatusBadge = (status: TicketStatus) => {
    if (status === 'RESOLVED' || status === 'CLOSED') {
      return (
        <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
          {status === 'CLOSED'
            ? bi('Closed', 'বন্ধ (Closed)')
            : bi('Resolved', 'মীমাংসিত (Resolved)')}
        </span>
      );
    }
    if (status === 'IN_PROGRESS') {
      return (
        <span className="px-2 py-0.5 text-[10px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
          {bi('In Progress', 'চলমান (In Progress)')}
        </span>
      );
    }
    if (status === 'WAITING_ON_CUSTOMER') {
      return (
        <span className="px-2 py-0.5 text-[10px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
          {bi('Waiting on You', 'আপনার উত্তরের অপেক্ষায়')}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        {bi('Open', 'নতুন (Open)')}
      </span>
    );
  };

  return (
    <div className={CARD_CLASS}>
      <div className={SECTION_HEADER_CLASS}>
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-bold text-slate-900">
            {bi('Support Ticket Ledger', 'সাপোর্ট টিকিটসমূহ')}
          </h3>
          <span className="text-xs text-slate-500 font-mono">
            {bi(`Total ${total}`, `মোট ${total}টি`)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={bi('Filter by status', 'অবস্থা ফিল্টার')}
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="">{bi('All Statuses', 'সকল অবস্থা')}</option>
            <option value="OPEN">{bi('Open', 'নতুন (Open)')}</option>
            <option value="IN_PROGRESS">{bi('In Progress', 'চলমান')}</option>
            <option value="WAITING_ON_CUSTOMER">{bi('Waiting on You', 'অপেক্ষমাণ')}</option>
            <option value="RESOLVED">{bi('Resolved', 'মীমাংসিত')}</option>
            <option value="CLOSED">{bi('Closed', 'বন্ধ')}</option>
          </select>

          <select
            aria-label={bi('Filter by category', 'ক্যাটাগরি ফিল্টার')}
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="">{bi('All Categories', 'সকল ক্যাটাগরি')}</option>
            <option value="ACADEMICS">{bi('Academics', 'একাডেমিক')}</option>
            <option value="BILLING">{bi('Billing', 'বিলিং')}</option>
            <option value="TECHNICAL">{bi('Technical', 'কারিগরি')}</option>
            <option value="ACCOUNT">{bi('Account & 2FA', 'অ্যাকাউন্ট')}</option>
            <option value="FEATURE_REQUEST">{bi('Feature Request', 'ফিচার অনুরোধ')}</option>
            <option value="OTHER">{bi('Other', 'অন্যান্য')}</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {bi('Loading support tickets...', 'সাপোর্ট টিকিট লোড হচ্ছে...')}
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {bi(
              'No support tickets found. Click "+ New Support Ticket" if you need assistance.',
              'কোনো সাপোর্ট টিকিট পাওয়া যায়নি। সহায়তার প্রয়োজন হলে "+ নতুন সাপোর্ট টিকিট" বাটনে ক্লিক করুন।',
            )}
          </div>
        ) : (
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold">
              <tr>
                <th className="px-4 py-3">{bi('Ticket Number', 'টিকিট নম্বর')}</th>
                <th className="px-4 py-3">{bi('Subject', 'বিষয়')}</th>
                <th className="px-4 py-3">{bi('Category', 'ক্যাটাগরি')}</th>
                <th className="px-4 py-3">{bi('Priority & SLA', 'অগ্রাধিকার ও SLA')}</th>
                <th className="px-4 py-3">{bi('Status', 'অবস্থা')}</th>
                <th className="px-4 py-3">{bi('Updated (Dhaka)', 'সর্বশেষ আপডেট')}</th>
                <th className="px-4 py-3 text-right">{bi('Action', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {tickets.map((tkt) => {
                const slaBreached = Boolean(
                  tkt.slaResolutionBreached || tkt.slaFirstResponseBreached,
                );
                return (
                  <tr key={tkt.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-[#2E7D32]">
                      {tkt.ticketNumber}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate font-semibold text-slate-900">
                      {tkt.subject}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-100 border border-slate-200 text-slate-700">
                        {tkt.category}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-bold border ${
                          tkt.priority === 'HIGH' || tkt.priority === 'URGENT'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {tkt.priority}
                      </span>
                      {slaBreached ? (
                        <span className="ml-1.5 inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-red-100 text-red-800 border border-red-300">
                          {bi('SLA Alert', 'SLA অতিক্রান্ত')}
                        </span>
                      ) : tkt.slaTargetResolutionAt ? (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {bi('SLA:', 'লক্ষ্য:')} {formatDateTimeDhaka(tkt.slaTargetResolutionAt)}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">{renderStatusBadge(tkt.status)}</td>
                    <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                      {formatDateTimeDhaka(tkt.updatedAt || tkt.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenConversation(tkt)}
                          className={OUTLINE_BTN_CLASS}
                        >
                          {bi('Conversation', 'কথোপকথন')}
                        </button>

                        {(tkt.status === 'RESOLVED' || tkt.status === 'CLOSED') &&
                        !tkt.satisfactionRating ? (
                          <button
                            type="button"
                            onClick={() => onOpenRating(tkt)}
                            className={PRIMARY_BTN_CLASS}
                          >
                            {bi('Rate', 'রেটিং দিন')}
                          </button>
                        ) : null}

                        {tkt.satisfactionRating != null && tkt.satisfactionRating > 0 ? (
                          <span className="text-amber-600 font-bold text-xs">
                            {`${tkt.satisfactionRating}/5 ★`}
                          </span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 ? (
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>{bi(`Page ${page} of ${totalPages}`, `পৃষ্ঠা ${page} / ${totalPages}`)}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || isLoading}
              onClick={() => onPageChange(page - 1)}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Previous', 'পূর্ববর্তী')}
            </button>
            <button
              type="button"
              disabled={page >= totalPages || isLoading}
              onClick={() => onPageChange(page + 1)}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Next', 'পরবর্তী')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

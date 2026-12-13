'use client';

import React from 'react';
import { CARD_CLASS, type WebhookDeliveryItem } from './types';

interface WebhookDeliveriesTableProps {
  deliveries: WebhookDeliveryItem[];
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
}

export function WebhookDeliveriesTable({ deliveries, locale, bi }: WebhookDeliveriesTableProps) {
  const dateLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

  return (
    <div className={`${CARD_CLASS} overflow-hidden`}>
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">
          {bi('Recent Webhook Delivery Logs', 'রিসেন্ট ওয়েবহুক ডেলিভারি লগ')}
        </h3>
        <span className="text-xs text-slate-500 font-mono">
          {bi(`Total records: ${deliveries.length}`, `মোট রেকর্ড: ${deliveries.length}টি`)}
        </span>
      </div>

      <div className="overflow-x-auto">
        {deliveries.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {bi('No webhook delivery attempts recorded yet.', 'এখনো কোনো ওয়েবহুক ডেলিভারি লগ নেই।')}
          </div>
        ) : (
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">{bi('Event Type', 'ইভেন্ট টাইপ')}</th>
                <th className="px-4 py-3">{bi('Endpoint URL', 'এন্ডপয়েন্ট ইউআরএল')}</th>
                <th className="px-4 py-3">{bi('Status', 'অবস্থা')}</th>
                <th className="px-4 py-3">{bi('HTTP Status', 'এইচটিটিপি স্ট্যাটাস')}</th>
                <th className="px-4 py-3">{bi('Latency', 'বিলম্ব (Latency)')}</th>
                <th className="px-4 py-3">{bi('Delivered At', 'ডেলিভারির সময়')}</th>
                <th className="px-4 py-3">{bi('Payload Preview', 'পেলোড প্রিভিউ')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {deliveries.map((del) => {
                const isOk = del.status === 'DELIVERED' || del.status === 'SUCCESS';
                const isErr = del.status === 'FAILED' || del.status === 'DEAD_LETTER';
                return (
                  <tr key={del.id} className="hover:bg-[#EDF7EE]/50">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      {del.eventType}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-xs truncate">
                      {del.endpoint?.url ?? del.endpointId}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold border ${
                          isOk
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : isErr
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {del.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-700">
                      {del.statusCode
                        ? `${del.statusCode}${del.statusCode < 300 ? ' OK' : ''}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {del.requestDurationMs != null ? `${del.requestDurationMs}ms` : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {new Date(del.createdAt).toLocaleString(dateLocale, {
                        timeZone: 'Asia/Dhaka',
                      })}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-slate-500 max-w-xs truncate">
                      {del.errorMessage
                        ? del.errorMessage
                        : del.payload
                          ? JSON.stringify(del.payload)
                          : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

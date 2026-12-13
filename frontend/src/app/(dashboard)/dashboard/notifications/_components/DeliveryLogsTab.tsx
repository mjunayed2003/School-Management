'use client';

import React from 'react';
import { CARD_CLASS, type NotificationLogItem } from './types';

interface DeliveryLogsTabProps {
  sendLogs: NotificationLogItem[];
  numberLocale: string;
  bi: (en: string, bn: string) => string;
}

export function DeliveryLogsTab({ sendLogs, numberLocale, bi }: DeliveryLogsTabProps) {
  return (
    <div className={`${CARD_CLASS} overflow-hidden`}>
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900">
          {bi('SMS Dispatch & Delivery Logs', 'এসএমএস প্রেরণ ও ডেলিভারি লগ')}
        </h2>
        <span className="text-xs font-mono text-slate-500">
          {bi(`Total ${sendLogs.length}`, `মোট ${sendLogs.length}টি`)}
        </span>
      </div>

      <div className="overflow-x-auto">
        {sendLogs.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            {bi(
              'No SMS or email dispatch logs recorded yet.',
              'এখনো কোনো এসএমএস বা ইমেইল প্রেরণ লগ নেই।',
            )}
          </p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">{bi('Time', 'সময়')}</th>
                <th className="py-2.5 px-4 font-semibold">
                  {bi('Recipient (Masked)', 'প্রাপক (Masked)')}
                </th>
                <th className="py-2.5 px-4 font-semibold">{bi('Channel', 'চ্যানেল')}</th>
                <th className="py-2.5 px-4 font-semibold text-center">
                  {bi('Segments', 'সেগমেন্ট')}
                </th>
                <th className="py-2.5 px-4 font-semibold">
                  {bi('Delivery Status', 'ডেলিভারি স্ট্যাটাস')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sendLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#EDF7EE]/50">
                  <td className="py-2.5 px-4 font-mono text-slate-500">
                    {new Date(log.createdAt).toLocaleString(numberLocale, {
                      timeZone: 'Asia/Dhaka',
                    })}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                    {log.recipientMasked}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700 font-mono">{log.channel}</td>
                  <td className="py-2.5 px-4 text-center font-mono font-semibold">
                    {log.segmentCount}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 border ${
                        log.status === 'DELIVERED' || log.status === 'SENT'
                          ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                          : log.status === 'FAILED'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

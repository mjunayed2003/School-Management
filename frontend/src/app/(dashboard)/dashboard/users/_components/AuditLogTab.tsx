'use client';

import React, { useState } from 'react';
import { CARD_CLASS, INPUT_CLASS, type AuditLogEntry } from './types';

interface AuditLogTabProps {
  auditLogs: AuditLogEntry[];
  bi: (en: string, bn: string) => string;
}

export function AuditLogTab({ auditLogs, bi }: AuditLogTabProps) {
  const [filterAction, setFilterAction] = useState('');

  const filtered = auditLogs.filter(
    (a) =>
      !filterAction.trim() || a.action.toLowerCase().includes(filterAction.trim().toLowerCase()),
  );

  return (
    <div className={`${CARD_CLASS} overflow-hidden`}>
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Central Audit Trail (Audit Logs)', 'সেন্ট্রাল অডিট ট্রেইল (Audit Logs)')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Every sensitive change and PII reveal is preserved via a tamper-evident hash chain',
              'প্রতিটি সংবেদনশীল পরিবর্তন ও পিআইআই উন্মোচন হ্যাশ-চেইন দ্বারা সংরক্ষিত',
            )}
          </p>
        </div>
        <div className="w-full sm:w-64">
          <input
            type="search"
            aria-label={bi('Filter by Action', 'অ্যাকশন দিয়ে ফিল্টার করুন')}
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            placeholder={bi('Filter by action (e.g. LOGIN)...', 'অ্যাকশন খুঁজুন (যেমন: LOGIN)...')}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            {bi('No audit log records found yet.', 'এখনো কোনো অডিট লগ রেকর্ড পাওয়া যায়নি।')}
          </p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">{bi('Timestamp', 'টাইমস্ট্যাম্প')}</th>
                <th className="py-2.5 px-4 font-semibold">{bi('Action', 'অ্যাকশন')}</th>
                <th className="py-2.5 px-4 font-semibold">{bi('Target Entity', 'লক্ষ্য এনটিটি')}</th>
                <th className="py-2.5 px-4 font-semibold">
                  {bi('User & Role', 'ব্যবহারকারী ও রোল')}
                </th>
                <th className="py-2.5 px-4 font-semibold">{bi('IP Address', 'আইপি ঠিকানা')}</th>
                <th className="py-2.5 px-4 font-semibold">
                  {bi('Description / Details', 'বিবরণ / ডিটেইলস')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-[#EDF7EE]/50">
                  <td className="py-2.5 px-4 font-mono text-slate-500">{log.timestamp}</td>
                  <td className="py-2.5 px-4">
                    <span className="font-mono font-bold text-[11px] bg-slate-100 text-slate-900 border border-slate-200 px-2 py-0.5">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-800">{log.entityName}</td>
                  <td className="py-2.5 px-4">
                    <p className="font-medium text-slate-900">{log.actorEmail}</p>
                    <p className="text-[10px] text-slate-500 font-mono">{log.actorRole}</p>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{log.ipAddress}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-700 max-w-xs">{log.diffSummary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

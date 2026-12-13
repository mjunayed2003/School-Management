'use client';

import React from 'react';
import { CARD_CLASS, formatDateTimeDhaka, type GovTemplateOption } from './types';

interface GovPreviewSectionProps {
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
  institutionName: string;
  currentTemplate: GovTemplateOption;
  previewColumns: string[];
  previewRows: Record<string, unknown>[];
  previewNotice: string | null;
}

export function GovPreviewSection({
  bi,
  institutionName,
  currentTemplate,
  previewColumns,
  previewRows,
  previewNotice,
}: GovPreviewSectionProps) {
  return (
    <div className={`${CARD_CLASS} overflow-hidden`} data-testid="gov-preview-section">
      <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-xs uppercase tracking-wider">
          {bi(
            'Official Metadata Header & Export Preview',
            'সরকারি মেটাডাটা হেডার ও এক্সপোর্ট প্রিভিউ',
          )}
        </h2>
        <span className="text-[11px] text-emerald-300 font-mono">UTF-8 BOM Encoded</span>
      </div>

      <div className="bg-slate-800 text-emerald-300 p-4 font-mono text-xs space-y-1 border-b border-slate-700">
        <div>
          # GOVERNMENT OF THE PEOPLE&apos;S REPUBLIC OF BANGLADESH - {currentTemplate.authority}
        </div>
        <div># Institution: {institutionName}</div>
        <div>
          # Report: {currentTemplate.nameEn} | Generated (Dhaka): {formatDateTimeDhaka()}
        </div>
      </div>

      {previewNotice ? (
        <div className="px-4 py-2 bg-[#EDF7EE] border-b border-[#2E7D32]/20 text-[11px] text-[#2E7D32] font-medium">
          {previewNotice}
        </div>
      ) : null}

      {previewRows.length === 0 ? (
        <div className="p-8 text-center text-slate-500 text-xs">
          {bi(
            'Click "Generate Mapping Preview" above to load live institution records.',
            'ডাটাবেজ থেকে ম্যাপড তথ্য দেখতে উপরের "ম্যাপিং প্রিভিউ তৈরি করুন" বাটনে ক্লিক করুন।',
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table
            className="min-w-full divide-y divide-slate-200 text-xs text-left"
            data-testid="gov-rendered-table"
          >
            <thead className="bg-slate-50 text-slate-700 font-semibold uppercase">
              <tr>
                {previewColumns.map((col) => (
                  <th key={col} className="py-2.5 px-4 whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {previewRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {previewColumns.map((col) => (
                    <td key={col} className="py-2.5 px-4 whitespace-nowrap text-slate-800">
                      {row[col] !== undefined && row[col] !== null ? String(row[col]) : 'N/A'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { FileTextIcon, ShieldCheckIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  PRIMARY_BTN_CLASS,
  SECTION_HEADER_CLASS,
  type FormFillupWindow,
} from './types';

interface FormFillupExportTabProps {
  bi: (en: string, bn: string) => string;
  windows: FormFillupWindow[];
  exporting: boolean;
  onExportBoardSubmission: (windowId: string, format: 'CSV' | 'XLSX') => Promise<void>;
}

export function FormFillupExportTab({
  bi,
  windows,
  exporting,
  onExportBoardSubmission,
}: FormFillupExportTabProps) {
  const [selectedWindowId, setSelectedWindowId] = useState<string>(windows[0]?.id ?? '');
  const [exportFormat, setExportFormat] = useState<'CSV' | 'XLSX'>('CSV');

  const resolvedWindowId = selectedWindowId || windows[0]?.id || '';

  return (
    <div className={`${CARD_CLASS} max-w-2xl`}>
      <div className={SECTION_HEADER_CLASS}>
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Board Submission Export & Checksum', 'বোর্ড সাবমিশন এক্সপোর্ট ও চেকসাম')}
          </h2>
          <p className="text-xs text-slate-500">
            {bi(
              'Download formula-sanitized records with SHA-256 integrity hash.',
              'ফর্মুলা-ইনজেকশন সুরক্ষিত ফাইল এবং SHA-256 হ্যাশসহ ডাউনলোড করুন।',
            )}
          </p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div className="p-3.5 bg-[#EDF7EE] border border-[#2E7D32]/30 text-xs text-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-[#2E7D32]">
            <ShieldCheckIcon className="w-4 h-4" />
            <span>এক্সপোর্ট অডিট ও ওয়াটারমার্ক নোটিশ (Security Notice)</span>
          </div>
          <p className="text-slate-700 leading-relaxed">
            শিক্ষা বোর্ড এক্সপোর্টে শিক্ষার্থীদের সংবেদনশীল রেজিস্ট্রেশন তথ্য অন্তর্ভুক্ত থাকে। প্রতিটি এক্সপোর্ট
            কার্যক্রম স্বয়ংক্রিয়ভাবে অডিট লগ, SHA-256 ফাইল হ্যাশ এবং আপনার ইউজার ওয়াটারমার্কসহ সংরক্ষণ করা
            হয়।
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS} htmlFor="export-window-select">
              {bi('Form Fill-Up Window', 'ফর্ম ফিলাপ উইন্ডো নির্বাচন')}
            </label>
            <select
              id="export-window-select"
              value={resolvedWindowId}
              onChange={(e) => setSelectedWindowId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">
                {bi('-- Select Exam Window --', '-- পরীক্ষার উইন্ডো নির্বাচন করুন --')}
              </option>
              {windows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title} ({w.examType})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS} htmlFor="export-format-select">
              {bi('Export Format', 'ফাইলের ধরন')}
            </label>
            <select
              id="export-format-select"
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as 'CSV' | 'XLSX')}
              className={INPUT_CLASS}
            >
              <option value="CSV">CSV (Board Standard)</option>
              <option value="XLSX">XLSX / Spreadsheet Safe</option>
            </select>
          </div>
        </div>

        <Can
          permission="formfillup.export"
          fallback={
            <p className="text-xs text-red-600 font-medium">
              {bi(
                'You do not have board submission export permission.',
                'বোর্ড সাবমিশন এক্সপোর্ট করার অনুমতি আপনার নেই।',
              )}
            </p>
          }
        >
          <button
            type="button"
            disabled={!resolvedWindowId || exporting}
            onClick={() => void onExportBoardSubmission(resolvedWindowId, exportFormat)}
            className={PRIMARY_BTN_CLASS}
          >
            <FileTextIcon className="w-4 h-4" />
            {exporting
              ? bi('Generating Export...', 'এক্সপোর্ট তৈরি হচ্ছে...')
              : bi('Generate & Download Board CSV', 'বোর্ড এক্সপোর্ট ডাউনলোড করুন')}
          </button>
        </Can>
      </div>
    </div>
  );
}

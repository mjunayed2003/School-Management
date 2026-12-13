'use client';

import React from 'react';
import { LockIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  type BiHelper,
  type StudentDirectoryItem,
} from './types';

interface Props {
  students: StudentDirectoryItem[];
  searchQuery: string;
  loadingEditId: string | null;
  onSearchChange: (q: string) => void;
  onOpenEditor: (student: StudentDirectoryItem) => Promise<void>;
  bi: BiHelper;
}

export function HealthEditorTab({
  students,
  searchQuery,
  loadingEditId,
  onSearchChange,
  onOpenEditor,
  bi,
}: Props) {
  return (
    <div className={`${CARD_CLASS} p-5 space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Full Clinical Health Record Register', 'সম্পূর্ণ ক্লিনিক্যাল হেলথ রেকর্ড রেজিস্টার')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Allergies, chronic conditions, medications, vaccinations, and physician records are encrypted with AES-256-GCM.',
              'সকল এলার্জি, দীর্ঘমেয়াদী রোগ, ওষুধ, টিকা ও চিকিৎসকের তথ্য AES-256-GCM দ্বারা এনক্রিপ্ট থাকে।',
            )}
          </p>
        </div>
        <div className="w-full sm:w-64">
          <label
            htmlFor="health-editor-search"
            className="block text-[11px] font-semibold text-slate-600 mb-1"
          >
            {bi('Filter Students', 'শিক্ষার্থী ফিল্টার')}
          </label>
          <input
            id="health-editor-search"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={bi('Search name or ID...', 'নাম বা আইডি খুঁজুন...')}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {students.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200">
          {bi('No matching students found.', 'কোনো শিক্ষার্থী পাওয়া যায়নি।')}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="py-3 px-3">{bi('Student Code', 'শিক্ষার্থী কোড')}</th>
                <th className="py-3 px-3">{bi('Student Name', 'শিক্ষার্থীর নাম')}</th>
                <th className="py-3 px-3">{bi('Blood Group', 'রক্তের গ্রুপ')}</th>
                <th className="py-3 px-3 text-right">{bi('Clinical Record', 'ক্লিনিক্যাল রেকর্ড')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {students.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-3 font-mono font-bold text-[#2E7D32]">
                    {s.studentCode || s.id.slice(0, 8)}
                  </td>
                  <td className="py-3 px-3 font-semibold text-slate-900">
                    {s.nameBn || s.nameEn || 'Student'}
                  </td>
                  <td className="py-3 px-3 font-mono font-semibold text-slate-700">
                    {s.bloodGroup || '—'}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      disabled={loadingEditId === s.id}
                      onClick={() => void onOpenEditor(s)}
                      className={`${OUTLINE_BTN_CLASS} py-1 px-3 text-[11px]`}
                    >
                      <LockIcon className="w-3 h-3 text-[#2E7D32]" />
                      {loadingEditId === s.id
                        ? bi('Decrypting...', 'লোড হচ্ছে...')
                        : bi('Open & Edit Record', 'রেকর্ড খুলুন ও সম্পাদনা করুন')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

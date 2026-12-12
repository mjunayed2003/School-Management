'use client';

import React from 'react';
import { FileTextIcon, ShieldCheckIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type AcademicOption,
  type BiHelper,
  type CardCodeType,
  type CardLayoutOrientation,
  type IssuedIdCardRecord,
  type LiveStudentCard,
} from './types';

interface Props {
  years: AcademicOption[];
  levels: AcademicOption[];
  filteredSections: AcademicOption[];
  selectedYearId: string;
  selectedLevelId: string;
  selectedSectionId: string;
  cardLayout: CardLayoutOrientation;
  codeType: CardCodeType;
  students: LiveStudentCard[];
  issuedCards: IssuedIdCardRecord[];
  loading: boolean;
  loadingStudents: boolean;
  generating: boolean;
  busyStudentId: string | null;
  onYearChange: (id: string) => void;
  onLevelChange: (id: string) => void;
  onSectionChange: (id: string) => void;
  onLayoutChange: (layout: CardLayoutOrientation) => void;
  onCodeTypeChange: (codeType: CardCodeType) => void;
  onGenerateBatch: () => Promise<void>;
  onGenerateSingleStudent: (studentId: string) => Promise<void>;
  bi: BiHelper;
}

export function IdCardsGeneratorTab({
  years,
  levels,
  filteredSections,
  selectedYearId,
  selectedLevelId,
  selectedSectionId,
  cardLayout,
  codeType,
  students,
  issuedCards,
  loading,
  loadingStudents,
  generating,
  busyStudentId,
  onYearChange,
  onLevelChange,
  onSectionChange,
  onLayoutChange,
  onCodeTypeChange,
  onGenerateBatch,
  onGenerateSingleStudent,
  bi,
}: Props) {
  return (
    <div className="space-y-6">
      {/* Configuration & Batch Actions */}
      <div className={`${CARD_CLASS} p-5 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Filter, Print Layout & Batch Generation', 'ফিল্টার, প্রিন্ট লেআউট ও ব্যাচ জেনারেশন')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Cards embed signed opaque QR verification tokens with zero student PII inside the QR payload.',
                'কার্ডের কিউআর কোডে কোনো ব্যক্তিগত তথ্য ছাড়াই এনক্রিপ্টেড নিরাপত্তা টোকেন যুক্ত থাকে।',
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={generating || !selectedSectionId || !selectedYearId}
              onClick={() => void onGenerateBatch()}
              className={OUTLINE_BTN_CLASS}
            >
              <ShieldCheckIcon className="w-3.5 h-3.5" />
              {generating
                ? bi('Generating...', 'তৈরি হচ্ছে...')
                : bi('Generate Batch Cards', 'ব্যাচ কার্ড তৈরি করুন')}
            </button>

            {selectedSectionId && selectedYearId && (
              <a
                href={`/api/v1/id-cards/section/batch-pdf?sectionId=${encodeURIComponent(selectedSectionId)}&academicYearId=${encodeURIComponent(selectedYearId)}`}
                target="_blank"
                rel="noreferrer"
                className={PRIMARY_BTN_CLASS}
              >
                <FileTextIcon className="w-3.5 h-3.5" />
                {bi('Download Batch Print PDF', 'ব্যাচ প্রিন্ট PDF ডাউনলোড')}
              </a>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Academic Year', 'শিক্ষাবর্ষ')}
            </label>
            <select
              value={selectedYearId}
              onChange={(e) => onYearChange(e.target.value)}
              className={INPUT_CLASS}
            >
              {years.length === 0 ? (
                <option value="">{bi('No years', 'শিক্ষাবর্ষ নেই')}</option>
              ) : (
                years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Class / Level', 'শ্রেণি নির্বাচন করুন')}
            </label>
            <select
              value={selectedLevelId}
              onChange={(e) => onLevelChange(e.target.value)}
              className={INPUT_CLASS}
            >
              {levels.length === 0 ? (
                <option value="">{bi('No classes', 'কোনো শ্রেণি নেই')}</option>
              ) : (
                levels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Section', 'শাখা নির্বাচন করুন')}
            </label>
            <select
              value={selectedSectionId}
              onChange={(e) => onSectionChange(e.target.value)}
              className={INPUT_CLASS}
            >
              {filteredSections.length === 0 ? (
                <option value="">{bi('All / None', 'সকল')}</option>
              ) : (
                filteredSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Orientation', 'কার্ড অরিয়েন্টেশন')}
            </label>
            <select
              value={cardLayout}
              onChange={(e) => onLayoutChange(e.target.value as CardLayoutOrientation)}
              className={INPUT_CLASS}
            >
              <option value="PORTRAIT">{bi('Portrait', 'লম্বালম্বি (Portrait)')}</option>
              <option value="LANDSCAPE">{bi('Landscape', 'আড়াআড়ি (Landscape)')}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Code Type', 'বারকোড / কিউআর কোড')}
            </label>
            <select
              value={codeType}
              onChange={(e) => onCodeTypeChange(e.target.value as CardCodeType)}
              className={INPUT_CLASS}
            >
              <option value="QR">{bi('Secure QR Code', 'নিরাপদ কিউআর কোড')}</option>
              <option value="BARCODE">{bi('Standard Barcode', 'স্ট্যান্ডার্ড বারকোড')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Live Preview Cards Grid */}
      <div className={`${CARD_CLASS} p-5 space-y-4`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Live Student Card Preview Grid', 'লাইভ প্রিন্ট প্রিভিউ')}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'Real enrolled students fetched from PostgreSQL for the selected class/section.',
                'নির্বাচিত শ্রেণি ও শাখার নিবন্ধিত শিক্ষার্থীদের তালিকা।',
              )}
            </p>
          </div>
          <span className="px-3 py-1 bg-[#EDF7EE] border border-[#2E7D32]/20 text-xs font-semibold text-[#2E7D32]">
            {bi(`Total Students: ${students.length}`, `মোট শিক্ষার্থী: ${students.length}`)}
          </span>
        </div>

        {loading || loadingStudents ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {bi('Loading students...', 'শিক্ষার্থী লোড হচ্ছে...')}
          </p>
        ) : students.length === 0 ? (
          <div className="text-xs text-slate-500 py-10 text-center border border-slate-200 bg-slate-50">
            {bi(
              'No enrolled students found in the selected class/section.',
              'নির্বাচিত শ্রেণি ও শাখায় কোনো নিবন্ধিত শিক্ষার্থী নেই।',
            )}
          </div>
        ) : (
          <div
            className={`grid gap-4 ${
              cardLayout === 'LANDSCAPE'
                ? 'grid-cols-1 md:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {students.map((stu) => {
              const activeCard = issuedCards.find(
                (c) => c.studentId === stu.id && c.status === 'ACTIVE',
              );

              return (
                <div
                  key={stu.id}
                  data-testid={`student-idcard-${stu.id}`}
                  className={`${CARD_CLASS} flex flex-col justify-between overflow-hidden`}
                >
                  <div className="bg-[#2E7D32] text-white text-center py-2.5 px-4">
                    <p className="text-xs font-bold tracking-wide">
                      {bi('STUDENT IDENTITY CARD', 'শিক্ষার্থী পরিচয়পত্র')}
                    </p>
                  </div>

                  <div className="p-4 space-y-2 text-center">
                    <div className="w-12 h-12 mx-auto bg-[#EDF7EE] border border-[#2E7D32]/25 flex items-center justify-center text-base font-bold text-[#2E7D32]">
                      {(stu.nameEn || stu.nameBn || 'S').charAt(0).toUpperCase()}
                    </div>
                    <p className="text-sm font-bold text-slate-900">{stu.nameEn || stu.nameBn}</p>

                    <div className="text-[11px] text-slate-600 space-y-1 text-left pt-2 border-t border-slate-200">
                      <div className="flex justify-between">
                        <span>{bi('ID:', 'আইডি:')}</span>
                        <span className="font-mono font-bold text-slate-900">
                          {stu.studentCode || '—'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{bi('Class:', 'শ্রেণি:')}</span>
                        <span>
                          {stu.className}
                          {stu.sectionName ? `, ${stu.sectionName}` : ''}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{bi('Roll:', 'রোল:')}</span>
                        <span className="font-semibold text-[#2E7D32]">#{stu.roll}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{bi('Blood Group:', 'রক্তের গ্রুপ:')}</span>
                        <span className="font-semibold text-rose-700">{stu.bloodGroup}</span>
                      </div>
                    </div>
                  </div>

                  <div className="px-3 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-[10px]">
                    <span className="text-slate-500 font-mono truncate">
                      {activeCard ? activeCard.cardNumber : `${codeType}: ${stu.studentCode}`}
                    </span>
                    {activeCard ? (
                      <a
                        href={`/api/v1/id-cards/${activeCard.id}/pdf`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1 bg-[#2E7D32] hover:bg-[#256828] text-white font-semibold shrink-0"
                      >
                        {bi('PDF', 'PDF')}
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled={busyStudentId === stu.id}
                        onClick={() => void onGenerateSingleStudent(stu.id)}
                        className="px-2 py-1 border border-[#2E7D32] text-[#2E7D32] bg-white hover:bg-[#EDF7EE] font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {busyStudentId === stu.id ? bi('...', '...') : bi('Issue Card', 'কার্ড ইস্যু')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import { CheckIcon, EditIcon, InfoIcon, XIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  DANGER_BTN_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  getLevelDisplayName,
  type AcademicYear,
  type BiHelper,
  type Level,
  type Subject,
} from './types';

interface Props {
  locale: string;
  academicYears: AcademicYear[];
  levels: Level[];
  subjects: Subject[];
  selectedLevelFilter: string;
  onSelectLevelFilter: (code: string) => void;
  isActivatingYear: boolean;
  isAddingBatchLevels: boolean;
  onActivateNextYear: () => void;
  onOpenAddLevel: () => void;
  onAddPresetLevels: (type: 'PRIMARY' | 'HIGH_SCHOOL') => void;
  onOpenManageSections: (level: Level) => void;
  onOpenEditLevel: (level: Level) => void;
  onOpenAddSubject: () => void;
  onOpenEditSubject: (subject: Subject, linkedLevelIds: string[]) => void;
  onRequestDeleteSubject: (subject: Subject) => void;
  bi: BiHelper;
}

export function AcademicSetupTab({
  locale,
  academicYears,
  levels,
  subjects,
  selectedLevelFilter,
  onSelectLevelFilter,
  isActivatingYear,
  isAddingBatchLevels,
  onActivateNextYear,
  onOpenAddLevel,
  onAddPresetLevels,
  onOpenManageSections,
  onOpenEditLevel,
  onOpenAddSubject,
  onOpenEditSubject,
  onRequestDeleteSubject,
  bi,
}: Props) {
  const getLinkedLevelsForSubject = (sub: Subject) =>
    levels.filter((lvl) => {
      if (sub.levelIds && sub.levelIds.length > 0) {
        return sub.levelIds.includes(lvl.id);
      }
      if (lvl.code === 'PLAY') return sub.code.startsWith('PLAY');
      if (lvl.code === 'NURSERY') return sub.code.startsWith('NUR');
      if (lvl.code === 'KG') return sub.code.startsWith('KG');
      return sub.code.startsWith(lvl.code);
    });

  const filteredSubjects = subjects.filter((sub) => {
    if (selectedLevelFilter === 'ALL') return true;
    const filterLevel = levels.find((l) => l.code === selectedLevelFilter);
    if (sub.levelIds && sub.levelIds.length > 0 && filterLevel) {
      return sub.levelIds.includes(filterLevel.id);
    }
    if (selectedLevelFilter === 'PLAY') return sub.code.startsWith('PLAY');
    if (selectedLevelFilter === 'NURSERY') return sub.code.startsWith('NUR');
    if (selectedLevelFilter === 'KG') return sub.code.startsWith('KG');
    return sub.code.startsWith(selectedLevelFilter);
  });

  return (
    <div className="space-y-6">
      <div className="bg-[#EDF7EE] border border-[#2E7D32]/25 p-3.5 flex items-start gap-3 text-xs text-slate-700">
        <InfoIcon className="w-4 h-4 text-[#2E7D32] mt-0.5 shrink-0" />
        <p>
          <strong className="text-slate-900">
            {bi('Unified Institution Hierarchy:', 'সমন্বিত প্রতিষ্ঠান কাঠামো:')}
          </strong>{' '}
          {bi(
            'Manage pre-primary (Play, Nursery, KG), primary/secondary classes (1–10), madrasa, or college/polytechnic levels, sections, and subjects in PostgreSQL under a single tenant.',
            'একই অ্যাকাউন্টে প্রাক-প্রাথমিক (প্লে, নার্সারি, কেজি), মাধ্যমিক, মাদ্রাসা বা কলেজ/পলিটেকনিক শ্রেণি, শাখা এবং পাঠ্যবিষয় পরিচালনা করুন।',
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Academic Years Card */}
        <div className={`${CARD_CLASS} p-5 space-y-4`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-slate-900 text-sm sm:text-base">
              {bi('Academic Years', 'অ্যাকাডেমিক বছর')}
            </h2>
            <span className="text-xs bg-[#EDF7EE] border border-[#2E7D32]/20 text-[#2E7D32] px-2.5 py-1 font-semibold">
              {academicYears.find((y) => y.isCurrent)?.name || bi('Not Active', 'সক্রিয় নেই')}
            </span>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200">
            {academicYears.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {bi('No academic year configured yet.', 'কোনো শিক্ষাবর্ষ এখনো যুক্ত করা হয়নি।')}
              </div>
            ) : (
              academicYears.map((yr) => (
                <div key={yr.id} className="flex items-center justify-between p-3 bg-white">
                  <div>
                    <p className="font-semibold text-slate-800 text-sm">{yr.name}</p>
                    <p className="text-xs text-slate-500">
                      {yr.startDate} – {yr.endDate}
                    </p>
                  </div>
                  {yr.isCurrent ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2E7D32] bg-[#EDF7EE] border border-[#2E7D32]/25 px-2.5 py-1">
                      <CheckIcon className="w-3 h-3" />
                      {bi('Current', 'বর্তমান')}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5">
                      {bi('Inactive', 'নিষ্ক্রিয়')}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="pt-2">
            <button
              type="button"
              disabled={isActivatingYear}
              onClick={onActivateNextYear}
              className={`${OUTLINE_BTN_CLASS} w-full justify-center`}
            >
              {isActivatingYear
                ? bi('Activating...', 'সক্রিয় হচ্ছে...')
                : bi('+ Create Next Academic Year', '+ পরবর্তী শিক্ষাবর্ষ তৈরি ও সক্রিয় করুন')}
            </button>
          </div>
        </div>

        {/* Classes / Levels Card */}
        <div className={`${CARD_CLASS} p-5 space-y-4`}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="font-bold text-slate-900 text-sm sm:text-base">
              {bi('Classes / Levels', 'শ্রেণি ও স্তর (Levels)')}
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={isAddingBatchLevels}
                onClick={() => onAddPresetLevels('PRIMARY')}
                className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer disabled:opacity-50"
              >
                {bi('+ Primary (1–5)', '+ প্রাথমিক (১ম–৫ম)')}
              </button>
              <button
                type="button"
                disabled={isAddingBatchLevels}
                onClick={() => onAddPresetLevels('HIGH_SCHOOL')}
                className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer disabled:opacity-50"
              >
                {bi('+ Secondary (6–10)', '+ মাধ্যমিক (৬ষ্ঠ–১০ম)')}
              </button>
              <button type="button" onClick={onOpenAddLevel} className={PRIMARY_BTN_CLASS}>
                {bi('+ Add Class', '+ নতুন শ্রেণি')}
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 max-h-[340px] overflow-y-auto">
            {levels.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {bi(
                  'No classes created yet. Apply a template or add classes above.',
                  'কোনো শ্রেণি তৈরি করা নেই। কারিকুলাম টেমপ্লেট প্রয়োগ করুন বা নতুন শ্রেণি যুক্ত করুন।',
                )}
              </div>
            ) : (
              levels.map((lvl) => (
                <div
                  key={lvl.id}
                  className="flex items-center justify-between gap-2 p-3 bg-white hover:bg-slate-50"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs bg-slate-100 border border-slate-200 text-slate-700 px-2 py-0.5 font-semibold shrink-0">
                      {lvl.code}
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-800 text-sm block truncate">
                        {getLevelDisplayName(lvl, locale)}
                      </span>
                      {lvl.nameBn && lvl.nameEn && lvl.nameBn !== lvl.nameEn && (
                        <span className="text-[11px] text-slate-500">
                          {locale === 'bn' ? lvl.nameEn : lvl.nameBn}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenManageSections(lvl)}
                      className="text-xs font-semibold bg-[#EDF7EE] text-[#2E7D32] hover:bg-[#EDF7EE]/80 border border-[#2E7D32]/25 px-2.5 py-1 cursor-pointer"
                    >
                      {bi(`${lvl.sectionsCount} sections`, `${lvl.sectionsCount} টি শাখা`)}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEditLevel(lvl)}
                      className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 border border-slate-200 bg-white hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <EditIcon className="w-3 h-3" />
                      {bi('Edit', 'সম্পাদনা')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Subjects & Textbooks Card */}
      <div className={`${CARD_CLASS} p-5 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900 text-sm sm:text-base">
              {bi('Subjects & Textbooks', 'বিষয় ও পাঠ্যবই তালিকা')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Configure textbooks and assign subjects to specific classes',
                'প্রতিটি শ্রেণির জন্য আলাদা পাঠ্যবই ও বিষয় কনফিগার করুন',
              )}
            </p>
          </div>
          <button type="button" onClick={onOpenAddSubject} className={PRIMARY_BTN_CLASS}>
            {bi('+ Add Subject', '+ নতুন বিষয় যুক্ত করুন')}
          </button>
        </div>

        {/* Class Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            type="button"
            onClick={() => onSelectLevelFilter('ALL')}
            className={`px-3 py-1.5 font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
              selectedLevelFilter === 'ALL'
                ? 'border-[#2E7D32] bg-[#EDF7EE] text-[#2E7D32]'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {bi(`All Subjects (${subjects.length})`, `সকল বিষয় (${subjects.length})`)}
          </button>
          {levels.map((lvl) => {
            const count = subjects.filter((s) =>
              getLinkedLevelsForSubject(s).some((linked) => linked.id === lvl.id),
            ).length;
            const active = selectedLevelFilter === lvl.code;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => onSelectLevelFilter(lvl.code)}
                className={`px-3 py-1.5 font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#2E7D32] bg-[#EDF7EE] text-[#2E7D32]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {getLevelDisplayName(lvl, locale)} ({count})
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto border border-slate-200">
          <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
            <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">{bi('Code', 'কোড')}</th>
                <th className="py-2.5 px-4 font-semibold">{bi('Name (BN)', 'বাংলা নাম')}</th>
                <th className="py-2.5 px-4 font-semibold">{bi('Name (EN)', 'ইংরেজি নাম')}</th>
                <th className="py-2.5 px-4 font-semibold">{bi('Classes', 'শ্রেণি সমূহ')}</th>
                <th className="py-2.5 px-4 font-semibold text-right">
                  {bi('Max Marks', 'পূর্ণমান')}
                </th>
                <th className="py-2.5 px-4 font-semibold text-center">{bi('Actions', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredSubjects.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 text-xs">
                    {bi(
                      'No subjects match this class filter.',
                      'এই শ্রেণিতে কোনো বিষয় পাওয়া যায়নি।',
                    )}
                  </td>
                </tr>
              ) : (
                filteredSubjects.map((sub) => {
                  const linkedLevels = getLinkedLevelsForSubject(sub);
                  return (
                    <tr key={sub.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono text-slate-700">
                        <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-xs">
                          {sub.code}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{sub.nameBn}</td>
                      <td className="py-2.5 px-4 text-slate-600">{sub.nameEn}</td>
                      <td className="py-2.5 px-4">
                        {linkedLevels.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {linkedLevels.map((lvl) => (
                              <span
                                key={lvl.id}
                                className="px-2 py-0.5 bg-[#EDF7EE] border border-[#2E7D32]/20 text-[#2E7D32] text-[11px] font-semibold"
                              >
                                {getLevelDisplayName(lvl, locale)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5">
                            {bi('Not assigned', 'শ্রেণি নির্ধারিত নয়')}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-800">
                        {sub.maxMarks}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenEditSubject(
                                sub,
                                sub.levelIds && sub.levelIds.length > 0
                                  ? sub.levelIds
                                  : linkedLevels.map((l) => l.id),
                              )
                            }
                            className="px-2 py-1 text-xs border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <EditIcon className="w-3 h-3" />
                            {bi('Edit', 'সম্পাদনা')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteSubject(sub)}
                            aria-label={bi('Delete subject', 'বিষয় মুছুন')}
                            className={DANGER_BTN_CLASS}
                          >
                            <XIcon className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

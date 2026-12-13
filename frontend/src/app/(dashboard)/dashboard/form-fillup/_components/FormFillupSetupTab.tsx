'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { XIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  SECTION_HEADER_CLASS,
  formatBdtFromPoisha,
  formatDateDhaka,
  type FormFillupWindow,
  type SubjectCombination,
  type SubjectRuleItem,
} from './types';

export interface CreateWindowPayload {
  title: string;
  examType: string;
  startDate: string;
  endDate: string;
  lateFeeDeadline?: string;
  regularFeePoisha: number;
  lateFeePoisha?: number;
  minAttendancePercentage: number;
  requireDuesCleared: boolean;
  requirePriorPassed: boolean;
  isPublished: boolean;
}

export interface CreateCombinationPayload {
  code: string;
  nameEn: string;
  nameBn: string;
  stream: string;
  compulsorySubjects: SubjectRuleItem[];
  electiveSubjects: SubjectRuleItem[];
  fourthSubjectOptions: SubjectRuleItem[];
  minElectives: number;
  maxElectives: number;
  requiresFourthSubject: boolean;
}

interface FormFillupSetupTabProps {
  bi: (en: string, bn: string) => string;
  windows: FormFillupWindow[];
  combinations: SubjectCombination[];
  onCreateWindow: (payload: CreateWindowPayload) => Promise<void>;
  onCreateCombination: (payload: CreateCombinationPayload) => Promise<void>;
}

function parseSubjectLines(raw: string): SubjectRuleItem[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [codePart, nameEnPart, nameBnPart] = line.split('|').map((s) => s.trim());
      const code = codePart || line;
      const nameEn = nameEnPart || code;
      const nameBn = nameBnPart || nameEn;
      return { code, nameEn, nameBn };
    });
}

export function FormFillupSetupTab({
  bi,
  windows,
  combinations,
  onCreateWindow,
  onCreateCombination,
}: FormFillupSetupTabProps) {
  const [showWindowModal, setShowWindowModal] = useState(false);
  const [savingWindow, setSavingWindow] = useState(false);
  const [winTitle, setWinTitle] = useState('');
  const [winExamType, setWinExamType] = useState('HSC');
  const [winStart, setWinStart] = useState('');
  const [winEnd, setWinEnd] = useState('');
  const [winLateEnd, setWinLateEnd] = useState('');
  const [winFeeTk, setWinFeeTk] = useState('2500');
  const [winLateFeeTk, setWinLateFeeTk] = useState('500');
  const [winMinAtt, setWinMinAtt] = useState('75');
  const [winRequireDues, setWinRequireDues] = useState(true);
  const [winRequirePrior, setWinRequirePrior] = useState(false);
  const [winPublished, setWinPublished] = useState(true);

  const [showComboModal, setShowComboModal] = useState(false);
  const [savingCombo, setSavingCombo] = useState(false);
  const [comboCode, setComboCode] = useState('');
  const [comboNameEn, setComboNameEn] = useState('');
  const [comboNameBn, setComboNameBn] = useState('');
  const [comboStream, setComboStream] = useState('SCIENCE');
  const [compulsoryText, setCompulsoryText] = useState(
    'BAN-101|Bangla|বাংলা\nENG-101|English|ইংরেজি',
  );
  const [electiveText, setElectiveText] = useState(
    'PHY-101|Physics|পদার্থবিজ্ঞান\nCHE-101|Chemistry|রসায়ন\nMAT-101|Higher Math|উচ্চতর গণিত',
  );
  const [fourthText, setFourthText] = useState(
    'BIO-101|Biology|জীববিজ্ঞান\nAGR-101|Agriculture|কৃষিশিক্ষা',
  );
  const [minElectives, setMinElectives] = useState('3');
  const [maxElectives, setMaxElectives] = useState('3');
  const [requiresFourth, setRequiresFourth] = useState(true);

  const handleSubmitWindow = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWindow(true);
    try {
      await onCreateWindow({
        title: winTitle.trim(),
        examType: winExamType,
        startDate: new Date(winStart).toISOString(),
        endDate: new Date(winEnd).toISOString(),
        ...(winLateEnd ? { lateFeeDeadline: new Date(winLateEnd).toISOString() } : {}),
        regularFeePoisha: Math.max(0, Math.round(Number(winFeeTk || 0) * 100)),
        lateFeePoisha: Math.max(0, Math.round(Number(winLateFeeTk || 0) * 100)),
        minAttendancePercentage: Math.max(0, Math.min(100, Number(winMinAtt || 75))),
        requireDuesCleared: winRequireDues,
        requirePriorPassed: winRequirePrior,
        isPublished: winPublished,
      });
      setShowWindowModal(false);
      setWinTitle('');
    } finally {
      setSavingWindow(false);
    }
  };

  const handleSubmitCombo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCombo(true);
    try {
      await onCreateCombination({
        code: comboCode.trim().toUpperCase(),
        nameEn: comboNameEn.trim(),
        nameBn: comboNameBn.trim(),
        stream: comboStream.trim().toUpperCase(),
        compulsorySubjects: parseSubjectLines(compulsoryText),
        electiveSubjects: parseSubjectLines(electiveText),
        fourthSubjectOptions: parseSubjectLines(fourthText),
        minElectives: Math.max(0, Number.parseInt(minElectives, 10) || 0),
        maxElectives: Math.max(1, Number.parseInt(maxElectives, 10) || 1),
        requiresFourthSubject: requiresFourth,
      });
      setShowComboModal(false);
      setComboCode('');
      setComboNameEn('');
      setComboNameBn('');
    } finally {
      setSavingCombo(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Form Fill-up Windows */}
      <div className={CARD_CLASS}>
        <div className={SECTION_HEADER_CLASS}>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Active Form Fill-Up Windows', 'সক্রিয় ফর্ম ফিলাপ উইন্ডো')}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'Deadline windows, fee rates, and eligibility thresholds.',
                'সময়সীমা, ফি হার ও যোগ্যতার শর্ত।',
              )}
            </p>
          </div>
          <Can permission="formfillup.review">
            <button
              type="button"
              onClick={() => setShowWindowModal(true)}
              className={PRIMARY_BTN_CLASS}
            >
              + {bi('New Window', 'নতুন উইন্ডো')}
            </button>
          </Can>
        </div>

        <div className="p-4 space-y-3">
          {windows.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">
              {bi('No form fill-up windows configured yet.', 'কোনো ফর্ম ফিলাপ উইন্ডো তৈরি করা হয়নি।')}
            </p>
          ) : (
            windows.map((w) => (
              <div key={w.id} className="border border-slate-200 bg-slate-50/50 p-3.5 rounded-none">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{w.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {w.examType} • {formatDateDhaka(w.startDate)} – {formatDateDhaka(w.endDate)}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold border ${
                      w.isPublished
                        ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {w.isPublished ? bi('Published', 'প্রকাশিত') : bi('Draft', 'খসড়া')}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-700">
                  <span>
                    {bi('Fee:', 'ফি:')}{' '}
                    <strong className="text-slate-900">
                      {formatBdtFromPoisha(w.regularFeePoisha)}
                    </strong>
                  </span>
                  {Number(w.lateFeePoisha || 0) > 0 ? (
                    <span>
                      {bi('Late:', 'বিলম্ব:')}{' '}
                      <strong>{formatBdtFromPoisha(w.lateFeePoisha)}</strong>
                    </span>
                  ) : null}
                  <span>
                    {bi('Min Attendance:', 'ন্যূনতম উপস্থিতি:')}{' '}
                    <strong>{Number(w.minAttendancePercentage)}%</strong>
                  </span>
                  <span>
                    {bi('Dues Check:', 'বকেয়া যাচাই:')}{' '}
                    <strong>
                      {w.requireDuesCleared ? bi('Required', 'বাধ্যতামূলক') : bi('Optional', 'ঐচ্ছিক')}
                    </strong>
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Subject Combinations */}
      <div className={CARD_CLASS}>
        <div className={SECTION_HEADER_CLASS}>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Subject Combination Rules', 'বিষয় গুচ্ছ ও সমন্বয় নিয়মাবলী')}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'Compulsory, elective pool, and 4th subject constraints.',
                'বাধ্যতামূলক, ঐচ্ছিক ও ৪র্থ বিষয়ের নিয়ম।',
              )}
            </p>
          </div>
          <Can permission="formfillup.review">
            <button
              type="button"
              onClick={() => setShowComboModal(true)}
              className={PRIMARY_BTN_CLASS}
            >
              + {bi('New Combination', 'নতুন গুচ্ছ')}
            </button>
          </Can>
        </div>

        <div className="p-4 space-y-3">
          {combinations.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">
              {bi('No subject combinations configured yet.', 'কোনো বিষয় গুচ্ছ তৈরি করা হয়নি।')}
            </p>
          ) : (
            combinations.map((c) => (
              <div key={c.id} className="border border-slate-200 bg-slate-50/50 p-3.5 rounded-none">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {c.nameBn} <span className="text-slate-500 font-normal">({c.nameEn})</span>
                    </h3>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">
                      {c.code} • {c.stream}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                    {bi('Electives:', 'ঐচ্ছিক:')} {c.minElectives}–{c.maxElectives}
                  </span>
                </div>
                <div className="mt-2 text-xs text-slate-600 flex flex-wrap gap-3">
                  <span>
                    {bi('Compulsory:', 'বাধ্যতামূলক:')} {c.compulsorySubjects?.length ?? 0}
                  </span>
                  <span>
                    {bi('Elective Pool:', 'ঐচ্ছিক পুল:')} {c.electiveSubjects?.length ?? 0}
                  </span>
                  <span>
                    {bi('4th Subject:', '৪র্থ বিষয়:')}{' '}
                    {c.requiresFourthSubject
                      ? bi('Required', 'বাধ্যতামূলক')
                      : bi('Optional', 'ঐচ্ছিক')}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Create Window Modal */}
      {showWindowModal ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-none shadow-lg max-h-[90vh] overflow-y-auto">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Create Form Fill-Up Window', 'নতুন ফর্ম ফিলাপ উইন্ডো তৈরি')}
              </h3>
              <button
                type="button"
                onClick={() => setShowWindowModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitWindow} className="p-4 space-y-3">
              <div>
                <label className={LABEL_CLASS} htmlFor="win-title">
                  {bi('Window Title', 'উইন্ডোর শিরোনাম')}
                </label>
                <input
                  id="win-title"
                  required
                  value={winTitle}
                  onChange={(e) => setWinTitle(e.target.value)}
                  placeholder="HSC Final Form Fill-Up 2026"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS} htmlFor="win-exam-type">
                    {bi('Exam Type', 'পরীক্ষার ধরন')}
                  </label>
                  <select
                    id="win-exam-type"
                    value={winExamType}
                    onChange={(e) => setWinExamType(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {[
                      'SSC',
                      'HSC',
                      'JSC',
                      'DAKHIL',
                      'ALIM',
                      'DIPLOMA',
                      'HONOURS',
                      'DEGREE',
                      'MASTERS',
                    ].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="win-min-att">
                    {bi('Min Attendance (%)', 'ন্যূনতম উপস্থিতি (%)')}
                  </label>
                  <input
                    id="win-min-att"
                    type="number"
                    min={0}
                    max={100}
                    value={winMinAtt}
                    onChange={(e) => setWinMinAtt(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS} htmlFor="win-start">
                    {bi('Start Date', 'শুরুর তারিখ')}
                  </label>
                  <input
                    id="win-start"
                    type="date"
                    required
                    value={winStart}
                    onChange={(e) => setWinStart(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="win-end">
                    {bi('Regular Deadline', 'নিয়মিত শেষ তারিখ')}
                  </label>
                  <input
                    id="win-end"
                    type="date"
                    required
                    value={winEnd}
                    onChange={(e) => setWinEnd(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLASS} htmlFor="win-late-end">
                    {bi('Late Deadline', 'বিলম্ব তারিখ')}
                  </label>
                  <input
                    id="win-late-end"
                    type="date"
                    value={winLateEnd}
                    onChange={(e) => setWinLateEnd(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="win-fee">
                    {bi('Regular Fee (BDT)', 'নিয়মিত ফি (৳)')}
                  </label>
                  <input
                    id="win-fee"
                    type="number"
                    min={0}
                    required
                    value={winFeeTk}
                    onChange={(e) => setWinFeeTk(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="win-late-fee">
                    {bi('Late Fee (BDT)', 'বিলম্ব ফি (৳)')}
                  </label>
                  <input
                    id="win-late-fee"
                    type="number"
                    min={0}
                    value={winLateFeeTk}
                    onChange={(e) => setWinLateFeeTk(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-700">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={winRequireDues}
                    onChange={(e) => setWinRequireDues(e.target.checked)}
                  />
                  {bi('Require Dues Cleared', 'বকেয়া পরিশোধ বাধ্যতামূলক')}
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={winRequirePrior}
                    onChange={(e) => setWinRequirePrior(e.target.checked)}
                  />
                  {bi('Require Prior Passed', 'পূর্ববর্তী পরীক্ষায় উত্তীর্ণ')}
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={winPublished}
                    onChange={(e) => setWinPublished(e.target.checked)}
                  />
                  {bi('Publish Immediately', 'প্রকাশিত রাখুন')}
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWindowModal(false)}
                  className={OUTLINE_BTN_CLASS}
                >
                  {bi('Cancel', 'বন্ধ করুন')}
                </button>
                <button type="submit" disabled={savingWindow} className={PRIMARY_BTN_CLASS}>
                  {savingWindow
                    ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Create Window', 'উইন্ডো তৈরি করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Create Combination Modal */}
      {showComboModal ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-none shadow-lg max-h-[90vh] overflow-y-auto">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Create Subject Combination', 'নতুন বিষয় গুচ্ছ তৈরি')}
              </h3>
              <button
                type="button"
                onClick={() => setShowComboModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitCombo} className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS} htmlFor="combo-code">
                    {bi('Combination Code', 'কোড')}
                  </label>
                  <input
                    id="combo-code"
                    required
                    value={comboCode}
                    onChange={(e) => setComboCode(e.target.value)}
                    placeholder="HSC-SCI-2026"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="combo-stream">
                    {bi('Stream', 'বিভাগ / স্ট্রিম')}
                  </label>
                  <input
                    id="combo-stream"
                    required
                    value={comboStream}
                    onChange={(e) => setComboStream(e.target.value)}
                    placeholder="SCIENCE"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS} htmlFor="combo-name-en">
                    {bi('Name (English)', 'নাম (ইংরেজি)')}
                  </label>
                  <input
                    id="combo-name-en"
                    required
                    value={comboNameEn}
                    onChange={(e) => setComboNameEn(e.target.value)}
                    placeholder="HSC Science Group"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="combo-name-bn">
                    {bi('Name (Bangla)', 'নাম (বাংলা)')}
                  </label>
                  <input
                    id="combo-name-bn"
                    required
                    value={comboNameBn}
                    onChange={(e) => setComboNameBn(e.target.value)}
                    placeholder="উচ্চ মাধ্যমিক বিজ্ঞান বিভাগ"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 items-end">
                <div>
                  <label className={LABEL_CLASS} htmlFor="combo-min-el">
                    {bi('Min Electives', 'ন্যূনতম ঐচ্ছিক')}
                  </label>
                  <input
                    id="combo-min-el"
                    type="number"
                    min={0}
                    value={minElectives}
                    onChange={(e) => setMinElectives(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="combo-max-el">
                    {bi('Max Electives', 'সর্বোচ্চ ঐচ্ছিক')}
                  </label>
                  <input
                    id="combo-max-el"
                    type="number"
                    min={1}
                    value={maxElectives}
                    onChange={(e) => setMaxElectives(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 pb-2">
                  <input
                    type="checkbox"
                    checked={requiresFourth}
                    onChange={(e) => setRequiresFourth(e.target.checked)}
                  />
                  {bi('Require 4th Subject', '৪র্থ বিষয় আবশ্যক')}
                </label>
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="combo-compulsory">
                  {bi(
                    'Compulsory Subjects (CODE|NameEn|NameBn per line)',
                    'বাধ্যতামূলক বিষয় (CODE|English|বাংলা)',
                  )}
                </label>
                <textarea
                  id="combo-compulsory"
                  rows={2}
                  value={compulsoryText}
                  onChange={(e) => setCompulsoryText(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="combo-elective">
                  {bi(
                    'Elective Subjects (CODE|NameEn|NameBn per line)',
                    'ঐচ্ছিক বিষয় (CODE|English|বাংলা)',
                  )}
                </label>
                <textarea
                  id="combo-elective"
                  rows={3}
                  value={electiveText}
                  onChange={(e) => setElectiveText(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="combo-fourth">
                  {bi(
                    '4th Subject Options (CODE|NameEn|NameBn per line)',
                    '৪র্থ বিষয় বিকল্প (CODE|English|বাংলা)',
                  )}
                </label>
                <textarea
                  id="combo-fourth"
                  rows={2}
                  value={fourthText}
                  onChange={(e) => setFourthText(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowComboModal(false)}
                  className={OUTLINE_BTN_CLASS}
                >
                  {bi('Cancel', 'বন্ধ করুন')}
                </button>
                <button type="submit" disabled={savingCombo} className={PRIMARY_BTN_CLASS}>
                  {savingCombo
                    ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Save Combination', 'গুচ্ছ সংরক্ষণ')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

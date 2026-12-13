'use client';

import React, { useEffect, useState } from 'react';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDate,
  isPendingDraft,
  type AiDraftRecord,
  type AiLanguage,
  type AiLessonPlanContent,
  type BiHelper,
  type LevelOption,
  type SubjectOption,
} from './types';

interface Props {
  levels: LevelOption[];
  subjects: SubjectOption[];
  drafts: AiDraftRecord[];
  defaultLanguage: AiLanguage;
  loading: boolean;
  isGenerating: boolean;
  submittingId: string | null;
  onGenerate: (payload: {
    subjectId: string;
    levelId: string;
    topic: string;
    objectives: string[];
    durationMinutes: number;
    language: AiLanguage;
    syllabusExcerpt?: string;
  }) => Promise<void>;
  onApprove: (draftId: string) => Promise<void>;
  onReject: (draftId: string) => Promise<void>;
  bi: BiHelper;
}

export function AiLessonsTab({
  levels,
  subjects,
  drafts,
  defaultLanguage,
  loading,
  isGenerating,
  submittingId,
  onGenerate,
  onApprove,
  onReject,
  bi,
}: Props) {
  const [levelId, setLevelId] = useState(levels[0]?.id ?? '');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '');
  const [topic, setTopic] = useState('');
  const [objectivesText, setObjectivesText] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [language, setLanguage] = useState<AiLanguage>(defaultLanguage);
  const [syllabusExcerpt, setSyllabusExcerpt] = useState('');

  useEffect(() => {
    if (!levelId && levels.length > 0) setLevelId(levels[0]!.id);
  }, [levelId, levels]);

  useEffect(() => {
    if (!subjectId && subjects.length > 0) setSubjectId(subjects[0]!.id);
  }, [subjectId, subjects]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const objectives = objectivesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    await onGenerate({
      subjectId,
      levelId,
      topic,
      objectives,
      durationMinutes: Math.min(180, Math.max(15, Number(durationMinutes) || 45)),
      language,
      ...(syllabusExcerpt.trim() ? { syllabusExcerpt: syllabusExcerpt.trim() } : {}),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className={`lg:col-span-5 ${CARD_CLASS} p-5 space-y-4 h-fit`}
      >
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Generate Lesson Plan Draft', 'পাঠপরিকল্পনার খসড়া তৈরি করুন')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Structured phases, learning objectives, and assessment plan.',
              'ধাপভিত্তিক শিখনফল ও মূল্যায়ন পদ্ধতিসহ পাঠপরিকল্পনা।',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ai-l-level" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Class / Level *', 'শ্রেণি *')}
            </label>
            <select
              id="ai-l-level"
              value={levelId}
              onChange={(e) => setLevelId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">{bi('-- Select Class --', '-- শ্রেণি --')}</option>
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nameBn || l.nameEn || l.name || l.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ai-l-subject"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Subject *', 'বিষয় *')}
            </label>
            <select
              id="ai-l-subject"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">{bi('-- Select Subject --', '-- বিষয় --')}</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBn || s.nameEn || s.name || s.id}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="ai-l-topic" className="block text-xs font-semibold text-slate-700 mb-1">
            {bi('Lesson Topic *', 'পাঠের বিষয়বস্তু *')}
          </label>
          <input
            id="ai-l-topic"
            type="text"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="ai-l-obj" className="block text-xs font-semibold text-slate-700 mb-1">
            {bi('Learning Objectives (One per line) *', 'শিখনফল (প্রতি লাইনে একটি) *')}
          </label>
          <textarea
            id="ai-l-obj"
            rows={3}
            required
            value={objectivesText}
            onChange={(e) => setObjectivesText(e.target.value)}
            placeholder={bi(
              'Understand Newton laws\nSolve F=ma problems',
              'নিউটনের সূত্র বুঝতে পারবে\nগাণিতিক সমস্যা সমাধান করতে পারবে',
            )}
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ai-l-dur" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Duration (Minutes)', 'সময় (মিনিট)')}
            </label>
            <input
              id="ai-l-dur"
              type="number"
              min={15}
              max={180}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="ai-l-lang" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Language', 'ভাষা')}
            </label>
            <select
              id="ai-l-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as AiLanguage)}
              className={INPUT_CLASS}
            >
              <option value="ENGLISH">English</option>
              <option value="BANGLA">বাংলা</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="ai-l-syl" className="block text-xs font-semibold text-slate-700 mb-1">
            {bi('Syllabus Excerpt (Optional)', 'সিলেবাসের অংশ (ঐচ্ছিক)')}
          </label>
          <textarea
            id="ai-l-syl"
            rows={2}
            maxLength={5000}
            value={syllabusExcerpt}
            onChange={(e) => setSyllabusExcerpt(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <button type="submit" disabled={isGenerating} className={`${PRIMARY_BTN_CLASS} w-full`}>
          {isGenerating
            ? bi('Generating Lesson Plan...', 'পাঠপরিকল্পনা তৈরি হচ্ছে...')
            : bi('✨ Generate Lesson Plan (Draft)', '✨ পাঠপরিকল্পনা প্রস্তুত করুন (খসড়া)')}
        </button>
      </form>

      <div className="lg:col-span-7 space-y-4">
        {loading ? (
          <div className={`${CARD_CLASS} p-8 text-center text-sm text-slate-500`}>
            {bi('Loading lesson plan drafts...', 'পাঠপরিকল্পনার খসড়া লোড হচ্ছে...')}
          </div>
        ) : drafts.length === 0 ? (
          <div className={`${CARD_CLASS} p-10 text-center text-sm text-slate-500 border-dashed`}>
            {bi('No AI lesson plan drafts yet.', 'এখনো কোনো এআই পাঠপরিকল্পনা খসড়া নেই।')}
          </div>
        ) : (
          drafts.map((draft) => {
            const plan = (draft.content || {}) as AiLessonPlanContent;
            const pending = isPendingDraft(draft.status);

            return (
              <div key={draft.id} className={`${CARD_CLASS} p-5 space-y-3`}>
                <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-none border border-purple-200 bg-purple-50 text-purple-800">
                      AI-generated draft, review before use
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      {formatDhakaDate(draft.createdAt)}
                      {plan.durationMinutes ? ` · ${plan.durationMinutes} min` : ''}
                    </span>
                  </div>

                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-none border ${
                      draft.status === 'APPROVED'
                        ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/25'
                        : draft.status === 'REJECTED'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {draft.status === 'APPROVED'
                      ? bi('Approved', 'অনুমোদিত')
                      : draft.status === 'REJECTED'
                        ? bi('Rejected', 'প্রত্যাখ্যাত')
                        : bi('Draft', 'খসড়া')}
                  </span>
                </div>

                <h3 className="font-bold text-sm text-slate-900">
                  {String(plan.title || plan.topic || draft.title || 'Lesson Plan Draft')}
                </h3>

                {(plan.starterActivity || plan.overview) && (
                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 border border-slate-200">
                    {String(plan.starterActivity || plan.overview)}
                  </p>
                )}

                {plan.assessmentMethod && (
                  <p className="text-xs text-slate-600">
                    <strong>{bi('Assessment:', 'মূল্যায়ন:')}</strong> {plan.assessmentMethod}
                  </p>
                )}

                {pending && (
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      disabled={submittingId === draft.id}
                      onClick={() => void onReject(draft.id)}
                      className={`${OUTLINE_BTN_CLASS} text-rose-700 border-rose-200 hover:bg-rose-50`}
                    >
                      {bi('Reject', 'প্রত্যাখ্যান')}
                    </button>
                    <button
                      type="button"
                      disabled={submittingId === draft.id}
                      onClick={() => void onApprove(draft.id)}
                      className={PRIMARY_BTN_CLASS}
                    >
                      {bi('Approve Lesson Plan', 'পাঠপরিকল্পনা অনুমোদন করুন')}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

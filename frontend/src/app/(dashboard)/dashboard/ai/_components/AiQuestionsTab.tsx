'use client';

import React, { useEffect, useState } from 'react';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  extractQuestionsFromDraft,
  formatDhakaDate,
  isPendingDraft,
  type AiDraftRecord,
  type AiLanguage,
  type AiQuestionType,
  type BiHelper,
  type LevelOption,
  type QuestionDifficulty,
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
    difficulty: QuestionDifficulty;
    count: number;
    language: AiLanguage;
    type: AiQuestionType;
    syllabusExcerpt?: string;
  }) => Promise<void>;
  onApprove: (draftId: string) => Promise<void>;
  onReject: (draftId: string) => Promise<void>;
  bi: BiHelper;
}

export function AiQuestionsTab({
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
  const [type, setType] = useState<AiQuestionType>('MCQ');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('MEDIUM');
  const [language, setLanguage] = useState<AiLanguage>(defaultLanguage);
  const [count, setCount] = useState('5');
  const [syllabusExcerpt, setSyllabusExcerpt] = useState('');

  useEffect(() => {
    if (!levelId && levels.length > 0) setLevelId(levels[0]!.id);
  }, [levelId, levels]);

  useEffect(() => {
    if (!subjectId && subjects.length > 0) setSubjectId(subjects[0]!.id);
  }, [subjectId, subjects]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onGenerate({
      subjectId,
      levelId,
      topic,
      difficulty,
      count: Math.min(20, Math.max(1, Number(count) || 5)),
      language,
      type,
      ...(syllabusExcerpt.trim() ? { syllabusExcerpt: syllabusExcerpt.trim() } : {}),
    });
  };

  const pendingCount = drafts.filter((d) => isPendingDraft(d.status)).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className={`lg:col-span-5 ${CARD_CLASS} p-5 space-y-4 h-fit`}
      >
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Generate New Questions', 'নতুন প্রশ্ন প্রস্তুত করুন')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Generated questions enter review queue as drafts.',
              'তৈরিকৃত প্রশ্ন খসড়া হিসেবে পর্যালোচনা তালিকায় যুক্ত হবে।',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ai-q-level" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Class / Level *', 'শ্রেণি *')}
            </label>
            <select
              id="ai-q-level"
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
              htmlFor="ai-q-subject"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Subject *', 'বিষয় *')}
            </label>
            <select
              id="ai-q-subject"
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
          <label htmlFor="ai-q-topic" className="block text-xs font-semibold text-slate-700 mb-1">
            {bi('Chapter / Topic *', 'অধ্যায় / টপিক *')}
          </label>
          <input
            id="ai-q-topic"
            type="text"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={bi('e.g., Force & Motion, Equations', 'উদাঃ বল ও গতি, সমীকরণসমূহ')}
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="ai-q-type" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Type', 'ধরন')}
            </label>
            <select
              id="ai-q-type"
              value={type}
              onChange={(e) => setType(e.target.value as AiQuestionType)}
              className={INPUT_CLASS}
            >
              <option value="MCQ">MCQ</option>
              <option value="SHORT_ANSWER">SHORT_ANSWER</option>
              <option value="TRUE_FALSE">TRUE_FALSE</option>
              <option value="MULTI_SELECT">MULTI_SELECT</option>
            </select>
          </div>

          <div>
            <label htmlFor="ai-q-diff" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Difficulty', 'কঠিনতা')}
            </label>
            <select
              id="ai-q-diff"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
              className={INPUT_CLASS}
            >
              <option value="EASY">EASY</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HARD">HARD</option>
            </select>
          </div>

          <div>
            <label htmlFor="ai-q-lang" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Language', 'ভাষা')}
            </label>
            <select
              id="ai-q-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as AiLanguage)}
              className={INPUT_CLASS}
            >
              <option value="ENGLISH">English</option>
              <option value="BANGLA">বাংলা</option>
            </select>
          </div>

          <div>
            <label htmlFor="ai-q-count" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Count (1-20)', 'সংখ্যা')}
            </label>
            <input
              id="ai-q-count"
              type="number"
              min={1}
              max={20}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="ai-q-syllabus"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            {bi('Syllabus / Textbook Excerpt (Optional)', 'পাঠ্যবই বা সিলেবাসের অংশ (ঐচ্ছিক)')}
          </label>
          <textarea
            id="ai-q-syllabus"
            rows={3}
            maxLength={5000}
            value={syllabusExcerpt}
            onChange={(e) => setSyllabusExcerpt(e.target.value)}
            placeholder={bi(
              'Paste textbook paragraph here (personal data is strictly prohibited)',
              'পাঠ্যবইয়ের অনুচ্ছেদ এখানে দিন (ব্যক্তিগত তথ্য সম্পূর্ণ নিষিদ্ধ)',
            )}
            className={INPUT_CLASS}
          />
        </div>

        <button type="submit" disabled={isGenerating} className={`${PRIMARY_BTN_CLASS} w-full`}>
          {isGenerating
            ? bi('Generating Drafts...', 'খসড়া তৈরি হচ্ছে...')
            : bi('✨ Generate Questions (Draft)', '✨ প্রশ্ন প্রস্তুত করুন (খসড়া)')}
        </button>
      </form>

      <div className="lg:col-span-7 space-y-4">
        <div className={`${CARD_CLASS} p-5 flex items-center justify-between`}>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Question Drafts Review Queue', 'প্রশ্ন খসড়া পর্যালোচনা তালিকা')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Drafts enter the Question Bank only after explicit teacher approval.',
                'শিক্ষকের অনুমোদনের পরই খসড়া প্রশ্নগুলো প্রশ্নব্যাংকে যুক্ত হয়।',
              )}
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-none border border-amber-200 bg-amber-50 text-amber-800">
            {pendingCount} {bi('Pending', 'অপেক্ষমাণ')}
          </span>
        </div>

        {loading ? (
          <div className={`${CARD_CLASS} p-8 text-center text-sm text-slate-500`}>
            {bi('Loading AI drafts...', 'খসড়া লোড হচ্ছে...')}
          </div>
        ) : drafts.length === 0 ? (
          <div className={`${CARD_CLASS} p-10 text-center text-sm text-slate-500 border-dashed`}>
            {bi(
              'No AI question drafts yet. Generate a draft from the left panel.',
              'এখনো কোনো এআই প্রশ্ন খসড়া নেই। বাম পাশের ফরম থেকে নতুন খসড়া তৈরি করুন।',
            )}
          </div>
        ) : (
          drafts.map((draft) => {
            const questions = extractQuestionsFromDraft(draft);
            const pending = isPendingDraft(draft.status);

            return (
              <div key={draft.id} className={`${CARD_CLASS} p-5 space-y-3`}>
                <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-none border border-purple-200 bg-purple-50 text-purple-800">
                      AI-generated draft, review before use
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      {formatDhakaDate(draft.createdAt)} · {questions.length}{' '}
                      {bi('Item(s)', 'টি প্রশ্ন')}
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

                {draft.title && <h3 className="text-sm font-bold text-slate-900">{draft.title}</h3>}

                <div className="space-y-2.5">
                  {questions.map((q, idx) => (
                    <div
                      key={`${draft.id}-q-${idx}`}
                      className="p-3 bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 flex-wrap text-[11px] font-semibold text-slate-600">
                        <span className="px-1.5 py-0.5 bg-white border border-slate-200">
                          {q.type}
                        </span>
                        <span className="px-1.5 py-0.5 bg-white border border-slate-200">
                          {q.difficulty}
                        </span>
                        <span>{q.points ?? 1} Marks</span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        {questions.length > 1 ? `${idx + 1}. ` : ''}
                        {q.questionText}
                      </p>
                      {q.options && q.options.length > 0 && (
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-slate-700 pl-1">
                          {q.options.map((opt) => {
                            const isCorrect = q.answerKey?.correctOptionIds?.includes(opt.id);
                            return (
                              <li
                                key={opt.id}
                                className={isCorrect ? 'font-bold text-[#2E7D32]' : undefined}
                              >
                                • {opt.text} {isCorrect ? '✓' : ''}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>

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
                      {bi('Approve & Add to Bank', 'অনুমোদন ও প্রশ্নব্যাংকে যুক্ত')}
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

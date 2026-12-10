'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { SafeHtml } from '@/components/ui';
import { AlertTriangleIcon, CheckCircleIcon, CheckIcon, XIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';
import type { Locale } from '@/lib/i18n/types';

export interface QuestionBankOption {
  id: string;
  text: string;
}

export interface QuestionBankRecord {
  id: string;
  subjectId: string;
  levelId: string;
  type: 'MCQ' | 'MULTI_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  language: 'BN' | 'EN';
  tags: string[];
  questionText: string;
  defaultPoints: number | string;
  optionsJson?: QuestionBankOption[] | null;
  options?: QuestionBankOption[] | null;
  answerKey?: {
    correctOptionIds?: string[];
    sampleAnswer?: string | null;
    explanation?: string | null;
  } | null;
}

export interface AcademicRefOption {
  id: string;
  name?: string | null;
  nameEn?: string | null;
  nameBn?: string | null;
  code?: string;
}

interface QuestionBankTabProps {
  levels: AcademicRefOption[];
  subjects: AcademicRefOption[];
  onCountChange?: (count: number) => void;
}

function unwrapList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

function extractErr(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.userMessage || err.message || fallback;
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

function getLabel(obj: AcademicRefOption | undefined | null, locale: Locale): string {
  if (!obj) return '';
  if (locale === 'bn') return obj.nameBn || obj.name || obj.nameEn || '';
  return obj.nameEn || obj.name || obj.nameBn || '';
}

export function QuestionBankTab({ levels, subjects, onCountChange }: QuestionBankTabProps) {
  const { bi, locale } = useDashboardI18n();

  const [questions, setQuestions] = useState<QuestionBankRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filters
  const [filterType, setFilterType] = useState('ALL');
  const [filterDifficulty, setFilterDifficulty] = useState('ALL');
  const [filterLanguage, setFilterLanguage] = useState('ALL');
  const [filterSubjectId, setFilterSubjectId] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Create Question Modal
  const [showModal, setShowModal] = useState(false);
  const [newLevelId, setNewLevelId] = useState('');
  const [newSubjectId, setNewSubjectId] = useState('');
  const [newType, setNewType] = useState<'MCQ' | 'MULTI_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER'>(
    'MCQ',
  );
  const [newDifficulty, setNewDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [newLanguage, setNewLanguage] = useState<'BN' | 'EN'>('BN');
  const [newPoints, setNewPoints] = useState('1');
  const [newTags, setNewTags] = useState('');
  const [newText, setNewText] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctOptionIds, setCorrectOptionIds] = useState<string[]>(['opt-a']);
  const [sampleAnswer, setSampleAnswer] = useState('');
  const [explanation, setExplanation] = useState('');

  const levelMap = useMemo(() => new Map(levels.map((l) => [l.id, l])), [levels]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<unknown>('/api/v1/online-exams/questions?limit=100');
      const list = unwrapList<QuestionBankRecord>(res);
      setQuestions(list);
      onCountChange?.(list.length);
    } catch (err: unknown) {
      setQuestions([]);
      onCountChange?.(0);
      setError(extractErr(err, bi('Failed to load question bank.', 'প্রশ্নব্যাংক লোড করা যায়নি।')));
    } finally {
      setLoading(false);
    }
  }, [bi, onCountChange]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  useEffect(() => {
    if (levels.length > 0 && !newLevelId) {
      setNewLevelId(levels[0]!.id);
    }
  }, [levels, newLevelId]);

  useEffect(() => {
    if (subjects.length > 0 && !newSubjectId) {
      setNewSubjectId(subjects[0]!.id);
    }
  }, [subjects, newSubjectId]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (filterType !== 'ALL' && q.type !== filterType) return false;
      if (filterDifficulty !== 'ALL' && q.difficulty !== filterDifficulty) return false;
      if (filterLanguage !== 'ALL' && q.language !== filterLanguage) return false;
      if (filterSubjectId !== 'ALL' && q.subjectId !== filterSubjectId) return false;
      if (searchQuery.trim()) {
        const needle = searchQuery.trim().toLowerCase();
        const tagMatch = (q.tags ?? []).some((t) => t.toLowerCase().includes(needle));
        const textMatch = q.questionText.toLowerCase().includes(needle);
        if (!tagMatch && !textMatch) return false;
      }
      return true;
    });
  }, [questions, filterType, filterDifficulty, filterLanguage, filterSubjectId, searchQuery]);

  const handleTypeChange = (nextType: typeof newType) => {
    setNewType(nextType);
    if (nextType === 'TRUE_FALSE') {
      setCorrectOptionIds(['opt-true']);
    } else if (nextType === 'SHORT_ANSWER') {
      setCorrectOptionIds([]);
    } else {
      setCorrectOptionIds(['opt-a']);
    }
  };

  const toggleMultiCorrect = (optId: string) => {
    setCorrectOptionIds((prev) =>
      prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId],
    );
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!newLevelId || !newSubjectId || !newText.trim()) {
      setError(
        bi(
          'Please select a class, subject, and enter the question text.',
          'অনুগ্রহ করে শ্রেণি, বিষয় এবং প্রশ্নের লেখা পূরণ করুন।',
        ),
      );
      return;
    }

    let options: QuestionBankOption[] = [];
    let resolvedCorrectIds: string[] = [];

    if (newType === 'TRUE_FALSE') {
      options = [
        { id: 'opt-true', text: newLanguage === 'BN' ? 'সত্য' : 'True' },
        { id: 'opt-false', text: newLanguage === 'BN' ? 'মিথ্যা' : 'False' },
      ];
      resolvedCorrectIds = [correctOptionIds[0] === 'opt-false' ? 'opt-false' : 'opt-true'];
    } else if (newType === 'MCQ' || newType === 'MULTI_SELECT') {
      if (!optA.trim() || !optB.trim()) {
        setError(
          bi(
            'Please provide at least Option A and Option B.',
            'অনুগ্রহ করে অন্তত অপশন ক এবং অপশন খ পূরণ করুন।',
          ),
        );
        return;
      }
      options = [
        { id: 'opt-a', text: optA.trim() },
        { id: 'opt-b', text: optB.trim() },
        ...(optC.trim() ? [{ id: 'opt-c', text: optC.trim() }] : []),
        ...(optD.trim() ? [{ id: 'opt-d', text: optD.trim() }] : []),
      ];
      const validIds = new Set(options.map((o) => o.id));
      resolvedCorrectIds = correctOptionIds.filter((id) => validIds.has(id));
      if (resolvedCorrectIds.length === 0) {
        setError(
          bi(
            'Please mark at least one valid option as the correct answer.',
            'অন্তত একটি সঠিক উত্তর নির্বাচন করুন।',
          ),
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/online-exams/questions', {
        levelId: newLevelId,
        subjectId: newSubjectId,
        type: newType,
        difficulty: newDifficulty,
        language: newLanguage,
        tags: newTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        questionText: newText.trim(),
        defaultPoints: Math.min(100, Math.max(0.5, Number.parseFloat(newPoints) || 1)),
        ...(options.length > 0 ? { options } : {}),
        answerKey: {
          correctOptionIds: resolvedCorrectIds,
          ...(sampleAnswer.trim() ? { sampleAnswer: sampleAnswer.trim() } : {}),
          ...(explanation.trim() ? { explanation: explanation.trim() } : {}),
        },
      });

      setShowModal(false);
      setNewText('');
      setOptA('');
      setOptB('');
      setOptC('');
      setOptD('');
      setNewTags('');
      setSampleAnswer('');
      setExplanation('');
      setCorrectOptionIds(['opt-a']);
      setNewType('MCQ');
      setFeedback(
        bi('Question added to bank successfully.', 'প্রশ্নব্যাংকে নতুন প্রশ্ন সফলভাবে যুক্ত হয়েছে।'),
      );
      await loadQuestions();
    } catch (err: unknown) {
      setError(extractErr(err, bi('Failed to create question.', 'প্রশ্ন তৈরি করা যায়নি।')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    setError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/online-exams/questions/${encodeURIComponent(id)}`);
      setFeedback(bi('Question removed from bank.', 'প্রশ্নটি প্রশ্নব্যাংক থেকে মুছে ফেলা হয়েছে।'));
      await loadQuestions();
    } catch (err: unknown) {
      setError(extractErr(err, bi('Failed to delete question.', 'প্রশ্ন মুছে ফেলা যায়নি।')));
    } finally {
      setSubmitting(false);
    }
  };

  const formatTypeLabel = (t: QuestionBankRecord['type']) => {
    if (t === 'MCQ') return bi('MCQ', 'বহুনির্বাচনী (MCQ)');
    if (t === 'MULTI_SELECT') return bi('Multi-Select', 'একাধিক সঠিক');
    if (t === 'TRUE_FALSE') return bi('True / False', 'সত্য / মিথ্যা');
    return bi('Short Answer', 'সংক্ষিপ্ত প্রশ্ন');
  };

  const formatDiffLabel = (d: QuestionBankRecord['difficulty']) => {
    if (d === 'EASY') return bi('Easy', 'সহজ');
    if (d === 'HARD') return bi('Hard', 'কঠিন');
    return bi('Medium', 'মাঝারি');
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-none p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Reusable Question Bank', 'পুনর্ব্যবহারযোগ্য প্রশ্নব্যাংক')} (
            {formatDigits(questions.length, locale)})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Create Bangla & English MCQ, True/False, Multi-Select, and Short Answer questions with protected answer keys.',
              'সুরক্ষিত উত্তরপত্রসহ বাংলা ও ইংরেজি MCQ, সত্য/মিথ্যা, একাধিক সঠিক এবং সংক্ষিপ্ত প্রশ্ন সংরক্ষণ করুন।',
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadQuestions()}
            className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setFeedback(null);
              setShowModal(true);
            }}
            className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
          >
            {bi('+ Add Question', '+ নতুন প্রশ্ন যোগ করুন')}
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-none px-4 py-3 text-xs text-red-800 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-500 hover:text-red-700 p-0.5 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="bg-[#EDF7EE] border border-[#C8E6C9] rounded-none px-4 py-3 text-xs text-[#1B5E20] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[#2E7D32] hover:text-[#1B5E20] p-0.5 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-none p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {bi('Subject', 'বিষয়')}
          </label>
          <select
            value={filterSubjectId}
            onChange={(e) => setFilterSubjectId(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="ALL">{bi('All Subjects', 'সকল বিষয়')}</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {getLabel(s, locale)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {bi('Question Type', 'প্রশ্নের ধরন')}
          </label>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="ALL">{bi('All Types', 'সব ধরন')}</option>
            <option value="MCQ">{bi('MCQ', 'বহুনির্বাচনী (MCQ)')}</option>
            <option value="MULTI_SELECT">{bi('Multi-Select', 'একাধিক সঠিক')}</option>
            <option value="TRUE_FALSE">{bi('True / False', 'সত্য / মিথ্যা')}</option>
            <option value="SHORT_ANSWER">{bi('Short Answer', 'সংক্ষিপ্ত প্রশ্ন')}</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {bi('Difficulty', 'কঠিনতার মাত্রা')}
          </label>
          <select
            value={filterDifficulty}
            onChange={(e) => setFilterDifficulty(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="ALL">{bi('All Difficulties', 'সব মাত্রা')}</option>
            <option value="EASY">{bi('Easy', 'সহজ')}</option>
            <option value="MEDIUM">{bi('Medium', 'মাঝারি')}</option>
            <option value="HARD">{bi('Hard', 'কঠিন')}</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {bi('Language', 'ভাষা')}
          </label>
          <select
            value={filterLanguage}
            onChange={(e) => setFilterLanguage(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="ALL">{bi('All Languages', 'সব ভাষা')}</option>
            <option value="BN">বাংলা (BN)</option>
            <option value="EN">English (EN)</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {bi('Search Tag or Text', 'ট্যাগ বা প্রশ্ন খুঁজুন')}
          </label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={bi('e.g., algebra...', 'যেমন: বীজগণিত...')}
            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
          />
        </div>
      </div>

      {/* Question Cards */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-none p-10 text-center text-sm text-slate-500">
          {bi('Loading question bank...', 'প্রশ্নব্যাংক লোড হচ্ছে...')}
        </div>
      ) : filteredQuestions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-none p-10 text-center space-y-3">
          <p className="text-sm text-slate-500">
            {questions.length === 0
              ? bi(
                  'No questions in the bank yet. Click "+ Add Question" to add your first question.',
                  'প্রশ্নব্যাংকে এখনো কোনো প্রশ্ন নেই। প্রথম প্রশ্ন যোগ করতে "+ নতুন প্রশ্ন যোগ করুন" ক্লিক করুন।',
                )
              : bi(
                  'No questions match the selected filters.',
                  'নির্বাচিত ফিল্টার অনুযায়ী কোনো প্রশ্ন পাওয়া যায়নি।',
                )}
          </p>
          {questions.length === 0 && (
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
            >
              {bi('+ Add First Question', '+ প্রথম প্রশ্ন যোগ করুন')}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQuestions.map((q) => {
            const opts = Array.isArray(q.optionsJson)
              ? q.optionsJson
              : Array.isArray(q.options)
                ? q.options
                : [];
            const correctIds = q.answerKey?.correctOptionIds ?? [];
            const lvlName = getLabel(levelMap.get(q.levelId), locale);
            const subName = getLabel(subjectMap.get(q.subjectId), locale);

            return (
              <div
                key={q.id}
                className="bg-white border border-slate-200 rounded-none p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold px-2 py-0.5 bg-[#EDF7EE] text-[#1B5E20] border border-[#C8E6C9] rounded-none">
                      {formatTypeLabel(q.type)}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-none">
                      {formatDiffLabel(q.difficulty)}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-none">
                      {q.language} · {formatDigits(Number(q.defaultPoints), locale)}{' '}
                      {bi('pts', 'নম্বর')}
                    </span>
                    {(lvlName || subName) && (
                      <span className="text-[11px] text-slate-600 px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-none">
                        {[lvlName, subName].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDeleteQuestion(q.id)}
                    className="px-2.5 py-1 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                  >
                    {bi('Delete', 'মুছুন')}
                  </button>
                </div>

                <div className="text-sm font-semibold text-slate-900">
                  <SafeHtml html={q.questionText} />
                </div>

                {opts.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {opts.map((opt) => {
                      const isCorrect = correctIds.includes(opt.id);
                      return (
                        <div
                          key={opt.id}
                          className={`px-3 py-2 border rounded-none flex items-center gap-2 ${
                            isCorrect
                              ? 'bg-[#EDF7EE] border-[#2E7D32] text-[#1B5E20] font-semibold'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {isCorrect && (
                            <CheckIcon className="w-3.5 h-3.5 text-[#2E7D32] shrink-0" />
                          )}
                          <span>{opt.text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {q.type === 'SHORT_ANSWER' && q.answerKey?.sampleAnswer && (
                  <div className="bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700 rounded-none">
                    <span className="font-semibold text-slate-900">
                      {bi('Model Answer: ', 'নমুনা উত্তর: ')}
                    </span>
                    <SafeHtml html={q.answerKey.sampleAnswer} />
                  </div>
                )}

                {q.answerKey?.explanation && (
                  <div className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">
                      {bi('Explanation: ', 'ব্যাখ্যা: ')}
                    </span>
                    <SafeHtml html={q.answerKey.explanation} />
                  </div>
                )}

                {(q.tags ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {q.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] font-mono px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-600 rounded-none"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Question Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-none w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between sticky top-0">
              <h3 className="text-sm font-bold text-slate-900">
                {bi('Add Question to Bank', 'প্রশ্নব্যাংকে নতুন প্রশ্ন যোগ করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
                aria-label="Close modal"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateQuestion(e)} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Class / Level *', 'শ্রেণি *')}
                  </label>
                  <select
                    value={newLevelId}
                    onChange={(e) => setNewLevelId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">{bi('Select class', 'শ্রেণি নির্বাচন করুন')}</option>
                    {levels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {getLabel(l, locale)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Subject *', 'বিষয় *')}
                  </label>
                  <select
                    value={newSubjectId}
                    onChange={(e) => setNewSubjectId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 bg-white rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                    required
                  >
                    <option value="">{bi('Select subject', 'বিষয় নির্বাচন করুন')}</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {getLabel(s, locale)}
                        {s.code ? ` (${s.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Type *', 'ধরন *')}
                  </label>
                  <select
                    value={newType}
                    onChange={(e) => handleTypeChange(e.target.value as typeof newType)}
                    className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                  >
                    <option value="MCQ">{bi('MCQ', 'বহুনির্বাচনী (MCQ)')}</option>
                    <option value="MULTI_SELECT">{bi('Multi-Select', 'একাধিক সঠিক')}</option>
                    <option value="TRUE_FALSE">{bi('True / False', 'সত্য / মিথ্যা')}</option>
                    <option value="SHORT_ANSWER">{bi('Short Answer', 'সংক্ষিপ্ত প্রশ্ন')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Difficulty', 'কঠিনতা')}
                  </label>
                  <select
                    value={newDifficulty}
                    onChange={(e) => setNewDifficulty(e.target.value as typeof newDifficulty)}
                    className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                  >
                    <option value="EASY">{bi('Easy', 'সহজ')}</option>
                    <option value="MEDIUM">{bi('Medium', 'মাঝারি')}</option>
                    <option value="HARD">{bi('Hard', 'কঠিন')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Language', 'ভাষা')}
                  </label>
                  <select
                    value={newLanguage}
                    onChange={(e) => setNewLanguage(e.target.value as 'BN' | 'EN')}
                    className="w-full px-2.5 py-2 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                  >
                    <option value="BN">বাংলা (BN)</option>
                    <option value="EN">English (EN)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Default Points', 'নম্বর')}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0.5}
                    max={100}
                    value={newPoints}
                    onChange={(e) => setNewPoints(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Question Text *', 'প্রশ্নের বিবরণ *')}
                </label>
                <textarea
                  rows={3}
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder={bi('Enter question text...', 'প্রশ্নটি লিখুন...')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#2E7D32]"
                  required
                />
              </div>

              {(newType === 'MCQ' || newType === 'MULTI_SELECT') && (
                <div className="space-y-3 bg-slate-50 border border-slate-200 p-3.5 rounded-none">
                  <div className="text-xs font-bold text-slate-800">
                    {newType === 'MULTI_SELECT'
                      ? bi(
                          'Answer Options (check all correct options)',
                          'অপশনসমূহ (সকল সঠিক উত্তরে টিক দিন)',
                        )
                      : bi(
                          'Answer Options (select one correct answer)',
                          'অপশনসমূহ (সঠিক উত্তর বাছাই করুন)',
                        )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      {
                        id: 'opt-a',
                        label: bi('Option A *', 'অপশন ক *'),
                        val: optA,
                        set: setOptA,
                        req: true,
                      },
                      {
                        id: 'opt-b',
                        label: bi('Option B *', 'অপশন খ *'),
                        val: optB,
                        set: setOptB,
                        req: true,
                      },
                      {
                        id: 'opt-c',
                        label: bi('Option C', 'অপশন গ'),
                        val: optC,
                        set: setOptC,
                        req: false,
                      },
                      {
                        id: 'opt-d',
                        label: bi('Option D', 'অপশন ঘ'),
                        val: optD,
                        set: setOptD,
                        req: false,
                      },
                    ].map((o) => {
                      const isChecked = correctOptionIds.includes(o.id);
                      return (
                        <div key={o.id} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-semibold text-slate-700">
                              {o.label}
                            </label>
                            <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B5E20] cursor-pointer">
                              <input
                                type={newType === 'MULTI_SELECT' ? 'checkbox' : 'radio'}
                                name="correctOption"
                                checked={isChecked}
                                onChange={() =>
                                  newType === 'MULTI_SELECT'
                                    ? toggleMultiCorrect(o.id)
                                    : setCorrectOptionIds([o.id])
                                }
                                className="accent-[#2E7D32]"
                              />
                              <span>{bi('Correct', 'সঠিক')}</span>
                            </label>
                          </div>
                          <input
                            type="text"
                            value={o.val}
                            onChange={(e) => o.set(e.target.value)}
                            required={o.req}
                            className="w-full px-2.5 py-1.5 border border-slate-300 bg-white rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {newType === 'TRUE_FALSE' && (
                <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-none flex items-center gap-6">
                  <span className="text-xs font-bold text-slate-800">
                    {bi('Correct Answer:', 'সঠিক উত্তর:')}
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="radio"
                      name="tfCorrect"
                      checked={correctOptionIds[0] !== 'opt-false'}
                      onChange={() => setCorrectOptionIds(['opt-true'])}
                      className="accent-[#2E7D32]"
                    />
                    <span>{bi('True', 'সত্য')}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="radio"
                      name="tfCorrect"
                      checked={correctOptionIds[0] === 'opt-false'}
                      onChange={() => setCorrectOptionIds(['opt-false'])}
                      className="accent-[#2E7D32]"
                    />
                    <span>{bi('False', 'মিথ্যা')}</span>
                  </label>
                </div>
              )}

              {newType === 'SHORT_ANSWER' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Model / Sample Answer (Optional)', 'নমুনা উত্তর (ঐচ্ছিক)')}
                  </label>
                  <textarea
                    rows={2}
                    value={sampleAnswer}
                    onChange={(e) => setSampleAnswer(e.target.value)}
                    placeholder={bi(
                      'Reference answer for teachers during manual grading...',
                      'ম্যানুয়াল গ্রেডিংয়ের জন্য শিক্ষকের রেফারেন্স উত্তর...',
                    )}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Tags (comma separated)', 'ট্যাগ (কমা দিয়ে আলাদা করুন)')}
                  </label>
                  <input
                    type="text"
                    value={newTags}
                    onChange={(e) => setNewTags(e.target.value)}
                    placeholder={bi('e.g., algebra, chapter-1', 'যেমন: algebra, অধ্যায়-১')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Explanation (Optional)', 'উত্তরের ব্যাখ্যা (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    placeholder={bi('Short explanation...', 'সংক্ষিপ্ত ব্যাখ্যা...')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Save Question', 'প্রশ্ন সংরক্ষণ করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { apiClient } from '@/lib/api-client';
import { Button, Input, Select, Modal, SafeHtml } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface QuestionItem {
  id: string;
  type: 'MCQ' | 'MULTI_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  language: 'BN' | 'EN';
  tags: string[];
  questionText: string;
  defaultPoints: number;
  options?: Array<{ id: string; text: string }> | null;
  answerKey?: {
    correctOptionIds?: string[];
    explanation?: string | null;
  } | null;
}

interface AcademicOption {
  id: string;
  name: string;
  nameBn?: string | null;
}

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

export default function QuestionBankManagerPage() {
  const { bi } = useDashboardI18n();
  const [filterDifficulty, setFilterDifficulty] = useState('All');
  const [filterType, setFilterType] = useState('All');
  const [filterLanguage, setFilterLanguage] = useState('All');
  const [searchTag, setSearchTag] = useState('');

  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [levels, setLevels] = useState<AcademicOption[]>([]);
  const [subjects, setSubjects] = useState<AcademicOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newLevelId, setNewLevelId] = useState('');
  const [newSubjectId, setNewSubjectId] = useState('');
  const [newText, setNewText] = useState('');
  const [newType, setNewType] = useState<'MCQ' | 'MULTI_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER'>(
    'MCQ',
  );
  const [newDifficulty, setNewDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [newLanguage, setNewLanguage] = useState<'BN' | 'EN'>('BN');
  const [newTags, setNewTags] = useState('');
  const [newPoints, setNewPoints] = useState('1');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctOpt, setCorrectOpt] = useState('opt-a');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [qRes, lvlRes, subRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/online-exams/questions?limit=50'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels'),
        apiClient.get<unknown>('/api/v1/academic-structure/subjects'),
      ]);

      if (qRes.status === 'fulfilled') {
        setQuestions(extractList<QuestionItem>(qRes.value));
      } else {
        setQuestions([]);
        setErrorMessage(
          qRes.reason instanceof Error
            ? qRes.reason.message
            : bi('Failed to load question bank.', 'প্রশ্ন ব্যাংক লোড করতে ব্যর্থ হয়েছে।'),
        );
      }

      if (lvlRes.status === 'fulfilled') {
        const list = extractList<AcademicOption>(lvlRes.value);
        setLevels(list);
        if (list[0] && !newLevelId) setNewLevelId(list[0].id);
      }
      if (subRes.status === 'fulfilled') {
        const list = extractList<AcademicOption>(subRes.value);
        setSubjects(list);
        if (list[0] && !newSubjectId) setNewSubjectId(list[0].id);
      }
    } finally {
      setIsLoading(false);
    }
  }, [bi, newLevelId, newSubjectId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredQuestions = questions.filter((q) => {
    if (filterDifficulty !== 'All' && q.difficulty !== filterDifficulty) return false;
    if (filterType !== 'All' && q.type !== filterType) return false;
    if (filterLanguage !== 'All' && q.language !== filterLanguage) return false;
    if (
      searchTag &&
      !(q.tags ?? []).some((t) => t.toLowerCase().includes(searchTag.toLowerCase())) &&
      !q.questionText.toLowerCase().includes(searchTag.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const handleCreateQuestion = async () => {
    if (!newText.trim() || !newLevelId || !newSubjectId) {
      setErrorMessage(
        bi(
          'Please select a class, subject, and enter question text.',
          'অনুগ্রহ করে শ্রেণি, বিষয় এবং প্রশ্নের লেখা পূরণ করুন।',
        ),
      );
      return;
    }

    const options =
      newType === 'TRUE_FALSE'
        ? [
            { id: 'opt-true', text: bi('True', 'সত্য') },
            { id: 'opt-false', text: bi('False', 'মিথ্যা') },
          ]
        : newType === 'SHORT_ANSWER'
          ? []
          : [
              { id: 'opt-a', text: optA.trim() || 'Option A' },
              { id: 'opt-b', text: optB.trim() || 'Option B' },
              ...(optC.trim() ? [{ id: 'opt-c', text: optC.trim() }] : []),
              ...(optD.trim() ? [{ id: 'opt-d', text: optD.trim() }] : []),
            ];

    const correctOptionIds =
      newType === 'SHORT_ANSWER'
        ? []
        : newType === 'TRUE_FALSE'
          ? [correctOpt === 'opt-false' ? 'opt-false' : 'opt-true']
          : [correctOpt];

    setIsSubmitting(true);
    setErrorMessage(null);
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
        defaultPoints: Number.parseFloat(newPoints) || 1,
        options,
        answerKey: { correctOptionIds },
      });
      setShowCreateModal(false);
      setNewText('');
      setOptA('');
      setOptB('');
      setOptC('');
      setOptD('');
      setSuccessMessage(bi('Question added to bank successfully.', 'প্রশ্ন সফলভাবে যুক্ত হয়েছে।'));
      await loadData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to create question.', 'প্রশ্ন তৈরি করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    setErrorMessage(null);
    try {
      await apiClient.delete(`/api/v1/online-exams/questions/${id}`);
      await loadData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to delete question.', 'প্রশ্ন মুছতে ব্যর্থ হয়েছে।'),
      );
    }
  };

  return (
    <Can
      permission="onlineexam.manage"
      fallback={
        <div className="p-6 text-rose-600">
          <LiveApiSyncBadge endpoint="/api/v1/online-exams/questions" label="Question Bank API" />
          {bi(
            'Unauthorized access. onlineexam.manage permission is required.',
            'অননুমোদিত অ্যাক্সেস। onlineexam.manage পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6 p-6 max-w-7xl mx-auto">
        <LiveApiSyncBadge endpoint="/api/v1/online-exams/questions" label="Question Bank API" />

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {bi('Question Bank Manager', 'প্রশ্ন ব্যাংক ম্যানেজার (Question Bank Manager)')}
            </h1>
            <p className="text-sm text-slate-500">
              {bi(
                'Manage reusable Bangla & English questions, difficulty tags, and answer keys',
                'পুনর্ব্যবহারযোগ্য বাংলা ও ইংরেজি প্রশ্ন, কাঠিন্যের স্তর ও উত্তরপত্র পরিচালনা করুন',
              )}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void loadData()} disabled={isLoading}>
              {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
            </Button>
            <Button variant="primary" onClick={() => setShowCreateModal(true)}>
              {bi('+ Add Question', '+ নতুন প্রশ্ন যোগ করুন')}
            </Button>
          </div>
        </div>

        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            ⚠️ {errorMessage}
          </div>
        )}
        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            ✅ {successMessage}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-4">
          <Select
            label={bi('Question Type', 'প্রশ্নের ধরন')}
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            options={[
              { value: 'All', label: bi('All Types', 'সব ধরন') },
              { value: 'MCQ', label: 'MCQ' },
              { value: 'MULTI_SELECT', label: 'MULTI_SELECT' },
              { value: 'TRUE_FALSE', label: 'TRUE_FALSE' },
              { value: 'SHORT_ANSWER', label: 'SHORT_ANSWER' },
            ]}
          />
          <Select
            label={bi('Difficulty', 'কাঠিন্যের স্তর')}
            value={filterDifficulty}
            onChange={(e) => setFilterDifficulty(e.target.value)}
            options={[
              { value: 'All', label: bi('All Levels', 'সব স্তর') },
              { value: 'EASY', label: 'EASY' },
              { value: 'MEDIUM', label: 'MEDIUM' },
              { value: 'HARD', label: 'HARD' },
            ]}
          />
          <Select
            label={bi('Language', 'ভাষা')}
            value={filterLanguage}
            onChange={(e) => setFilterLanguage(e.target.value)}
            options={[
              { value: 'All', label: bi('All Languages', 'সব ভাষা') },
              { value: 'BN', label: 'বাংলা (BN)' },
              { value: 'EN', label: 'English (EN)' },
            ]}
          />
          <Input
            label={bi('Search Tag or Text', 'ট্যাগ বা লেখা খুঁজুন')}
            value={searchTag}
            onChange={(e) => setSearchTag(e.target.value)}
            placeholder={bi('e.g. algebra...', 'যেমন: বীজগণিত...')}
          />
        </div>

        {/* Questions List */}
        {isLoading ? (
          <div className="bg-white p-10 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
            {bi('Loading questions...', 'প্রশ্ন লোড হচ্ছে...')}
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="bg-white p-10 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
            {bi(
              'No questions in the bank yet. Click "+ Add Question" to create your first question.',
              'প্রশ্ন ব্যাংকে এখনো কোনো প্রশ্ন নেই। প্রথম প্রশ্ন যোগ করতে "+ নতুন প্রশ্ন যোগ করুন" ক্লিক করুন।',
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredQuestions.map((q) => (
              <div
                key={q.id}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {q.type}
                    </span>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                      {q.difficulty}
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {q.language} • {q.defaultPoints} pts
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-600 text-xs"
                    onClick={() => void handleDeleteQuestion(q.id)}
                  >
                    {bi('Delete', 'মুছুন')}
                  </Button>
                </div>

                <div className="text-sm font-semibold text-slate-900">
                  <SafeHtml html={q.questionText} />
                </div>

                {(q.options ?? []).length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {(q.options ?? []).map((opt) => {
                      const isCorrect = (q.answerKey?.correctOptionIds ?? []).includes(opt.id);
                      return (
                        <div
                          key={opt.id}
                          className={`p-2 rounded-lg border ${
                            isCorrect
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {isCorrect ? '✓ ' : ''}
                          {opt.text}
                        </div>
                      );
                    })}
                  </div>
                )}

                {(q.tags ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {q.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Create Question Modal */}
        <Modal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          title={bi('Add Question to Bank', 'প্রশ্ন ব্যাংকে নতুন প্রশ্ন যোগ করুন')}
          size="md"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label={bi('Class / Level *', 'শ্রেণি *')}
                value={newLevelId}
                onChange={(e) => setNewLevelId(e.target.value)}
                options={
                  levels.length > 0
                    ? levels.map((l) => ({ value: l.id, label: l.name }))
                    : [{ value: '', label: bi('No classes found', 'কোনো শ্রেণি নেই') }]
                }
              />
              <Select
                label={bi('Subject *', 'বিষয় *')}
                value={newSubjectId}
                onChange={(e) => setNewSubjectId(e.target.value)}
                options={
                  subjects.length > 0
                    ? subjects.map((s) => ({ value: s.id, label: s.name }))
                    : [{ value: '', label: bi('No subjects found', 'কোনো বিষয় নেই') }]
                }
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Select
                label={bi('Type', 'ধরন')}
                value={newType}
                onChange={(e) => setNewType(e.target.value as typeof newType)}
                options={[
                  { value: 'MCQ', label: 'MCQ' },
                  { value: 'TRUE_FALSE', label: 'TRUE_FALSE' },
                  { value: 'SHORT_ANSWER', label: 'SHORT_ANSWER' },
                  { value: 'MULTI_SELECT', label: 'MULTI_SELECT' },
                ]}
              />
              <Select
                label={bi('Difficulty', 'কাঠিন্য')}
                value={newDifficulty}
                onChange={(e) => setNewDifficulty(e.target.value as typeof newDifficulty)}
                options={[
                  { value: 'EASY', label: 'EASY' },
                  { value: 'MEDIUM', label: 'MEDIUM' },
                  { value: 'HARD', label: 'HARD' },
                ]}
              />
              <Select
                label={bi('Language', 'ভাষা')}
                value={newLanguage}
                onChange={(e) => setNewLanguage(e.target.value as typeof newLanguage)}
                options={[
                  { value: 'BN', label: 'BN' },
                  { value: 'EN', label: 'EN' },
                ]}
              />
            </div>

            <Input
              label={bi('Question Text *', 'প্রশ্নের বিবরণ *')}
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder={bi('Enter question text...', 'প্রশ্ন লিখুন...')}
              required
            />

            {(newType === 'MCQ' || newType === 'MULTI_SELECT') && (
              <div className="grid grid-cols-2 gap-2">
                <Input label="Option A" value={optA} onChange={(e) => setOptA(e.target.value)} />
                <Input label="Option B" value={optB} onChange={(e) => setOptB(e.target.value)} />
                <Input label="Option C" value={optC} onChange={(e) => setOptC(e.target.value)} />
                <Input label="Option D" value={optD} onChange={(e) => setOptD(e.target.value)} />
                <Select
                  label={bi('Correct Option', 'সঠিক উত্তর')}
                  value={correctOpt}
                  onChange={(e) => setCorrectOpt(e.target.value)}
                  options={[
                    { value: 'opt-a', label: 'Option A' },
                    { value: 'opt-b', label: 'Option B' },
                    { value: 'opt-c', label: 'Option C' },
                    { value: 'opt-d', label: 'Option D' },
                  ]}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Input
                label={bi('Points', 'নম্বর')}
                type="number"
                min="1"
                value={newPoints}
                onChange={(e) => setNewPoints(e.target.value)}
              />
              <Input
                label={bi('Tags (comma-separated)', 'ট্যাগ (কমা দিয়ে)')}
                value={newTags}
                onChange={(e) => setNewTags(e.target.value)}
                placeholder="algebra, chapter-1"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                variant="primary"
                disabled={isSubmitting}
                onClick={() => void handleCreateQuestion()}
              >
                {isSubmitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Question', 'সংরক্ষণ করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </Can>
  );
}

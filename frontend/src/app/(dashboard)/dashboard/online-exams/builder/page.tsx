'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface OnlineExamRule {
  id: string;
  tag?: string | null;
  difficulty?: string | null;
  questionCount: number;
  pointsPerQuestion: number;
}

interface OnlineExamItem {
  id: string;
  title: string;
  description?: string | null;
  subjectId: string;
  levelId: string;
  sectionId?: string | null;
  durationMinutes: number;
  totalMarks: number;
  passMarks: number;
  negativeMarkingRate: number;
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';
  concurrencySetting: 'BLOCK_NEW' | 'INVALIDATE_EXISTING';
  showResultsPolicy: 'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE';
  startTime: string;
  endTime: string;
  subject?: { nameEn?: string; nameBn?: string };
  level?: { name?: string };
  rules?: OnlineExamRule[];
}

interface LevelOption {
  id: string;
  name: string;
  sections?: { id: string; name: string }[];
}

interface SubjectOption {
  id: string;
  name?: string;
  nameEn?: string;
  nameBn?: string;
}

function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export default function ExamBuilderPage() {
  const { bi } = useDashboardI18n();

  const [exams, setExams] = useState<OnlineExamItem[]>([]);
  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Exam Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [levelId, setLevelId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [totalMarks, setTotalMarks] = useState('50');
  const [passMarks, setPassMarks] = useState('20');
  const [negativeMarkingRate, setNegativeMarkingRate] = useState('0.25');
  const [startTime, setStartTime] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [endTime, setEndTime] = useState(() => {
    const d = new Date(Date.now() + 4 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [concurrencySetting, setConcurrencySetting] = useState<'BLOCK_NEW' | 'INVALIDATE_EXISTING'>(
    'BLOCK_NEW',
  );
  const [showResultsPolicy, setShowResultsPolicy] = useState<
    'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE'
  >('AFTER_EXAM_END');

  // Add Dynamic Question Rule Modal
  const [ruleExamId, setRuleExamId] = useState<string | null>(null);
  const [ruleTag, setRuleTag] = useState('');
  const [ruleDifficulty, setRuleDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [ruleCount, setRuleCount] = useState('10');
  const [rulePoints, setRulePoints] = useState('1');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [examsRes, levelsRes, subjectsRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/online-exams/exams?limit=50'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/subjects').catch(() => []),
      ]);

      setExams(unwrapArray<OnlineExamItem>(examsRes));
      const levelList = unwrapArray<LevelOption>(levelsRes);
      const subjectList = unwrapArray<SubjectOption>(subjectsRes);
      setLevels(levelList);
      setSubjects(subjectList);

      if (levelList.length > 0 && !levelId) {
        setLevelId(levelList[0]!.id);
        if (levelList[0]!.sections?.[0]) setSectionId(levelList[0]!.sections[0].id);
      }
      if (subjectList.length > 0 && !subjectId) {
        setSubjectId(subjectList[0]!.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load online exams');
    } finally {
      setLoading(false);
    }
  }, [levelId, subjectId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const availableSections = useMemo(() => {
    const lvl = levels.find((l) => l.id === levelId);
    return lvl?.sections ?? [];
  }, [levels, levelId]);

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !levelId || !subjectId) {
      setError(
        bi(
          'Please enter exam title, class, and subject.',
          'পরীক্ষার নাম, শ্রেণি ও বিষয় নির্বাচন করুন।',
        ),
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        levelId,
        subjectId,
        durationMinutes: Math.max(1, Number(durationMinutes) || 45),
        totalMarks: Math.max(1, Number(totalMarks) || 50),
        passMarks: Math.max(1, Number(passMarks) || 20),
        negativeMarkingRate: Math.min(1, Math.max(0, Number(negativeMarkingRate) || 0)),
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        attemptsAllowed: 1,
        showResultsPolicy,
        concurrencySetting,
      };
      if (sectionId) payload.sectionId = sectionId;

      await apiClient.post('/api/v1/online-exams/exams', payload);
      setShowCreateModal(false);
      setTitle('');
      setFeedback(bi('Online exam created successfully!', 'নতুন অনলাইন পরীক্ষা সফলভাবে তৈরি হয়েছে!'));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create online exam');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishOrClose = async (examId: string, action: 'publish' | 'close') => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/api/v1/online-exams/exams/${encodeURIComponent(examId)}/${action}`,
        {},
      );
      setFeedback(
        action === 'publish'
          ? bi('Online exam published to students!', 'অনলাইন পরীক্ষা প্রকাশিত হয়েছে!')
          : bi('Online exam closed!', 'অনলাইন পরীক্ষা বন্ধ করা হয়েছে!'),
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} online exam`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleExamId) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        difficulty: ruleDifficulty,
        questionCount: Math.max(1, Number(ruleCount) || 5),
        pointsPerQuestion: Math.max(0.5, Number(rulePoints) || 1),
      };
      if (ruleTag.trim()) payload.tag = ruleTag.trim();

      await apiClient.post(
        `/api/v1/online-exams/exams/${encodeURIComponent(ruleExamId)}/rules`,
        payload,
      );
      setRuleExamId(null);
      setRuleTag('');
      setFeedback(bi('Dynamic question rule added!', 'ডাইনামিক প্রশ্ন রুল যুক্ত হয়েছে!'));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add question rule');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      permission="onlineexam.manage"
      fallback={
        <div className="p-6 text-rose-600">
          {bi(
            'Unauthorized access. Permission is required to manage online exams.',
            'অননুমোদিত অ্যাক্সেস। অনলাইন পরীক্ষা পরিচালনা করতে পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6 p-2 sm:p-4 max-w-7xl mx-auto">
        <LiveApiSyncBadge endpoint="/api/v1/online-exams/exams" label="Online Exams Builder API" />

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {bi('Online Exam Configuration & Builder', 'অনলাইন পরীক্ষা কনফিগারেশন ও বিল্ডার')}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {bi(
                'Manual and rule-based question selection, server timer, negative marking, and session control.',
                'ম্যানুয়াল এবং রুল-ভিত্তিক প্রশ্ন নির্বাচন, সার্ভার টাইমার, নেগেটিভ মার্কিং এবং সেশন কন্ট্রোল।',
              )}
            </p>
            <div className="flex flex-wrap gap-3 mt-3 text-xs font-semibold">
              <Link
                href="/dashboard/online-exams/questions"
                className="text-brand-primary hover:underline"
              >
                {bi('📚 Question Bank →', '📚 প্রশ্নব্যাংক →')}
              </Link>
              <Link
                href="/dashboard/online-exams/grading"
                className="text-brand-primary hover:underline"
              >
                {bi('📝 Manual Grading Queue →', '📝 ম্যানুয়াল গ্রেডিং →')}
              </Link>
              <Link
                href="/dashboard/online-exams/proctoring"
                className="text-brand-primary hover:underline"
              >
                {bi('🛡️ Proctoring Flags →', '🛡️ প্রক্টরিং সতর্কতা →')}
              </Link>
            </div>
          </div>
          <Button variant="primary" onClick={() => setShowCreateModal(true)}>
            {bi('+ Create New Exam', '+ নতুন পরীক্ষা তৈরি করুন')}
          </Button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
            ⚠️ {error}
          </div>
        )}
        {feedback && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
            ✅ {feedback}
          </div>
        )}

        {/* Existing Exams */}
        {loading ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {bi('Loading online exams...', 'অনলাইন পরীক্ষা লোড হচ্ছে...')}
          </div>
        ) : exams.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {bi(
              'No online exams created yet. Click "+ Create New Exam" to configure your first exam.',
              'এখনো কোনো অনলাইন পরীক্ষা তৈরি করা হয়নি। প্রথম পরীক্ষা তৈরি করতে "+ নতুন পরীক্ষা তৈরি করুন" ক্লিক করুন।',
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {exams.map((exam) => (
              <div
                key={exam.id}
                className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap justify-between items-start gap-4">
                  <div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="text-lg font-bold text-slate-900">{exam.title}</h3>
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                          exam.status === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : exam.status === 'CLOSED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {exam.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {exam.level?.name ? `${exam.level.name} · ` : ''}
                      {exam.subject?.nameBn || exam.subject?.nameEn || ''} |{' '}
                      {bi('Duration:', 'সময়:')} {exam.durationMinutes} {bi('mins', 'মিনিট')} |{' '}
                      {bi('Total Marks:', 'পূর্ণমান:')} {exam.totalMarks} ({bi('Pass:', 'পাস:')}{' '}
                      {exam.passMarks})
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Button size="sm" variant="outline" onClick={() => setRuleExamId(exam.id)}>
                      {bi('+ Add Question Rule', '+ প্রশ্ন রুল যোগ করুন')}
                    </Button>
                    {exam.status === 'DRAFT' && (
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={submitting}
                        onClick={() => void handlePublishOrClose(exam.id, 'publish')}
                      >
                        {bi('Publish Exam', 'পরীক্ষা প্রকাশ করুন')}
                      </Button>
                    )}
                    {exam.status === 'PUBLISHED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => void handlePublishOrClose(exam.id, 'close')}
                      >
                        {bi('Close Exam', 'পরীক্ষা বন্ধ করুন')}
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-xs">
                  <div>
                    <p className="text-slate-500">{bi('Negative Marking:', 'নেগেটিভ মার্কিং:')}</p>
                    <p className="font-bold text-slate-900">
                      {Math.round(Number(exam.negativeMarkingRate || 0) * 100)}%{' '}
                      {bi('deduction', 'কর্তন')}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">
                      {bi('Session Control Policy:', 'সেশন কন্ট্রোল:')}
                    </p>
                    <p className="font-bold text-indigo-700">{exam.concurrencySetting}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">
                      {bi('Results Release Policy:', 'ফলাফল প্রকাশ:')}
                    </p>
                    <p className="font-bold text-slate-900">{exam.showResultsPolicy}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">{bi('Server-Timer Policy:', 'সার্ভার টাইমার:')}</p>
                    <p className="font-bold text-emerald-700">
                      {bi('Strict Server-Side Only', 'কঠোর সার্ভার-সাইড টাইমার')}
                    </p>
                  </div>
                </div>

                {(exam.rules?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {exam.rules!.map((r) => (
                      <span
                        key={r.id}
                        className="text-xs px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 font-medium"
                      >
                        {r.tag ? `#${r.tag}` : bi('All Tags', 'সকল ট্যাগ')}{' '}
                        {r.difficulty ? `(${r.difficulty})` : ''} — {r.questionCount}{' '}
                        {bi('Questions', 'প্রশ্ন')} ({r.pointsPerQuestion} {bi('Marks', 'নম্বর')})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Create Online Exam Modal */}
        {showCreateModal && (
          <Modal
            isOpen={showCreateModal}
            onClose={() => setShowCreateModal(false)}
            title={bi('Create New Online Exam', 'নতুন অনলাইন পরীক্ষা তৈরি করুন')}
          >
            <form onSubmit={(e) => void handleCreateExam(e)} className="space-y-4">
              <Input
                label={bi('Exam Title *', 'পরীক্ষার শিরোনাম *')}
                placeholder={bi(
                  'e.g., Class 10 Midterm Online Math Exam',
                  'যেমন: দশম শ্রেণি মিডটার্ম অনলাইন গণিত পরীক্ষা',
                )}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Select
                  label={bi('Class / Level *', 'শ্রেণি *')}
                  value={levelId}
                  onChange={(e) => {
                    setLevelId(e.target.value);
                    const found = levels.find((l) => l.id === e.target.value);
                    setSectionId(found?.sections?.[0]?.id ?? '');
                  }}
                  required
                  options={[
                    { label: bi('-- Select Class --', '-- শ্রেণি --'), value: '' },
                    ...levels.map((l) => ({ value: l.id, label: l.name })),
                  ]}
                />
                <Select
                  label={bi('Section (Optional)', 'সেকশন (ঐচ্ছিক)')}
                  value={sectionId}
                  onChange={(e) => setSectionId(e.target.value)}
                  options={[
                    { label: bi('All Sections', 'সকল সেকশন'), value: '' },
                    ...availableSections.map((s) => ({ value: s.id, label: s.name })),
                  ]}
                />
                <Select
                  label={bi('Subject *', 'বিষয় *')}
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  required
                  options={[
                    { label: bi('-- Select Subject --', '-- বিষয় --'), value: '' },
                    ...subjects.map((s) => ({
                      value: s.id,
                      label: s.nameBn || s.nameEn || s.name || 'Subject',
                    })),
                  ]}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Input
                  label={bi('Duration (Mins) *', 'সময় (মিনিট) *')}
                  type="number"
                  min={1}
                  max={360}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  required
                />
                <Input
                  label={bi('Total Marks *', 'পূর্ণমান *')}
                  type="number"
                  min={1}
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(e.target.value)}
                  required
                />
                <Input
                  label={bi('Pass Marks *', 'পাস নম্বর *')}
                  type="number"
                  min={1}
                  value={passMarks}
                  onChange={(e) => setPassMarks(e.target.value)}
                  required
                />
                <Input
                  label={bi('Negative Rate (0-1)', 'নেগেটিভ রেট (০-১)')}
                  type="number"
                  step="0.05"
                  min={0}
                  max={1}
                  value={negativeMarkingRate}
                  onChange={(e) => setNegativeMarkingRate(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label={bi('Exam Window Start *', 'পরীক্ষা শুরুর সময় *')}
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
                <Input
                  label={bi('Exam Window End *', 'পরীক্ষা শেষের সময় *')}
                  type="datetime-local"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label={bi('Session Control Policy', 'সেশন কন্ট্রোল নীতি')}
                  value={concurrencySetting}
                  onChange={(e) =>
                    setConcurrencySetting(e.target.value as 'BLOCK_NEW' | 'INVALIDATE_EXISTING')
                  }
                  options={[
                    { label: 'BLOCK_NEW (Strict Single Device)', value: 'BLOCK_NEW' },
                    {
                      label: 'INVALIDATE_EXISTING (Allow Reconnect)',
                      value: 'INVALIDATE_EXISTING',
                    },
                  ]}
                />
                <Select
                  label={bi('Results Release Policy', 'ফলাফল প্রকাশের নীতি')}
                  value={showResultsPolicy}
                  onChange={(e) =>
                    setShowResultsPolicy(
                      e.target.value as 'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE',
                    )
                  }
                  options={[
                    { label: 'AFTER_EXAM_END', value: 'AFTER_EXAM_END' },
                    { label: 'MANUAL_RELEASE', value: 'MANUAL_RELEASE' },
                    { label: 'IMMEDIATELY', value: 'IMMEDIATELY' },
                  ]}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setShowCreateModal(false)}>
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting
                    ? bi('Creating...', 'তৈরি হচ্ছে...')
                    : bi('Create Exam', 'পরীক্ষা তৈরি করুন')}
                </Button>
              </div>
            </form>
          </Modal>
        )}

        {/* Add Question Rule Modal */}
        {ruleExamId && (
          <Modal
            isOpen={!!ruleExamId}
            onClose={() => setRuleExamId(null)}
            title={bi('Add Dynamic Question Selection Rule', 'ডাইনামিক প্রশ্ন নির্বাচন রুল যোগ করুন')}
          >
            <form onSubmit={(e) => void handleAddRule(e)} className="space-y-4">
              <Input
                label={bi('Topic / Tag (Optional)', 'টপিক / ট্যাগ (ঐচ্ছিক)')}
                placeholder="e.g., algebra"
                value={ruleTag}
                onChange={(e) => setRuleTag(e.target.value)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Select
                  label={bi('Difficulty', 'কঠিনতার মাত্রা')}
                  value={ruleDifficulty}
                  onChange={(e) => setRuleDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')}
                  options={[
                    { label: 'EASY', value: 'EASY' },
                    { label: 'MEDIUM', value: 'MEDIUM' },
                    { label: 'HARD', value: 'HARD' },
                  ]}
                />
                <Input
                  label={bi('Question Count *', 'প্রশ্নের সংখ্যা *')}
                  type="number"
                  min={1}
                  max={200}
                  value={ruleCount}
                  onChange={(e) => setRuleCount(e.target.value)}
                  required
                />
                <Input
                  label={bi('Points / Question *', 'প্রতি প্রশ্নের নম্বর *')}
                  type="number"
                  step="0.5"
                  min={0.5}
                  value={rulePoints}
                  onChange={(e) => setRulePoints(e.target.value)}
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setRuleExamId(null)}>
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting
                    ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Save Rule', 'রুল সংরক্ষণ করুন')}
                </Button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    </Can>
  );
}

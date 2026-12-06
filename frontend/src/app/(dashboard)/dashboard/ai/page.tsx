'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface AiDraftRecord {
  id: string;
  type: 'QUESTION' | 'LESSON_PLAN' | string;
  status: 'DRAFT' | 'APPROVED' | 'REJECTED';
  content: Record<string, unknown>;
  rejectionReason?: string | null;
  createdAt: string;
}

interface LevelOption {
  id: string;
  name: string;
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

function containsPii(text: string): boolean {
  const bdPhone = /(?:\+?88)?01[3-9]\d{8}/;
  const email = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  const nidOrBrn = /\b\d{10,17}\b/;
  return bdPhone.test(text) || email.test(text) || nidOrBrn.test(text);
}

export default function AiGeneratorDashboardPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'questions' | 'lessons'>('questions');

  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [drafts, setDrafts] = useState<AiDraftRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [piiAlert, setPiiAlert] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Question Form State
  const [qSubjectId, setQSubjectId] = useState('');
  const [qLevelId, setQLevelId] = useState('');
  const [qTopic, setQTopic] = useState('');
  const [qDifficulty, setQDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [qLanguage, setQLanguage] = useState<'BANGLA' | 'ENGLISH'>(
    locale === 'bn' ? 'BANGLA' : 'ENGLISH',
  );
  const [qType, setQType] = useState<'MCQ' | 'MULTI_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER'>('MCQ');
  const [qCount, setQCount] = useState('5');
  const [qSyllabus, setQSyllabus] = useState('');

  // Lesson Plan Form State
  const [lSubjectId, setLSubjectId] = useState('');
  const [lLevelId, setLLevelId] = useState('');
  const [lTopic, setLTopic] = useState('');
  const [lObjectivesText, setLObjectivesText] = useState('');
  const [lDuration, setLDuration] = useState('45');
  const [lLanguage, setLLanguage] = useState<'BANGLA' | 'ENGLISH'>(
    locale === 'bn' ? 'BANGLA' : 'ENGLISH',
  );
  const [lSyllabus, setLSyllabus] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [draftsRes, levelsRes, subjectsRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/ai/drafts?limit=50'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/subjects').catch(() => []),
      ]);

      setDrafts(unwrapArray<AiDraftRecord>(draftsRes));
      const lvlList = unwrapArray<LevelOption>(levelsRes);
      const subList = unwrapArray<SubjectOption>(subjectsRes);
      setLevels(lvlList);
      setSubjects(subList);

      if (lvlList.length > 0) {
        if (!qLevelId) setQLevelId(lvlList[0]!.id);
        if (!lLevelId) setLLevelId(lvlList[0]!.id);
      }
      if (subList.length > 0) {
        if (!qSubjectId) setQSubjectId(subList[0]!.id);
        if (!lSubjectId) setLSubjectId(subList[0]!.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI drafts');
    } finally {
      setLoading(false);
    }
  }, [qLevelId, lLevelId, qSubjectId, lSubjectId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const questionDrafts = drafts.filter((d) => d.type !== 'LESSON_PLAN');
  const lessonDrafts = drafts.filter((d) => d.type === 'LESSON_PLAN');

  const handleGenerateQuestions = async (e: React.FormEvent) => {
    e.preventDefault();
    setPiiAlert(null);
    setError(null);
    setFeedback(null);

    if (containsPii(`${qTopic} ${qSyllabus}`)) {
      setPiiAlert(
        bi(
          'Warning: Personal data (phone number, email, or NID) detected in prompt. Generation blocked by PiiGuard.',
          'সতর্কতা: প্রম্পটে ফোন নম্বর, ইমেইল বা এনআইডি সদৃশ ব্যক্তিগত তথ্য সনাক্ত হয়েছে। PiiGuard দ্বারা অনুরোধটি ব্লক করা হয়েছে।',
        ),
      );
      return;
    }

    if (!qSubjectId || !qLevelId || !qTopic.trim()) {
      setError(
        bi('Please select class, subject, and enter topic.', 'শ্রেণি, বিষয় ও অধ্যায়ের নাম দিন।'),
      );
      return;
    }

    setIsGenerating(true);
    try {
      await apiClient.post('/api/v1/ai/questions/generate', {
        subjectId: qSubjectId,
        levelId: qLevelId,
        topic: qTopic.trim(),
        difficulty: qDifficulty,
        count: Math.min(20, Math.max(1, Number(qCount) || 5)),
        language: qLanguage,
        type: qType,
        ...(qSyllabus.trim() ? { syllabusExcerpt: qSyllabus.trim() } : {}),
      });
      setFeedback(
        bi(
          'AI question drafts generated! Review and approve below before adding to the Question Bank.',
          'এআই প্রশ্ন খসড়া তৈরি হয়েছে! প্রশ্নব্যাংকে যুক্ত করার আগে নিচে পর্যালোচনা ও অনুমোদন করুন।',
        ),
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate AI questions');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateLessonPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPiiAlert(null);
    setError(null);
    setFeedback(null);

    if (containsPii(`${lTopic} ${lObjectivesText} ${lSyllabus}`)) {
      setPiiAlert(
        bi(
          'Warning: Personal data (phone number, email, or NID) detected in prompt. Generation blocked by PiiGuard.',
          'সতর্কতা: প্রম্পটে ফোন নম্বর, ইমেইল বা এনআইডি সদৃশ ব্যক্তিগত তথ্য সনাক্ত হয়েছে। PiiGuard দ্বারা অনুরোধটি ব্লক করা হয়েছে।',
        ),
      );
      return;
    }

    const objectives = lObjectivesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (!lSubjectId || !lLevelId || !lTopic.trim() || objectives.length === 0) {
      setError(
        bi(
          'Please select class, subject, enter topic and at least one learning objective.',
          'শ্রেণি, বিষয়, অধ্যায় এবং কমপক্ষে একটি শিখনফল লিখুন।',
        ),
      );
      return;
    }

    setIsGenerating(true);
    try {
      await apiClient.post('/api/v1/ai/lesson-plans/generate', {
        subjectId: lSubjectId,
        levelId: lLevelId,
        topic: lTopic.trim(),
        objectives,
        durationMinutes: Math.min(180, Math.max(15, Number(lDuration) || 45)),
        language: lLanguage,
        ...(lSyllabus.trim() ? { syllabusExcerpt: lSyllabus.trim() } : {}),
      });
      setFeedback(
        bi(
          'AI lesson plan draft generated! Review and approve below.',
          'এআই পাঠপরিকল্পনার খসড়া তৈরি হয়েছে! নিচে পর্যালোচনা করুন।',
        ),
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate AI lesson plan');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApproveDraft = async (draftId: string) => {
    setSubmittingId(draftId);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/ai/drafts/${encodeURIComponent(draftId)}/approve`, {});
      setDrafts((prev) => prev.map((d) => (d.id === draftId ? { ...d, status: 'APPROVED' } : d)));
      setFeedback(
        bi(
          'Draft approved and added to the Question Bank!',
          'খসড়া প্রশ্নটি অনুমোদিত হয়ে প্রশ্নব্যাংকে যুক্ত হয়েছে!',
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve draft');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleRejectDraft = async (draftId: string) => {
    setSubmittingId(draftId);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/ai/drafts/${encodeURIComponent(draftId)}/reject`, {
        status: 'REJECTED',
        rejectionReason: 'Rejected by teacher during review',
      });
      setDrafts((prev) => prev.map((d) => (d.id === draftId ? { ...d, status: 'REJECTED' } : d)));
      setFeedback(bi('Draft rejected.', 'খসড়াটি প্রত্যাখ্যান করা হয়েছে।'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject draft');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <Can
      permission="ai.use"
      fallback={
        <div className="p-6 text-rose-600">
          {bi(
            'Unauthorized access. Permission is required to use the AI Generator.',
            'অননুমোদিত অ্যাক্সেস। এআই জেনারেটর ব্যবহারের জন্য পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <LiveApiSyncBadge endpoint="/api/v1/ai/drafts" label="AI Drafts & Generators API" />

        {/* Header */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {bi('AI Lesson & Question Generator', 'এআই পাঠ ও প্রশ্ন প্রস্তুতকারক (AI Generator)')}
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                {bi(
                  'Secure tool for teachers to generate curriculum-aligned draft questions and lesson plans.',
                  'শিক্ষকদের জন্য সিলেবাসভিত্তিক খসড়া প্রশ্ন ও পাঠপরিকল্পনা তৈরির নিরাপদ টুল।',
                )}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                {bi('🔒 PiiGuard Active', '🔒 PiiGuard সক্রিয়')}
              </span>
              <span className="px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-800 text-xs font-bold">
                {bi('Strict Draft Mode', 'কঠোর খসড়া মোড')}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <strong>{bi('Strict Privacy & Security Policy:', 'কঠোর গোপনীয়তা নীতি:')}</strong>{' '}
            {bi(
              'Entering names, roll numbers, phone numbers, birth registration, NID, or any PII of students, guardians, or staff in prompts is strictly prohibited.',
              'প্রম্পটে কোনো শিক্ষার্থী, অভিভাবক বা স্টাফের নাম, রোল, ফোন নম্বর, জন্ম নিবন্ধন বা এনআইডি দেওয়া সম্পূর্ণ নিষিদ্ধ।',
            )}
          </div>
        </div>

        {piiAlert && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-sm font-semibold"
          >
            🚫 {piiAlert}
          </div>
        )}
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

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200 pb-3">
          <Button
            variant={activeTab === 'questions' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('questions')}
          >
            {bi(
              `Question Generator & Draft Review (${questionDrafts.length})`,
              `প্রশ্ন জেনারেটর ও খসড়া পর্যালোচনা (${questionDrafts.length})`,
            )}
          </Button>
          <Button
            variant={activeTab === 'lessons' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('lessons')}
          >
            {bi(
              `Lesson Plan Generator (${lessonDrafts.length})`,
              `পাঠপরিকল্পনা জেনারেটর (${lessonDrafts.length})`,
            )}
          </Button>
        </div>

        {activeTab === 'questions' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={(e) => void handleGenerateQuestions(e)}
              className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4 h-fit"
            >
              <h2 className="text-base font-bold text-slate-900">
                {bi('⚡ Generate New Questions', '⚡ নতুন প্রশ্ন প্রস্তুত করুন')}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label={bi('Class / Level *', 'শ্রেণি *')}
                  value={qLevelId}
                  onChange={(e) => setQLevelId(e.target.value)}
                  options={[
                    { label: bi('-- Select Class --', '-- শ্রেণি --'), value: '' },
                    ...levels.map((l) => ({ value: l.id, label: l.name })),
                  ]}
                />
                <Select
                  label={bi('Subject *', 'বিষয় *')}
                  value={qSubjectId}
                  onChange={(e) => setQSubjectId(e.target.value)}
                  options={[
                    { label: bi('-- Select Subject --', '-- বিষয় --'), value: '' },
                    ...subjects.map((s) => ({
                      value: s.id,
                      label: s.nameBn || s.nameEn || s.name || 'Subject',
                    })),
                  ]}
                />
              </div>

              <Input
                label={bi('Chapter / Topic *', 'অধ্যায় / টপিক *')}
                placeholder={bi('e.g., Force & Motion, Equations', 'উদাঃ বল ও গতি, সমীকরণসমূহ')}
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                required
              />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Select
                  label={bi('Type', 'ধরন')}
                  value={qType}
                  onChange={(e) =>
                    setQType(
                      e.target.value as 'MCQ' | 'MULTI_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER',
                    )
                  }
                  options={[
                    { label: 'MCQ', value: 'MCQ' },
                    { label: 'SHORT_ANSWER', value: 'SHORT_ANSWER' },
                    { label: 'TRUE_FALSE', value: 'TRUE_FALSE' },
                    { label: 'MULTI_SELECT', value: 'MULTI_SELECT' },
                  ]}
                />
                <Select
                  label={bi('Difficulty', 'কঠিনতা')}
                  value={qDifficulty}
                  onChange={(e) => setQDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')}
                  options={[
                    { label: 'EASY', value: 'EASY' },
                    { label: 'MEDIUM', value: 'MEDIUM' },
                    { label: 'HARD', value: 'HARD' },
                  ]}
                />
                <Select
                  label={bi('Language', 'ভাষা')}
                  value={qLanguage}
                  onChange={(e) => setQLanguage(e.target.value as 'BANGLA' | 'ENGLISH')}
                  options={[
                    { label: 'English', value: 'ENGLISH' },
                    { label: 'বাংলা', value: 'BANGLA' },
                  ]}
                />
                <Input
                  label={bi('Count (1-20)', 'সংখ্যা')}
                  type="number"
                  min={1}
                  max={20}
                  value={qCount}
                  onChange={(e) => setQCount(e.target.value)}
                />
              </div>

              <Textarea
                label={bi(
                  'Syllabus or Textbook Excerpt (Optional)',
                  'পাঠ্যবই বা সিলেবাসের অংশ (ঐচ্ছিক)',
                )}
                placeholder={bi(
                  'Paste textbook paragraph here (personal data is strictly prohibited)',
                  'পাঠ্যবইয়ের অনুচ্ছেদ এখানে দিন (ব্যক্তিগত তথ্য সম্পূর্ণ নিষিদ্ধ)',
                )}
                value={qSyllabus}
                onChange={(e) => setQSyllabus(e.target.value)}
                rows={3}
              />

              <Button type="submit" variant="primary" className="w-full" disabled={isGenerating}>
                {isGenerating
                  ? bi('Generating Drafts...', 'খসড়া তৈরি হচ্ছে...')
                  : bi('✨ Generate Questions (Draft)', '✨ প্রশ্ন প্রস্তুত করুন (খসড়া)')}
              </Button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {bi('Question Drafts Review Queue', 'প্রশ্ন খসড়া পর্যালোচনা তালিকা')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {bi(
                      'Drafts are added to the Question Bank only after explicit teacher approval.',
                      'শিক্ষকের অনুমোদনের পরই খসড়া প্রশ্নগুলো প্রশ্নব্যাংকে যুক্ত হয়।',
                    )}
                  </p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-800">
                  {questionDrafts.filter((d) => d.status === 'DRAFT').length}{' '}
                  {bi('Drafts Pending', 'অপেক্ষমাণ')}
                </span>
              </div>

              {loading ? (
                <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
                  {bi('Loading AI drafts...', 'খসড়া লোড হচ্ছে...')}
                </div>
              ) : questionDrafts.length === 0 ? (
                <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
                  {bi(
                    'No AI question drafts yet. Generate a draft from the left panel.',
                    'এখনো কোনো এআই প্রশ্ন খসড়া নেই। বাম পাশের ফরম থেকে নতুন খসড়া তৈরি করুন।',
                  )}
                </div>
              ) : (
                questionDrafts.map((draft) => {
                  const content = draft.content || {};
                  const questionText = String(
                    content.questionText || content.text || 'Draft Question',
                  );
                  const qTypeLabel = String(content.type || 'MCQ');
                  const diffLabel = String(content.difficulty || 'MEDIUM');
                  const pointsLabel = Number(content.points ?? 1);

                  return (
                    <div
                      key={draft.id}
                      className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-purple-100 text-purple-800">
                            AI-generated draft, review before use
                          </span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {qTypeLabel}
                          </span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {diffLabel}
                          </span>
                          <span className="text-xs text-slate-500">{pointsLabel} Marks</span>
                        </div>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            draft.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : draft.status === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {draft.status === 'APPROVED'
                            ? bi('Approved', 'অনুমোদিত')
                            : draft.status === 'REJECTED'
                              ? bi('Rejected', 'প্রত্যাখ্যাত')
                              : bi('Draft', 'খসড়া')}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-slate-900">{questionText}</p>

                      {draft.status === 'DRAFT' && (
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={submittingId === draft.id}
                            onClick={() => void handleRejectDraft(draft.id)}
                          >
                            {bi('Reject', 'প্রত্যাখ্যান')}
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={submittingId === draft.id}
                            onClick={() => void handleApproveDraft(draft.id)}
                          >
                            {bi('Approve & Add to Bank', 'অনুমোদন ও প্রশ্নব্যাংকে যুক্ত')}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={(e) => void handleGenerateLessonPlan(e)}
              className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4 h-fit"
            >
              <h2 className="text-base font-bold text-slate-900">
                {bi('📘 Generate Lesson Plan Draft', '📘 পাঠপরিকল্পনার খসড়া তৈরি করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label={bi('Class / Level *', 'শ্রেণি *')}
                  value={lLevelId}
                  onChange={(e) => setLLevelId(e.target.value)}
                  options={[
                    { label: bi('-- Select Class --', '-- শ্রেণি --'), value: '' },
                    ...levels.map((l) => ({ value: l.id, label: l.name })),
                  ]}
                />
                <Select
                  label={bi('Subject *', 'বিষয় *')}
                  value={lSubjectId}
                  onChange={(e) => setLSubjectId(e.target.value)}
                  options={[
                    { label: bi('-- Select Subject --', '-- বিষয় --'), value: '' },
                    ...subjects.map((s) => ({
                      value: s.id,
                      label: s.nameBn || s.nameEn || s.name || 'Subject',
                    })),
                  ]}
                />
              </div>
              <Input
                label={bi('Lesson Topic *', 'পাঠের বিষয়বস্তু *')}
                value={lTopic}
                onChange={(e) => setLTopic(e.target.value)}
                required
              />
              <Textarea
                label={bi('Learning Objectives (One per line) *', 'শিখনফল (প্রতি লাইনে একটি) *')}
                placeholder={bi(
                  'Understand Newton laws\nSolve F=ma problems',
                  'নিউটনের সূত্র বুঝতে পারবে\nগাণিতিক সমস্যা সমাধান করতে পারবে',
                )}
                value={lObjectivesText}
                onChange={(e) => setLObjectivesText(e.target.value)}
                rows={3}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label={bi('Duration (Minutes)', 'সময় (মিনিট)')}
                  type="number"
                  min={15}
                  max={180}
                  value={lDuration}
                  onChange={(e) => setLDuration(e.target.value)}
                />
                <Select
                  label={bi('Language', 'ভাষা')}
                  value={lLanguage}
                  onChange={(e) => setLLanguage(e.target.value as 'BANGLA' | 'ENGLISH')}
                  options={[
                    { label: 'English', value: 'ENGLISH' },
                    { label: 'বাংলা', value: 'BANGLA' },
                  ]}
                />
              </div>
              <Textarea
                label={bi('Syllabus Excerpt (Optional)', 'সিলেবাসের অংশ (ঐচ্ছিক)')}
                value={lSyllabus}
                onChange={(e) => setLSyllabus(e.target.value)}
                rows={2}
              />
              <Button type="submit" variant="primary" className="w-full" disabled={isGenerating}>
                {isGenerating
                  ? bi('Generating Lesson Plan...', 'পাঠপরিকল্পনা তৈরি হচ্ছে...')
                  : bi('✨ Generate Lesson Plan (Draft)', '✨ পাঠপরিকল্পনা প্রস্তুত করুন (খসড়া)')}
              </Button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {lessonDrafts.length === 0 ? (
                <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
                  {bi('No AI lesson plan drafts yet.', 'এখনো কোনো এআই পাঠপরিকল্পনা খসড়া নেই।')}
                </div>
              ) : (
                lessonDrafts.map((draft) => {
                  const content = draft.content || {};
                  return (
                    <div
                      key={draft.id}
                      className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-purple-100 text-purple-800">
                          AI-generated draft, review before use
                        </span>
                        <span className="text-xs font-bold text-slate-600">{draft.status}</span>
                      </div>
                      <h3 className="font-bold text-slate-900">
                        {String(content.title || content.topic || 'Lesson Plan Draft')}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {String(content.starterActivity || content.overview || '')}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </Can>
  );
}

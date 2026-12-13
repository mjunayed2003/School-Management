'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  LockIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { AiGovernanceTab } from './_components/AiGovernanceTab';
import { AiLessonsTab } from './_components/AiLessonsTab';
import { AiQuestionsTab } from './_components/AiQuestionsTab';
import { AiSummaryCards } from './_components/AiSummaryCards';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  containsPii,
  extractArray,
  normalizeDraftsResponse,
  type AiDraftRecord,
  type AiLanguage,
  type AiQuestionType,
  type AiTab,
  type AiTenantSettings,
  type AiUsageSummary,
  type LevelOption,
  type QuestionDifficulty,
  type SubjectOption,
} from './_components/types';

export default function AiGeneratorDashboardPage() {
  const { locale, bi } = useDashboardI18n();
  const { hasPermission } = useAuth();
  const canUse = hasPermission('ai.use');
  const canAdmin = hasPermission('ai.admin');

  const defaultLanguage: AiLanguage = locale === 'bn' ? 'BANGLA' : 'ENGLISH';
  const [activeTab, setActiveTab] = useState<AiTab>('questions');

  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [drafts, setDrafts] = useState<AiDraftRecord[]>([]);
  const [usage, setUsage] = useState<AiUsageSummary | null>(null);
  const [settings, setSettings] = useState<AiTenantSettings | null>(null);

  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [piiAlert, setPiiAlert] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError
        ? err.userMessage
        : err instanceof Error
          ? err.message
          : fallback,
    [],
  );

  const loadData = useCallback(async () => {
    if (!canUse) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [draftsRes, levelsRes, subjectsRes, usageRes, settingsRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/ai/drafts?limit=50'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/subjects').catch(() => []),
        canAdmin
          ? apiClient.get<AiUsageSummary>('/api/v1/ai/usage').catch(() => null)
          : Promise.resolve(null),
        canAdmin
          ? apiClient.get<AiTenantSettings>('/api/v1/ai/settings').catch(() => null)
          : Promise.resolve(null),
      ]);

      setDrafts(normalizeDraftsResponse(draftsRes, 50).items);
      setLevels(extractArray<LevelOption>(levelsRes));
      setSubjects(extractArray<SubjectOption>(subjectsRes));
      setUsage(usageRes);
      setSettings(settingsRes);
    } catch (err) {
      setError(errMsg(err, bi('Failed to load AI drafts', 'এআই খসড়া লোড ব্যর্থ হয়েছে')));
    } finally {
      setLoading(false);
    }
  }, [bi, canAdmin, canUse, errMsg]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const questionDrafts = drafts.filter((d) => d.type !== 'LESSON_PLAN');
  const lessonDrafts = drafts.filter((d) => d.type === 'LESSON_PLAN');

  const handleGenerateQuestions = async (payload: {
    subjectId: string;
    levelId: string;
    topic: string;
    difficulty: QuestionDifficulty;
    count: number;
    language: AiLanguage;
    type: AiQuestionType;
    syllabusExcerpt?: string;
  }) => {
    setPiiAlert(null);
    setError(null);
    setFeedback(null);

    if (containsPii(`${payload.topic} ${payload.syllabusExcerpt ?? ''}`)) {
      setPiiAlert(
        bi(
          'Warning: Personal data (phone number, email, or NID) detected in prompt. Generation blocked by PiiGuard.',
          'সতর্কতা: প্রম্পটে ফোন নম্বর, ইমেইল বা এনআইডি সদৃশ ব্যক্তিগত তথ্য সনাক্ত হয়েছে। PiiGuard দ্বারা অনুরোধটি ব্লক করা হয়েছে।',
        ),
      );
      return;
    }

    if (!payload.subjectId || !payload.levelId || !payload.topic.trim()) {
      setError(
        bi('Please select class, subject, and enter topic.', 'শ্রেণি, বিষয় ও অধ্যায়ের নাম দিন।'),
      );
      return;
    }

    setIsGenerating(true);
    try {
      await apiClient.post('/api/v1/ai/questions/generate', {
        ...payload,
        topic: payload.topic.trim(),
      });
      setFeedback(
        bi(
          'AI question drafts generated! Review and approve below before adding to the Question Bank.',
          'এআই প্রশ্ন খসড়া তৈরি হয়েছে! প্রশ্নব্যাংকে যুক্ত করার আগে নিচে পর্যালোচনা ও অনুমোদন করুন।',
        ),
      );
      await loadData();
    } catch (err) {
      setError(errMsg(err, bi('Failed to generate AI questions', 'প্রশ্ন তৈরি ব্যর্থ হয়েছে')));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateLessonPlan = async (payload: {
    subjectId: string;
    levelId: string;
    topic: string;
    objectives: string[];
    durationMinutes: number;
    language: AiLanguage;
    syllabusExcerpt?: string;
  }) => {
    setPiiAlert(null);
    setError(null);
    setFeedback(null);

    if (
      containsPii(
        `${payload.topic} ${payload.objectives.join(' ')} ${payload.syllabusExcerpt ?? ''}`,
      )
    ) {
      setPiiAlert(
        bi(
          'Warning: Personal data (phone number, email, or NID) detected in prompt. Generation blocked by PiiGuard.',
          'সতর্কতা: প্রম্পটে ফোন নম্বর, ইমেইল বা এনআইডি সদৃশ ব্যক্তিগত তথ্য সনাক্ত হয়েছে। PiiGuard দ্বারা অনুরোধটি ব্লক করা হয়েছে।',
        ),
      );
      return;
    }

    if (
      !payload.subjectId ||
      !payload.levelId ||
      !payload.topic.trim() ||
      payload.objectives.length === 0
    ) {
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
        ...payload,
        topic: payload.topic.trim(),
      });
      setFeedback(
        bi(
          'AI lesson plan draft generated! Review and approve below.',
          'এআই পাঠপরিকল্পনার খসড়া তৈরি হয়েছে! নিচে পর্যালোচনা করুন।',
        ),
      );
      await loadData();
    } catch (err) {
      setError(errMsg(err, bi('Failed to generate AI lesson plan', 'পাঠপরিকল্পনা তৈরি ব্যর্থ হয়েছে')));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApproveDraft = async (draftId: string, isLessonPlan = false) => {
    setSubmittingId(draftId);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/ai/drafts/${encodeURIComponent(draftId)}/approve`, {});
      setDrafts((prev) => prev.map((d) => (d.id === draftId ? { ...d, status: 'APPROVED' } : d)));
      setFeedback(
        isLessonPlan
          ? bi('Lesson plan draft approved!', 'পাঠপরিকল্পনার খসড়াটি অনুমোদিত হয়েছে!')
          : bi(
              'Draft approved and added to the Question Bank!',
              'খসড়া প্রশ্নটি অনুমোদিত হয়ে প্রশ্নব্যাংকে যুক্ত হয়েছে!',
            ),
      );
    } catch (err) {
      setError(errMsg(err, bi('Failed to approve draft', 'খসড়া অনুমোদন ব্যর্থ হয়েছে')));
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
      setError(errMsg(err, bi('Failed to reject draft', 'খসড়া প্রত্যাখ্যান ব্যর্থ হয়েছে')));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleSaveSettings = async (payload: AiTenantSettings) => {
    setSavingSettings(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await apiClient.put<AiTenantSettings>('/api/v1/ai/settings', payload);
      setSettings(updated);
      setFeedback(
        bi('AI tenant governance settings saved.', 'প্রতিষ্ঠানের এআই নীতিমালা সংরক্ষিত হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      setError(errMsg(err, bi('Failed to update AI settings', 'এআই সেটিংস আপডেট ব্যর্থ হয়েছে')));
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <Can
      permission="ai.use"
      fallback={
        <div className={`${CARD_CLASS} p-8 text-center space-y-2`}>
          <LockIcon className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            {bi('AI Generator Access Restricted', 'এআই জেনারেটর অ্যাক্সেস সংরক্ষিত')}
          </h2>
          <p className="text-xs text-slate-500">
            {bi(
              'Unauthorized access. Permission is required to use the AI Generator.',
              'অননুমোদিত অ্যাক্সেস। এআই জেনারেটর ব্যবহারের জন্য পারমিশন প্রয়োজন।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header */}
        <div className={`${CARD_CLASS} p-5 space-y-4`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/25 flex items-center justify-center text-[#2E7D32] shrink-0">
                <ShieldCheckIcon className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {bi('AI Lesson & Question Generator', 'এআই পাঠ ও প্রশ্ন প্রস্তুতকারক (AI Generator)')}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    'Secure curriculum-aligned draft generator with PiiGuard scanning and human-in-the-loop review.',
                    'শিক্ষকদের জন্য সিলেবাসভিত্তিক খসড়া প্রশ্ন ও পাঠপরিকল্পনা তৈরির নিরাপদ টুল।',
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1 rounded-none bg-[#EDF7EE] border border-[#2E7D32]/25 text-[#2E7D32] text-xs font-bold">
                {bi('🔒 PiiGuard Active', '🔒 PiiGuard সক্রিয়')}
              </span>
              <span className="px-2.5 py-1 rounded-none bg-purple-50 border border-purple-200 text-purple-800 text-xs font-bold">
                {bi('Strict Draft Mode', 'কঠোর খসড়া মোড')}
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  clearApiCache('/api/v1/ai');
                  clearApiCache('/api/v1/academic-structure');
                  void loadData();
                }}
                className={OUTLINE_BTN_CLASS}
              >
                {bi('Refresh', 'রিফ্রেশ')}
              </button>
            </div>
          </div>

          <div className="p-3 bg-amber-50 border border-amber-200 text-xs text-amber-950">
            <strong>{bi('Strict Privacy & Security Policy:', 'কঠোর গোপনীয়তা নীতি:')}</strong>{' '}
            {bi(
              'Entering names, roll numbers, phone numbers, birth registration, NID, or any PII of students, guardians, or staff in prompts is strictly prohibited.',
              'প্রম্পটে কোনো শিক্ষার্থী, অভিভাবক বা স্টাফের নাম, রোল, ফোন নম্বর, জন্ম নিবন্ধন বা এনআইডি দেওয়া সম্পূর্ণ নিষিদ্ধ।',
            )}
          </div>
        </div>

        <AiSummaryCards drafts={drafts} usage={usage} canAdmin={canAdmin} bi={bi} />

        {piiAlert && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-300 px-4 py-3 flex items-center justify-between text-xs font-semibold text-rose-800"
          >
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{piiAlert}</span>
            </div>
            <button type="button" onClick={() => setPiiAlert(null)} className="cursor-pointer">
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between text-xs text-rose-800"
          >
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError(null)} className="cursor-pointer">
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className="bg-[#EDF7EE] border border-[#2E7D32]/30 px-4 py-3 flex items-center justify-between text-xs font-medium text-[#2E7D32]"
          >
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
            <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="border-b border-slate-200 flex overflow-x-auto gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'questions'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileTextIcon className="w-4 h-4" />
            {bi(
              `Question Generator & Draft Review (${questionDrafts.length})`,
              `প্রশ্ন জেনারেটর ও খসড়া পর্যালোচনা (${questionDrafts.length})`,
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('lessons')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'lessons'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileTextIcon className="w-4 h-4" />
            {bi(
              `Lesson Plan Generator (${lessonDrafts.length})`,
              `পাঠপরিকল্পনা জেনারেটর (${lessonDrafts.length})`,
            )}
          </button>

          <Can permission="ai.admin">
            <button
              type="button"
              onClick={() => setActiveTab('governance')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'governance'
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <ShieldCheckIcon className="w-4 h-4" />
              {bi('Governance & Usage', 'খরচ সীমা ও ব্যবহার')}
            </button>
          </Can>
        </div>

        {/* Tab Views */}
        {activeTab === 'questions' && (
          <AiQuestionsTab
            levels={levels}
            subjects={subjects}
            drafts={questionDrafts}
            defaultLanguage={defaultLanguage}
            loading={loading}
            isGenerating={isGenerating}
            submittingId={submittingId}
            onGenerate={handleGenerateQuestions}
            onApprove={(id) => handleApproveDraft(id, false)}
            onReject={handleRejectDraft}
            bi={bi}
          />
        )}

        {activeTab === 'lessons' && (
          <AiLessonsTab
            levels={levels}
            subjects={subjects}
            drafts={lessonDrafts}
            defaultLanguage={defaultLanguage}
            loading={loading}
            isGenerating={isGenerating}
            submittingId={submittingId}
            onGenerate={handleGenerateLessonPlan}
            onApprove={(id) => handleApproveDraft(id, true)}
            onReject={handleRejectDraft}
            bi={bi}
          />
        )}

        {activeTab === 'governance' && (
          <Can permission="ai.admin">
            <AiGovernanceTab
              settings={settings}
              usage={usage}
              saving={savingSettings}
              onSaveSettings={handleSaveSettings}
              bi={bi}
            />
          </Can>
        )}
      </div>
    </Can>
  );
}

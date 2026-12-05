'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface QuestionDraft {
  id: string;
  type: 'MCQ' | 'MULTIPLE_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  text: string;
  textEn?: string;
  options?: { id: string; text: string; textEn?: string; isCorrect: boolean }[] | undefined;
  correctAnswers?: string[] | undefined;
  explanation?: string | undefined;
  explanationEn?: string | undefined;
  points: number;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  language: 'BANGLA' | 'ENGLISH';
  status: 'DRAFT' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | undefined;
  createdAt: string;
}

interface LessonDraft {
  id: string;
  title: string;
  titleEn?: string;
  overview: string;
  overviewEn?: string;
  objectives: string[];
  objectivesEn?: string[];
  activities: {
    order: number;
    title: string;
    titleEn?: string;
    durationMinutes: number;
    description: string;
    descriptionEn?: string;
  }[];
  status: 'DRAFT' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | undefined;
  createdAt: string;
}

export default function AiGeneratorDashboardPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'questions' | 'lessons'>('questions');

  // Question Form State
  const [qSubject, setQSubject] = useState(bi('Physics', 'পদার্থবিজ্ঞান'));
  const [qLevel, setQLevel] = useState('CLASS_10');
  const [qTopic, setQTopic] = useState(
    bi('Equations of Motion & Newton’s Laws', 'গতির সমীকরণ ও নিউটনের সূত্র'),
  );
  const [qDifficulty, setQDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [qLanguage, setQLanguage] = useState<'BANGLA' | 'ENGLISH'>(
    locale === 'bn' ? 'BANGLA' : 'ENGLISH',
  );
  const [qType, setQType] = useState<'MCQ' | 'MULTIPLE_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER'>(
    'MCQ',
  );
  const [qCount, setQCount] = useState(5);
  const [qSyllabus, setQSyllabus] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [piiAlert, setPiiAlert] = useState<string | null>(null);

  // Lesson Form State
  const [lSubject, setLSubject] = useState(bi('General Mathematics', 'সাধারণ গণিত'));
  const [lLevel, setLLevel] = useState('CLASS_9');
  const [lTopic, setLTopic] = useState(
    bi('Trigonometric Ratios & Identities', 'ত্রিকোণমিতিক অনুপাত ও অভেদাবলি'),
  );
  const [lDuration, setLDuration] = useState(45);
  const [lSyllabus, setLSyllabus] = useState('');

  // Drafts state
  const [questionDrafts, setQuestionDrafts] = useState<QuestionDraft[]>([
    {
      id: 'ai-q-draft-1',
      type: 'MCQ',
      text: 'কোনো বস্তুর আদিবেগ u, ত্বরণ a এবং সময় t হলে অতিক্রান্ত দূরত্ব s-এর সঠিক সূত্র কোনটি?',
      textEn:
        'If an object has initial velocity u, acceleration a, and time t, what is the correct formula for distance traveled s?',
      options: [
        { id: 'opt-1', text: 's = ut + (1/2)at²', isCorrect: true },
        { id: 'opt-2', text: 's = vt + at²', isCorrect: false },
        { id: 'opt-3', text: 's = u + at', isCorrect: false },
        { id: 'opt-4', text: 's = (1/2)ut + at²', isCorrect: false },
      ],
      explanation: 'গতির ২য় সমীকরণ অনুযায়ী s = ut + (1/2)at²',
      explanationEn: 'According to the 2nd equation of motion, s = ut + (1/2)at²',
      points: 1,
      difficulty: 'MEDIUM',
      language: 'BANGLA',
      status: 'DRAFT',
      createdAt: '2026-11-21T10:30:00Z',
    },
    {
      id: 'ai-q-draft-2',
      type: 'SHORT_ANSWER',
      text: 'নিউটনের গতির দ্বিতীয় সূত্রটি বিবৃত কর এবং F = ma সমীকরণটি কীভাবে পাওয়া যায় তা সংক্ষেপে লেখ।',
      textEn:
        'State Newton’s second law of motion and briefly explain how the equation F = ma is derived.',
      explanation: 'বস্তুর ভরবেগের পরিবর্তনের হার তার উপর প্রযুক্ত বলের সমানুপাতিক...',
      explanationEn:
        'The rate of change of momentum of an object is proportional to the applied force...',
      points: 4,
      difficulty: 'HARD',
      language: 'BANGLA',
      status: 'DRAFT',
      createdAt: '2026-11-21T10:32:00Z',
    },
  ]);

  const [lessonDrafts, setLessonDrafts] = useState<LessonDraft[]>([
    {
      id: 'ai-l-draft-1',
      title: 'ত্রিকোণমিতির মৌলিক ধারণা ও অনুপাত',
      titleEn: 'Fundamentals & Ratios of Trigonometry',
      overview: 'সমকোণী ত্রিভুজের বাহুগুলোর অনুপাত (sin, cos, tan) এর বাস্তব প্রয়োগ ও সমাধান।',
      overviewEn:
        'Practical applications and problem-solving using side ratios (sin, cos, tan) of right-angled triangles.',
      objectives: [
        'সমকোণী ত্রিভুজের অতিভুজ, লম্ব ও ভূমি সনাক্ত করতে পারবে',
        'sin, cos, tan অনুপাত নির্ণয় করতে পারবে',
      ],
      objectivesEn: [
        'Identify the hypotenuse, opposite, and adjacent sides of a right-angled triangle',
        'Calculate sin, cos, and tan ratios accurately',
      ],
      activities: [
        {
          order: 1,
          title: 'ভূমিকা ও প্রাক-ধারণা যাচাই',
          titleEn: 'Introduction & Prior Knowledge Check',
          durationMinutes: 10,
          description: 'পিথাগোরাসের উপপাদ্য পর্যালোচনা',
          descriptionEn: 'Review of the Pythagorean theorem',
        },
        {
          order: 2,
          title: 'অনুপাত পরিচিতি ও উদাহরণ',
          titleEn: 'Introducing Ratios & Worked Examples',
          durationMinutes: 20,
          description: 'বোর্ডে চিত্র এঁকে সাইন, কোসাইন ও ট্যানজেন্ট উপস্থাপন',
          descriptionEn: 'Illustrate sine, cosine, and tangent on the board with diagrams',
        },
        {
          order: 3,
          title: 'দলীয় কাজ ও মূল্যায়ন',
          titleEn: 'Group Work & Quick Assessment',
          durationMinutes: 15,
          description: 'শিক্ষার্থীদের ছোট গ্রুপে সমস্যার সমাধান করতে দেওয়া',
          descriptionEn: 'Have students solve practice problems in small groups',
        },
      ],
      status: 'DRAFT',
      createdAt: '2026-11-21T09:15:00Z',
    },
  ]);

  // Modal State for Reject or Edit
  const [rejectingItem, setRejectingItem] = useState<{
    id: string;
    type: 'question' | 'lesson';
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [editingQuestion, setEditingQuestion] = useState<QuestionDraft | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Client-side PII safeguard regex (detect phone, email, 10/17-digit NID)
  const checkForPii = (text: string): boolean => {
    const bdPhone = /(?:\+8801|01)[3-9]\d{8}/;
    const email = /[\w.-]+@[\w.-]+\.\w+/;
    const nid = /\b\d{10}\b|\b\d{17}\b/;
    return bdPhone.test(text) || email.test(text) || nid.test(text);
  };

  const handleGenerateQuestions = (e: React.FormEvent) => {
    e.preventDefault();
    setPiiAlert(null);

    const fullPromptText = `${qTopic} ${qSyllabus}`;
    if (checkForPii(fullPromptText)) {
      setPiiAlert(
        bi(
          'Warning: Personal information resembling a phone number, email, or NID was detected in your prompt! Please remove all personal data and enter only curriculum content.',
          'সতর্কতা: প্রম্পটে ফোন নম্বর, ইমেইল বা এনআইডি সদৃশ ব্যক্তিগত তথ্য সনাক্ত হয়েছে! অনুগ্রহ করে ব্যক্তিগত তথ্য মুছে শুধুমাত্র শিক্ষাক্রমের বিষয়বস্তু লিখুন।',
        ),
      );
      return;
    }

    setIsGenerating(true);
    // Simulate generation call through AI gateway
    setTimeout(() => {
      const newDraft: QuestionDraft = {
        id: `ai-q-draft-${Date.now()}`,
        type: qType,
        text: bi(
          `Sample question on ${qTopic} (${qLanguage === 'BANGLA' ? 'Bangla' : 'English'})`,
          `${qTopic} সংক্রান্ত নমুনা প্রশ্ন (${qLanguage === 'BANGLA' ? 'বাংলা' : 'English'})`,
        ),
        options:
          qType === 'MCQ'
            ? [
                { id: 'opt-a', text: bi('Option A', 'অপশন ক'), isCorrect: true },
                { id: 'opt-b', text: bi('Option B', 'অপশন খ'), isCorrect: false },
                { id: 'opt-c', text: bi('Option C', 'অপশন গ'), isCorrect: false },
                { id: 'opt-d', text: bi('Option D', 'অপশন ঘ'), isCorrect: false },
              ]
            : undefined,
        explanation: bi(
          'AI-generated model explanation. Teacher review is required.',
          'এআই দ্বারা প্রস্তুতকৃত আদর্শ ব্যাখ্যা। শিক্ষক কর্তৃক পর্যালোচনা আবশ্যক।',
        ),
        points: qType === 'SHORT_ANSWER' ? 3 : 1,
        difficulty: qDifficulty,
        language: qLanguage,
        status: 'DRAFT',
        createdAt: new Date().toISOString(),
      };
      setQuestionDrafts((prev) => [newDraft, ...prev]);
      setIsGenerating(false);
      setSuccessMessage(
        bi(
          'AI draft question generated successfully. Teacher verification is required before use.',
          'এআই খসড়া প্রশ্ন সফলভাবে প্রস্তুত হয়েছে। ব্যবহারের পূর্বে শিক্ষক যাচাই আবশ্যক।',
        ),
      );
      setTimeout(() => setSuccessMessage(null), 4000);
    }, 1200);
  };

  const handleApproveQuestion = (id: string) => {
    setQuestionDrafts((prev) =>
      prev.map((q) => (q.id === id ? { ...q, status: 'APPROVED' as const } : q)),
    );
    setSuccessMessage(
      bi(
        'Draft question approved and added to the question bank (Label: AI-generated).',
        'খসড়া প্রশ্নটি অনুমোদিত হয়ে প্রশ্নব্যাংকে যুক্ত হয়েছে (লেবেল: AI-generated)।',
      ),
    );
    setTimeout(() => setSuccessMessage(null), 4000);
  };

  const handleConfirmReject = () => {
    if (!rejectingItem) return;
    if (rejectingItem.type === 'question') {
      setQuestionDrafts((prev) =>
        prev.map((q) =>
          q.id === rejectingItem.id
            ? {
                ...q,
                status: 'REJECTED' as const,
                rejectionReason: rejectReason || bi('Rejected by teacher', 'শিক্ষক কর্তৃক বাতিল'),
              }
            : q,
        ),
      );
    } else {
      setLessonDrafts((prev) =>
        prev.map((l) =>
          l.id === rejectingItem.id
            ? {
                ...l,
                status: 'REJECTED' as const,
                rejectionReason: rejectReason || bi('Rejected by teacher', 'শিক্ষক কর্তৃক বাতিল'),
              }
            : l,
        ),
      );
    }
    setRejectingItem(null);
    setRejectReason('');
  };

  const handleSaveEditedQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuestion) return;
    setQuestionDrafts((prev) =>
      prev.map((q) => (q.id === editingQuestion.id ? editingQuestion : q)),
    );
    setEditingQuestion(null);
    setSuccessMessage(
      bi('Draft question updated successfully.', 'খসড়া প্রশ্নটি সফলভাবে আপডেট করা হয়েছে।'),
    );
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  return (
    <Can anyPermissions={['ai.use', 'ai.review', 'ai.admin']}>
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        <LiveApiSyncBadge endpoint="/api/v1/ai/drafts" label="AI Drafts & Generators API" />
        {/* Header with Privacy Reminder */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-2 bg-purple-100 text-purple-700 rounded-xl text-lg font-bold">
                  ✨
                </span>
                <h1 className="text-2xl font-bold text-slate-900">
                  {bi('AI Lesson & Question Generator', 'এআই পাঠ ও প্রশ্ন প্রস্তুতকারক (AI Generator)')}
                </h1>
              </div>
              <p className="text-sm text-slate-500 mt-1">
                {bi(
                  'Secure tool for teachers to generate curriculum-aligned draft questions and lesson plans automatically.',
                  'শিক্ষকদের জন্য সিলেবাস ও পাঠ্যক্রম অনুসারে স্বয়ংক্রিয় খসড়া প্রশ্ন ও পাঠপরিকল্পনা তৈরির সুরক্ষিত টুল।',
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-semibold">
                {bi('🔒 PiiGuard Active', '🔒 PiiGuard সক্রিয়')}
              </span>
              <span className="px-3 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-full text-xs font-semibold">
                {bi('🛡️ Strict Draft Mode', '🛡️ কঠোর খসড়া মোড')}
              </span>
            </div>
          </div>

          {/* Privacy Alert Banner */}
          <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
            <span className="text-amber-600 text-lg">⚠️</span>
            <div className="text-xs text-amber-900 leading-relaxed">
              <strong className="font-semibold block text-amber-950 mb-0.5">
                {bi(
                  'Strict Privacy & Security Policy (Non-Negotiable Privacy Invariant):',
                  'কঠোর গোপনীয়তা ও নিরাপত্তা নীতি (Non-Negotiable Privacy Invariant):',
                )}
              </strong>
              {bi(
                'Entering names, roll numbers, phone numbers, birth registration, NID, or any personally identifiable information (PII) of students, guardians, or staff in prompts is strictly prohibited. Use only subject-specific curriculum topics and academic text.',
                'শিক্ষার্থী, অভিভাবক বা শিক্ষক-কর্মচারীদের নাম, রোল, ফোন নম্বর, জন্মনিবন্ধন, এনআইডি বা কোনো ব্যক্তিগত সনাক্তকারী তথ্য (PII) প্রম্পটে ইনপুট দেওয়া সম্পূর্ণ নিষিদ্ধ। শুধুমাত্র বিষয়ভিত্তিক পাঠ্যক্রমের টপিক ও একাডেমিক টেক্সট ব্যবহার করুন।',
              )}
            </div>
          </div>
        </div>

        {/* Success Toast */}
        {successMessage && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium rounded-xl">
            ✓ {successMessage}
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`px-5 py-2.5 text-sm font-bold border-b-2 transition-all ${
              activeTab === 'questions'
                ? 'border-brand-primary text-brand-primary bg-brand-primary/5 rounded-t-xl'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi(
              `📝 Question Generator & Draft Review (${questionDrafts.filter((q) => q.status === 'DRAFT').length})`,
              `📝 প্রশ্ন জেনারেটর ও খসড়া রিভিউ (${questionDrafts.filter((q) => q.status === 'DRAFT').length})`,
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lessons')}
            className={`px-5 py-2.5 text-sm font-bold border-b-2 transition-all ${
              activeTab === 'lessons'
                ? 'border-brand-primary text-brand-primary bg-brand-primary/5 rounded-t-xl'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi(
              `📚 Lesson Plan Generator (${lessonDrafts.filter((l) => l.status === 'DRAFT').length})`,
              `📚 পাঠপরিকল্পনা জেনারেটর (${lessonDrafts.filter((l) => l.status === 'DRAFT').length})`,
            )}
          </button>
        </div>

        {/* TAB 1: QUESTIONS */}
        {activeTab === 'questions' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Generator Form */}
            <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs h-fit space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>{bi('⚡ Generate New Questions', '⚡ নতুন প্রশ্ন তৈরি করুন')}</span>
              </h2>

              {piiAlert && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl">
                  {piiAlert}
                </div>
              )}

              <form onSubmit={handleGenerateQuestions} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Subject', 'বিষয়')}
                  </label>
                  <Input value={qSubject} onChange={(e) => setQSubject(e.target.value)} required />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Class / Level', 'শ্রেণি / লেভেল')}
                    </label>
                    <Select value={qLevel} onChange={(e) => setQLevel(e.target.value)}>
                      <option value="CLASS_6">{bi('Class 6', '৬ষ্ঠ শ্রেণি')}</option>
                      <option value="CLASS_7">{bi('Class 7', '৭ম শ্রেণি')}</option>
                      <option value="CLASS_8">{bi('Class 8', '৮ম শ্রেণি')}</option>
                      <option value="CLASS_9">{bi('Class 9', '৯ম শ্রেণি')}</option>
                      <option value="CLASS_10">{bi('Class 10', '১০ম শ্রেণি')}</option>
                      <option value="ALIM">{bi('Alim / HSC', 'আলিম / এইচএসসি')}</option>
                      <option value="POLYTECHNIC">
                        {bi('Polytechnic Diploma', 'পলিটেকনিক ডিপ্লোমা')}
                      </option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Language', 'ভাষা')}
                    </label>
                    <Select
                      value={qLanguage}
                      onChange={(e) => setQLanguage(e.target.value as typeof qLanguage)}
                    >
                      <option value="BANGLA">{bi('Bangla', 'বাংলা (Bangla)')}</option>
                      <option value="ENGLISH">English</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Chapter / Topic', 'অধ্যায় / টপিক')}
                  </label>
                  <Input
                    placeholder={bi(
                      'e.g., Force and Motion, Equations',
                      'উদাঃ বল ও গতি, সমীকরণসমূহ',
                    )}
                    value={qTopic}
                    onChange={(e) => setQTopic(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Question Type', 'প্রশ্নের ধরন')}
                    </label>
                    <Select
                      value={qType}
                      onChange={(e) => setQType(e.target.value as typeof qType)}
                    >
                      <option value="MCQ">MCQ</option>
                      <option value="MULTIPLE_SELECT">Multi-Select</option>
                      <option value="TRUE_FALSE">True / False</option>
                      <option value="SHORT_ANSWER">{bi('Short Answer', 'সংক্ষিপ্ত উত্তর')}</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Difficulty', 'কঠিনতা')}
                    </label>
                    <Select
                      value={qDifficulty}
                      onChange={(e) => setQDifficulty(e.target.value as typeof qDifficulty)}
                    >
                      <option value="EASY">{bi('Easy', 'সহজ (Easy)')}</option>
                      <option value="MEDIUM">{bi('Medium', 'মাঝারি (Medium)')}</option>
                      <option value="HARD">{bi('Hard', 'কঠিন (Hard)')}</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Count (1-20)', 'সংখ্যা (১-২০)')}
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={qCount}
                      onChange={(e) => setQCount(parseInt(e.target.value) || 1)}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi(
                      'Syllabus or Textbook Excerpt (Optional)',
                      'সিলেবাস বা পাঠ্যবইয়ের অনুচ্ছেদ (ঐচ্ছিক)',
                    )}
                  </label>
                  <Textarea
                    rows={3}
                    placeholder={bi(
                      'Paste textbook paragraph here (personal data is strictly prohibited)',
                      'পাঠ্যবইয়ের প্যারাগ্রাফ পেস্ট করুন (ব্যক্তিগত তথ্য দেওয়া সম্পূর্ণ নিষিদ্ধ)',
                    )}
                    value={qSyllabus}
                    onChange={(e) => setQSyllabus(e.target.value)}
                  />
                </div>

                <Button type="submit" disabled={isGenerating} className="w-full">
                  {isGenerating
                    ? bi('AI is processing...', 'এআই প্রসেসিং হচ্ছে...')
                    : bi('✨ Generate Questions (Draft)', '✨ প্রশ্ন প্রস্তুত করুন (খসড়া)')}
                </Button>
              </form>
            </div>

            {/* Drafts Review List */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {bi('Question Drafts Review Queue', 'প্রশ্ন খসড়া তালিকা (Review Queue)')}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {bi(
                      'Drafts are added to the question bank after teacher approval.',
                      'অনুমোদনের পর প্রশ্নব্যাংকে যুক্ত হবে।',
                    )}
                  </p>
                </div>
                <span className="px-3 py-1 bg-amber-50 text-amber-800 text-xs font-bold rounded-lg border border-amber-200">
                  {bi(
                    `${questionDrafts.filter((q) => q.status === 'DRAFT').length} Drafts Pending`,
                    `${questionDrafts.filter((q) => q.status === 'DRAFT').length} টি খসড়া অপেক্ষায়`,
                  )}
                </span>
              </div>

              {questionDrafts.map((draft) => (
                <div
                  key={draft.id}
                  className={`bg-white p-5 rounded-2xl border transition-all ${
                    draft.status === 'APPROVED'
                      ? 'border-emerald-200 bg-emerald-50/20'
                      : draft.status === 'REJECTED'
                        ? 'border-rose-200 bg-rose-50/20 opacity-75'
                        : 'border-slate-200 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Required Label */}
                      <span className="px-2.5 py-1 bg-purple-100 text-purple-800 text-[11px] font-bold rounded-md border border-purple-200">
                        AI-generated draft, review before use
                      </span>
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-xs rounded font-medium">
                        {draft.type}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-xs rounded font-medium">
                        {draft.difficulty}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-xs rounded font-medium">
                        {bi(`${draft.points} Marks`, `${draft.points} নম্বর`)}
                      </span>
                    </div>

                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${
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

                  <p className="text-sm font-semibold text-slate-900 mt-2">
                    {locale === 'bn' ? draft.text : (draft.textEn ?? draft.text)}
                  </p>

                  {draft.options && (
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                      {draft.options.map((opt) => (
                        <div
                          key={opt.id}
                          className={`p-2 rounded-lg border flex items-center justify-between ${
                            opt.isCorrect
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold'
                              : 'border-slate-200 bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span>{locale === 'bn' ? opt.text : (opt.textEn ?? opt.text)}</span>
                          {opt.isCorrect && (
                            <span className="text-emerald-700 text-[10px]">
                              {bi('Correct Answer', 'সঠিক উত্তর')}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {draft.explanation && (
                    <div className="mt-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      <strong>{bi('Explanation:', 'ব্যাখ্যা:')}</strong>{' '}
                      {locale === 'bn'
                        ? draft.explanation
                        : (draft.explanationEn ?? draft.explanation)}
                    </div>
                  )}

                  {draft.rejectionReason && (
                    <div className="mt-2 text-xs text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-200">
                      <strong>{bi('Rejection Reason:', 'বাতিলের কারণ:')}</strong>{' '}
                      {draft.rejectionReason}
                    </div>
                  )}

                  {draft.status === 'DRAFT' && (
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setEditingQuestion(draft)}
                      >
                        {bi('Edit', 'সম্পাদনা')}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setRejectingItem({ id: draft.id, type: 'question' })}
                      >
                        {bi('Reject', 'প্রত্যাখ্যান')}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleApproveQuestion(draft.id)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        {bi('Approve & Add to Bank', 'অনুমোদন ও প্রশ্নব্যাংকে যুক্ত')}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: LESSON PLANS */}
        {activeTab === 'lessons' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs h-fit space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>{bi('📚 Create New Lesson Plan', '📚 নতুন পাঠপরিকল্পনা তৈরি')}</span>
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Subject', 'বিষয়')}
                  </label>
                  <Input value={lSubject} onChange={(e) => setLSubject(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Class', 'শ্রেণি')}
                    </label>
                    <Select value={lLevel} onChange={(e) => setLLevel(e.target.value)}>
                      <option value="CLASS_9">{bi('Class 9', '৯ম শ্রেণি')}</option>
                      <option value="CLASS_10">{bi('Class 10', '১০ম শ্রেণি')}</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Duration (Minutes)', 'সময়কাল (মিনিট)')}
                    </label>
                    <Input
                      type="number"
                      value={lDuration}
                      onChange={(e) => setLDuration(parseInt(e.target.value) || 45)}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Lesson Topic / Title', 'পাঠের বিষয় / শিরোনাম')}
                  </label>
                  <Input value={lTopic} onChange={(e) => setLTopic(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Syllabus Portion', 'সিলেবাসের অংশ')}
                  </label>
                  <Textarea
                    rows={3}
                    placeholder={bi('Syllabus guidelines', 'সিলেবাস নির্দেশিকা')}
                    value={lSyllabus}
                    onChange={(e) => setLSyllabus(e.target.value)}
                  />
                </div>
                <Button className="w-full">
                  {bi('✨ Generate Lesson Plan Draft', '✨ পাঠপরিকল্পনা খসড়া প্রস্তুত করুন')}
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              {lessonDrafts.map((lesson) => (
                <div
                  key={lesson.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 bg-purple-100 text-purple-800 text-[11px] font-bold rounded-md border border-purple-200">
                      AI-generated draft, review before use
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      {lesson.status === 'APPROVED'
                        ? bi('Approved', 'অনুমোদিত')
                        : lesson.status === 'REJECTED'
                          ? bi('Rejected', 'প্রত্যাখ্যাত')
                          : bi('Draft', 'খসড়া')}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-base">
                    {locale === 'bn' ? lesson.title : (lesson.titleEn ?? lesson.title)}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {locale === 'bn' ? lesson.overview : (lesson.overviewEn ?? lesson.overview)}
                  </p>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <h4 className="text-xs font-bold text-slate-800 mb-1.5">
                      {bi('Learning Objectives:', 'শিখনফল (Objectives):')}
                    </h4>
                    <ul className="list-disc list-inside text-xs text-slate-600 space-y-1">
                      {(locale === 'bn'
                        ? lesson.objectives
                        : (lesson.objectivesEn ?? lesson.objectives)
                      ).map((obj, i) => (
                        <li key={i}>{obj}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-800">
                      {bi('Class Activities & Time Allocation:', 'ক্লাস কার্যক্রম ও সময় বণ্টন:')}
                    </h4>
                    {lesson.activities.map((act) => (
                      <div
                        key={act.order}
                        className="p-2.5 rounded-lg border border-slate-100 flex items-start justify-between text-xs"
                      >
                        <div>
                          <strong className="text-slate-900">
                            {act.order}. {locale === 'bn' ? act.title : (act.titleEn ?? act.title)}
                          </strong>
                          <p className="text-slate-600 mt-0.5">
                            {locale === 'bn'
                              ? act.description
                              : (act.descriptionEn ?? act.description)}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-semibold whitespace-nowrap">
                          {bi(`${act.durationMinutes} min`, `${act.durationMinutes} মি.`)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setRejectingItem({ id: lesson.id, type: 'lesson' })}
                    >
                      {bi('Reject', 'প্রত্যাখ্যান')}
                    </Button>
                    <Button
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      onClick={() => {
                        setLessonDrafts((prev) =>
                          prev.map((l) =>
                            l.id === lesson.id ? { ...l, status: 'APPROVED' as const } : l,
                          ),
                        );
                        setSuccessMessage(
                          bi(
                            'Lesson plan approved and added to the syllabus.',
                            'পাঠপরিকল্পনা অনুমোদিত হয়ে সিলেবাসে যুক্ত হয়েছে।',
                          ),
                        );
                      }}
                    >
                      {bi('Approve & Add to Syllabus', 'অনুমোদন ও সিলেবাসে যুক্ত')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modal: Rejection Reason */}
        <Modal
          isOpen={!!rejectingItem}
          onClose={() => setRejectingItem(null)}
          title={bi('Draft Rejection Reason', 'খসড়া প্রত্যাখ্যানের কারণ')}
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              {bi(
                'Please provide a brief reason for rejecting this draft:',
                'খসড়াটি কেন বাতিল করা হচ্ছে তার সংক্ষিপ্ত কারণ উল্লেখ করুন:',
              )}
            </p>
            <Textarea
              rows={3}
              placeholder={bi(
                'e.g., Out-of-syllabus question or incorrect answer',
                'উদাঃ সিলেবাস বহির্ভূত প্রশ্ন অথবা ভুল উত্তর',
              )}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setRejectingItem(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button variant="danger" onClick={handleConfirmReject}>
                {bi('Confirm Rejection', 'প্রত্যাখ্যান নিশ্চিত করুন')}
              </Button>
            </div>
          </div>
        </Modal>

        {/* Modal: Edit Question Draft */}
        <Modal
          isOpen={!!editingQuestion}
          onClose={() => setEditingQuestion(null)}
          title={bi('Edit Draft Question', 'খসড়া প্রশ্ন সম্পাদনা')}
        >
          {editingQuestion && (
            <form onSubmit={handleSaveEditedQuestion} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Question Stem', 'প্রশ্নের বিবরণ')}
                </label>
                <Textarea
                  rows={3}
                  value={editingQuestion.text}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, text: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Explanation', 'ব্যাখ্যা')}
                </label>
                <Textarea
                  rows={2}
                  value={editingQuestion.explanation || ''}
                  onChange={(e) =>
                    setEditingQuestion({ ...editingQuestion, explanation: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Marks', 'নম্বর')}
                  </label>
                  <Input
                    type="number"
                    value={editingQuestion.points}
                    onChange={(e) =>
                      setEditingQuestion({
                        ...editingQuestion,
                        points: parseFloat(e.target.value) || 1,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Difficulty', 'কঠিনতা')}
                  </label>
                  <Select
                    value={editingQuestion.difficulty}
                    onChange={(e) =>
                      setEditingQuestion({
                        ...editingQuestion,
                        difficulty: e.target.value as typeof editingQuestion.difficulty,
                      })
                    }
                  >
                    <option value="EASY">{bi('Easy', 'সহজ')}</option>
                    <option value="MEDIUM">{bi('Medium', 'মাঝারি')}</option>
                    <option value="HARD">{bi('Hard', 'কঠিন')}</option>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" type="button" onClick={() => setEditingQuestion(null)}>
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit">{bi('Save', 'সংরক্ষণ করুন')}</Button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    </Can>
  );
}

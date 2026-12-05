'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '../../../../components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '../../../../components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface EvaluationQuestion {
  id: string;
  prompt: string;
  type: 'RATING_5' | 'MULTIPLE_CHOICE' | 'TEXT';
  options?: string[] | undefined;
  isRequired: boolean;
}

interface EvaluationForm {
  id: string;
  title: string;
  description: string;
  targetAudience: 'STUDENTS' | 'GUARDIANS' | 'TEACHERS' | 'ALL';
  status: 'ACTIVE' | 'DRAFT' | 'CLOSED';
  questionsCount: number;
  responsesCount: number;
  averageRating?: number | undefined;
}

export default function EvaluationsDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'FORMS' | 'RESULTS' | 'BUILDER'>('FORMS');

  const seedForms = useMemo<EvaluationForm[]>(
    () => [
      {
        id: 'eval-01',
        title: bi(
          'Annual Teaching Quality & Classroom Environment Evaluation 2026',
          'বার্ষিক শিক্ষণ মান ও শ্রেণিকক্ষ পরিবেশ মূল্যায়ন ২০২৬',
        ),
        description: bi(
          'Guardian and student feedback on teacher-student interaction, teaching quality, and lab facilities.',
          'শিক্ষক-শিক্ষার্থী মিথস্ক্রিয়া, পাঠদানের মান ও ল্যাব সুবিধা সংক্রান্ত অভিভাবক ও শিক্ষার্থী মতামত।',
        ),
        targetAudience: 'ALL',
        status: 'ACTIVE',
        questionsCount: 5,
        responsesCount: 142,
        averageRating: 4.6,
      },
      {
        id: 'eval-02',
        title: bi(
          'Canteen & Nutritious Food Service Feedback',
          'ক্যান্টিন ও পুষ্টিকর খাবার পরিবেশন ফিডব্যাক',
        ),
        description: bi(
          'Student survey on school canteen food quality, cleanliness, and pricing.',
          'স্কুল ক্যান্টিনের খাবারের মান, পরিচ্ছন্নতা ও মূল্য সংক্রান্ত শিক্ষার্থী জরিপ।',
        ),
        targetAudience: 'STUDENTS',
        status: 'ACTIVE',
        questionsCount: 4,
        responsesCount: 88,
        averageRating: 3.9,
      },
    ],
    [bi],
  );

  const [createdForms, setCreatedForms] = useState<EvaluationForm[]>([]);
  const forms = useMemo(() => [...createdForms, ...seedForms], [createdForms, seedForms]);

  const [selectedFormId, setSelectedFormId] = useState<string | null>('eval-01');
  const selectedForm = forms.find((f) => f.id === selectedFormId) || null;

  // Form builder state
  const [builderTitle, setBuilderTitle] = useState('');
  const [builderDesc, setBuilderDesc] = useState('');
  const [builderAudience, setBuilderAudience] = useState<
    'STUDENTS' | 'GUARDIANS' | 'TEACHERS' | 'ALL'
  >('ALL');

  const seedQuestions = useMemo<EvaluationQuestion[]>(
    () => [
      {
        id: 'q-1',
        prompt: bi(
          "How satisfied are you with the teacher's clarity of instruction and support in class?",
          'শ্রেণিকক্ষে শিক্ষকের পাঠদানের স্পষ্টতা ও সহায়তা আপনার কাছে কেমন লেগেছে?',
        ),
        type: 'RATING_5',
        isRequired: true,
      },
      {
        id: 'q-2',
        prompt: bi(
          'Your satisfaction level with school security and gate control:',
          'বিদ্যালয়ের নিরাপত্তাব্যবস্থা ও গেট নিয়ন্ত্রণ সংক্রান্ত আপনার সন্তুষ্টির মাত্রা:',
        ),
        type: 'RATING_5',
        isRequired: true,
      },
      {
        id: 'q-3',
        prompt: bi(
          'Your valuable suggestions for overall improvement of the institution:',
          'প্রতিষ্ঠানটির সার্বিক মানোন্নয়নে আপনার মূল্যবান পরামর্শ:',
        ),
        type: 'TEXT',
        isRequired: false,
      },
    ],
    [bi],
  );

  const [addedQuestions, setAddedQuestions] = useState<EvaluationQuestion[]>([]);
  const [removedQuestionIds, setRemovedQuestionIds] = useState<Record<string, boolean>>({});
  const questions = useMemo(
    () => [...seedQuestions, ...addedQuestions].filter((q) => !removedQuestionIds[q.id]),
    [seedQuestions, addedQuestions, removedQuestionIds],
  );

  const [newQuestionPrompt, setNewQuestionPrompt] = useState('');
  const [newQuestionType, setNewQuestionType] = useState<'RATING_5' | 'MULTIPLE_CHOICE' | 'TEXT'>(
    'RATING_5',
  );
  const [newQuestionOptions, setNewQuestionOptions] = useState('');
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);

  const handleOpenQuestionModal = () => {
    setNewQuestionOptions(
      bi('Very Satisfied, Satisfied, Neutral, Dissatisfied', 'খুব সন্তুষ্ট, সন্তুষ্ট, সাধারণ, অসন্তুষ্ট'),
    );
    setIsQuestionModalOpen(true);
  };

  const handleAddQuestion = () => {
    if (!newQuestionPrompt.trim()) return;

    const newQ: EvaluationQuestion = {
      id: `q-${Date.now()}`,
      prompt: newQuestionPrompt.trim(),
      type: newQuestionType,
      options:
        newQuestionType === 'MULTIPLE_CHOICE'
          ? newQuestionOptions
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean)
          : undefined,
      isRequired: true,
    };

    setAddedQuestions([...addedQuestions, newQ]);
    setNewQuestionPrompt('');
    setIsQuestionModalOpen(false);
  };

  const handleRemoveQuestion = (id: string) => {
    setRemovedQuestionIds((prev) => ({ ...prev, [id]: true }));
  };

  const handlePublishForm = () => {
    if (!builderTitle.trim()) return;

    const created: EvaluationForm = {
      id: `eval-${Date.now()}`,
      title: builderTitle.trim(),
      description: builderDesc.trim(),
      targetAudience: builderAudience,
      status: 'ACTIVE',
      questionsCount: questions.length,
      responsesCount: 0,
      averageRating: undefined,
    };

    setCreatedForms([created, ...createdForms]);
    setSelectedFormId(created.id);
    setActiveTab('FORMS');
    setBuilderTitle('');
    setBuilderDesc('');
  };

  // Mock aggregated results for selected form
  const ratingDistribution = [
    { stars: 5, count: 85, percentage: 60 },
    { stars: 4, count: 38, percentage: 27 },
    { stars: 3, count: 12, percentage: 8 },
    { stars: 2, count: 5, percentage: 4 },
    { stars: 1, count: 2, percentage: 1 },
  ];

  const sampleFeedbacks = useMemo(
    () => [
      bi(
        "Teachers' caring attitude and regular homework monitoring are highly commendable.",
        'শিক্ষকদের যত্নশীল মনোভাব এবং নিয়মিত বাড়ির কাজ তদারকি অত্যন্ত প্রশংসনীয়।',
      ),
      bi(
        'Science laboratory equipment needs further modernization.',
        'বিজ্ঞান ল্যাবরেটরির যন্ত্রপাতি আরও আধুনিকীকরণ করা প্রয়োজন।',
      ),
      bi(
        'Drinking water filters on campus should be cleaned regularly.',
        'ক্যাম্পাসে পানীয় জলের ফিল্টারগুলো নিয়মিত পরিষ্কার রাখলে ভালো হয়।',
      ),
      bi(
        'Regular online guardian-teacher communication helps us receive timely updates.',
        'অভিভাবক-শিক্ষক নিয়মিত অনলাইন যোগাযোগে সময়মতো আপডেট পাচ্ছি।',
      ),
    ],
    [bi],
  );

  const audienceLabels: Record<EvaluationForm['targetAudience'], string> = {
    ALL: bi('All (Guardians & Students)', 'সকল (অভিভাবক ও শিক্ষার্থী)'),
    STUDENTS: bi('Students Only', 'শুধু শিক্ষার্থী'),
    GUARDIANS: bi('Guardians Only', 'শুধু অভিভাবক'),
    TEACHERS: bi('Teachers Only', 'শুধু শিক্ষকবৃন্দ'),
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/hr/staff" label="Staff Evaluations API" />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {bi(
              'Evaluations & Feedback Surveys',
              'মূল্যায়ন ও মতামত জরিপ (Evaluations & Feedback Forms)',
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {bi(
              'Create student and guardian feedback surveys, review responses, and view overall statistics',
              'শিক্ষার্থী ও অভিভাবকদের মতামত জরিপ তৈরি, প্রতিক্রিয়া পর্যবেক্ষণ ও সার্বিক পরিসংখ্যান',
            )}
          </p>
        </div>
        <Can permission="evaluation.manage">
          <Button
            type="button"
            onClick={() => setActiveTab(activeTab === 'BUILDER' ? 'FORMS' : 'BUILDER')}
            variant={activeTab === 'BUILDER' ? 'outline' : 'primary'}
          >
            {activeTab === 'BUILDER'
              ? bi('Survey List', 'ফরমের তালিকা')
              : bi('+ Create New Evaluation Form', '+ নতুন মূল্যায়ন ফরম তৈরি')}
          </Button>
        </Can>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('FORMS')}
          className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'FORMS'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {bi(`Active Survey Forms (${forms.length})`, `সক্রিয় জরিপ ফরমসমূহ (${forms.length})`)}
        </button>
        {selectedForm && (
          <button
            type="button"
            onClick={() => setActiveTab('RESULTS')}
            className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === 'RESULTS'
                ? 'border-brand-primary text-brand-primary'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {bi(
              `Statistics & Results: ${selectedForm.title.slice(0, 25)}...`,
              `পরিসংখ্যান ও ফলাফল: ${selectedForm.title.slice(0, 25)}...`,
            )}
          </button>
        )}
      </div>

      {/* TAB 1: FORM BUILDER */}
      {activeTab === 'BUILDER' && (
        <Can permission="evaluation.manage">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-6 max-w-3xl">
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
              {bi(
                'Evaluation Form Builder (Survey Form Designer)',
                'মূল্যায়ন ফরম বিল্ডার (Survey Form Designer)',
              )}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <Input
                  label={bi('Survey or Form Title', 'জরিপ বা ফরমের নাম (Title)')}
                  value={builderTitle}
                  onChange={(e) => setBuilderTitle(e.target.value)}
                  placeholder={bi(
                    'e.g., Half-Yearly Learning Environment Evaluation',
                    'উদাঃ অর্ধবার্ষিক শিক্ষা পরিবেশ মূল্যায়ন',
                  )}
                  required
                />
              </div>
              <Select
                label={bi('Target Audience', 'কাদের জন্য (Target Audience)')}
                value={builderAudience}
                onChange={(e) =>
                  setBuilderAudience(
                    e.target.value as 'ALL' | 'STUDENTS' | 'GUARDIANS' | 'TEACHERS',
                  )
                }
                options={[
                  {
                    value: 'ALL',
                    label: bi('All (Guardians & Students)', 'সকল (অভিভাবক ও শিক্ষার্থী)'),
                  },
                  { value: 'STUDENTS', label: bi('Students Only', 'শুধু শিক্ষার্থী') },
                  { value: 'GUARDIANS', label: bi('Guardians Only', 'শুধু অভিভাবক') },
                  { value: 'TEACHERS', label: bi('Teachers Only', 'শুধু শিক্ষকবৃন্দ') },
                ]}
              />
            </div>

            <Textarea
              label={bi('Short Description & Purpose', 'সংক্ষিপ্ত বিবরণ ও উদ্দেশ্য')}
              value={builderDesc}
              onChange={(e) => setBuilderDesc(e.target.value)}
              placeholder={bi(
                'Write the purpose and instructions for this survey...',
                'এই জরিপের উদ্দেশ্য ও নির্দেশনা লিখুন...',
              )}
              rows={2}
            />

            {/* Questions List in Builder */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  {bi(
                    `Questions (${questions.length})`,
                    `প্রশ্নাবলি (Questions - ${questions.length})`,
                  )}
                </h3>
                <Button type="button" variant="outline" size="sm" onClick={handleOpenQuestionModal}>
                  {bi('+ Add Question', '+ প্রশ্ন যোগ করুন')}
                </Button>
              </div>

              <div className="space-y-2">
                {questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">
                        {idx + 1}. {q.prompt}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span>
                          {bi('Type:', 'ধরন:')}{' '}
                          <strong className="text-slate-700">
                            {q.type === 'RATING_5'
                              ? bi('⭐ Rating (1-5)', '⭐ রেটিং (১-৫)')
                              : q.type === 'MULTIPLE_CHOICE'
                                ? bi('🔘 Multiple Choice', '🔘 বহু-নির্বাচনী')
                                : bi('📝 Open Text', '📝 লিখিত মতামত')}
                          </strong>
                        </span>
                        {q.options && (
                          <span>
                            {bi('Options:', 'বিকল্প:')} {q.options.join(', ')}
                          </span>
                        )}
                        <span>
                          {q.isRequired
                            ? bi('• Required', '• বাধ্যতামূলক')
                            : bi('• Optional', '• ঐচ্ছিক')}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(q.id)}
                      className="text-rose-500 hover:text-rose-700 font-semibold cursor-pointer text-xs"
                    >
                      {bi('Remove', 'মুছুন')}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setActiveTab('FORMS')}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="button" onClick={handlePublishForm}>
                {bi('Save & Activate', 'সংরক্ষণ ও সক্রিয় করুন')}
              </Button>
            </div>
          </div>
        </Can>
      )}

      {/* TAB 2: FORMS LIST */}
      {activeTab === 'FORMS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {forms.map((form) => (
            <div
              key={form.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:border-brand-primary/40 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                  <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold">
                    {bi('Active Survey', 'সক্রিয় জরিপ')}
                  </span>
                  <span className="text-slate-500 font-medium">
                    {bi('Target:', 'লক্ষ্য:')} {audienceLabels[form.targetAudience]}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">{form.title}</h3>
                <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                  {form.description}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center p-3 bg-slate-50 rounded-xl">
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold uppercase">
                      {bi('Questions', 'প্রশ্ন')}
                    </div>
                    <div className="text-base font-extrabold text-slate-800">
                      {form.questionsCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold uppercase">
                      {bi('Responses', 'প্রতিক্রিয়া')}
                    </div>
                    <div className="text-base font-extrabold text-brand-primary">
                      {form.responsesCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold uppercase">
                      {bi('Avg Rating', 'গড় রেটিং')}
                    </div>
                    <div className="text-base font-extrabold text-amber-500">
                      {form.averageRating ? `★ ${form.averageRating}` : '—'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  {bi('Status: Active', 'স্ট্যাটাস: সক্রিয়')}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedFormId(form.id);
                    setActiveTab('RESULTS');
                  }}
                >
                  {bi('View Result Analytics →', 'ফলাফল বিশ্লেষণ দেখুন →')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: AGGREGATE RESULTS */}
      {activeTab === 'RESULTS' && selectedForm && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-brand-primary uppercase">
                {bi('Survey Statistical Analysis', 'জরিপ পরিসংখ্যান বিশ্লেষণ')}
              </span>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">{selectedForm.title}</h2>
              <p className="text-xs text-slate-500 mt-1">
                {bi('Total Responses Collected:', 'সর্বমোট সংগৃহীত প্রতিক্রিয়া:')}{' '}
                <strong>{selectedForm.responsesCount}</strong>
              </p>
            </div>
            <div className="flex items-center gap-4 bg-amber-50 px-4 py-3 rounded-xl border border-amber-200 text-center">
              <div>
                <span className="text-[11px] font-bold text-amber-800 uppercase block">
                  {bi('Average Satisfaction', 'গড় সন্তুষ্টি')}
                </span>
                <span className="text-3xl font-extrabold text-amber-600">
                  {selectedForm.averageRating || 4.6} {bi('/ 5.0', '/ ৫.০')}
                </span>
              </div>
            </div>
          </div>

          {/* Anonymity Protection Guard (k-anonymity threshold >= 5) */}
          {selectedForm.responsesCount < 5 ? (
            <div className="p-8 bg-amber-50 border-2 border-amber-300 rounded-2xl text-center space-y-3">
              <span className="text-3xl">🔒</span>
              <h3 className="text-base font-bold text-amber-900">
                {bi(
                  'Privacy Protection Threshold',
                  'মূল্যায়ন গোপনীয়তা ও সুরক্ষা (Privacy Protection Threshold)',
                )}
              </h3>
              <p className="text-xs text-amber-800 max-w-md mx-auto leading-relaxed">
                {bi(
                  'To ensure respondent privacy and k-anonymity for students and guardians, results and written comments are not revealed until at least 5 responses are collected.',
                  'শিক্ষার্থী ও অভিভাবকদের ব্যক্তিগত নিরাপত্তা ও নির্ভরযোগ্য বেনামীকরণ (k-anonymity) নিশ্চিত করতে সর্বনিম্ন ৫টি প্রতিক্রিয়া সংগৃহীত না হওয়া পর্যন্ত ফলাফল ও লিখিত মন্তব্য উন্মুক্ত করা হয় না।',
                )}{' '}
                ({bi('Currently collected:', 'বর্তমানে সংগৃহীত:')}{' '}
                <strong>{selectedForm.responsesCount}</strong>)
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Rating Distribution Bar Chart */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <h3 className="text-sm font-bold text-slate-800">
                  {bi('Rating Distribution', 'স্টার রেটিং বণ্টন (Rating Distribution)')}
                </h3>
                <div className="space-y-3">
                  {ratingDistribution.map((item) => (
                    <div key={item.stars} className="space-y-1 text-xs">
                      <div className="flex justify-between text-slate-600 font-medium">
                        <span>
                          ★ {item.stars} {bi('Stars', 'স্টার')}
                        </span>
                        <span>
                          {item.count} {bi('responses', 'জন')} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                        <div
                          className="bg-amber-400 h-full rounded-full transition-all duration-500"
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Qualitative Feedback Snippets */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <h3 className="text-sm font-bold text-slate-800">
                  {bi(
                    'Anonymized Student & Guardian Comments',
                    'শিক্ষার্থী ও অভিভাবকদের লিখিত মতামত (Anonymized Comments)',
                  )}
                </h3>
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {sampleFeedbacks.map((fb, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-700 italic leading-relaxed"
                    >
                      &ldquo;{fb}&rdquo;
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Question Modal */}
      <Modal
        isOpen={isQuestionModalOpen}
        onClose={() => setIsQuestionModalOpen(false)}
        title={bi('Add New Question', 'নতুন প্রশ্ন যোগ করুন')}
      >
        <div className="space-y-4">
          <Input
            label={bi('Question Prompt', 'প্রশ্নের বিবরণ (Question Prompt)')}
            value={newQuestionPrompt}
            onChange={(e) => setNewQuestionPrompt(e.target.value)}
            placeholder={bi(
              'e.g., Your feedback on the use of teaching aids in the classroom:',
              'উদাঃ শ্রেণিকক্ষে শিক্ষা উপকরণের ব্যবহার সম্পর্কে আপনার মতামত:',
            )}
            required
          />

          <Select
            label={bi('Question Type', 'উত্তরের ধরন (Question Type)')}
            value={newQuestionType}
            onChange={(e) =>
              setNewQuestionType(e.target.value as 'RATING_5' | 'MULTIPLE_CHOICE' | 'TEXT')
            }
            options={[
              {
                value: 'RATING_5',
                label: bi('⭐ 5-Star Rating (1 to 5 Stars)', '⭐ ৫-স্টার রেটিং (1 to 5 Stars)'),
              },
              {
                value: 'MULTIPLE_CHOICE',
                label: bi('🔘 Multiple Choice', '🔘 বহু-নির্বাচনী (Multiple Choice)'),
              },
              {
                value: 'TEXT',
                label: bi('📝 Open Text Comment', '📝 লিখিত উন্মুক্ত মন্তব্য (Open Text)'),
              },
            ]}
          />

          {newQuestionType === 'MULTIPLE_CHOICE' && (
            <Input
              label={bi('Options (comma-separated)', 'বিকল্পসমূহ (কমা দিয়ে পৃথক করুন)')}
              value={newQuestionOptions}
              onChange={(e) => setNewQuestionOptions(e.target.value)}
              placeholder={bi(
                'Very Satisfied, Satisfied, Neutral, Dissatisfied',
                'খুব সন্তুষ্ট, সন্তুষ্ট, সাধারণ, অসন্তুষ্ট',
              )}
            />
          )}

          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="outline" onClick={() => setIsQuestionModalOpen(false)}>
              {bi('Cancel', 'বাতিল')}
            </Button>
            <Button type="button" onClick={handleAddQuestion}>
              {bi('Add', 'যোগ করুন')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

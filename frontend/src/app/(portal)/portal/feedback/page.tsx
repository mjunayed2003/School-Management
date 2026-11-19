'use client';

import React, { useState } from 'react';

interface EvaluationSurvey {
  id: string;
  title: string;
  targetRole: string;
  deadline: string;
  description: string;
  status: 'PENDING' | 'COMPLETED';
  questions: {
    id: string;
    prompt: string;
    type: 'RATING_1_5' | 'MULTIPLE_CHOICE' | 'TEXT';
    options?: string[];
  }[];
}

export default function PortalFeedbackPage() {
  const [surveys, setSurveys] = useState<EvaluationSurvey[]>([
    {
      id: 'srv-1',
      title: 'শিক্ষক পাঠদান ও শ্রেণিকক্ষ কার্যকারিতা মূল্যায়ন - ২০২৬',
      targetRole: 'অভিভাবক ও শিক্ষার্থী',
      deadline: '২০২৬-১১-৩০',
      description:
        'শ্রেণিকক্ষে পাঠদানের মান, শিক্ষকের আন্তরিকতা এবং বাড়ির কাজের ফলোআপ বিষয়ে আপনার সুচিন্তিত মতামত প্রদান করুন।',
      status: 'PENDING',
      questions: [
        {
          id: 'q1',
          prompt: 'শ্রেণিকক্ষে বিষয়বস্তু বোঝানোর পদ্ধতি ও ব্যাখ্যা কতটা স্পষ্ট?',
          type: 'RATING_1_5',
        },
        {
          id: 'q2',
          prompt: 'শিক্ষার্থীদের প্রশ্নের উত্তর ও দুর্বলতা নিরসনে শিক্ষকের সহযোগিতা কেমন?',
          type: 'RATING_1_5',
        },
        {
          id: 'q3',
          prompt: 'বাড়ির কাজ নিয়মিত পরীক্ষা ও প্রয়োজনীয় দিকনির্দেশনা দেওয়া হয় কি?',
          type: 'MULTIPLE_CHOICE',
          options: ['হ্যাঁ, শতভাগ নিয়মিত', 'মাঝেমধ্যে বিলম্ব হয়', 'খুব একটা দেখা হয় না'],
        },
        {
          id: 'q4',
          prompt: 'পাঠদান পদ্ধতি আরও আকর্ষক করার জন্য আপনার কোনো বিশেষ পরামর্শ:',
          type: 'TEXT',
        },
      ],
    },
    {
      id: 'srv-2',
      title: 'স্কুল ক্যাম্পাস পরিচ্ছন্নতা ও নিরাপত্তা সন্তুষ্টি জরিপ',
      targetRole: 'অভিভাবক',
      deadline: '২০২৬-১১-১৫',
      description: 'ক্যাম্পাসের স্যানিটেশন, নিরাপদ পানি ও প্রধান ফটকের নিরাপত্তা সম্পর্কিত জরিপ।',
      status: 'COMPLETED',
      questions: [],
    },
  ]);

  const [activeSurvey, setActiveSurvey] = useState<EvaluationSurvey | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const handleStartSurvey = (survey: EvaluationSurvey) => {
    setActiveSurvey(survey);
    setAnswers({});
    setSubmittedSuccess(false);
  };

  const handleAnswerChange = (questionId: string, value: string | number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleSubmitSurvey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSurvey) return;

    setIsSubmitting(true);
    setTimeout(() => {
      setSurveys((prev) =>
        prev.map((s) => (s.id === activeSurvey.id ? { ...s, status: 'COMPLETED' } : s)),
      );
      setIsSubmitting(false);
      setSubmittedSuccess(true);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          মতামত ও মূল্যায়ন ফর্ম (Institutional Feedback)
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          প্রতিষ্ঠানের পাঠদানের গুণগত মান বৃদ্ধি এবং পরিবেশ উন্নয়নে আপনার অংশগ্রহণ
        </p>
      </div>

      {!activeSurvey ? (
        /* List of surveys */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {surveys.map((srv) => (
            <div
              key={srv.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-primary/10 text-brand-primary">
                    {srv.targetRole}
                  </span>
                  <span className="text-xs text-slate-500">শেষ তারিখ: {srv.deadline}</span>
                </div>
                <h2 className="text-base font-bold text-slate-900">{srv.title}</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{srv.description}</p>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                {srv.status === 'COMPLETED' ? (
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                    ✓ সম্পন্ন হয়েছে
                  </span>
                ) : (
                  <span className="text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-full">
                    অপেক্ষমাণ
                  </span>
                )}

                {srv.status === 'PENDING' && (
                  <button
                    type="button"
                    onClick={() => handleStartSurvey(srv)}
                    className="px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-semibold hover:bg-brand-primary/90 transition-all shadow-xs"
                  >
                    ফর্ম পূরণ করুন
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Survey Completion Form */
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5 max-w-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">{activeSurvey.title}</h2>
              <p className="text-xs text-slate-500">শেষ তারিখ: {activeSurvey.deadline}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSurvey(null)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              ← ফিরে যান
            </button>
          </div>

          {submittedSuccess ? (
            <div className="p-6 text-center space-y-3 bg-emerald-50 rounded-xl border border-emerald-200">
              <span className="text-3xl">🎉</span>
              <h3 className="text-base font-bold text-emerald-900">
                ধন্যবাদ! আপনার মূল্যবান মতামত গৃহীত হয়েছে।
              </h3>
              <p className="text-xs text-emerald-800">
                আপনার মতামত প্রাতিষ্ঠানিক মানোন্নয়ন প্রক্রিয়ায় অন্তর্ভুক্ত করা হবে।
              </p>
              <button
                type="button"
                onClick={() => setActiveSurvey(null)}
                className="mt-2 px-4 py-2 bg-emerald-700 text-white rounded-xl text-xs font-semibold"
              >
                তালিকায় ফিরুন
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitSurvey} className="space-y-6">
              {activeSurvey.questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="space-y-2 p-4 bg-slate-50 rounded-xl border border-slate-100"
                >
                  <label className="block text-xs font-bold text-slate-800">
                    {idx + 1}. {q.prompt}
                  </label>

                  {/* Rating 1-5 */}
                  {q.type === 'RATING_1_5' && (
                    <div className="flex items-center gap-3 pt-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <label
                          key={star}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                            answers[q.id] === star
                              ? 'bg-amber-400 border-amber-500 text-slate-900'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            value={star}
                            checked={answers[q.id] === star}
                            onChange={() => handleAnswerChange(q.id, star)}
                            className="sr-only"
                          />
                          <span>⭐ {star}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {/* Multiple Choice */}
                  {q.type === 'MULTIPLE_CHOICE' && q.options && (
                    <div className="space-y-2 pt-1">
                      {q.options.map((opt) => (
                        <label
                          key={opt}
                          className="flex items-center gap-2 p-2 bg-white rounded-lg border border-slate-200 text-xs text-slate-700 cursor-pointer hover:bg-slate-50"
                        >
                          <input
                            type="radio"
                            name={q.id}
                            value={opt}
                            checked={answers[q.id] === opt}
                            onChange={() => handleAnswerChange(q.id, opt)}
                            className="h-4 w-4 text-brand-primary"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {/* Text */}
                  {q.type === 'TEXT' && (
                    <textarea
                      rows={3}
                      value={(answers[q.id] as string) || ''}
                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                      placeholder="আপনার অভিমত বা পরামর্শ লিখুন..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-brand-primary"
                    />
                  )}
                </div>
              ))}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveSurvey(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2 bg-brand-primary text-white rounded-lg text-xs font-semibold hover:bg-brand-primary/90 disabled:opacity-50"
                >
                  {isSubmitting ? 'জমা হচ্ছে...' : 'ফর্ম জমা দিন'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

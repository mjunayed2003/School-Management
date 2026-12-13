'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';

type FeedbackCategory = 'ACADEMIC' | 'FACILITY' | 'TRANSPORT' | 'FINANCIAL' | 'OTHER';

interface SubmittedFeedbackItem {
  id: string;
  trackingCode: string;
  title: string;
  description: string;
  category: string;
  type: 'COMPLAINT' | 'SUGGESTION' | 'INQUIRY';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  resolutionSummary: string | null;
  createdAt: string;
}

interface SubmitFeedbackResponse {
  id: string;
  trackingCode: string;
  status: string;
}

const CATEGORY_OPTIONS: Array<{ value: FeedbackCategory; label: string }> = [
  { value: 'ACADEMIC', label: 'পাঠদান ও শ্রেণিকক্ষ কার্যকারিতা' },
  { value: 'FACILITY', label: 'ক্যাম্পাস পরিচ্ছন্নতা ও নিরাপত্তা' },
  { value: 'TRANSPORT', label: 'পরিবহন ও যাতায়াত ব্যবস্থা' },
  { value: 'FINANCIAL', label: 'ফি ও হিসাব সেবা' },
  { value: 'OTHER', label: 'অন্যান্য প্রাতিষ্ঠানিক মতামত' },
];

const HOMEWORK_OPTIONS = ['হ্যাঁ, শতভাগ নিয়মিত', 'মাঝেমধ্যে বিলম্ব হয়', 'খুব একটা দেখা হয় না'];

function formatDhakaDate(isoDate?: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('bn-BD', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function PortalFeedbackPage() {
  const [feedbackHistory, setFeedbackHistory] = useState<SubmittedFeedbackItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState<boolean>(false);
  const [category, setCategory] = useState<FeedbackCategory>('ACADEMIC');
  const [title, setTitle] = useState<string>('');
  const [clarityRating, setClarityRating] = useState<number>(0);
  const [supportRating, setSupportRating] = useState<number>(0);
  const [homeworkFollowup, setHomeworkFollowup] = useState<string>('');
  const [comment, setComment] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const loadFeedbackHistory = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await apiClient.get<{ data?: SubmittedFeedbackItem[] } | SubmittedFeedbackItem[]>(
        '/api/v1/complaints?type=SUGGESTION&limit=20',
      );
      const rawList = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setFeedbackHistory(rawList.filter((item) => item.type === 'SUGGESTION'));
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.userMessage
          : 'মতামত তালিকা লোড করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setLoadError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeedbackHistory();
  }, [loadFeedbackHistory]);

  const handleOpenForm = () => {
    setShowForm(true);
    setSubmitError(null);
    setSubmittedCode(null);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setSubmitError(null);
    setSubmittedCode(null);
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const selectedCategoryLabel =
      CATEGORY_OPTIONS.find((opt) => opt.value === category)?.label || category;

    const descriptionParts: string[] = [];
    if (clarityRating > 0) {
      descriptionParts.push(`পাঠদান ও ব্যাখ্যার মান: ${clarityRating}/5`);
    }
    if (supportRating > 0) {
      descriptionParts.push(`শিক্ষকের সহযোগিতা: ${supportRating}/5`);
    }
    if (homeworkFollowup) {
      descriptionParts.push(`বাড়ির কাজ ও ফলোআপ: ${homeworkFollowup}`);
    }
    if (comment.trim()) {
      descriptionParts.push(`পরামর্শ ও মন্তব্য: ${comment.trim()}`);
    }

    if (descriptionParts.length === 0) {
      setSubmitError('অনুগ্রহ করে অন্তত একটি মূল্যায়ন বা মন্তব্য প্রদান করুন।');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await apiClient.post<SubmitFeedbackResponse>('/api/v1/complaints', {
        title: title.trim() || `${selectedCategoryLabel} - প্রাতিষ্ঠানিক মূল্যায়ন`,
        description: descriptionParts.join('\n'),
        category,
        type: 'SUGGESTION',
        isAnonymous: false,
      });
      setSubmittedCode(res.trackingCode);
      setTitle('');
      setClarityRating(0);
      setSupportRating(0);
      setHomeworkFollowup('');
      setComment('');
      await loadFeedbackHistory();
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.userMessage
          : 'মতামত জমা দেওয়া সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            মতামত ও মূল্যায়ন ফর্ম (Institutional Feedback)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            প্রতিষ্ঠানের পাঠদানের গুণগত মান বৃদ্ধি এবং পরিবেশ উন্নয়নে আপনার অংশগ্রহণ
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={handleOpenForm}
            className="px-4 py-2 bg-brand-primary text-white rounded-none text-xs font-semibold hover:bg-brand-primary/90 transition-all shadow-xs self-start sm:self-auto"
          >
            + নতুন মতামত ফর্ম পূরণ করুন
          </button>
        )}
      </div>

      {!showForm ? (
        <div className="space-y-4">
          {loadError && (
            <div
              role="alert"
              className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 flex items-center justify-between gap-3"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadFeedbackHistory()}
                className="px-3 py-1.5 bg-white border border-red-300 text-red-700 rounded-lg font-semibold hover:bg-red-50 whitespace-nowrap"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
              মতামত ও মূল্যায়ন তালিকা লোড হচ্ছে...
            </div>
          ) : feedbackHistory.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 space-y-3">
              <p className="text-xs text-slate-500">
                আপনি এখনো কোনো প্রাতিষ্ঠানিক মতামত বা মূল্যায়ন জমা দেননি।
              </p>
              <button
                type="button"
                onClick={handleOpenForm}
                className="px-4 py-2 bg-brand-primary text-white rounded-none text-xs font-semibold hover:bg-brand-primary/90 transition-all shadow-xs"
              >
                ফর্ম পূরণ করুন
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {feedbackHistory.map((item) => (
                <div
                  key={item.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-primary/10 text-brand-primary">
                        {CATEGORY_OPTIONS.find((c) => c.value === item.category)?.label ||
                          item.category}
                      </span>
                      <span className="text-xs text-slate-500">
                        তারিখ: {formatDhakaDate(item.createdAt)}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line">
                      {item.description}
                    </p>
                    {item.resolutionSummary && (
                      <div className="mt-3 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                        <strong className="text-slate-800">কর্তৃপক্ষের মন্তব্য: </strong>
                        {item.resolutionSummary}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-[11px] font-mono text-slate-500">
                      {item.trackingCode}
                    </span>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full ${
                        item.status === 'RESOLVED' || item.status === 'CLOSED'
                          ? 'text-emerald-700 bg-emerald-50'
                          : 'text-amber-700 bg-amber-50'
                      }`}
                    >
                      {item.status === 'RESOLVED' || item.status === 'CLOSED'
                        ? '✓ পর্যালোচিত'
                        : 'গৃহীত হয়েছে'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Feedback Submission Form */
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5 max-w-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">প্রাতিষ্ঠানিক মতামত ও মূল্যায়ন ফর্ম</h2>
              <p className="text-xs text-slate-500">
                পাঠদানের মান, শিক্ষকের সহযোগিতা ও ক্যাম্পাস পরিবেশ বিষয়ে আপনার মতামত দিন
              </p>
            </div>
            <button
              type="button"
              onClick={handleCloseForm}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              ← ফিরে যান
            </button>
          </div>

          {submitError && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl font-medium"
            >
              ✕ {submitError}
            </div>
          )}

          {submittedCode ? (
            <div className="p-6 text-center space-y-3 bg-emerald-50 rounded-xl border border-emerald-200">
              <span className="text-3xl">🎉</span>
              <h3 className="text-base font-bold text-emerald-900">
                ধন্যবাদ! আপনার মূল্যবান মতামত গৃহীত হয়েছে।
              </h3>
              <p className="text-xs text-emerald-800">
                রেফারেন্স কোড:{' '}
                <strong className="font-mono bg-white px-2 py-0.5 rounded border border-emerald-300">
                  {submittedCode}
                </strong>
              </p>
              <p className="text-xs text-emerald-800">
                আপনার মতামত প্রাতিষ্ঠানিক মানোন্নয়ন প্রক্রিয়ায় অন্তর্ভুক্ত করা হবে।
              </p>
              <button
                type="button"
                onClick={handleCloseForm}
                className="mt-2 px-4 py-2 bg-emerald-700 text-white rounded-none text-xs font-semibold"
              >
                তালিকায় ফিরুন
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitFeedback(e)} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    মূল্যায়নের ক্ষেত্র *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    মতামতের শিরোনাম *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="যেমন: শ্রেণিকক্ষ পাঠদান মূল্যায়ন"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  />
                </div>
              </div>

              {/* Rating 1-5: Clarity */}
              <div className="space-y-2 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <label className="block text-xs font-bold text-slate-800">
                  ১. শ্রেণিকক্ষে বিষয়বস্তু বোঝানোর পদ্ধতি ও ব্যাখ্যা কতটা স্পষ্ট?
                </label>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <label
                      key={star}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                        clarityRating === star
                          ? 'bg-amber-400 border-amber-500 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name="clarityRating"
                        value={star}
                        checked={clarityRating === star}
                        onChange={() => setClarityRating(star)}
                        className="sr-only"
                      />
                      <span>⭐ {star}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Rating 1-5: Support */}
              <div className="space-y-2 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <label className="block text-xs font-bold text-slate-800">
                  ২. শিক্ষার্থীদের প্রশ্নের উত্তর ও দুর্বলতা নিরসনে শিক্ষকের সহযোগিতা কেমন?
                </label>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <label
                      key={star}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                        supportRating === star
                          ? 'bg-amber-400 border-amber-500 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name="supportRating"
                        value={star}
                        checked={supportRating === star}
                        onChange={() => setSupportRating(star)}
                        className="sr-only"
                      />
                      <span>⭐ {star}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Multiple Choice */}
              <div className="space-y-2 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <label className="block text-xs font-bold text-slate-800">
                  ৩. বাড়ির কাজ নিয়মিত পরীক্ষা ও প্রয়োজনীয় দিকনির্দেশনা দেওয়া হয় কি?
                </label>
                <div className="space-y-2 pt-1">
                  {HOMEWORK_OPTIONS.map((opt) => (
                    <label
                      key={opt}
                      className="flex items-center gap-2 p-2 bg-white rounded-lg border border-slate-200 text-xs text-slate-700 cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="radio"
                        name="homeworkFollowup"
                        value={opt}
                        checked={homeworkFollowup === opt}
                        onChange={() => setHomeworkFollowup(opt)}
                        className="h-4 w-4 text-brand-primary"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Text */}
              <div className="space-y-2 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <label className="block text-xs font-bold text-slate-800">
                  ৪. পাঠদান পদ্ধতি বা প্রাতিষ্ঠানিক পরিবেশ উন্নয়নে আপনার কোনো বিশেষ পরামর্শ:
                </label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="আপনার অভিমত বা পরামর্শ লিখুন..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-brand-primary"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="px-4 py-2 border border-slate-300 rounded-none text-xs font-semibold text-slate-600"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2 bg-brand-primary text-white rounded-none text-xs font-semibold hover:bg-brand-primary/90 disabled:opacity-50"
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

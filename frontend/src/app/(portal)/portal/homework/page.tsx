'use client';

import React, { useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { SafeHtml } from '@/components/ui/safe-html';
import { Modal } from '@/components/ui/modal';

interface HomeworkDiaryItem {
  id: string;
  subjectName: string;
  teacherName: string;
  title: string;
  instructions: string;
  dueDate: string;
  status: 'PENDING' | 'SUBMITTED' | 'GRADED';
  submission?:
    | {
        submittedAt: string;
        textResponse?: string | undefined;
        attachmentUrl?: string | undefined;
        marksAwarded?: number | undefined;
        maxMarks?: number | undefined;
        teacherFeedback?: string | undefined;
      }
    | undefined;
}

export default function PortalHomeworkPage() {
  const { activeChild, isGuardian } = usePortalChild();

  const [homeworkList, setHomeworkList] = useState<HomeworkDiaryItem[]>([
    {
      id: 'hw-1',
      subjectName: 'সাধারণ গণিত',
      teacherName: 'মোঃ আব্দুল্লাহ স্যার',
      title: 'বীজগণিত অনুশীলনী ৩.১ ও ৩.২ এর সৃজনশীল সমাধান',
      instructions:
        'পাঠ্যবইয়ের অনুশীলনী ৩.১ এর উদাহরণ ৭, ৯ এবং ৩.২ এর ৪, ৫ নম্বর প্রশ্নের সমাধান খাতায় লিখে ছবি তুলে বা লিখে জমা দেবে।',
      dueDate: '২০২৬-১১-২০',
      status: 'PENDING',
    },
    {
      id: 'hw-2',
      subjectName: 'ইংরেজি ১ম পত্র',
      teacherName: 'তানজিলা তাসনিম ম্যাম',
      title: 'Paragraph: "A Winter Morning in Bangladesh"',
      instructions:
        'Write a paragraph within 150 words describing a typical winter morning in rural and urban Bangladesh.',
      dueDate: '২০২৬-১১-১৮',
      status: 'GRADED',
      submission: {
        submittedAt: '২০২৬-১১-১৭ ০৮:৩০ PM',
        textResponse:
          'Winter morning in Bangladesh is misty and cold. Dense fog covers the entire nature...',
        marksAwarded: 18,
        maxMarks: 20,
        teacherFeedback: 'খুব সুন্দর শব্দচয়ন ও বাক্যগঠন হয়েছে। তবে বানানের দিকে আরও মনোযোগী হতে হবে।',
      },
    },
    {
      id: 'hw-3',
      subjectName: 'বাংলা ১ম পত্র',
      teacherName: 'নাসরিন জাহান ম্যাম',
      title: 'কপোতাক্ষ নদ কবিতার মূলভাব ও ছন্দ বিশ্লেষণ',
      instructions:
        'মাইকেল মধুসূদন দত্তের স্মৃতিবিজড়িত সনেট "কপোতাক্ষ নদ" এর মূলভাব নিজের ভাষায় লিখে আনবে।',
      dueDate: '২০২৬-১১-১৯',
      status: 'SUBMITTED',
      submission: {
        submittedAt: '২০২৬-১১-১৮ ০৭:১৫ PM',
        textResponse: 'কপোতাক্ষ নদ কবিতায় কবির শৈশবের নস্টালজিয়া ও স্বদেশপ্রেম প্রকাশ পেয়েছে...',
      },
    },
  ]);

  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'SUBMITTED' | 'GRADED'>('ALL');
  const [submitModalItem, setSubmitModalItem] = useState<HomeworkDiaryItem | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [submissionFile, setSubmissionFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const filteredList = homeworkList.filter((hw) => filter === 'ALL' || hw.status === filter);

  const handleOpenSubmit = (item: HomeworkDiaryItem) => {
    setSubmitModalItem(item);
    setSubmissionText('');
    setSubmissionFile(null);
    setSuccessMessage(null);
  };

  const handleConfirmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitModalItem) return;

    setIsSubmitting(true);
    setTimeout(() => {
      setHomeworkList((prev) =>
        prev.map((hw) =>
          hw.id === submitModalItem.id
            ? {
                ...hw,
                status: 'SUBMITTED',
                submission: {
                  submittedAt: new Date().toLocaleString('bn-BD'),
                  textResponse: submissionText || undefined,
                  attachmentUrl: submissionFile
                    ? `https://storage.smartcampus.edu.bd/submissions/${submissionFile.name}`
                    : undefined,
                },
              }
            : hw,
        ),
      );
      setIsSubmitting(false);
      setSuccessMessage('হোমওয়ার্ক সফলভাবে জমা দেওয়া হয়েছে!');
      setTimeout(() => {
        setSubmitModalItem(null);
        setSuccessMessage(null);
      }, 1500);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          হোমওয়ার্ক ও দৈনিক ডায়রি
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          {isGuardian && activeChild
            ? `${activeChild.nameBn || activeChild.nameEn}-এর নির্ধারিত শ্রেণির বাড়ির কাজ ও জমা দেওয়ার স্ট্যাটাস`
            : 'আপনার শ্রেণির সকল বিষয়ের বাড়ির কাজ ও মূল্যায়ন'}
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center space-x-2 rtl:space-x-reverse overflow-x-auto pb-1">
        {[
          { id: 'ALL', label: 'সকল বাড়ির কাজ' },
          { id: 'PENDING', label: 'বাকি আছে (Pending)' },
          { id: 'SUBMITTED', label: 'জমা দেওয়া হয়েছে' },
          { id: 'GRADED', label: 'মূল্যায়িত (Graded)' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id as typeof filter)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              filter === tab.id
                ? 'bg-brand-primary text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Homework Cards */}
      <div className="space-y-4">
        {filteredList.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400">
            এই তালিকায় কোনো বাড়ির কাজ নেই।
          </div>
        ) : (
          filteredList.map((hw) => (
            <div
              key={hw.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-primary/10 text-brand-primary">
                    {hw.subjectName}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 mt-1">{hw.title}</h2>
                  <p className="text-xs text-slate-500">শিক্ষক: {hw.teacherName}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">জমার শেষ তারিখ: {hw.dueDate}</span>
                  {hw.status === 'PENDING' && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                      বাকি আছে
                    </span>
                  )}
                  {hw.status === 'SUBMITTED' && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                      জমা দেওয়া হয়েছে
                    </span>
                  )}
                  {hw.status === 'GRADED' && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                      মূল্যায়িত ({hw.submission?.marksAwarded} / {hw.submission?.maxMarks})
                    </span>
                  )}
                </div>
              </div>

              {/* Instructions rendered safely */}
              <div className="text-xs sm:text-sm text-slate-700 bg-slate-50/60 p-3 rounded-xl">
                <SafeHtml html={hw.instructions} />
              </div>

              {/* Submission details if submitted or graded */}
              {hw.submission && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-1">
                  <p className="text-slate-500">
                    জমা দেওয়ার সময়: <strong>{hw.submission.submittedAt}</strong>
                  </p>
                  {hw.submission.textResponse && (
                    <p className="text-slate-700">
                      <strong>আপনার উত্তর:</strong> {hw.submission.textResponse}
                    </p>
                  )}
                  {hw.submission.teacherFeedback && (
                    <div className="p-2 bg-emerald-50 text-emerald-900 rounded-lg mt-2">
                      <strong>শিক্ষকের মন্তব্য:</strong> {hw.submission.teacherFeedback}
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end pt-1">
                {hw.status === 'PENDING' ? (
                  <button
                    type="button"
                    onClick={() => handleOpenSubmit(hw)}
                    className="px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-semibold hover:bg-brand-primary/90 transition-all shadow-xs"
                  >
                    উত্তর জমা দিন
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenSubmit(hw)}
                    className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs text-slate-700 hover:bg-slate-50 font-medium"
                  >
                    পুনরায় জমা দিন / পরিবর্তন করুন
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Submission Modal */}
      <Modal
        isOpen={!!submitModalItem}
        onClose={() => setSubmitModalItem(null)}
        title="হোমওয়ার্ক জমা দিন"
      >
        {submitModalItem && (
          <form onSubmit={handleConfirmSubmit} className="space-y-4">
            <div className="bg-slate-50 p-3 rounded-xl text-xs">
              <p className="font-semibold text-slate-800">{submitModalItem.title}</p>
              <p className="text-slate-500">বিষয়: {submitModalItem.subjectName}</p>
              <p className="text-slate-500">শেষ সময়: {submitModalItem.dueDate}</p>
            </div>

            {successMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold">
                ✓ {successMessage}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                উত্তরের বিবরণ বা সারসংক্ষেপ
              </label>
              <textarea
                rows={4}
                value={submissionText}
                onChange={(e) => setSubmissionText(e.target.value)}
                placeholder="আপনার উত্তরের বিবরণ লিখুন..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-brand-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                খাতা বা ডকুমেন্টের ফাইল আপলোড (PDF/JPG/PNG, সর্বোচ্চ ৫MB)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setSubmissionFile(e.target.files[0]);
                  }
                }}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-brand-primary/10 file:text-brand-primary hover:file:bg-brand-primary/20"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubmitModalItem(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={isSubmitting || (!submissionText.trim() && !submissionFile)}
                className="px-4 py-2 bg-brand-primary text-white rounded-lg text-xs font-semibold hover:bg-brand-primary/90 disabled:opacity-50"
              >
                {isSubmitting ? 'জমা হচ্ছে...' : 'জমা দিন'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

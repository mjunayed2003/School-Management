'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Textarea } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface PendingGradingItem {
  id: string;
  attemptId: string;
  studentName: string;
  studentNameEn: string;
  studentCode: string;
  questionText: string;
  submittedText: string;
  maxPoints: number;
}

export default function ManualGradingQueuePage() {
  const { locale, bi } = useDashboardI18n();
  const [items, setItems] = useState<PendingGradingItem[]>([
    {
      id: 'ans-101',
      attemptId: 'att-501',
      studentName: 'আব্দুর রহমান',
      studentNameEn: 'Abdur Rahman',
      studentCode: 'STD-2026-001',
      questionText: 'State and explain the fundamental principle of the Pythagorean theorem.',
      submittedText:
        'In any right-angled triangle, the square of the hypotenuse is equal to the sum of the squares of the other two sides: a² + b² = c².',
      maxPoints: 5.0,
    },
    {
      id: 'ans-102',
      attemptId: 'att-502',
      studentName: 'আয়েশা খাতুন',
      studentNameEn: 'Ayesha Khatun',
      studentCode: 'STD-2026-002',
      questionText: 'Explain the working principle of photosynthesis in plant cells.',
      submittedText:
        'Photosynthesis uses sunlight, water, and carbon dioxide to create oxygen and energy in the form of sugar inside chloroplasts.',
      maxPoints: 5.0,
    },
  ]);

  const [scores, setScores] = useState<Record<string, number>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({});
  const [gradedSuccess, setGradedSuccess] = useState<Record<string, boolean>>({});

  const handleScoreChange = (id: string, val: number) => {
    setScores({ ...scores, [id]: val });
  };

  const handleFeedbackChange = (id: string, val: string) => {
    setFeedbacks({ ...feedbacks, [id]: val });
  };

  const handleSubmitGrade = (id: string) => {
    setGradedSuccess({ ...gradedSuccess, [id]: true });
    // Remove from queue after brief delay
    setTimeout(() => {
      setItems(items.filter((item) => item.id !== id));
    }, 1000);
  };

  return (
    <Can
      permission="onlineexam.grade"
      fallback={
        <div className="p-6 text-rose-600">
          {bi(
            'Unauthorized access. onlineexam.grade permission is required for manual grading.',
            'অননুমোদিত অ্যাক্সেস। ম্যানুয়াল মূল্যায়নের জন্য onlineexam.grade পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6 p-6 max-w-7xl mx-auto">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">
            {bi(
              'Manual Grading Queue (Short Answer Evaluation)',
              'ম্যানুয়াল গ্রেডিং কিউ (Short Answer Evaluation)',
            )}
          </h1>
          <p className="text-sm text-slate-500">
            {bi(
              'Teacher evaluation and feedback for students’ written short answers in online exams',
              'অনলাইন পরীক্ষায় শিক্ষার্থীদের লিখিত সংক্ষিপ্ত উত্তরপত্রের শিক্ষক মূল্যায়ন ও ফিডব্যাক প্রদান',
            )}
          </p>
        </div>

        {items.length === 0 ? (
          <div className="bg-white p-12 text-center rounded-xl border border-slate-200 text-slate-500">
            {bi(
              '🎉 No answer scripts remaining for evaluation!',
              '🎉 মূল্যায়নের জন্য কোনো উত্তরপত্র বাকি নেই!',
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {items.map((item) => {
              const currentScore = scores[item.id] ?? '';
              const currentFeedback = feedbacks[item.id] ?? '';
              const isSubmitted = gradedSuccess[item.id];

              return (
                <div
                  key={item.id}
                  className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4"
                >
                  <LiveApiSyncBadge
                    endpoint="/api/v1/online-exams/exams"
                    label="Online Exam Grading API"
                  />
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <div>
                      <span className="font-bold text-slate-900">
                        {locale === 'bn' ? item.studentName : item.studentNameEn}
                      </span>
                      <span className="text-xs text-slate-500 font-mono ml-2">
                        ({item.studentCode})
                      </span>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-amber-50 text-amber-800 rounded-full">
                      {bi(
                        `Pending Review (Max: ${item.maxPoints} Marks)`,
                        `মূল্যায়ন অপেক্ষমান (Max: ${item.maxPoints} Marks)`,
                      )}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase">
                      {bi('Question:', 'প্রশ্ন:')}
                    </span>
                    <p className="text-sm font-semibold text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      {item.questionText}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase">
                      {bi("Student's Written Answer:", 'শিক্ষার্থীর লিখিত উত্তর:')}
                    </span>
                    <div className="text-sm text-slate-700 bg-white p-3 rounded-lg border border-slate-200 font-mono whitespace-pre-wrap">
                      {item.submittedText}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        {bi(
                          `Marks Awarded (0 to ${item.maxPoints})`,
                          `প্রদত্ত নম্বর (০ হতে ${item.maxPoints})`,
                        )}
                      </label>
                      <Input
                        type="number"
                        placeholder="0.0"
                        value={currentScore}
                        onChange={(e) => handleScoreChange(item.id, parseFloat(e.target.value))}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        {bi("Teacher's Constructive Feedback", 'শিক্ষকের দিকনির্দেশনামূলক ফিডব্যাক')}
                      </label>
                      <Textarea
                        placeholder={bi(
                          'e.g., Accurate answer. Well presented.',
                          'যেমন: যথার্থ উত্তর। সুন্দর উপস্থাপনা হয়েছে।',
                        )}
                        rows={1}
                        value={currentFeedback}
                        onChange={(e) => handleFeedbackChange(item.id, e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    {isSubmitted ? (
                      <span className="text-emerald-600 font-bold text-sm flex items-center gap-1">
                        {bi('✓ Score saved successfully!', '✓ নম্বর সফলভাবে সংরক্ষিত হয়েছে!')}
                      </span>
                    ) : (
                      <Button
                        variant="primary"
                        onClick={() => handleSubmitGrade(item.id)}
                        disabled={
                          currentScore === '' ||
                          Number(currentScore) < 0 ||
                          Number(currentScore) > item.maxPoints
                        }
                      >
                        {bi('Submit Score & Feedback', 'নম্বর ও ফিডব্যাক সাবমিট করুন')}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Can>
  );
}

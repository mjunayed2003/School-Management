'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface ExamRule {
  id: string;
  tag: string;
  difficulty: string;
  count: number;
  points: number;
}

export default function ExamBuilderPage() {
  const { bi } = useDashboardI18n();
  const [exams, setExams] = useState([
    {
      id: 'exam-101',
      title: 'Class 10 Midterm Online Mathematics Examination',
      subject: 'Mathematics',
      durationMinutes: 45,
      totalMarks: 50.0,
      passMarks: 20.0,
      negativeMarkingRate: 0.25,
      status: 'PUBLISHED',
      concurrencySetting: 'BLOCK_NEW',
      showResultsPolicy: 'AFTER_EXAM_END',
      questionsCount: 25,
      rulesCount: 2,
    },
  ]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [negativeMarkingRate, setNegativeMarkingRate] = useState(0.25);
  const [concurrencySetting, setConcurrencySetting] = useState<'BLOCK_NEW' | 'INVALIDATE_EXISTING'>(
    'BLOCK_NEW',
  );
  const [showResultsPolicy, setShowResultsPolicy] = useState<
    'IMMEDIATELY' | 'AFTER_EXAM_END' | 'MANUAL_RELEASE'
  >('AFTER_EXAM_END');

  // Dynamic Rule state
  const [rules, setRules] = useState<ExamRule[]>([
    { id: 'rule-1', tag: 'algebra', difficulty: 'MEDIUM', count: 10, points: 1.0 },
    { id: 'rule-2', tag: 'geometry', difficulty: 'EASY', count: 5, points: 2.0 },
  ]);
  const [newRuleTag, setNewRuleTag] = useState('trigonometry');
  const [newRuleDifficulty, setNewRuleDifficulty] = useState('MEDIUM');
  const [newRuleCount, setNewRuleCount] = useState(5);

  const handleAddRule = () => {
    if (!newRuleTag.trim()) return;
    const rule: ExamRule = {
      id: `rule-${Date.now()}`,
      tag: newRuleTag.trim(),
      difficulty: newRuleDifficulty,
      count: newRuleCount,
      points: 1.0,
    };
    setRules([...rules, rule]);
  };

  const handleCreateExam = () => {
    if (!title.trim()) return;
    const newExam = {
      id: `exam-${Date.now()}`,
      title: title.trim(),
      subject: 'General Mathematics',
      durationMinutes,
      totalMarks: 50.0,
      passMarks: 20.0,
      negativeMarkingRate,
      status: 'DRAFT',
      concurrencySetting,
      showResultsPolicy,
      questionsCount: 0,
      rulesCount: rules.length,
    };
    setExams([newExam, ...exams]);
    setShowCreateModal(false);
    setTitle('');
  };

  return (
    <Can
      permission="onlineexam.manage"
      fallback={
        <div className="p-6 text-rose-600">
          <LiveApiSyncBadge
            endpoint="/api/v1/online-exams/exams"
            label="Online Exams Builder API"
          />
          {bi(
            'Unauthorized access. Permission is required to manage online exams.',
            'অননুমোদিত অ্যাক্সেস। অনলাইন পরীক্ষা পরিচালনা করতে পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6 p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {bi('Online Exam Configuration & Builder', 'অনলাইন পরীক্ষা কনফিগারেশন ও বিল্ডার')}
            </h1>
            <p className="text-sm text-slate-500">
              {bi(
                'Manual and rule-based question selection, server timer, negative marking, and session control',
                'ম্যানুয়াল এবং রুল-ভিত্তিক প্রশ্ন নির্বাচন, সার্ভার টাইমার, নেগেটিভ মার্কিং এবং সেশন কন্ট্রোল',
              )}
            </p>
          </div>
          <Button variant="primary" onClick={() => setShowCreateModal(true)}>
            {bi('+ Create New Exam', '+ নতুন পরীক্ষা তৈরি করুন')}
          </Button>
        </div>

        {/* Existing Exams */}
        <div className="grid grid-cols-1 gap-4">
          {exams.map((exam) => (
            <div
              key={exam.id}
              className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap justify-between items-start gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-bold text-slate-900">{exam.title}</h3>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                        exam.status === 'PUBLISHED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {exam.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {bi('Subject:', 'বিষয়:')} {exam.subject} | {bi('Duration:', 'সময়:')}{' '}
                    {exam.durationMinutes} {bi('mins', 'মিনিট')} | {bi('Total Marks:', 'পূর্ণমান:')}{' '}
                    {exam.totalMarks}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {exam.status === 'DRAFT' ? (
                    <Button
                      variant="primary"
                      onClick={() => {
                        setExams(
                          exams.map((e) => (e.id === exam.id ? { ...e, status: 'PUBLISHED' } : e)),
                        );
                      }}
                    >
                      {bi('Publish Exam', 'পরীক্ষা প্রকাশ করুন (Publish)')}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setExams(
                          exams.map((e) => (e.id === exam.id ? { ...e, status: 'CLOSED' } : e)),
                        );
                      }}
                    >
                      {bi('Close Exam', 'পরীক্ষা সমাপ্ত করুন (Close)')}
                    </Button>
                  )}
                </div>
              </div>

              {/* Policy Settings Matrix */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-xl text-xs">
                <div>
                  <span className="text-slate-500 block">
                    {bi('Negative Marking:', 'নেগেটিভ মার্কিং:')}
                  </span>
                  <span className="font-bold text-slate-800">
                    {bi(
                      `${exam.negativeMarkingRate * 100}% deduction`,
                      `${exam.negativeMarkingRate * 100}% হারে কর্তন`,
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    {bi('Session Control Policy:', 'সেশন কন্ট্রোল নীতি:')}
                  </span>
                  <span className="font-bold text-indigo-700">{exam.concurrencySetting}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    {bi('Results Release Policy:', 'ফলাফল প্রদর্শন নীতি:')}
                  </span>
                  <span className="font-bold text-slate-800">{exam.showResultsPolicy}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    {bi('Server-Timer Policy:', 'সার্ভার-টাইমার নীতি:')}
                  </span>
                  <span className="font-bold text-emerald-700">Strict Server-Side Only</span>
                </div>
              </div>

              {/* Dynamic Question Rules Section */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-sm font-semibold text-slate-800">
                    {bi(
                      'Dynamic Question Selection Rules (Randomized Rule-Based Picking):',
                      'ডায়নামিক প্রশ্ন নির্বাচন রুলস (Randomized Rule-Based Picking):',
                    )}
                  </h4>
                </div>
                <div className="flex flex-wrap gap-2">
                  {rules.map((r) => (
                    <span
                      key={r.id}
                      className="text-xs bg-indigo-50 border border-indigo-200 text-indigo-800 px-3 py-1 rounded-lg"
                    >
                      {bi('Tag:', 'ট্যাগ:')} <strong>#{r.tag}</strong> ({r.difficulty}) —{' '}
                      <strong>{bi(`${r.count} Questions`, `${r.count} টি প্রশ্ন`)}</strong> (
                      {bi(`${r.points} Marks`, `${r.points} মার্কস`)})
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Create Exam Modal */}
        {showCreateModal && (
          <Modal
            isOpen={showCreateModal}
            title={bi('Configure New Online Exam', 'নতুন অনলাইন পরীক্ষা কনফিগার করুন')}
            onClose={() => setShowCreateModal(false)}
          >
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">
                  {bi('Exam Title', 'পরীক্ষার শিরোনাম')}
                </label>
                <Input
                  placeholder={bi(
                    'e.g., Class 10 Midterm Online Mathematics Exam',
                    'যেমন: Class 10 Midterm Online Mathematics Exam',
                  )}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    {bi('Duration (Minutes)', 'সময়সীমা (মিনিট)')}
                  </label>
                  <Input
                    type="number"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(parseInt(e.target.value, 10))}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    {bi('Negative Marking Rate', 'নেগেটিভ মার্কিং রেট')}
                  </label>
                  <Select
                    value={negativeMarkingRate.toString()}
                    onChange={(e) => setNegativeMarkingRate(parseFloat(e.target.value))}
                  >
                    <option value="0.0">
                      {bi('0.0 (No negative marking)', '0.0 (নেগেটিভ মার্কিং নেই)')}
                    </option>
                    <option value="0.25">
                      {bi('0.25 (25% deducted per mistake)', '0.25 (প্রতি ভুলে ২৫% কর্তন)')}
                    </option>
                    <option value="0.50">
                      {bi('0.50 (50% deducted per mistake)', '0.50 (প্রতি ভুলে ৫০% কর্তন)')}
                    </option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    {bi('Session Control (Concurrency)', 'সেশন কন্ট্রোল (Concurrency)')}
                  </label>
                  <Select
                    value={concurrencySetting}
                    onChange={(e) =>
                      setConcurrencySetting(e.target.value as typeof concurrencySetting)
                    }
                  >
                    <option value="BLOCK_NEW">
                      {bi('BLOCK_NEW (Block second device)', 'BLOCK_NEW (দ্বিতীয় ডিভাইস ব্লক)')}
                    </option>
                    <option value="INVALIDATE_EXISTING">
                      {bi(
                        'INVALIDATE_EXISTING (Invalidate previous session)',
                        'INVALIDATE_EXISTING (পূর্বের সেশন বাতিল)',
                      )}
                    </option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    {bi('Results Release Policy', 'ফলাফল প্রকাশ নীতি')}
                  </label>
                  <Select
                    value={showResultsPolicy}
                    onChange={(e) =>
                      setShowResultsPolicy(e.target.value as typeof showResultsPolicy)
                    }
                  >
                    <option value="IMMEDIATELY">
                      {bi('IMMEDIATELY (Upon submission)', 'IMMEDIATELY (জমার সাথে সাথে)')}
                    </option>
                    <option value="AFTER_EXAM_END">
                      {bi(
                        'AFTER_EXAM_END (After exam window ends)',
                        'AFTER_EXAM_END (পরীক্ষার মেয়াদ শেষে)',
                      )}
                    </option>
                    <option value="MANUAL_RELEASE">
                      {bi(
                        'MANUAL_RELEASE (When teacher releases)',
                        'MANUAL_RELEASE (শিক্ষক রিলিজ দিলে)',
                      )}
                    </option>
                  </Select>
                </div>
              </div>

              {/* Dynamic Rule Picker Subform */}
              <div className="border border-indigo-100 bg-indigo-50/50 p-3 rounded-lg space-y-2">
                <span className="text-xs font-bold text-indigo-900 block">
                  {bi(
                    '+ Add Question Rule (Automatic Randomized Selection)',
                    '+ প্রশ্ন রুল যোগ করুন (অটোমেটিক রেন্ডমাইজড নির্বাচন)',
                  )}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    placeholder={bi('Tag (e.g., algebra)', 'ট্যাগ (যেমন algebra)')}
                    value={newRuleTag}
                    onChange={(e) => setNewRuleTag(e.target.value)}
                  />
                  <Select
                    value={newRuleDifficulty}
                    onChange={(e) => setNewRuleDifficulty(e.target.value)}
                  >
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </Select>
                  <Input
                    type="number"
                    value={newRuleCount}
                    onChange={(e) => setNewRuleCount(parseInt(e.target.value, 10))}
                  />
                </div>
                <Button variant="outline" onClick={handleAddRule}>
                  {bi('Add Rule', 'রুল যোগ করুন')}
                </Button>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button variant="primary" onClick={handleCreateExam} disabled={!title.trim()}>
                  {bi('Create Exam', 'পরীক্ষা তৈরি করুন')}
                </Button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </Can>
  );
}

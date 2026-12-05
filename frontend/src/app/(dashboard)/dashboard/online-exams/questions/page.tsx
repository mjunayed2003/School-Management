'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, SafeHtml } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface QuestionItem {
  id: string;
  type: 'MCQ' | 'MULTI_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  language: 'BN' | 'EN';
  tags: string[];
  questionText: string;
  questionTextEn?: string;
  defaultPoints: number;
  options: Array<{ id: string; text: string; textEn?: string }>;
  answerKey: {
    correctOptionIds: string[];
    explanation?: string;
  };
}

export default function QuestionBankManagerPage() {
  const { locale, bi } = useDashboardI18n();
  const [_filterSubject, _setFilterSubject] = useState('All');
  const [filterDifficulty, setFilterDifficulty] = useState('All');
  const [filterType, setFilterType] = useState('All');
  const [filterLanguage, setFilterLanguage] = useState('All');
  const [searchTag, setSearchTag] = useState('');

  const [questions, setQuestions] = useState<QuestionItem[]>([
    {
      id: 'q-1',
      type: 'MCQ',
      difficulty: 'MEDIUM',
      language: 'EN',
      tags: ['algebra', 'equations'],
      questionText: 'What is the solution to x² - 5x + 6 = 0?',
      defaultPoints: 1.0,
      options: [
        { id: 'opt-a', text: 'x = 2 or x = 3' },
        { id: 'opt-b', text: 'x = -2 or x = -3' },
        { id: 'opt-c', text: 'x = 1 or x = 6' },
      ],
      answerKey: {
        correctOptionIds: ['opt-a'],
        explanation: 'Factorization gives (x-2)(x-3) = 0.',
      },
    },
    {
      id: 'q-2',
      type: 'TRUE_FALSE',
      difficulty: 'EASY',
      language: 'BN',
      tags: ['geometry', 'circles'],
      questionText: 'বৃত্তের পরিধি ও ব্যাসের অনুপাত একটি ধ্রুবক (π)।',
      questionTextEn: 'The ratio of a circle’s circumference to its diameter is a constant (π).',
      defaultPoints: 1.0,
      options: [
        { id: 'opt-true', text: 'সত্য', textEn: 'True' },
        { id: 'opt-false', text: 'মিথ্যা', textEn: 'False' },
      ],
      answerKey: {
        correctOptionIds: ['opt-true'],
      },
    },
    {
      id: 'q-3',
      type: 'SHORT_ANSWER',
      difficulty: 'HARD',
      language: 'EN',
      tags: ['geometry', 'theorems'],
      questionText: 'State and explain the fundamental principle of the Pythagorean theorem.',
      defaultPoints: 5.0,
      options: [],
      answerKey: {
        correctOptionIds: [],
        explanation: 'In a right-angled triangle, a² + b² = c².',
      },
    },
  ]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newText, setNewText] = useState('');
  const [newType, setNewType] = useState<'MCQ' | 'MULTI_SELECT' | 'TRUE_FALSE' | 'SHORT_ANSWER'>(
    'MCQ',
  );
  const [newDifficulty, setNewDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [newLanguage, setNewLanguage] = useState<'BN' | 'EN'>('BN');
  const [newTags, setNewTags] = useState('algebra');

  const filteredQuestions = questions.filter((q) => {
    if (filterDifficulty !== 'All' && q.difficulty !== filterDifficulty) return false;
    if (filterType !== 'All' && q.type !== filterType) return false;
    if (filterLanguage !== 'All' && q.language !== filterLanguage) return false;
    if (searchTag && !q.tags.some((t) => t.toLowerCase().includes(searchTag.toLowerCase())))
      return false;
    return true;
  });

  const handleCreateQuestion = () => {
    if (!newText.trim()) return;

    const newQ: QuestionItem = {
      id: `q-${Date.now()}`,
      type: newType,
      difficulty: newDifficulty,
      language: newLanguage,
      tags: newTags.split(',').map((t) => t.trim()),
      questionText: newText.trim(),
      defaultPoints: 1.0,
      options:
        newType === 'TRUE_FALSE'
          ? [
              { id: 'opt-true', text: 'True' },
              { id: 'opt-false', text: 'False' },
            ]
          : [
              { id: 'opt-1', text: 'Option A' },
              { id: 'opt-2', text: 'Option B' },
            ],
      answerKey: {
        correctOptionIds: ['opt-1'],
        explanation: 'Teacher verified solution.',
      },
    };

    setQuestions([newQ, ...questions]);
    setShowCreateModal(false);
    setNewText('');
  };

  return (
    <Can
      permission="question.manage"
      fallback={
        <div className="p-6 text-rose-600">
          {bi(
            'Unauthorized access. Question management permission is required to manage the question bank.',
            'অননুমোদিত অ্যাক্সেস। প্রশ্ন ব্যাংক ম্যানেজ করতে প্রশ্ন ম্যানেজমেন্ট পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6 p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {bi(
                'Question Bank & Assessment Item Manager',
                'প্রশ্ন ব্যাংক ও অ্যাসেসমেন্ট আইটেম ম্যানেজার',
              )}
            </h1>
            <p className="text-sm text-slate-500">
              {bi(
                'Subject-wise question bank, filtering, multilingual support, and answer key management',
                'বিষয়ভিত্তিক প্রশ্ন ব্যাংক, ফিল্টারিং, বহুভাষিক সাপোর্ট এবং উত্তরপত্র ব্যবস্থাপনা',
              )}
            </p>
          </div>
          <Button variant="primary" onClick={() => setShowCreateModal(true)}>
            {bi('+ Create New Question', '+ নতুন প্রশ্ন তৈরি করুন')}
          </Button>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap gap-4 items-center">
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">
              {bi('Difficulty:', 'কঠিনতা:')}
            </label>
            <Select value={filterDifficulty} onChange={(e) => setFilterDifficulty(e.target.value)}>
              <option value="All">{bi('All Levels', 'সকল স্তর')}</option>
              <option value="EASY">{bi('Easy', 'সহজ (Easy)')}</option>
              <option value="MEDIUM">{bi('Medium', 'মাঝারি (Medium)')}</option>
              <option value="HARD">{bi('Hard', 'কঠিন (Hard)')}</option>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">
              {bi('Question Type:', 'প্রশ্নের ধরন:')}
            </label>
            <Select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="All">{bi('All Types', 'সকল ধরন')}</option>
              <option value="MCQ">{bi('Multiple Choice (MCQ)', 'বহুনির্বাচনী (MCQ)')}</option>
              <option value="MULTI_SELECT">{bi('Multi-Select', 'মাল্টি-সিলেক্ট')}</option>
              <option value="TRUE_FALSE">{bi('True / False', 'সত্য / মিথ্যা')}</option>
              <option value="SHORT_ANSWER">{bi('Short Answer', 'সংক্ষিপ্ত উত্তর')}</option>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">
              {bi('Language:', 'ভাষা:')}
            </label>
            <Select value={filterLanguage} onChange={(e) => setFilterLanguage(e.target.value)}>
              <option value="All">{bi('Both Languages', 'উভয় ভাষা')}</option>
              <option value="BN">{bi('Bangla', 'বাংলা (Bangla)')}</option>
              <option value="EN">{bi('English', 'ইংরেজি (English)')}</option>
            </Select>
          </div>

          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <Input
              placeholder={bi(
                'Search by tag (e.g., algebra, geometry)...',
                'ট্যাগ দিয়ে খুঁজুন (যেমন: algebra, geometry)...',
              )}
              value={searchTag}
              onChange={(e) => setSearchTag(e.target.value)}
            />
          </div>
        </div>

        {/* Question List */}
        <div className="space-y-4">
          {filteredQuestions.map((q) => (
            <div
              key={q.id}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                    {q.type}
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded ${
                      q.difficulty === 'EASY'
                        ? 'bg-emerald-50 text-emerald-700'
                        : q.difficulty === 'MEDIUM'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {q.difficulty}
                  </span>
                  <span className="text-xs font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                    {q.language === 'BN' ? bi('Bangla', 'বাংলা') : 'English'}
                  </span>
                </div>
                <div className="flex gap-1">
                  {q.tags.map((t) => (
                    <span
                      key={t}
                      className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-mono"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-slate-900 font-medium">
                <SafeHtml
                  html={locale === 'bn' ? q.questionText : (q.questionTextEn ?? q.questionText)}
                />
              </div>

              {q.options.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  {q.options.map((opt) => {
                    const isCorrect = q.answerKey.correctOptionIds.includes(opt.id);
                    return (
                      <div
                        key={opt.id}
                        className={`p-2.5 rounded-lg border text-sm flex items-center justify-between ${
                          isCorrect
                            ? 'border-emerald-300 bg-emerald-50/60 font-semibold text-emerald-900'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        <LiveApiSyncBadge
                          endpoint="/api/v1/online-exams/questions"
                          label="Question Bank API"
                        />
                        <span>{locale === 'bn' ? opt.text : (opt.textEn ?? opt.text)}</span>
                        {isCorrect && (
                          <span className="text-xs bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                            {bi('Correct Answer (Answer Key)', 'সঠিক উত্তর (Answer Key)')}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {q.answerKey.explanation && (
                <div className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <span className="font-semibold text-slate-700">
                    {bi('Explanation / Rubric: ', 'ব্যাখ্যা / রুব্রিক: ')}
                  </span>
                  {q.answerKey.explanation}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Create Question Modal */}
        {showCreateModal && (
          <Modal
            isOpen={showCreateModal}
            title={bi('Create New Question', 'নতুন প্রশ্ন তৈরি করুন')}
            onClose={() => setShowCreateModal(false)}
          >
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">
                  {bi('Question Stem', 'প্রশ্নের মূল বিবরণ')}
                </label>
                <Input
                  placeholder={bi(
                    'e.g., What is the perimeter of a rectangle with length 10 and width 5?',
                    'যেমন: What is the perimeter of a rectangle with length 10 and width 5?',
                  )}
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    {bi('Type', 'ধরন')}
                  </label>
                  <Select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as typeof newType)}
                  >
                    <option value="MCQ">MCQ</option>
                    <option value="MULTI_SELECT">Multi-Select</option>
                    <option value="TRUE_FALSE">True/False</option>
                    <option value="SHORT_ANSWER">Short Answer</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    {bi('Difficulty', 'কঠিনতা')}
                  </label>
                  <Select
                    value={newDifficulty}
                    onChange={(e) => setNewDifficulty(e.target.value as typeof newDifficulty)}
                  >
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    {bi('Language', 'ভাষা')}
                  </label>
                  <Select
                    value={newLanguage}
                    onChange={(e) => setNewLanguage(e.target.value as typeof newLanguage)}
                  >
                    <option value="BN">{bi('Bangla', 'বাংলা')}</option>
                    <option value="EN">English</option>
                  </Select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  {bi('Tags (comma-separated)', 'ট্যাগসমূহ (কমা দিয়ে লিখুন)')}
                </label>
                <Input
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="geometry, rectangle, perimeter"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button variant="primary" onClick={handleCreateQuestion} disabled={!newText.trim()}>
                  {bi('Save', 'সংরক্ষণ করুন')}
                </Button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </Can>
  );
}

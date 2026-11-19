'use client';

import React, { useState } from 'react';
import { Can } from '../../../../../components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '../../../../../components/ui';

interface HomeworkAssignment {
  id: string;
  title: string;
  className: string;
  sectionName: string;
  subject: string;
  dueDate: string;
  totalMarks: number;
  instructions: string;
  submissionsCount: number;
  totalStudents: number;
}

interface StudentSubmission {
  id: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  submittedAt: string;
  fileAttachmentName?: string | undefined;
  submissionText: string;
  marksObtained?: number | undefined;
  teacherFeedback?: string | undefined;
  status: 'SUBMITTED' | 'GRADED' | 'LATE' | 'PENDING';
}

export default function HomeworkManagementPage() {
  const [activeTab, setActiveTab] = useState<'LIST' | 'CREATE' | 'SUBMISSIONS'>('LIST');

  const [assignments, setAssignments] = useState<HomeworkAssignment[]>([
    {
      id: 'hw-01',
      title: 'গতির সমীকরণ ও বাস্তব সমস্যা সমাধান',
      className: 'Class 9',
      sectionName: 'Section A (বিজ্ঞান)',
      subject: 'পদার্থবিজ্ঞান',
      dueDate: '২০২৬-১১-২২T২৩:৫৯',
      totalMarks: 20,
      instructions:
        'পাঠ্যবইয়ের অধ্যায় ২ এর অনুশীলনীর সৃজনশীল ১ ও ২ এর সমাধান লিখে পিডিএফ আপলোড করতে হবে।',
      submissionsCount: 38,
      totalStudents: 42,
    },
    {
      id: 'hw-02',
      title: 'জারণ-বিজারণ বিক্রিয়ার সমতাকরণ',
      className: 'Class 9',
      sectionName: 'Section A (বিজ্ঞান)',
      subject: 'রসায়ন',
      dueDate: '২০২৬-১১-২৪T২৩:৫৯',
      totalMarks: 15,
      instructions: 'প্রদত্ত ১০টি সমীকরণের জারণ সংখ্যা নির্ণয় এবং অর্ধবিক্রিয়া পদ্ধতির মাধ্যমে সমতাকরণ।',
      submissionsCount: 22,
      totalStudents: 42,
    },
  ]);

  const [selectedHw, setSelectedHw] = useState<HomeworkAssignment | null>(assignments[0] || null);

  const [submissions, setSubmissions] = useState<StudentSubmission[]>([
    {
      id: 'sub-01',
      studentId: 'st-101',
      studentName: 'তানভীর আহমেদ',
      rollNo: '০১',
      submittedAt: '২০২৬-১১-২১ ২০:১৫',
      fileAttachmentName: 'tanvir_physics_hw1.pdf',
      submissionText: 'স্যার, আমি উভয় সৃজনশীল প্রশ্নের সমাধান সম্পন্ন করে পিডিএফ আকারে আপলোড করেছি।',
      marksObtained: 19,
      teacherFeedback: 'চমৎকার ও স্পষ্ট উপস্থাপনা। সমীকরণ ৩ এ আরও স্পষ্ট ব্যাখ্যা দিলে ভালো হতো।',
      status: 'GRADED',
    },
    {
      id: 'sub-02',
      studentId: 'st-102',
      studentName: 'মারিয়াম খাতুন',
      rollNo: '০২',
      submittedAt: '২০২৬-১১-২২ ১০:০৫',
      fileAttachmentName: 'mariam_hw_motion.pdf',
      submissionText: 'সমাধান সম্পন্ন হয়েছে। গ্রাফ পেপার হাতে এঁকে স্ক্যান করা হয়েছে।',
      marksObtained: undefined,
      teacherFeedback: '',
      status: 'SUBMITTED',
    },
    {
      id: 'sub-03',
      studentId: 'st-103',
      studentName: 'রাকিবুল হাসান',
      rollNo: '০৩',
      submittedAt: '২০২৬-১১-২২ ২৩:১০',
      fileAttachmentName: 'rakib_hw_physics.pdf',
      submissionText: 'বিলম্বের জন্য দুঃখিত স্যার, ইন্টারনেট সমস্যার কারণে দেরিতে জমা দিয়েছি।',
      marksObtained: undefined,
      teacherFeedback: '',
      status: 'LATE',
    },
  ]);

  // Form states for creating homework
  const [newTitle, setNewTitle] = useState('');
  const [newClass, setNewClass] = useState('Class 9');
  const [newSection, setNewSection] = useState('Section A (বিজ্ঞান)');
  const [newSubject, setNewSubject] = useState('পদার্থবিজ্ঞান');
  const [newDueDate, setNewDueDate] = useState('2026-11-26T23:59');
  const [newMarks, setNewMarks] = useState(20);
  const [newInstructions, setNewInstructions] = useState('');

  // Grading Modal State
  const [gradingSubmission, setGradingSubmission] = useState<StudentSubmission | null>(null);
  const [inputMarks, setInputMarks] = useState<number | ''>('');
  const [inputFeedback, setInputFeedback] = useState('');

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newInstructions) return;

    const created: HomeworkAssignment = {
      id: `hw-${Date.now()}`,
      title: newTitle,
      className: newClass,
      sectionName: newSection,
      subject: newSubject,
      dueDate: newDueDate,
      totalMarks: Number(newMarks) || 10,
      instructions: newInstructions,
      submissionsCount: 0,
      totalStudents: 42,
    };

    setAssignments([created, ...assignments]);
    setActiveTab('LIST');
    setNewTitle('');
    setNewInstructions('');
  };

  const handleOpenGrading = (sub: StudentSubmission) => {
    setGradingSubmission(sub);
    setInputMarks(sub.marksObtained !== undefined ? sub.marksObtained : '');
    setInputFeedback(sub.teacherFeedback || '');
  };

  const handleSaveGrade = () => {
    if (!gradingSubmission) return;

    setSubmissions(
      submissions.map((s) => {
        if (s.id !== gradingSubmission.id) return s;
        return {
          ...s,
          marksObtained: inputMarks !== '' ? Number(inputMarks) : undefined,
          teacherFeedback: inputFeedback,
          status: 'GRADED',
        };
      }),
    );
    setGradingSubmission(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            হোমওয়ার্ক ও মূল্যায়ন পোর্টাল (Homework & Grading)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            শ্রেণিভিত্তিক বাড়ির কাজ পোস্ট, শিক্ষার্থীর জমা পর্যালোচনা ও নম্বর প্রদান
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Can permission="homework.manage">
            <Button
              type="button"
              onClick={() => setActiveTab(activeTab === 'CREATE' ? 'LIST' : 'CREATE')}
              variant={activeTab === 'CREATE' ? 'outline' : 'primary'}
            >
              {activeTab === 'CREATE' ? 'তালিকা দেখুন' : '+ নতুন হোমওয়ার্ক পোস্ট'}
            </Button>
          </Can>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('LIST')}
          className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'LIST'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          হোমওয়ার্ক সূচি ({assignments.length})
        </button>
        {selectedHw && (
          <button
            type="button"
            onClick={() => setActiveTab('SUBMISSIONS')}
            className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === 'SUBMISSIONS'
                ? 'border-brand-primary text-brand-primary'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            জমা ও গ্রেডিং: {selectedHw.title}
          </button>
        )}
      </div>

      {/* TAB 1: CREATE HOMEWORK */}
      {activeTab === 'CREATE' && (
        <Can permission="homework.manage">
          <form
            onSubmit={handleCreateAssignment}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4 max-w-2xl"
          >
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
              নতুন হোমওয়ার্ক বা অ্যাসাইনমেন্ট পোস্ট করুন
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label="শ্রেণি"
                value={newClass}
                onChange={(e) => setNewClass(e.target.value)}
                options={[
                  { value: 'Class 9', label: 'নবম শ্রেণি' },
                  { value: 'Class 10', label: 'দশম শ্রেণি' },
                  { value: 'Class 8', label: 'অষ্টম শ্রেণি' },
                ]}
              />
              <Select
                label="শাখা (Section)"
                value={newSection}
                onChange={(e) => setNewSection(e.target.value)}
                options={[
                  { value: 'Section A (বিজ্ঞান)', label: 'শাখা ক (বিজ্ঞান)' },
                  { value: 'Section B (মানবিক)', label: 'শাখা খ (মানবিক)' },
                  { value: 'Section C (ব্যবসায় শিক্ষা)', label: 'শাখা গ (ব্যবসায়)' },
                ]}
              />
              <Select
                label="বিষয়"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                options={[
                  { value: 'পদার্থবিজ্ঞান', label: 'পদার্থবিজ্ঞান' },
                  { value: 'রসায়ন', label: 'রসায়ন' },
                  { value: 'উচ্চতর গণিত', label: 'উচ্চতর গণিত' },
                  { value: 'ইংরেজি', label: 'ইংরেজি' },
                ]}
              />
            </div>

            <Input
              label="হোমওয়ার্ক শিরোনাম (Assignment Title)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="উদাঃ অধ্যায় ৩ এর অনুশীলনী ও সংক্ষিপ্ত প্রশ্নোত্তর"
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="জমা দেওয়ার শেষ সময় (Due Date & Time)"
                type="datetime-local"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                required
              />
              <Input
                label="পূর্ণমান (Total Marks)"
                type="number"
                min={1}
                max={100}
                value={newMarks}
                onChange={(e) => setNewMarks(Number(e.target.value))}
                required
              />
            </div>

            <Textarea
              label="বিস্তারিত নির্দেশনা ও করণীয় (Instructions)"
              value={newInstructions}
              onChange={(e) => setNewInstructions(e.target.value)}
              placeholder="শিক্ষার্থীদের জন্য বিস্তারিত নির্দেশনা লিখুন..."
              rows={4}
              required
            />

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setActiveTab('LIST')}>
                বাতিল
              </Button>
              <Button type="submit">প্রকাশ ও শিক্ষার্থীদের অবহিত করুন</Button>
            </div>
          </form>
        </Can>
      )}

      {/* TAB 2: ASSIGNMENT LIST */}
      {activeTab === 'LIST' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {assignments.map((hw) => (
            <div
              key={hw.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:border-brand-primary/40 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                  <span className="font-semibold text-brand-primary">
                    {hw.className} • {hw.sectionName}
                  </span>
                  <span className="bg-slate-100 px-2 py-0.5 rounded-full font-bold text-slate-700">
                    {hw.subject}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">{hw.title}</h3>
                <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                  {hw.instructions}
                </p>

                <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
                  <div>
                    পূর্ণমান: <strong className="text-slate-800">{hw.totalMarks}</strong>
                  </div>
                  <div>
                    শেষ সময়:{' '}
                    <strong className="text-rose-600">{hw.dueDate.replace('T', ' ')}</strong>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs">
                  <span className="font-bold text-emerald-600">{hw.submissionsCount}</span>
                  <span className="text-slate-400">/{hw.totalStudents} জন জমা দিয়েছে</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedHw(hw);
                    setActiveTab('SUBMISSIONS');
                  }}
                >
                  জমা ও গ্রেডিং দেখুন →
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: SUBMISSIONS & GRADING */}
      {activeTab === 'SUBMISSIONS' && selectedHw && (
        <div className="space-y-4">
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-500">
                {selectedHw.className} | {selectedHw.subject} | পূর্ণমান: {selectedHw.totalMarks}
              </div>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">{selectedHw.title}</h2>
            </div>
            <div className="text-xs text-slate-500">
              মোট জমা: <strong>{submissions.length}</strong> জন | মূল্যায়িত:{' '}
              <strong className="text-emerald-600">
                {submissions.filter((s) => s.status === 'GRADED').length}
              </strong>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3">রোল ও শিক্ষার্থীর নাম</th>
                    <th className="px-4 py-3">জমার সময়</th>
                    <th className="px-4 py-3">সংযুক্তি ফাইল</th>
                    <th className="px-4 py-3 text-center">স্থিতি (Status)</th>
                    <th className="px-4 py-3 text-center">প্রাপ্ত নম্বর</th>
                    <th className="px-5 py-3 text-right">পদক্ষেপ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{sub.studentName}</div>
                        <div className="text-[11px] text-slate-400">রোল: {sub.rollNo}</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{sub.submittedAt}</td>
                      <td className="px-4 py-3.5">
                        {sub.fileAttachmentName ? (
                          <span className="text-brand-primary underline font-medium cursor-pointer">
                            📎 {sub.fileAttachmentName}
                          </span>
                        ) : (
                          <span className="text-slate-400">শুধু টেক্সট</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            sub.status === 'GRADED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : sub.status === 'LATE'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {sub.status === 'GRADED'
                            ? 'মূল্যায়িত'
                            : sub.status === 'LATE'
                              ? 'দেরিতে জমা'
                              : 'জমা হয়েছে'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center font-bold text-slate-900">
                        {sub.marksObtained !== undefined ? (
                          <span>
                            {sub.marksObtained} / {selectedHw.totalMarks}
                          </span>
                        ) : (
                          <span className="text-slate-300 font-normal">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Can permission="homework.manage">
                          <Button
                            type="button"
                            size="sm"
                            variant={sub.status === 'GRADED' ? 'outline' : 'primary'}
                            onClick={() => handleOpenGrading(sub)}
                          >
                            {sub.status === 'GRADED' ? 'পুনঃমূল্যায়ন' : 'নম্বর দিন'}
                          </Button>
                        </Can>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Grading Modal */}
      {gradingSubmission && (
        <Modal
          isOpen={Boolean(gradingSubmission)}
          onClose={() => setGradingSubmission(null)}
          title={`গ্রেডিং ও ফিডব্যাক: ${gradingSubmission.studentName} (রোল ${gradingSubmission.rollNo})`}
        >
          <div className="space-y-4">
            <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1">
              <div className="text-slate-500 font-medium">শিক্ষার্থীর মন্তব্য:</div>
              <p className="text-slate-800 italic">"{gradingSubmission.submissionText}"</p>
              {gradingSubmission.fileAttachmentName && (
                <div className="mt-2 text-brand-primary font-semibold cursor-pointer">
                  📥 ফাইল ডাউনলোড: {gradingSubmission.fileAttachmentName}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label={`প্রাপ্ত নম্বর (পূর্ণমান: ${selectedHw?.totalMarks || 20})`}
                type="number"
                min={0}
                max={selectedHw?.totalMarks || 100}
                value={inputMarks}
                onChange={(e) => setInputMarks(e.target.value === '' ? '' : Number(e.target.value))}
                required
              />
            </div>

            <Textarea
              label="শিক্ষকের ফিডব্যাক ও মূল্যায়ন মন্তব্য"
              value={inputFeedback}
              onChange={(e) => setInputFeedback(e.target.value)}
              placeholder="শিক্ষার্থীর উত্তরের মান ও উন্নতি সংক্রান্ত দিকনির্দেশনা লিখুন..."
              rows={3}
            />

            <div className="flex justify-end gap-2 pt-3">
              <Button type="button" variant="outline" onClick={() => setGradingSubmission(null)}>
                বাতিল
              </Button>
              <Button type="button" onClick={handleSaveGrade}>
                নম্বর সংরক্ষণ ও প্রকাশ করুন
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

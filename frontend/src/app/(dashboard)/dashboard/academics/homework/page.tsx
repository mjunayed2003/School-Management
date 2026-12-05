'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '../../../../../components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '../../../../../components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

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
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'LIST' | 'CREATE' | 'SUBMISSIONS'>('LIST');

  const seedAssignments = useMemo<HomeworkAssignment[]>(
    () => [
      {
        id: 'hw-01',
        title: bi('Equations of Motion & Problem Solving', 'গতির সমীকরণ ও বাস্তব সমস্যা সমাধান'),
        className: bi('Class 9', 'Class 9'),
        sectionName: bi('Section A (Science)', 'Section A (বিজ্ঞান)'),
        subject: bi('Physics', 'পদার্থবিজ্ঞান'),
        dueDate: bi('2026-11-22T23:59', '২০২৬-১১-২২T২৩:৫৯'),
        totalMarks: 20,
        instructions: bi(
          'Solve creative questions 1 and 2 from Chapter 2 of the textbook and upload a PDF.',
          'পাঠ্যবইয়ের অধ্যায় ২ এর অনুশীলনীর সৃজনশীল ১ ও ২ এর সমাধান লিখে পিডিএফ আপলোড করতে হবে।',
        ),
        submissionsCount: 38,
        totalStudents: 42,
      },
      {
        id: 'hw-02',
        title: bi('Balancing Redox Reactions', 'জারণ-বিজারণ বিক্রিয়ার সমতাকরণ'),
        className: bi('Class 9', 'Class 9'),
        sectionName: bi('Section A (Science)', 'Section A (বিজ্ঞান)'),
        subject: bi('Chemistry', 'রসায়ন'),
        dueDate: bi('2026-11-24T23:59', '২০২৬-১১-২৪T২৩:৫৯'),
        totalMarks: 15,
        instructions: bi(
          'Determine oxidation numbers of the given 10 equations and balance them using the half-reaction method.',
          'প্রদত্ত ১০টি সমীকরণের জারণ সংখ্যা নির্ণয় এবং অর্ধবিক্রিয়া পদ্ধতির মাধ্যমে সমতাকরণ।',
        ),
        submissionsCount: 22,
        totalStudents: 42,
      },
    ],
    [bi],
  );

  const [createdAssignments, setCreatedAssignments] = useState<HomeworkAssignment[]>([]);
  const assignments = useMemo(
    () => [...createdAssignments, ...seedAssignments],
    [createdAssignments, seedAssignments],
  );

  const [selectedHwId, setSelectedHwId] = useState<string | null>('hw-01');
  const selectedHw = assignments.find((hw) => hw.id === selectedHwId) || null;

  const seedSubmissions = useMemo<StudentSubmission[]>(
    () => [
      {
        id: 'sub-01',
        studentId: 'st-101',
        studentName: bi('Tanvir Ahmed', 'তানভীর আহমেদ'),
        rollNo: bi('01', '০১'),
        submittedAt: bi('2026-11-21 20:15', '২০২৬-১১-২১ ২০:১৫'),
        fileAttachmentName: 'tanvir_physics_hw1.pdf',
        submissionText: bi(
          'Sir, I have completed the solutions for both creative questions and uploaded them as a PDF.',
          'স্যার, আমি উভয় সৃজনশীল প্রশ্নের সমাধান সম্পন্ন করে পিডিএফ আকারে আপলোড করেছি।',
        ),
        marksObtained: 19,
        teacherFeedback: bi(
          'Excellent and clear presentation. A clearer explanation on equation 3 would make it even better.',
          'চমৎকার ও স্পষ্ট উপস্থাপনা। সমীকরণ ৩ এ আরও স্পষ্ট ব্যাখ্যা দিলে ভালো হতো।',
        ),
        status: 'GRADED',
      },
      {
        id: 'sub-02',
        studentId: 'st-102',
        studentName: bi('Mariam Khatun', 'মারিয়াম খাতুন'),
        rollNo: bi('02', '০২'),
        submittedAt: bi('2026-11-22 10:05', '২০২৬-১১-২২ ১০:০৫'),
        fileAttachmentName: 'mariam_hw_motion.pdf',
        submissionText: bi(
          'Solutions completed. Graph paper was drawn by hand and scanned.',
          'সমাধান সম্পন্ন হয়েছে। গ্রাফ পেপার হাতে এঁকে স্ক্যান করা হয়েছে।',
        ),
        marksObtained: undefined,
        teacherFeedback: '',
        status: 'SUBMITTED',
      },
      {
        id: 'sub-03',
        studentId: 'st-103',
        studentName: bi('Rakibul Hasan', 'রাকিবুল হাসান'),
        rollNo: bi('03', '০৩'),
        submittedAt: bi('2026-11-22 23:10', '২০২৬-১১-২২ ২৩:১০'),
        fileAttachmentName: 'rakib_hw_physics.pdf',
        submissionText: bi(
          'Sorry for the delay sir, submitted late due to an internet issue.',
          'বিলম্বের জন্য দুঃখিত স্যার, ইন্টারনেট সমস্যার কারণে দেরিতে জমা দিয়েছি।',
        ),
        marksObtained: undefined,
        teacherFeedback: '',
        status: 'LATE',
      },
    ],
    [bi],
  );

  const [submissionGrades, setSubmissionGrades] = useState<
    Record<
      string,
      {
        marksObtained?: number | undefined;
        teacherFeedback?: string | undefined;
        status: 'SUBMITTED' | 'GRADED' | 'LATE' | 'PENDING';
      }
    >
  >({});

  const submissions = useMemo(
    () =>
      seedSubmissions.map((sub) =>
        submissionGrades[sub.id] ? { ...sub, ...submissionGrades[sub.id] } : sub,
      ),
    [seedSubmissions, submissionGrades],
  );

  // Form states for creating homework
  const [newTitle, setNewTitle] = useState('');
  const [newClass, setNewClass] = useState('Class 9');
  const [newSection, setNewSection] = useState('SCIENCE');
  const [newSubject, setNewSubject] = useState('PHYSICS');
  const [newDueDate, setNewDueDate] = useState('2026-11-26T23:59');
  const [newMarks, setNewMarks] = useState(20);
  const [newInstructions, setNewInstructions] = useState('');

  // Grading Modal State
  const [gradingSubmissionId, setGradingSubmissionId] = useState<string | null>(null);
  const gradingSubmission = submissions.find((s) => s.id === gradingSubmissionId) || null;
  const [inputMarks, setInputMarks] = useState<number | ''>('');
  const [inputFeedback, setInputFeedback] = useState('');

  const sectionLabels: Record<string, string> = {
    SCIENCE: bi('Section A (Science)', 'Section A (বিজ্ঞান)'),
    HUMANITIES: bi('Section B (Humanities)', 'Section B (মানবিক)'),
    BUSINESS: bi('Section C (Business Studies)', 'Section C (ব্যবসায় শিক্ষা)'),
  };

  const subjectLabels: Record<string, string> = {
    PHYSICS: bi('Physics', 'পদার্থবিজ্ঞান'),
    CHEMISTRY: bi('Chemistry', 'রসায়ন'),
    HIGHER_MATH: bi('Higher Math', 'উচ্চতর গণিত'),
    ENGLISH: bi('English', 'ইংরেজি'),
  };

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newInstructions) return;

    const created: HomeworkAssignment = {
      id: `hw-${Date.now()}`,
      title: newTitle,
      className: newClass,
      sectionName: sectionLabels[newSection] || newSection,
      subject: subjectLabels[newSubject] || newSubject,
      dueDate: newDueDate,
      totalMarks: Number(newMarks) || 10,
      instructions: newInstructions,
      submissionsCount: 0,
      totalStudents: 42,
    };

    setCreatedAssignments([created, ...createdAssignments]);
    setActiveTab('LIST');
    setNewTitle('');
    setNewInstructions('');
  };

  const handleOpenGrading = (sub: StudentSubmission) => {
    setGradingSubmissionId(sub.id);
    setInputMarks(sub.marksObtained !== undefined ? sub.marksObtained : '');
    setInputFeedback(sub.teacherFeedback || '');
  };

  const handleSaveGrade = () => {
    if (!gradingSubmission) return;

    setSubmissionGrades((prev) => ({
      ...prev,
      [gradingSubmission.id]: {
        marksObtained: inputMarks !== '' ? Number(inputMarks) : undefined,
        teacherFeedback: inputFeedback,
        status: 'GRADED',
      },
    }));
    setGradingSubmissionId(null);
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/lms/courses" label="Homework & Assignments API" />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {bi('Homework & Grading Portal', 'হোমওয়ার্ক ও মূল্যায়ন পোর্টাল (Homework & Grading)')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {bi(
              'Post class-wise homework, review student submissions, and assign marks',
              'শ্রেণিভিত্তিক বাড়ির কাজ পোস্ট, শিক্ষার্থীর জমা পর্যালোচনা ও নম্বর প্রদান',
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Can permission="homework.manage">
            <Button
              type="button"
              onClick={() => setActiveTab(activeTab === 'CREATE' ? 'LIST' : 'CREATE')}
              variant={activeTab === 'CREATE' ? 'outline' : 'primary'}
            >
              {activeTab === 'CREATE'
                ? bi('View List', 'তালিকা দেখুন')
                : bi('+ Post New Homework', '+ নতুন হোমওয়ার্ক পোস্ট')}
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
          {bi(`Homework List (${assignments.length})`, `হোমওয়ার্ক সূচি (${assignments.length})`)}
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
            {bi(`Submissions & Grading: ${selectedHw.title}`, `জমা ও গ্রেডিং: ${selectedHw.title}`)}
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
              {bi('Post New Homework or Assignment', 'নতুন হোমওয়ার্ক বা অ্যাসাইনমেন্ট পোস্ট করুন')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label={bi('Class', 'শ্রেণি')}
                value={newClass}
                onChange={(e) => setNewClass(e.target.value)}
                options={[
                  { value: 'Class 9', label: bi('Class 9', 'নবম শ্রেণি') },
                  { value: 'Class 10', label: bi('Class 10', 'দশম শ্রেণি') },
                  { value: 'Class 8', label: bi('Class 8', 'অষ্টম শ্রেণি') },
                ]}
              />
              <Select
                label={bi('Section', 'শাখা (Section)')}
                value={newSection}
                onChange={(e) => setNewSection(e.target.value)}
                options={[
                  { value: 'SCIENCE', label: bi('Section A (Science)', 'শাখা ক (বিজ্ঞান)') },
                  { value: 'HUMANITIES', label: bi('Section B (Humanities)', 'শাখা খ (মানবিক)') },
                  { value: 'BUSINESS', label: bi('Section C (Business)', 'শাখা গ (ব্যবসায়)') },
                ]}
              />
              <Select
                label={bi('Subject', 'বিষয়')}
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                options={[
                  { value: 'PHYSICS', label: bi('Physics', 'পদার্থবিজ্ঞান') },
                  { value: 'CHEMISTRY', label: bi('Chemistry', 'রসায়ন') },
                  { value: 'HIGHER_MATH', label: bi('Higher Math', 'উচ্চতর গণিত') },
                  { value: 'ENGLISH', label: bi('English', 'ইংরেজি') },
                ]}
              />
            </div>

            <Input
              label={bi('Assignment Title', 'হোমওয়ার্ক শিরোনাম (Assignment Title)')}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={bi(
                'e.g., Chapter 3 Exercises & Short Q&A',
                'উদাঃ অধ্যায় ৩ এর অনুশীলনী ও সংক্ষিপ্ত প্রশ্নোত্তর',
              )}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={bi('Due Date & Time', 'জমা দেওয়ার শেষ সময় (Due Date & Time)')}
                type="datetime-local"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                required
              />
              <Input
                label={bi('Total Marks', 'পূর্ণমান (Total Marks)')}
                type="number"
                min={1}
                max={100}
                value={newMarks}
                onChange={(e) => setNewMarks(Number(e.target.value))}
                required
              />
            </div>

            <Textarea
              label={bi('Instructions', 'বিস্তারিত নির্দেশনা ও করণীয় (Instructions)')}
              value={newInstructions}
              onChange={(e) => setNewInstructions(e.target.value)}
              placeholder={bi(
                'Write detailed instructions for students...',
                'শিক্ষার্থীদের জন্য বিস্তারিত নির্দেশনা লিখুন...',
              )}
              rows={4}
              required
            />

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setActiveTab('LIST')}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit">
                {bi('Publish & Notify Students', 'প্রকাশ ও শিক্ষার্থীদের অবহিত করুন')}
              </Button>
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
                    {bi('Total Marks:', 'পূর্ণমান:')}{' '}
                    <strong className="text-slate-800">{hw.totalMarks}</strong>
                  </div>
                  <div>
                    {bi('Due:', 'শেষ সময়:')}{' '}
                    <strong className="text-rose-600">{hw.dueDate.replace('T', ' ')}</strong>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs">
                  <span className="font-bold text-emerald-600">{hw.submissionsCount}</span>
                  <span className="text-slate-400">
                    /{hw.totalStudents} {bi('submitted', 'জন জমা দিয়েছে')}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedHwId(hw.id);
                    setActiveTab('SUBMISSIONS');
                  }}
                >
                  {bi('View Submissions & Grade →', 'জমা ও গ্রেডিং দেখুন →')}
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
                {selectedHw.className} | {selectedHw.subject} | {bi('Total Marks:', 'পূর্ণমান:')}{' '}
                {selectedHw.totalMarks}
              </div>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">{selectedHw.title}</h2>
            </div>
            <div className="text-xs text-slate-500">
              {bi('Total Submissions:', 'মোট জমা:')} <strong>{submissions.length}</strong>{' '}
              {bi('students', 'জন')} | {bi('Graded:', 'মূল্যায়িত:')}{' '}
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
                    <th className="px-5 py-3">
                      {bi('Roll & Student Name', 'রোল ও শিক্ষার্থীর নাম')}
                    </th>
                    <th className="px-4 py-3">{bi('Submitted At', 'জমার সময়')}</th>
                    <th className="px-4 py-3">{bi('Attachment', 'সংযুক্তি ফাইল')}</th>
                    <th className="px-4 py-3 text-center">{bi('Status', 'স্থিতি (Status)')}</th>
                    <th className="px-4 py-3 text-center">{bi('Marks Obtained', 'প্রাপ্ত নম্বর')}</th>
                    <th className="px-5 py-3 text-right">{bi('Action', 'পদক্ষেপ')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{sub.studentName}</div>
                        <div className="text-[11px] text-slate-400">
                          {bi('Roll:', 'রোল:')} {sub.rollNo}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{sub.submittedAt}</td>
                      <td className="px-4 py-3.5">
                        {sub.fileAttachmentName ? (
                          <span className="text-brand-primary underline font-medium cursor-pointer">
                            📎 {sub.fileAttachmentName}
                          </span>
                        ) : (
                          <span className="text-slate-400">{bi('Text only', 'শুধু টেক্সট')}</span>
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
                            ? bi('Graded', 'মূল্যায়িত')
                            : sub.status === 'LATE'
                              ? bi('Late', 'দেরিতে জমা')
                              : bi('Submitted', 'জমা হয়েছে')}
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
                            {sub.status === 'GRADED'
                              ? bi('Re-grade', 'পুনঃমূল্যায়ন')
                              : bi('Grade', 'নম্বর দিন')}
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
          onClose={() => setGradingSubmissionId(null)}
          title={bi(
            `Grading & Feedback: ${gradingSubmission.studentName} (Roll ${gradingSubmission.rollNo})`,
            `গ্রেডিং ও ফিডব্যাক: ${gradingSubmission.studentName} (রোল ${gradingSubmission.rollNo})`,
          )}
        >
          <div className="space-y-4">
            <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1">
              <div className="text-slate-500 font-medium">
                {bi('Student Note:', 'শিক্ষার্থীর মন্তব্য:')}
              </div>
              <p className="text-slate-800 italic">"{gradingSubmission.submissionText}"</p>
              {gradingSubmission.fileAttachmentName && (
                <div className="mt-2 text-brand-primary font-semibold cursor-pointer">
                  📥 {bi('Download File:', 'ফাইল ডাউনলোড:')} {gradingSubmission.fileAttachmentName}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label={bi(
                  `Marks Obtained (Out of: ${selectedHw?.totalMarks || 20})`,
                  `প্রাপ্ত নম্বর (পূর্ণমান: ${selectedHw?.totalMarks || 20})`,
                )}
                type="number"
                min={0}
                max={selectedHw?.totalMarks || 100}
                value={inputMarks}
                onChange={(e) => setInputMarks(e.target.value === '' ? '' : Number(e.target.value))}
                required
              />
            </div>

            <Textarea
              label={bi('Teacher Feedback & Comments', 'শিক্ষকের ফিডব্যাক ও মূল্যায়ন মন্তব্য')}
              value={inputFeedback}
              onChange={(e) => setInputFeedback(e.target.value)}
              placeholder={bi(
                'Write feedback on answer quality and areas for improvement...',
                'শিক্ষার্থীর উত্তরের মান ও উন্নতি সংক্রান্ত দিকনির্দেশনা লিখুন...',
              )}
              rows={3}
            />

            <div className="flex justify-end gap-2 pt-3">
              <Button type="button" variant="outline" onClick={() => setGradingSubmissionId(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="button" onClick={handleSaveGrade}>
                {bi('Save & Publish Grade', 'নম্বর সংরক্ষণ ও প্রকাশ করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

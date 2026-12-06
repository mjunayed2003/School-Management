'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface HomeworkAssignmentItem {
  id: string;
  courseId: string;
  title: string;
  description: string;
  instructions?: string | null;
  totalPoints: number;
  dueDate: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  gradesReleased: boolean;
  submissionsCount: number;
  courseTitle: string;
  className: string;
  sectionName: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  teacherDesignation?: string;
}

interface SubmissionRecord {
  id: string;
  studentId: string;
  submissionText?: string | null;
  submittedAt?: string | null;
  status: string;
  gradePoints?: number | null;
  feedback?: string | null;
  student?: { nameBn?: string; nameEn?: string; studentCode?: string };
}

interface CourseOption {
  id: string;
  title: string;
}

interface TeacherOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  fullName?: string;
  designation?: string;
}

function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export default function HomeworkManagementPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'LIST' | 'SUBMISSIONS'>('LIST');

  const [assignments, setAssignments] = useState<HomeworkAssignmentItem[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [filterTeacherId, setFilterTeacherId] = useState('');
  const [filterCourseId, setFilterCourseId] = useState('');

  const [selectedHw, setSelectedHw] = useState<HomeworkAssignmentItem | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Homework Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newCourseId, setNewCourseId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newInstructions, setNewInstructions] = useState('');
  const [newTotalPoints, setNewTotalPoints] = useState('20');
  const [newDueDate, setNewDueDate] = useState(() => {
    const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });

  // Grade Submission Modal
  const [gradingSubmission, setGradingSubmission] = useState<SubmissionRecord | null>(null);
  const [gradePoints, setGradePoints] = useState('');
  const [gradeFeedback, setGradeFeedback] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (filterTeacherId) params.set('teacherId', filterTeacherId);
      if (filterCourseId) params.set('courseId', filterCourseId);

      const [hwRes, courseRes, teacherRes] = await Promise.all([
        apiClient.get<unknown>(`/api/v1/lms/assignments?${params.toString()}`),
        apiClient.get<unknown>('/api/v1/lms/courses').catch(() => []),
        apiClient.get<unknown>('/api/v1/teachers?limit=100').catch(() => []),
      ]);

      setAssignments(unwrapArray<HomeworkAssignmentItem>(hwRes));
      const courseList = unwrapArray<CourseOption>(courseRes);
      setCourses(courseList);
      setTeachers(unwrapArray<TeacherOption>(teacherRes));

      if (courseList.length > 0 && !newCourseId) {
        setNewCourseId(courseList[0]!.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load homework assignments');
    } finally {
      setLoading(false);
    }
  }, [filterTeacherId, filterCourseId, newCourseId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOpenSubmissions = async (hw: HomeworkAssignmentItem) => {
    setSelectedHw(hw);
    setActiveTab('SUBMISSIONS');
    setError(null);
    try {
      const detail = await apiClient.get<{ submissions?: SubmissionRecord[] }>(
        `/api/v1/lms/assignments/${encodeURIComponent(hw.id)}`,
      );
      setSubmissions(Array.isArray(detail?.submissions) ? detail.submissions : []);
    } catch (err) {
      setSubmissions([]);
      setError(err instanceof Error ? err.message : 'Failed to load student submissions');
    }
  };

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseId || !newTitle.trim() || !newDescription.trim()) {
      setError(
        bi(
          'Please select a course and enter title & description.',
          'কোর্স, শিরোনাম ও বিবরণ পূরণ করুন।',
        ),
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await apiClient.post<{ id?: string }>(
        `/api/v1/lms/courses/${encodeURIComponent(newCourseId)}/assignments`,
        {
          title: newTitle.trim(),
          description: newDescription.trim(),
          ...(newInstructions.trim() ? { instructions: newInstructions.trim() } : {}),
          totalPoints: Math.max(1, Number(newTotalPoints) || 20),
          dueDate: new Date(newDueDate).toISOString(),
          allowLateSubmissions: true,
        },
      );

      if (created?.id) {
        await apiClient
          .post(`/api/v1/lms/assignments/${encodeURIComponent(created.id)}/publish`, {})
          .catch(() => {});
      }

      setCreateModalOpen(false);
      setNewTitle('');
      setNewDescription('');
      setNewInstructions('');
      setFeedback(
        bi('Homework posted and published successfully!', 'হোমওয়ার্ক সফলভাবে পোস্ট ও প্রকাশিত হয়েছে!'),
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post homework');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSubmission || !selectedHw) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(
        `/api/v1/lms/submissions/${encodeURIComponent(gradingSubmission.id)}/grade`,
        {
          gradePoints: Math.max(0, Number(gradePoints) || 0),
          ...(gradeFeedback.trim() ? { feedback: gradeFeedback.trim() } : {}),
        },
      );
      setGradingSubmission(null);
      setFeedback(
        bi('Student submission graded successfully!', 'শিক্ষার্থীর খাতা মূল্যায়ন সংরক্ষিত হয়েছে!'),
      );
      await handleOpenSubmissions(selectedHw);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to grade submission');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/lms/assignments" label="Homework & Assignments API" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {bi('Homework & Grading Portal', 'হোমওয়ার্ক ও মূল্যায়ন পোর্টাল')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Monitor which teacher assigned what homework across classes, review submissions, and assign grades.',
              'কোন শিক্ষক কোন শ্রেণিতে কী হোমওয়ার্ক দিয়েছেন তা পর্যবেক্ষণ, জমাকৃত কাজ যাচাই ও নম্বর প্রদান করুন।',
            )}
          </p>
        </div>
        <Can permission="academic.manage">
          <Button variant="primary" onClick={() => setCreateModalOpen(true)}>
            {bi('+ Post New Homework', '+ নতুন হোমওয়ার্ক পোস্ট করুন')}
          </Button>
        </Can>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          ⚠️ {error}
        </div>
      )}
      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {feedback}
        </div>
      )}

      {/* Tabs + Principal Teacher Filter */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'LIST' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('LIST')}
          >
            {bi(`Homework List (${assignments.length})`, `হোমওয়ার্ক তালিকা (${assignments.length})`)}
          </Button>
          {selectedHw && (
            <Button
              variant={activeTab === 'SUBMISSIONS' ? 'primary' : 'outline'}
              onClick={() => setActiveTab('SUBMISSIONS')}
            >
              {bi(`Submissions: ${selectedHw.title}`, `জমাকৃত কাজ: ${selectedHw.title}`)}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto lg:min-w-[420px]">
          <Select
            label={bi('Filter by Teacher (Principal View)', 'শিক্ষক অনুযায়ী ফিল্টার (অধ্যক্ষ ভিউ)')}
            value={filterTeacherId}
            onChange={(e) => setFilterTeacherId(e.target.value)}
            options={[
              { label: bi('All Teachers', 'সকল শিক্ষক'), value: '' },
              ...teachers.map((t) => ({
                value: t.id,
                label: `${t.nameBn || t.nameEn || t.fullName || 'Teacher'}${t.designation ? ` (${t.designation})` : ''}`,
              })),
            ]}
          />
          <Select
            label={bi('Filter by Course / Subject', 'কোর্স / বিষয় অনুযায়ী ফিল্টার')}
            value={filterCourseId}
            onChange={(e) => setFilterCourseId(e.target.value)}
            options={[
              { label: bi('All Courses', 'সকল কোর্স'), value: '' },
              ...courses.map((c) => ({ value: c.id, label: c.title })),
            ]}
          />
        </div>
      </div>

      {activeTab === 'LIST' ? (
        loading ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {bi('Loading homework assignments...', 'হোমওয়ার্ক লোড হচ্ছে...')}
          </div>
        ) : assignments.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {bi(
              'No homework assignments found for the selected filter. Click "+ Post New Homework" to create one.',
              'নির্বাচিত ফিল্টারে কোনো হোমওয়ার্ক পাওয়া যায়নি। নতুন হোমওয়ার্ক যোগ করতে "+ নতুন হোমওয়ার্ক পোস্ট করুন" ক্লিক করুন।',
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {assignments.map((hw) => (
              <div
                key={hw.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-emerald-700">
                      {hw.className}
                      {hw.sectionName ? ` • ${hw.sectionName}` : ''}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {hw.subjectName || hw.courseTitle}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{hw.title}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2">{hw.description}</p>

                  {/* Teacher Attribution Badge */}
                  <div className="flex items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
                      👨‍🏫 {bi('Assigned by:', 'শিক্ষক:')} {hw.teacherName}
                      {hw.teacherDesignation ? ` (${hw.teacherDesignation})` : ''}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                        hw.status === 'PUBLISHED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {hw.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-600 pt-1">
                    <span>
                      {bi('Total Marks:', 'পূর্ণমান:')} <strong>{hw.totalPoints}</strong>
                    </span>
                    <span className="text-rose-600 font-medium">
                      {bi('Due:', 'শেষ সময়:')} {new Date(hw.dueDate).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-600 font-medium">
                    <strong className="text-emerald-700">{hw.submissionsCount}</strong>{' '}
                    {bi('submitted', 'জমা দিয়েছে')}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleOpenSubmissions(hw)}
                  >
                    {bi('View Submissions & Grade →', 'জমাকৃত কাজ দেখুন ও গ্রেড দিন →')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex justify-between items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{selectedHw?.title}</h2>
              <p className="text-xs text-slate-500">
                {bi('Teacher:', 'শিক্ষক:')} {selectedHw?.teacherName} ·{' '}
                {bi('Total Marks:', 'পূর্ণমান:')} {selectedHw?.totalPoints}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setActiveTab('LIST')}>
              {bi('← Back to List', '← তালিকায় ফিরুন')}
            </Button>
          </div>

          {submissions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {bi(
                'No student submissions yet for this homework.',
                'এই হোমওয়ার্কের জন্য এখনো কোনো শিক্ষার্থী জমা দেয়নি।',
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                  <tr>
                    <th className="py-3 px-4">{bi('Student', 'শিক্ষার্থী')}</th>
                    <th className="py-3 px-4">{bi('Submitted At', 'জমার সময়')}</th>
                    <th className="py-3 px-4">{bi('Submission', 'উত্তর / বিবরণ')}</th>
                    <th className="py-3 px-4">{bi('Marks', 'প্রাপ্ত নম্বর')}</th>
                    <th className="py-3 px-4">{bi('Status', 'অবস্থা')}</th>
                    <th className="py-3 px-4 text-right">{bi('Action', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {submissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {sub.student?.nameBn || sub.student?.nameEn || sub.studentId.slice(0, 8)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {sub.submittedAt ? new Date(sub.submittedAt).toLocaleString() : '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 max-w-md">
                        {sub.submissionText || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">
                        {sub.gradePoints != null
                          ? `${sub.gradePoints}/${selectedHw?.totalPoints}`
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">{sub.status}</td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setGradingSubmission(sub);
                            setGradePoints(sub.gradePoints != null ? String(sub.gradePoints) : '');
                            setGradeFeedback(sub.feedback ?? '');
                          }}
                        >
                          {bi('Grade', 'নম্বর দিন')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Post New Homework Modal */}
      {createModalOpen && (
        <Modal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          title={bi('Post New Homework Assignment', 'নতুন হোমওয়ার্ক পোস্ট করুন')}
        >
          <form onSubmit={(e) => void handleCreateHomework(e)} className="space-y-4">
            <Select
              label={bi('Select Course (Class & Subject) *', 'কোর্স নির্বাচন করুন (শ্রেণি ও বিষয়) *')}
              value={newCourseId}
              onChange={(e) => setNewCourseId(e.target.value)}
              required
              options={[
                { label: bi('-- Select Course --', '-- কোর্স নির্বাচন করুন --'), value: '' },
                ...courses.map((c) => ({ value: c.id, label: c.title })),
              ]}
            />
            <Input
              label={bi('Homework Title *', 'হোমওয়ার্কের শিরোনাম *')}
              placeholder={bi('e.g., Chapter 2 Problem Set', 'যেমন: অধ্যায় ২ সমস্যা সমাধান')}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
            <Textarea
              label={bi('Description *', 'বিবরণ *')}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              rows={3}
              required
            />
            <Textarea
              label={bi('Instructions (Optional)', 'নির্দেশনা (ঐচ্ছিক)')}
              value={newInstructions}
              onChange={(e) => setNewInstructions(e.target.value)}
              rows={2}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={bi('Total Marks *', 'পূর্ণমান *')}
                type="number"
                min={1}
                value={newTotalPoints}
                onChange={(e) => setNewTotalPoints(e.target.value)}
                required
              />
              <Input
                label={bi('Due Date & Time *', 'জমার শেষ তারিখ ও সময় *')}
                type="datetime-local"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setCreateModalOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Posting...', 'পোস্ট হচ্ছে...')
                  : bi('Post & Publish Homework', 'হোমওয়ার্ক পোস্ট করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Grade Submission Modal */}
      {gradingSubmission && (
        <Modal
          isOpen={!!gradingSubmission}
          onClose={() => setGradingSubmission(null)}
          title={bi('Grade Student Submission', 'শিক্ষার্থীর খাতা মূল্যায়ন')}
        >
          <form onSubmit={(e) => void handleSaveGrade(e)} className="space-y-4">
            <Input
              label={bi(
                `Marks Obtained (Max: ${selectedHw?.totalPoints ?? 100}) *`,
                `প্রাপ্ত নম্বর (সর্বোচ্চ: ${selectedHw?.totalPoints ?? 100}) *`,
              )}
              type="number"
              min={0}
              max={selectedHw?.totalPoints ?? 100}
              value={gradePoints}
              onChange={(e) => setGradePoints(e.target.value)}
              required
            />
            <Textarea
              label={bi('Teacher Feedback (Optional)', 'শিক্ষকের মন্তব্য (ঐচ্ছিক)')}
              value={gradeFeedback}
              onChange={(e) => setGradeFeedback(e.target.value)}
              rows={3}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setGradingSubmission(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Save Grade', 'নম্বর সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

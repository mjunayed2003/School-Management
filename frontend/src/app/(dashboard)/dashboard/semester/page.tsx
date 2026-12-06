'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { apiClient } from '@/lib/api-client';
import { Button, Input, Select } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface DepartmentRecord {
  id: string;
  code: string;
  name: string;
  nameBn?: string | null;
}

interface ProgramRecord {
  id: string;
  code: string;
  name: string;
  nameBn?: string | null;
  degreeType: string;
  totalCredits: number;
  departmentId?: string;
}

interface OfferingRecord {
  id: string;
  courseId: string;
  termName?: string;
  semesterNumber?: number;
  maxSeats?: number;
  status?: string;
  course?: {
    code: string;
    title: string;
    credits: number;
    courseType?: string;
  };
}

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

export default function SemesterManagementPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<
    'programs' | 'departments' | 'offerings' | 'transcripts'
  >('programs');

  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [offerings, setOfferings] = useState<OfferingRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Create Department form
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');

  // Create Program form
  const [progDeptId, setProgDeptId] = useState('');
  const [progCode, setProgCode] = useState('');
  const [progName, setProgName] = useState('');
  const [progDegree, setProgDegree] = useState('HONOURS');
  const [progCredits, setProgCredits] = useState('120');

  // Issue Transcript form
  const [transcriptStudentId, setTranscriptStudentId] = useState('');
  const [transcriptProgramId, setTranscriptProgramId] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [deptRes, progRes, offRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/semester-system/departments'),
        apiClient.get<unknown>('/api/v1/semester-system/programs'),
        apiClient.get<unknown>('/api/v1/semester-system/offerings'),
      ]);

      if (deptRes.status === 'fulfilled') {
        const list = extractList<DepartmentRecord>(deptRes.value);
        setDepartments(list);
        if (list[0] && !progDeptId) setProgDeptId(list[0].id);
      } else {
        setDepartments([]);
      }

      if (progRes.status === 'fulfilled') {
        const list = extractList<ProgramRecord>(progRes.value);
        setPrograms(list);
        if (list[0] && !transcriptProgramId) setTranscriptProgramId(list[0].id);
      } else {
        setPrograms([]);
      }

      if (offRes.status === 'fulfilled') {
        setOfferings(extractList<OfferingRecord>(offRes.value));
      } else {
        setOfferings([]);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to load semester data.', 'সেমিস্টার ডাটা লোড করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [bi, progDeptId, transcriptProgramId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptCode.trim() || !deptName.trim()) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/semester-system/departments', {
        code: deptCode.trim().toUpperCase(),
        name: deptName.trim(),
      });
      setDeptCode('');
      setDeptName('');
      setSuccessMessage(bi('Department created successfully.', 'বিভাগ সফলভাবে তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to create department');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!progDeptId || !progCode.trim() || !progName.trim()) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/semester-system/programs', {
        departmentId: progDeptId,
        code: progCode.trim().toUpperCase(),
        name: progName.trim(),
        degreeType: progDegree,
        totalCredits: Number.parseInt(progCredits, 10) || 120,
      });
      setProgCode('');
      setProgName('');
      setSuccessMessage(
        bi('Academic program created successfully.', 'প্রোগ্রাম সফলভাবে তৈরি হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to create program');
    } finally {
      setIsSaving(false);
    }
  };

  const handleIssueTranscript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transcriptStudentId.trim() || !transcriptProgramId) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/semester-system/transcripts/issue', {
        studentId: transcriptStudentId.trim(),
        programId: transcriptProgramId,
      });
      setTranscriptStudentId('');
      setSuccessMessage(
        bi('Official signed transcript issued successfully.', 'অফিশিয়াল ট্রান্সক্রিপ্ট ইস্যু হয়েছে।'),
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to issue transcript');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Can
      anyPermissions={[
        'program.manage',
        'course.manage',
        'registration.manage',
        'transcript.issue',
        'semester.view',
        'semester.manage',
        'academic.read',
      ]}
      fallback={
        <div className="p-6 text-rose-600">
          {bi(
            'Unauthorized access. Semester module permission is required.',
            'অননুমোদিত অ্যাক্সেস। সেমিস্টার মডিউল পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <LiveApiSyncBadge
          endpoint="/api/v1/semester-system/programs"
          label="Semester & Credits API"
        />

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi(
                'Semester, Credit & CGPA Management (Higher-Ed / Polytechnic)',
                'সেমিস্টার, ক্রেডিট ও সিজিপিএ ব্যবস্থাপনা (কলেজ ও পলিটেকনিক)',
              )}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Manage departments, degree programs, semester course offerings, and signed transcripts',
                'বিভাগ, ডিগ্রি প্রোগ্রাম, সেমিস্টার কোর্স অফারিং ও ট্রান্সক্রিপ্ট পরিচালনা করুন',
              )}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void loadData()} disabled={isLoading}>
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </Button>
        </div>

        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            ⚠️ {errorMessage}
          </div>
        )}
        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            ✅ {successMessage}
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          <Button
            size="sm"
            variant={activeTab === 'programs' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('programs')}
          >
            {bi(`Programs (${programs.length})`, `প্রোগ্রাম (${programs.length})`)}
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'departments' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('departments')}
          >
            {bi(`Departments (${departments.length})`, `বিভাগ (${departments.length})`)}
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'offerings' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('offerings')}
          >
            {bi(`Course Offerings (${offerings.length})`, `কোর্স অফারিং (${offerings.length})`)}
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'transcripts' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('transcripts')}
          >
            {bi('Transcripts & Verification', 'ট্রান্সক্রিপ্ট ও যাচাইকরণ')}
          </Button>
        </div>

        {activeTab === 'programs' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Registered Academic Programs', 'নিবন্ধিত একাডেমিক প্রোগ্রামসমূহ')}
              </h2>
              {programs.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  {bi('No degree programs created yet.', 'এখনো কোনো প্রোগ্রাম তৈরি করা হয়নি।')}
                </p>
              ) : (
                <div className="space-y-2">
                  {programs.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {locale === 'bn' && p.nameBn ? p.nameBn : p.name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {p.code} • {p.degreeType}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-brand-primary">
                        {p.totalCredits} {bi('Credits', 'ক্রেডিট')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => void handleCreateProgram(e)}
              className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3 text-xs"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add New Program', 'নতুন প্রোগ্রাম যোগ করুন')}
              </h2>
              <Select
                label={bi('Department *', 'বিভাগ *')}
                value={progDeptId}
                onChange={(e) => setProgDeptId(e.target.value)}
                options={
                  departments.length > 0
                    ? departments.map((d) => ({ value: d.id, label: `${d.code} - ${d.name}` }))
                    : [
                        {
                          value: '',
                          label: bi('Create a department first', 'প্রথমে বিভাগ তৈরি করুন'),
                        },
                      ]
                }
              />
              <Input
                label={bi('Program Code *', 'প্রোগ্রাম কোড *')}
                value={progCode}
                onChange={(e) => setProgCode(e.target.value)}
                placeholder="e.g. DIP-CSE"
                required
              />
              <Input
                label={bi('Program Name *', 'প্রোগ্রামের নাম *')}
                value={progName}
                onChange={(e) => setProgName(e.target.value)}
                placeholder="e.g. Diploma in Computer Technology"
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label={bi('Degree Type', 'ডিগ্রির ধরন')}
                  value={progDegree}
                  onChange={(e) => setProgDegree(e.target.value)}
                  options={[
                    { value: 'DIPLOMA', label: 'DIPLOMA' },
                    { value: 'HONOURS', label: 'HONOURS' },
                    { value: 'MASTERS', label: 'MASTERS' },
                    { value: 'DEGREE_PASS', label: 'DEGREE_PASS' },
                  ]}
                />
                <Input
                  label={bi('Total Credits', 'মোট ক্রেডিট')}
                  type="number"
                  min="1"
                  value={progCredits}
                  onChange={(e) => setProgCredits(e.target.value)}
                />
              </div>
              <Button type="submit" variant="primary" disabled={isSaving || !progDeptId}>
                {isSaving
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Create Program', 'প্রোগ্রাম তৈরি করুন')}
              </Button>
            </form>
          </div>
        )}

        {activeTab === 'departments' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Academic Departments', 'একাডেমিক বিভাগসমূহ')}
              </h2>
              {departments.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  {bi('No departments added yet.', 'এখনো কোনো বিভাগ যোগ করা হয়নি।')}
                </p>
              ) : (
                <div className="space-y-2">
                  {departments.map((d) => (
                    <div
                      key={d.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between text-xs"
                    >
                      <span className="font-bold text-slate-900">{d.name}</span>
                      <span className="font-mono text-brand-primary">{d.code}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => void handleCreateDepartment(e)}
              className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3 text-xs"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Department', 'নতুন বিভাগ যোগ করুন')}
              </h2>
              <Input
                label={bi('Department Code *', 'বিভাগ কোড *')}
                value={deptCode}
                onChange={(e) => setDeptCode(e.target.value)}
                placeholder="e.g. CSE"
                required
              />
              <Input
                label={bi('Department Name *', 'বিভাগের নাম *')}
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                placeholder="e.g. Computer Science & Technology"
                required
              />
              <Button type="submit" variant="primary" disabled={isSaving}>
                {isSaving
                  ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                  : bi('Create Department', 'বিভাগ তৈরি করুন')}
              </Button>
            </form>
          </div>
        )}

        {activeTab === 'offerings' && (
          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Active Semester Course Offerings', 'চলতি সেমিস্টার কোর্স অফারিং')}
            </h2>
            {offerings.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {bi('No course offerings scheduled yet.', 'এখনো কোনো কোর্স অফারিং তৈরি করা হয়নি।')}
              </p>
            ) : (
              <div className="space-y-2">
                {offerings.map((o) => (
                  <div
                    key={o.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {o.course ? `${o.course.code} — ${o.course.title}` : o.courseId}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {o.termName || bi('Current Term', 'চলতি টার্ম')} • {bi('Max Seats:', 'আসন:')}{' '}
                        {o.maxSeats ?? '—'}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                      {o.status || 'OPEN'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'transcripts' && (
          <form
            onSubmit={(e) => void handleIssueTranscript(e)}
            className="bg-white p-6 rounded-2xl border border-slate-200 max-w-xl space-y-4 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Issue Official Signed Transcript', 'অফিশিয়াল স্বাক্ষরিত ট্রান্সক্রিপ্ট ইস্যু করুন')}
            </h2>
            <Input
              label={bi('Student ID (UUID) *', 'শিক্ষার্থী আইডি (UUID) *')}
              value={transcriptStudentId}
              onChange={(e) => setTranscriptStudentId(e.target.value)}
              placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
              required
            />
            <Select
              label={bi('Program *', 'প্রোগ্রাম *')}
              value={transcriptProgramId}
              onChange={(e) => setTranscriptProgramId(e.target.value)}
              options={
                programs.length > 0
                  ? programs.map((p) => ({ value: p.id, label: `${p.code} - ${p.name}` }))
                  : [{ value: '', label: bi('No programs available', 'কোনো প্রোগ্রাম নেই') }]
              }
            />
            <Button type="submit" variant="primary" disabled={isSaving || !transcriptProgramId}>
              {isSaving
                ? bi('Issuing...', 'ইস্যু হচ্ছে...')
                : bi('Issue Transcript', 'ট্রান্সক্রিপ্ট ইস্যু করুন')}
            </Button>
          </form>
        )}
      </div>
    </Can>
  );
}

'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient, ApiClientError } from '@/lib/api-client';

type HrTab = 'directory' | 'staff-file' | 'service-history' | 'leave' | 'reviews' | 'recruitment';

interface StaffMember {
  id: string;
  employeeCode: string;
  name: string;
  department: string;
  designation: string;
  employmentType: string;
  joiningDate: string;
  confirmationDate?: string | null;
  status: string;
  workEmail?: string | null;
  workPhone?: string | null;
}

interface StaffDocument {
  id: string;
  title: string;
  documentType: string;
  uploadedAt: string;
  fileSizeKb: number;
}

interface ServiceRecord {
  id: string;
  effectiveDate: string;
  recordType: string;
  previousValue: string;
  newValue: string;
  remarks: string;
}

interface LeaveRequestItem {
  id: string;
  staffName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: string;
}

interface ReviewCycleItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
}

interface ReviewRecord {
  id: string;
  cycleName: string;
  staffName: string;
  selfScore: number | null;
  managerScore: number | null;
  status: string;
}

interface ApplicantRecord {
  id: string;
  jobTitle: string;
  candidateName: string;
  stage: 'APPLIED' | 'SCREENING' | 'INTERVIEW' | 'OFFER' | 'HIRED' | 'REJECTED';
  appliedDate: string;
  email?: string | undefined;
}

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export default function HrManagementPage() {
  useAuth();
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<HrTab>('directory');

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');

  // Live API Data States (NO hardcoded demo rows)
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');

  const [staffDocuments, setStaffDocuments] = useState<StaffDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);

  const [serviceHistoryList, setServiceHistoryList] = useState<ServiceRecord[]>([]);
  const [loadingServiceHistory, setLoadingServiceHistory] = useState(false);

  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestItem[]>([]);
  const [loadingLeaves, setLoadingLeaves] = useState(false);

  const [reviewCycles, setReviewCycles] = useState<ReviewCycleItem[]>([]);
  const [reviewsList, setReviewsList] = useState<ReviewRecord[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  const [applicants, setApplicants] = useState<ApplicantRecord[]>([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);

  // Feedback & Modals
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [savingStaff, setSavingStaff] = useState(false);
  const [newStaffForm, setNewStaffForm] = useState({
    employeeId: '',
    name: '',
    department: '',
    designation: '',
    employmentType: 'PERMANENT' as
      'PERMANENT' | 'PROBATION' | 'CONTRACTUAL' | 'PART_TIME' | 'GUEST' | 'INTERN',
    joiningDate: new Date().toISOString().split('T')[0] ?? '2026-01-01',
    workEmail: '',
    workPhone: '',
  });

  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false);
  const [savingService, setSavingService] = useState(false);
  const [newServiceForm, setNewServiceForm] = useState({
    recordType: 'PROMOTION' as
      'JOINING' | 'PROMOTION' | 'TRANSFER' | 'INCREMENT' | 'DESIGNATION_CHANGE' | 'CONFIRMATION',
    effectiveDate: new Date().toISOString().split('T')[0] ?? '2026-01-01',
    previousDesignation: '',
    newDesignation: '',
    reason: '',
  });

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  // 1. Load Live Staff Profiles
  const loadStaff = useCallback(async () => {
    setLoadingStaff(true);
    try {
      const res = await apiClient.get<unknown>('/api/v1/hr/staff?limit=100');
      const rows = extractList<Record<string, unknown>>(res);
      const mapped: StaffMember[] = rows.map((r) => {
        const meta = (r.metadata as Record<string, unknown> | null) ?? {};
        const nameFromMeta =
          typeof meta.fullName === 'string' && meta.fullName.trim()
            ? meta.fullName.trim()
            : typeof meta.name === 'string' && meta.name.trim()
              ? meta.name.trim()
              : typeof r.name === 'string' && r.name.trim()
                ? r.name.trim()
                : typeof r.workEmail === 'string' && r.workEmail.trim()
                  ? (r.workEmail.split('@')[0] ?? String(r.employeeId ?? ''))
                  : String(r.employeeId ?? 'Staff');
        return {
          id: String(r.id ?? ''),
          employeeCode: String(r.employeeId ?? r.employeeCode ?? ''),
          name: nameFromMeta,
          department: String(r.department ?? ''),
          designation: String(r.designation ?? ''),
          employmentType: String(r.employmentType ?? 'PERMANENT'),
          joiningDate: r.joiningDate ? (String(r.joiningDate).split('T')[0] ?? '') : '',
          confirmationDate: r.confirmationDate
            ? (String(r.confirmationDate).split('T')[0] ?? null)
            : null,
          status: String(r.status ?? 'ACTIVE'),
          workEmail: typeof r.workEmail === 'string' ? r.workEmail : null,
          workPhone: typeof r.workPhone === 'string' ? r.workPhone : null,
        };
      });
      setStaffList(mapped);
      if (mapped.length > 0 && !selectedStaffId) {
        setSelectedStaffId(mapped[0]!.id);
      }
    } catch {
      setStaffList([]);
    } finally {
      setLoadingStaff(false);
    }
  }, [selectedStaffId]);

  // 2. Load Documents & Service Records for selected staff
  const loadStaffDetails = useCallback(async (staffId: string) => {
    if (!staffId) {
      setStaffDocuments([]);
      setServiceHistoryList([]);
      return;
    }
    setLoadingDocs(true);
    setLoadingServiceHistory(true);
    try {
      const [docsRes, srvRes] = await Promise.allSettled([
        apiClient.get<unknown>(`/api/v1/hr/staff/${staffId}/documents`),
        apiClient.get<unknown>(`/api/v1/hr/staff/${staffId}/service-records`),
      ]);
      if (docsRes.status === 'fulfilled') {
        const docs = extractList<Record<string, unknown>>(docsRes.value).map((d) => ({
          id: String(d.id ?? ''),
          title: String(d.title ?? d.fileName ?? d.documentType ?? 'Document'),
          documentType: String(d.documentType ?? 'DOCUMENT'),
          uploadedAt: d.createdAt ? (String(d.createdAt).split('T')[0] ?? '') : '',
          fileSizeKb: Math.round(Number(d.fileSizeBytes ?? 0) / 1024),
        }));
        setStaffDocuments(docs);
      } else {
        setStaffDocuments([]);
      }

      if (srvRes.status === 'fulfilled') {
        const records = extractList<Record<string, unknown>>(srvRes.value).map((s) => ({
          id: String(s.id ?? ''),
          effectiveDate: s.effectiveDate ? (String(s.effectiveDate).split('T')[0] ?? '') : '',
          recordType: String(s.recordType ?? 'UPDATE'),
          previousValue: String(s.previousDesignation ?? s.previousDepartment ?? '-'),
          newValue: String(s.newDesignation ?? s.newDepartment ?? '-'),
          remarks: String(s.reason ?? ''),
        }));
        setServiceHistoryList(records);
      } else {
        setServiceHistoryList([]);
      }
    } finally {
      setLoadingDocs(false);
      setLoadingServiceHistory(false);
    }
  }, []);

  // 3. Load Leave Applications
  const loadLeaves = useCallback(async () => {
    setLoadingLeaves(true);
    try {
      const res = await apiClient.get<unknown>('/api/v1/hr/leave/applications?limit=50');
      const rows = extractList<Record<string, unknown>>(res).map((l) => ({
        id: String(l.id ?? ''),
        staffName: String(l.staffName ?? l.employeeId ?? l.staffProfileId ?? 'Staff'),
        leaveType: String(l.leaveTypeName ?? l.leaveType ?? 'LEAVE'),
        startDate: l.startDate ? (String(l.startDate).split('T')[0] ?? '') : '',
        endDate: l.endDate ? (String(l.endDate).split('T')[0] ?? '') : '',
        totalDays: Number(l.totalDays ?? l.days ?? 1),
        reason: String(l.reason ?? ''),
        status: String(l.status ?? 'PENDING'),
      }));
      setLeaveRequests(rows);
    } catch {
      setLeaveRequests([]);
    } finally {
      setLoadingLeaves(false);
    }
  }, []);

  // 4. Load Performance Cycles & Reviews
  const loadPerformance = useCallback(async () => {
    setLoadingReviews(true);
    try {
      const [cyclesRes, reviewsRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/hr/performance/cycles'),
        apiClient.get<unknown>('/api/v1/hr/performance/reviews/me'),
      ]);
      if (cyclesRes.status === 'fulfilled') {
        setReviewCycles(
          extractList<Record<string, unknown>>(cyclesRes.value).map((c) => ({
            id: String(c.id ?? ''),
            name: String(c.name ?? 'Cycle'),
            startDate: c.startDate ? (String(c.startDate).split('T')[0] ?? '') : '',
            endDate: c.endDate ? (String(c.endDate).split('T')[0] ?? '') : '',
            status: String(c.status ?? 'ACTIVE'),
          })),
        );
      } else {
        setReviewCycles([]);
      }

      if (reviewsRes.status === 'fulfilled') {
        setReviewsList(
          extractList<Record<string, unknown>>(reviewsRes.value).map((r) => ({
            id: String(r.id ?? ''),
            cycleName: String(r.cycleName ?? r.cycleId ?? 'Appraisal'),
            staffName: String(r.staffName ?? r.staffProfileId ?? 'Staff'),
            selfScore: typeof r.selfRating === 'number' ? r.selfRating : null,
            managerScore: typeof r.managerRating === 'number' ? r.managerRating : null,
            status: String(r.status ?? 'DRAFT'),
          })),
        );
      } else {
        setReviewsList([]);
      }
    } finally {
      setLoadingReviews(false);
    }
  }, []);

  // 5. Load Recruitment Applicants
  const loadRecruitment = useCallback(async () => {
    setLoadingApplicants(true);
    try {
      const res = await apiClient.get<unknown>('/api/v1/recruitment/applicants?limit=50');
      const rows = extractList<Record<string, unknown>>(res).map((a) => ({
        id: String(a.id ?? ''),
        jobTitle: String(a.jobTitle ?? a.jobPostTitle ?? a.jobPostId ?? 'Position'),
        candidateName: String(a.fullName ?? a.candidateName ?? a.name ?? 'Applicant'),
        stage: String(a.stage ?? 'APPLIED') as ApplicantRecord['stage'],
        appliedDate: a.createdAt ? (String(a.createdAt).split('T')[0] ?? '') : '',
        ...(typeof a.email === 'string' ? { email: a.email } : {}),
      }));
      setApplicants(rows);
    } catch {
      setApplicants([]);
    } finally {
      setLoadingApplicants(false);
    }
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  useEffect(() => {
    if ((activeTab === 'staff-file' || activeTab === 'service-history') && selectedStaffId) {
      void loadStaffDetails(selectedStaffId);
    } else if (activeTab === 'leave') {
      void loadLeaves();
    } else if (activeTab === 'reviews') {
      void loadPerformance();
    } else if (activeTab === 'recruitment') {
      void loadRecruitment();
    }
  }, [activeTab, selectedStaffId, loadStaffDetails, loadLeaves, loadPerformance, loadRecruitment]);

  // Create Staff Profile
  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newStaffForm.employeeId.trim() ||
      !newStaffForm.department.trim() ||
      !newStaffForm.designation.trim()
    ) {
      return;
    }
    setSavingStaff(true);
    try {
      await apiClient.post('/api/v1/hr/staff', {
        employeeId: newStaffForm.employeeId.trim(),
        employmentType: newStaffForm.employmentType,
        department: newStaffForm.department.trim(),
        designation: newStaffForm.designation.trim(),
        joiningDate: newStaffForm.joiningDate,
        status: 'ACTIVE',
        ...(newStaffForm.workEmail.trim() ? { workEmail: newStaffForm.workEmail.trim() } : {}),
        ...(newStaffForm.workPhone.trim() ? { workPhone: newStaffForm.workPhone.trim() } : {}),
        metadata: { name: newStaffForm.name.trim() || newStaffForm.employeeId.trim() },
      });
      setIsAddStaffOpen(false);
      setNewStaffForm({
        employeeId: '',
        name: '',
        department: '',
        designation: '',
        employmentType: 'PERMANENT',
        joiningDate: new Date().toISOString().split('T')[0] ?? '2026-01-01',
        workEmail: '',
        workPhone: '',
      });
      showFeedback(
        'success',
        bi('Staff profile created in database.', 'নতুন স্টাফ প্রোফাইল ডাটাবেসে সংরক্ষিত হয়েছে।'),
      );
      await loadStaff();
    } catch (err: unknown) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create staff profile.', 'স্টাফ প্রোফাইল তৈরি ব্যর্থ হয়েছে।');
      showFeedback('error', msg);
    } finally {
      setSavingStaff(false);
    }
  };

  // Create Service Record
  const handleCreateServiceRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaffId) return;
    setSavingService(true);
    try {
      await apiClient.post(`/api/v1/hr/staff/${selectedStaffId}/service-records`, {
        recordType: newServiceForm.recordType,
        effectiveDate: newServiceForm.effectiveDate,
        ...(newServiceForm.previousDesignation.trim()
          ? { previousDesignation: newServiceForm.previousDesignation.trim() }
          : {}),
        ...(newServiceForm.newDesignation.trim()
          ? { newDesignation: newServiceForm.newDesignation.trim() }
          : {}),
        ...(newServiceForm.reason.trim() ? { reason: newServiceForm.reason.trim() } : {}),
      });
      setIsAddServiceOpen(false);
      setNewServiceForm({
        recordType: 'PROMOTION',
        effectiveDate: new Date().toISOString().split('T')[0] ?? '2026-01-01',
        previousDesignation: '',
        newDesignation: '',
        reason: '',
      });
      showFeedback('success', bi('Service record added.', 'সার্ভিস রেকর্ড যোগ করা হয়েছে।'));
      await loadStaffDetails(selectedStaffId);
    } catch (err: unknown) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add service record.', 'সার্ভিস রেকর্ড যোগ ব্যর্থ হয়েছে।');
      showFeedback('error', msg);
    } finally {
      setSavingService(false);
    }
  };

  // View Document Signed URL
  const handleViewDocument = async (docId: string) => {
    try {
      const res = await apiClient.post<{ url?: string; signedUrl?: string }>(
        `/api/v1/hr/documents/${docId}/signed-url`,
        { accessReason: 'HR administrative review' },
      );
      const url = res?.signedUrl || res?.url;
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        showFeedback('error', bi('Signed URL not returned.', 'ডকুমেন্ট লিংক পাওয়া যায়নি।'));
      }
    } catch (err: unknown) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to open document.', 'ডকুমেন্ট খুলতে ব্যর্থ হয়েছে।');
      showFeedback('error', msg);
    }
  };

  // Approve / Reject Leave via real API
  const handleApproveLeave = async (id: string, action: 'APPROVED' | 'REJECTED') => {
    try {
      await apiClient.post(`/api/v1/hr/leave/applications/${id}/steps/1/review`, {
        decision: action,
        comments:
          action === 'APPROVED' ? 'Approved from HR dashboard' : 'Rejected from HR dashboard',
      });
      showFeedback(
        'success',
        action === 'APPROVED'
          ? bi('Leave approved successfully.', 'ছুটি সফলভাবে অনুমোদিত হয়েছে।')
          : bi('Leave request rejected.', 'ছুটি বাতিল করা হয়েছে।'),
      );
      await loadLeaves();
    } catch (err: unknown) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to review leave request.', 'ছুটির আবেদন আপডেট ব্যর্থ হয়েছে।');
      showFeedback('error', msg);
    }
  };

  // Update Recruitment Applicant Stage via real API
  const handleChangeStage = async (applicantId: string, nextStage: ApplicantRecord['stage']) => {
    try {
      await apiClient.patch(`/api/v1/recruitment/applicants/${applicantId}/stage`, {
        stage: nextStage,
      });
      showFeedback('success', bi('Applicant stage updated.', 'আবেদনকারীর ধাপ আপডেট হয়েছে।'));
      await loadRecruitment();
    } catch (err: unknown) {
      const msg =
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to update applicant stage.', 'ধাপ আপডেট ব্যর্থ হয়েছে।');
      showFeedback('error', msg);
    }
  };

  const departments = useMemo(() => {
    const set = new Set<string>();
    staffList.forEach((s) => {
      if (s.department) set.add(s.department);
    });
    return Array.from(set).sort();
  }, [staffList]);

  const filteredStaff = staffList.filter((s) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      s.name.toLowerCase().includes(q) ||
      s.employeeCode.toLowerCase().includes(q) ||
      s.designation.toLowerCase().includes(q);
    const matchesDept = deptFilter === 'ALL' || s.department === deptFilter;
    return matchesSearch && matchesDept;
  });

  const selectedStaff = staffList.find((s) => s.id === selectedStaffId) ?? null;

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/hr/staff" label="HR Staff Directory API" />

      {/* Header Banner */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {bi('HR & Recruitment Management', 'মানবসম্পদ ও নিয়োগ ব্যবস্থাপনা (HR & Recruitment)')}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {bi(
                'Staff master records, service history, leave approval, performance reviews & recruitment pipeline',
                'স্টাফ মাস্টার রেকর্ড, সার্ভিস হিস্ট্রি, ছুটির অনুমোদন, পারফরম্যান্স মূল্যায়ন ও নিয়োগ পাইপলাইন',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
              {bi('🔒 Restricted Data Class', '🔒 Restricted Data Class')}
            </span>
          </div>
        </div>

        {/* Access Notice */}
        <div className="mt-4">
          <SensitiveAccessNotice
            moduleName={bi('HR & Teacher Information', 'মানবসম্পদ ও শিক্ষক তথ্য')}
          />
        </div>

        {feedback && (
          <div
            className={`mt-4 px-4 py-2.5 rounded-lg text-sm font-medium border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto gap-2 border-b border-slate-200 mt-6 pt-2">
          {[
            { id: 'directory', label: bi('Staff Directory', 'স্টাফ ডিরেক্টরি') },
            { id: 'staff-file', label: bi('Staff File & Documents', 'স্টাফ ফাইল ও ডকুমেন্টস') },
            {
              id: 'service-history',
              label: bi('Service History (Immutable)', 'সার্ভিস হিস্ট্রি (অপরিবর্তনীয়)'),
            },
            { id: 'leave', label: bi('Leave Approval', 'ছুটির অনুমোদন') },
            { id: 'reviews', label: bi('Performance Reviews', 'পারফরম্যান্স মূল্যায়ন') },
            { id: 'recruitment', label: bi('Recruitment Pipeline', 'নিয়োগ পাইপলাইন') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as HrTab)}
              className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-emerald-600 text-emerald-700 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: STAFF DIRECTORY */}
      {activeTab === 'directory' && (
        <Can
          permission="hr.staff.read"
          fallback={
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
              {bi(
                'You do not have permission to view the staff directory.',
                'আপনার স্টাফ ডিরেক্টরি দেখার অনুমতি নেই।',
              )}
            </div>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between gap-3">
              <div className="flex flex-1 gap-3 max-w-xl">
                <input
                  type="text"
                  placeholder={bi(
                    'Search by name, code, or designation...',
                    'নাম, কোড বা পদবি দিয়ে খুঁজুন...',
                  )}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="ALL">{bi('All Departments', 'সকল বিভাগ')}</option>
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
              <Can permission="hr.staff.manage">
                <button
                  type="button"
                  onClick={() => setIsAddStaffOpen(true)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  {bi('+ Add Staff Profile', '+ নতুন স্টাফ যোগ করুন')}
                </button>
              </Can>
            </div>

            {loadingStaff ? (
              <div className="py-10 text-center text-sm text-slate-500">
                {bi(
                  'Loading staff directory from database...',
                  'ডাটাবেস থেকে স্টাফ তালিকা লোড হচ্ছে...',
                )}
              </div>
            ) : filteredStaff.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl">
                <p className="text-sm font-medium text-slate-700">
                  {bi(
                    'No HR staff profiles found in the database.',
                    'ডাটাবেসে এখনো কোনো HR স্টাফ প্রোফাইল নেই।',
                  )}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {bi(
                    'Click "+ Add Staff Profile" to create your first staff record.',
                    'প্রথম স্টাফ রেকর্ড যোগ করতে "+ নতুন স্টাফ যোগ করুন" বাটনে ক্লিক করুন।',
                  )}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                      <th className="py-3 px-4">{bi('Code', 'কোড')}</th>
                      <th className="py-3 px-4">{bi('Name', 'নাম')}</th>
                      <th className="py-3 px-4">{bi('Department', 'বিভাগ')}</th>
                      <th className="py-3 px-4">{bi('Designation', 'পদবি')}</th>
                      <th className="py-3 px-4">{bi('Joining Date', 'যোগদান')}</th>
                      <th className="py-3 px-4">{bi('Employment Type', 'ধরন')}</th>
                      <th className="py-3 px-4">{bi('Status', 'স্ট্যাটাস')}</th>
                      <th className="py-3 px-4 text-right">{bi('Action', 'অ্যাকশন')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStaff.map((staff) => (
                      <tr key={staff.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700">
                          {staff.employeeCode}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">{staff.name}</td>
                        <td className="py-3 px-4 text-slate-600">{staff.department}</td>
                        <td className="py-3 px-4 text-slate-600">{staff.designation}</td>
                        <td className="py-3 px-4 text-slate-500">{staff.joiningDate}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 text-xs rounded-md bg-slate-100 text-slate-700 font-medium">
                            {staff.employmentType}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 text-xs rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                            {staff.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStaffId(staff.id);
                              setActiveTab('staff-file');
                            }}
                            className="text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            {bi('View File →', 'ফাইল দেখুন →')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Can>
      )}

      {/* TAB 2: STAFF FILE & DOCUMENTS */}
      {activeTab === 'staff-file' && (
        <Can
          permission="hr.staff.read"
          fallback={
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
              {bi('Access denied.', 'অনুমতি নেই।')}
            </div>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {bi('Staff Personnel File & Documents', 'স্টাফ পার্সোনাল ফাইল ও ডকুমেন্টস')}
                </h2>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Documents are served via short-lived signed URLs with access audit logs.',
                    'সব ডকুমেন্ট অডিট লগসহ স্বল্পমেয়াদী Signed URL-এ প্রদর্শিত হয়।',
                  )}
                </p>
              </div>
              {staffList.length > 0 && (
                <select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.employeeCode} — {s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {!selectedStaff ? (
              <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {bi(
                  'No staff profile selected. Add a staff profile first.',
                  'কোনো স্টাফ নির্বাচিত নেই। আগে স্টাফ ডিরেক্টরিতে স্টাফ যোগ করুন।',
                )}
              </div>
            ) : loadingDocs ? (
              <div className="py-8 text-center text-sm text-slate-500">
                {bi('Loading documents...', 'ডকুমেন্ট লোড হচ্ছে...')}
              </div>
            ) : staffDocuments.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {bi(
                  `No documents uploaded yet for ${selectedStaff.name}.`,
                  `${selectedStaff.name}-এর জন্য এখনো কোনো ডকুমেন্ট আপলোড করা হয়নি।`,
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {staffDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 border border-slate-200 rounded-xl flex flex-col justify-between gap-3"
                  >
                    <div>
                      <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {doc.documentType}
                      </span>
                      <h3 className="font-semibold text-slate-900 mt-2 text-sm">{doc.title}</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {doc.uploadedAt} • {doc.fileSizeKb} KB
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleViewDocument(doc.id)}
                      className="w-full py-1.5 px-3 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg"
                    >
                      {bi('Open Signed Document', 'ডকুমেন্ট দেখুন')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Can>
      )}

      {/* TAB 3: SERVICE HISTORY */}
      {activeTab === 'service-history' && (
        <Can
          permission="hr.staff.read"
          fallback={
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
              {bi('Access denied.', 'অনুমতি নেই।')}
            </div>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">
                {bi('Immutable Service History', 'অপরিবর্তনীয় সার্ভিস হিস্ট্রি')}
              </h2>
              <div className="flex items-center gap-2">
                {staffList.length > 0 && (
                  <select
                    value={selectedStaffId}
                    onChange={(e) => setSelectedStaffId(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.employeeCode} — {s.name}
                      </option>
                    ))}
                  </select>
                )}
                {selectedStaff && (
                  <Can permission="hr.staff.manage">
                    <button
                      type="button"
                      onClick={() => setIsAddServiceOpen(true)}
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                    >
                      {bi('+ Add Record', '+ রেকর্ড যোগ করুন')}
                    </button>
                  </Can>
                )}
              </div>
            </div>

            {!selectedStaff ? (
              <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {bi(
                  'Add a staff profile first to view service history.',
                  'সার্ভিস হিস্ট্রি দেখতে আগে স্টাফ যোগ করুন।',
                )}
              </div>
            ) : loadingServiceHistory ? (
              <div className="py-8 text-center text-sm text-slate-500">
                {bi('Loading service records...', 'সার্ভিস রেকর্ড লোড হচ্ছে...')}
              </div>
            ) : serviceHistoryList.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {bi('No service records found.', 'কোনো সার্ভিস রেকর্ড পাওয়া যায়নি।')}
              </div>
            ) : (
              <div className="space-y-3">
                {serviceHistoryList.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-4 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 text-xs font-semibold rounded bg-blue-100 text-blue-800">
                          {rec.recordType}
                        </span>
                        <span className="text-xs text-slate-500">{rec.effectiveDate}</span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 mt-1">
                        {rec.previousValue} → {rec.newValue}
                      </p>
                      {rec.remarks && (
                        <p className="text-xs text-slate-500 mt-0.5">{rec.remarks}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Can>
      )}

      {/* TAB 4: LEAVE APPROVAL */}
      {activeTab === 'leave' && (
        <Can
          permission="hr.leave.approve"
          fallback={
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
              {bi(
                'You do not have permission to manage leave requests.',
                'ছুটির আবেদন পরিচালনার অনুমতি নেই।',
              )}
            </div>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {bi('Staff Leave Applications', 'স্টাফদের ছুটির আবেদন')}
            </h2>

            {loadingLeaves ? (
              <div className="py-8 text-center text-sm text-slate-500">
                {bi('Loading leave applications...', 'ছুটির আবেদন লোড হচ্ছে...')}
              </div>
            ) : leaveRequests.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {bi(
                  'No leave applications found in the database.',
                  'ডাটাবেসে কোনো ছুটির আবেদন নেই।',
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {leaveRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 border border-slate-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{req.staffName}</span>
                        <span className="px-2 py-0.5 text-xs rounded bg-slate-100 text-slate-700">
                          {req.leaveType}
                        </span>
                        <span className="px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-800 font-semibold">
                          {req.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {req.startDate} → {req.endDate} ({req.totalDays} {bi('days', 'দিন')})
                      </p>
                      {req.reason && <p className="text-sm text-slate-700 mt-1">{req.reason}</p>}
                    </div>
                    {req.status === 'PENDING' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleApproveLeave(req.id, 'APPROVED')}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          {bi('Approve', 'অনুমোদন')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleApproveLeave(req.id, 'REJECTED')}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white"
                        >
                          {bi('Reject', 'বাতিল')}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Can>
      )}

      {/* TAB 5: PERFORMANCE REVIEWS */}
      {activeTab === 'reviews' && (
        <Can
          permission="hr.review.manage"
          fallback={
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
              {bi('Access denied.', 'অনুমতি নেই।')}
            </div>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {bi('Performance Appraisal Cycles & Reviews', 'পারফরম্যান্স মূল্যায়ন চক্র ও রিভিউ')}
            </h2>

            {loadingReviews ? (
              <div className="py-8 text-center text-sm text-slate-500">
                {bi('Loading performance records...', 'পারফরম্যান্স ডেটা লোড হচ্ছে...')}
              </div>
            ) : reviewCycles.length === 0 && reviewsList.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {bi(
                  'No performance review cycles found in the database.',
                  'ডাটাবেসে এখনো কোনো পারফরম্যান্স মূল্যায়ন চক্র নেই।',
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {reviewCycles.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {reviewCycles.map((c) => (
                      <div key={c.id} className="p-4 border border-slate-200 rounded-xl">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-slate-900">{c.name}</h3>
                          <span className="px-2 py-0.5 text-xs rounded-full bg-emerald-100 text-emerald-800">
                            {c.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {c.startDate} → {c.endDate}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {reviewsList.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs text-slate-600 uppercase">
                          <th className="py-2 px-3">{bi('Cycle', 'চক্র')}</th>
                          <th className="py-2 px-3">{bi('Staff', 'স্টাফ')}</th>
                          <th className="py-2 px-3">{bi('Self Score', 'স্ব-মূল্যায়ন')}</th>
                          <th className="py-2 px-3">{bi('Manager Score', 'ম্যানেজার স্কোর')}</th>
                          <th className="py-2 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reviewsList.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2.5 px-3 font-medium">{r.cycleName}</td>
                            <td className="py-2.5 px-3">{r.staffName}</td>
                            <td className="py-2.5 px-3">{r.selfScore ?? '-'}</td>
                            <td className="py-2.5 px-3">{r.managerScore ?? '-'}</td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-700">
                                {r.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </Can>
      )}

      {/* TAB 6: RECRUITMENT PIPELINE */}
      {activeTab === 'recruitment' && (
        <Can
          permission="recruitment.manage"
          fallback={
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
              {bi('Access denied.', 'অনুমতি নেই।')}
            </div>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {bi('Recruitment Applicants Pipeline', 'নিয়োগ আবেদনকারীদের পাইপলাইন')}
            </h2>

            {loadingApplicants ? (
              <div className="py-8 text-center text-sm text-slate-500">
                {bi('Loading applicants...', 'আবেদনকারীদের তালিকা লোড হচ্ছে...')}
              </div>
            ) : applicants.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                {bi(
                  'No recruitment applicants found in the database.',
                  'ডাটাবেসে এখনো কোনো চাকরিপ্রার্থীর আবেদন নেই।',
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-600 uppercase">
                      <th className="py-2.5 px-3">{bi('Candidate', 'প্রার্থী')}</th>
                      <th className="py-2.5 px-3">{bi('Position', 'পদ')}</th>
                      <th className="py-2.5 px-3">{bi('Applied Date', 'আবেদনের তারিখ')}</th>
                      <th className="py-2.5 px-3">{bi('Stage', 'ধাপ')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {applicants.map((app) => (
                      <tr key={app.id}>
                        <td className="py-3 px-3 font-medium text-slate-900">
                          {app.candidateName}
                          {app.email && <div className="text-xs text-slate-500">{app.email}</div>}
                        </td>
                        <td className="py-3 px-3 text-slate-700">{app.jobTitle}</td>
                        <td className="py-3 px-3 text-slate-500">{app.appliedDate}</td>
                        <td className="py-3 px-3">
                          <select
                            value={app.stage}
                            onChange={(e) =>
                              void handleChangeStage(
                                app.id,
                                e.target.value as ApplicantRecord['stage'],
                              )
                            }
                            className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                          >
                            {(
                              [
                                'APPLIED',
                                'SCREENING',
                                'INTERVIEW',
                                'OFFER',
                                'HIRED',
                                'REJECTED',
                              ] as const
                            ).map((stage) => (
                              <option key={stage} value={stage}>
                                {stage}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Can>
      )}

      {/* ADD STAFF MODAL */}
      {isAddStaffOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {bi('Add New Staff Profile', 'নতুন স্টাফ প্রোফাইল যোগ করুন')}
            </h3>
            <form onSubmit={handleCreateStaff} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Employee Code *', 'এমপ্লয়ি কোড *')}
                  </label>
                  <input
                    required
                    value={newStaffForm.employeeId}
                    onChange={(e) =>
                      setNewStaffForm({ ...newStaffForm, employeeId: e.target.value })
                    }
                    placeholder="EMP-2026-01"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Full Name *', 'পূর্ণ নাম *')}
                  </label>
                  <input
                    required
                    value={newStaffForm.name}
                    onChange={(e) => setNewStaffForm({ ...newStaffForm, name: e.target.value })}
                    placeholder={bi('e.g., Karim Uddin', 'যেমন: করিম উদ্দিন')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Department *', 'বিভাগ *')}
                  </label>
                  <input
                    required
                    value={newStaffForm.department}
                    onChange={(e) =>
                      setNewStaffForm({ ...newStaffForm, department: e.target.value })
                    }
                    placeholder={bi('e.g., Science, Admin', 'যেমন: বিজ্ঞান, প্রশাসন')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Designation *', 'পদবি *')}
                  </label>
                  <input
                    required
                    value={newStaffForm.designation}
                    onChange={(e) =>
                      setNewStaffForm({ ...newStaffForm, designation: e.target.value })
                    }
                    placeholder={bi('e.g., Assistant Teacher', 'যেমন: সহকারী শিক্ষক')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Employment Type', 'চাকরির ধরন')}
                  </label>
                  <select
                    value={newStaffForm.employmentType}
                    onChange={(e) =>
                      setNewStaffForm({
                        ...newStaffForm,
                        employmentType: e.target.value as typeof newStaffForm.employmentType,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="PERMANENT">PERMANENT</option>
                    <option value="PROBATION">PROBATION</option>
                    <option value="CONTRACTUAL">CONTRACTUAL</option>
                    <option value="PART_TIME">PART_TIME</option>
                    <option value="GUEST">GUEST</option>
                    <option value="INTERN">INTERN</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Joining Date *', 'যোগদানের তারিখ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={newStaffForm.joiningDate}
                    onChange={(e) =>
                      setNewStaffForm({ ...newStaffForm, joiningDate: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Work Email', 'ইমেইল')}
                  </label>
                  <input
                    type="email"
                    value={newStaffForm.workEmail}
                    onChange={(e) =>
                      setNewStaffForm({ ...newStaffForm, workEmail: e.target.value })
                    }
                    placeholder="staff@school.edu.bd"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Work Phone', 'ফোন নম্বর')}
                  </label>
                  <input
                    value={newStaffForm.workPhone}
                    onChange={(e) =>
                      setNewStaffForm({ ...newStaffForm, workPhone: e.target.value })
                    }
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddStaffOpen(false)}
                  className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={savingStaff}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
                >
                  {savingStaff ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Save Staff', 'সংরক্ষণ করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD SERVICE RECORD MODAL */}
      {isAddServiceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {bi('Add Service Record', 'সার্ভিস রেকর্ড যোগ করুন')}
            </h3>
            <form onSubmit={handleCreateServiceRecord} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Record Type', 'ধরন')}
                </label>
                <select
                  value={newServiceForm.recordType}
                  onChange={(e) =>
                    setNewServiceForm({
                      ...newServiceForm,
                      recordType: e.target.value as typeof newServiceForm.recordType,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="PROMOTION">PROMOTION</option>
                  <option value="TRANSFER">TRANSFER</option>
                  <option value="INCREMENT">INCREMENT</option>
                  <option value="CONFIRMATION">CONFIRMATION</option>
                  <option value="DESIGNATION_CHANGE">DESIGNATION_CHANGE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Effective Date', 'কার্যকর তারিখ')}
                </label>
                <input
                  type="date"
                  required
                  value={newServiceForm.effectiveDate}
                  onChange={(e) =>
                    setNewServiceForm({ ...newServiceForm, effectiveDate: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Previous Designation', 'পূর্বের পদবি')}
                </label>
                <input
                  value={newServiceForm.previousDesignation}
                  onChange={(e) =>
                    setNewServiceForm({ ...newServiceForm, previousDesignation: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('New Designation', 'নতুন পদবি')}
                </label>
                <input
                  value={newServiceForm.newDesignation}
                  onChange={(e) =>
                    setNewServiceForm({ ...newServiceForm, newDesignation: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Reason / Remarks', 'মন্তব্য')}
                </label>
                <input
                  value={newServiceForm.reason}
                  onChange={(e) => setNewServiceForm({ ...newServiceForm, reason: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddServiceOpen(false)}
                  className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={savingService}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
                >
                  {savingService ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Save', 'সংরক্ষণ করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

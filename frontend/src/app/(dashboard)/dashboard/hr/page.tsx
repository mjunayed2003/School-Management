'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { AlertTriangleIcon, CheckCircleIcon, LockIcon, XIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient, ApiClientError } from '@/lib/api-client';
import {
  extractList,
  type ApplicantRecord,
  type ApplicantStage,
  type HrDocumentType,
  type HrEmploymentType,
  type HrStaffStatus,
  type HrTab,
  type JobPostItem,
  type LeaveRequestItem,
  type LeaveTypeItem,
  type ReviewCycleItem,
  type ReviewRecord,
  type ServiceRecord,
  type StaffDocument,
  type StaffMember,
} from './_components/types';
import {
  ServiceHistorySection,
  StaffDirectorySection,
  StaffFileSection,
  StaffFormModal,
} from './_components/hr-staff-sections';
import {
  LeaveApprovalSection,
  PerformanceReviewsSection,
  RecruitmentSection,
} from './_components/hr-operations-sections';

export default function HrManagementPage() {
  useAuth();
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<HrTab>('directory');

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');

  // Live API Data States
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');

  const [staffDocuments, setStaffDocuments] = useState<StaffDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);

  const [serviceHistoryList, setServiceHistoryList] = useState<ServiceRecord[]>([]);
  const [loadingServiceHistory, setLoadingServiceHistory] = useState(false);

  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestItem[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [loadingLeaves, setLoadingLeaves] = useState(false);

  const [reviewCycles, setReviewCycles] = useState<ReviewCycleItem[]>([]);
  const [reviewsList, setReviewsList] = useState<ReviewRecord[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  const [jobPosts, setJobPosts] = useState<JobPostItem[]>([]);
  const [applicants, setApplicants] = useState<ApplicantRecord[]>([]);
  const [loadingRecruitment, setLoadingRecruitment] = useState(false);

  // Feedback & Modals
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [staffModal, setStaffModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    staff: StaffMember | null;
  }>({ open: false, mode: 'create', staff: null });
  const [savingStaff, setSavingStaff] = useState(false);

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

  const showFeedback = useCallback((type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
  }, []);

  const formatError = useCallback(
    (err: unknown, fallbackEn: string, fallbackBn: string) =>
      err instanceof ApiClientError ? err.userMessage : bi(fallbackEn, fallbackBn),
    [bi],
  );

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
          employmentType: String(r.employmentType ?? 'PERMANENT') as HrEmploymentType,
          joiningDate: r.joiningDate ? (String(r.joiningDate).split('T')[0] ?? '') : '',
          confirmationDate: r.confirmationDate
            ? (String(r.confirmationDate).split('T')[0] ?? null)
            : null,
          status: String(r.status ?? 'ACTIVE') as HrStaffStatus,
          workEmail: typeof r.workEmail === 'string' ? r.workEmail : null,
          workPhone: typeof r.workPhone === 'string' ? r.workPhone : null,
        };
      });
      setStaffList(mapped);
      setSelectedStaffId((prev) => prev || (mapped[0]?.id ?? ''));
    } catch (err) {
      setStaffList([]);
      showFeedback(
        'error',
        formatError(err, 'Failed to load staff directory.', 'স্টাফ তালিকা লোড ব্যর্থ হয়েছে।'),
      );
    } finally {
      setLoadingStaff(false);
    }
  }, [formatError, showFeedback]);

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
        setStaffDocuments(
          extractList<Record<string, unknown>>(docsRes.value).map((d) => ({
            id: String(d.id ?? ''),
            title: String(d.title ?? d.fileName ?? d.documentType ?? 'Document'),
            documentType: String(d.documentType ?? 'DOCUMENT'),
            fileName: String(d.fileName ?? 'document'),
            uploadedAt: d.createdAt ? (String(d.createdAt).split('T')[0] ?? '') : '',
            fileSizeKb: Math.round(Number(d.fileSizeBytes ?? 0) / 1024),
          })),
        );
      } else {
        setStaffDocuments([]);
      }

      if (srvRes.status === 'fulfilled') {
        setServiceHistoryList(
          extractList<Record<string, unknown>>(srvRes.value).map((s) => ({
            id: String(s.id ?? ''),
            effectiveDate: s.effectiveDate ? (String(s.effectiveDate).split('T')[0] ?? '') : '',
            recordType: String(s.recordType ?? 'UPDATE'),
            previousValue: String(s.previousDesignation ?? s.previousDepartment ?? '—'),
            newValue: String(s.newDesignation ?? s.newDepartment ?? '—'),
            remarks: String(s.reason ?? ''),
          })),
        );
      } else {
        setServiceHistoryList([]);
      }
    } finally {
      setLoadingDocs(false);
      setLoadingServiceHistory(false);
    }
  }, []);

  // 3. Load Leave Applications & Types
  const loadLeaves = useCallback(async () => {
    setLoadingLeaves(true);
    try {
      const [appsRes, typesRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/hr/leave/applications?limit=50'),
        apiClient.get<unknown>('/api/v1/hr/leave/types'),
      ]);

      const staffById = new Map(staffList.map((s) => [s.id, s]));

      if (appsRes.status === 'fulfilled') {
        setLeaveRequests(
          extractList<Record<string, unknown>>(appsRes.value).map((l) => {
            const spId = String(l.staffProfileId ?? '');
            const matched = staffById.get(spId);
            return {
              id: String(l.id ?? ''),
              staffProfileId: spId,
              staffName: String(l.staffName ?? matched?.name ?? l.employeeId ?? spId),
              employeeId: typeof l.employeeId === 'string' ? l.employeeId : matched?.employeeCode,
              leaveType: String(l.leaveTypeName ?? l.leaveType ?? 'LEAVE'),
              startDate: l.startDate ? (String(l.startDate).split('T')[0] ?? '') : '',
              endDate: l.endDate ? (String(l.endDate).split('T')[0] ?? '') : '',
              totalDays: Number(l.totalDays ?? l.days ?? 1),
              reason: String(l.reason ?? ''),
              status: String(l.status ?? 'PENDING_APPROVAL'),
              currentApprovalLevel: Number(l.currentApprovalLevel ?? 1),
              totalApprovalLevels: Number(l.totalApprovalLevels ?? 2),
            };
          }),
        );
      } else {
        setLeaveRequests([]);
        showFeedback(
          'error',
          formatError(
            appsRes.reason,
            'Failed to load leave applications.',
            'ছুটির আবেদন লোড ব্যর্থ হয়েছে।',
          ),
        );
      }

      if (typesRes.status === 'fulfilled') {
        setLeaveTypes(
          extractList<Record<string, unknown>>(typesRes.value).map((t) => ({
            id: String(t.id ?? ''),
            code: String(t.code ?? ''),
            name: String(t.name ?? ''),
            nameBn: typeof t.nameBn === 'string' ? t.nameBn : null,
            daysPerYear: Number(t.daysPerYear ?? 0),
            isPaid: Boolean(t.isPaid ?? true),
            isActive: Boolean(t.isActive ?? true),
          })),
        );
      }
    } finally {
      setLoadingLeaves(false);
    }
  }, [formatError, showFeedback, staffList]);

  // 4. Load Performance Cycles & Reviews
  const loadPerformance = useCallback(async () => {
    setLoadingReviews(true);
    try {
      const [cyclesRes, allReviewsRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/hr/performance/cycles'),
        apiClient.get<unknown>('/api/v1/hr/performance/reviews'),
      ]);

      if (cyclesRes.status === 'fulfilled') {
        setReviewCycles(
          extractList<Record<string, unknown>>(cyclesRes.value).map((c) => ({
            id: String(c.id ?? ''),
            title: String(c.title ?? c.name ?? 'Cycle'),
            cycleType: String(c.cycleType ?? 'ANNUAL'),
            startDate: c.startDate ? (String(c.startDate).split('T')[0] ?? '') : '',
            endDate: c.endDate ? (String(c.endDate).split('T')[0] ?? '') : '',
            status: String(c.status ?? 'DRAFT'),
          })),
        );
      } else {
        setReviewCycles([]);
      }

      let rawReviews: Record<string, unknown>[] = [];
      if (allReviewsRes.status === 'fulfilled') {
        rawReviews = extractList<Record<string, unknown>>(allReviewsRes.value);
      } else {
        const myRes = await apiClient
          .get<{ asEmployee?: Record<string, unknown>[]; asReviewer?: Record<string, unknown>[] }>(
            '/api/v1/hr/performance/reviews/me',
          )
          .catch(() => null);
        if (myRes) {
          const seen = new Set<string>();
          for (const item of [...(myRes.asReviewer ?? []), ...(myRes.asEmployee ?? [])]) {
            const id = String(item.id ?? '');
            if (id && !seen.has(id)) {
              seen.add(id);
              rawReviews.push(item);
            }
          }
        }
      }

      setReviewsList(
        rawReviews.map((r) => ({
          id: String(r.id ?? ''),
          cycleTitle: String(r.cycleTitle ?? r.cycleName ?? r.cycleId ?? 'Appraisal'),
          employeeName: String(r.employeeName ?? r.staffName ?? r.staffProfileId ?? 'Staff'),
          reviewerName: String(r.reviewerName ?? r.reviewerStaffProfileId ?? 'Reviewer'),
          overallScore: typeof r.overallScore === 'number' ? r.overallScore : null,
          overallRating: typeof r.overallRating === 'string' ? r.overallRating : null,
          status: String(r.status ?? 'NOT_STARTED'),
        })),
      );
    } finally {
      setLoadingReviews(false);
    }
  }, []);

  // 5. Load Recruitment Jobs & Applicants
  const loadRecruitment = useCallback(async () => {
    setLoadingRecruitment(true);
    try {
      const [jobsRes, appsRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/recruitment/jobs?limit=50'),
        apiClient.get<unknown>('/api/v1/recruitment/applicants?limit=50'),
      ]);

      if (jobsRes.status === 'fulfilled') {
        setJobPosts(
          extractList<Record<string, unknown>>(jobsRes.value).map((j) => ({
            id: String(j.id ?? ''),
            jobCode: String(j.jobCode ?? ''),
            title: String(j.title ?? ''),
            department: String(j.department ?? ''),
            designation: String(j.designation ?? ''),
            employmentType: String(j.employmentType ?? 'PERMANENT') as HrEmploymentType,
            vacancyCount: Number(j.vacancyCount ?? 1),
            applicationDeadline: j.applicationDeadline
              ? (String(j.applicationDeadline).split('T')[0] ?? '')
              : '',
            status: String(j.status ?? 'DRAFT') as JobPostItem['status'],
          })),
        );
      } else {
        setJobPosts([]);
      }

      if (appsRes.status === 'fulfilled') {
        setApplicants(
          extractList<Record<string, unknown>>(appsRes.value).map((a) => ({
            id: String(a.id ?? ''),
            applicantNumber: String(a.applicantNumber ?? ''),
            jobTitle: String(a.jobTitle ?? a.jobPostTitle ?? a.jobPostId ?? 'Position'),
            candidateName: String(a.name ?? a.fullName ?? a.candidateName ?? 'Applicant'),
            stage: String(a.stage ?? 'APPLIED') as ApplicantStage,
            appliedDate: a.createdAt ? (String(a.createdAt).split('T')[0] ?? '') : '',
            qualification: String(a.highestQualification ?? '—'),
            experienceYears: Number(a.experienceYears ?? 0),
            ...(typeof a.email === 'string' ? { email: a.email } : {}),
            ...(typeof a.phoneMasked === 'string' ? { phoneMasked: a.phoneMasked } : {}),
            hiredStaffProfileId:
              typeof a.hiredStaffProfileId === 'string' ? a.hiredStaffProfileId : null,
          })),
        );
      } else {
        setApplicants([]);
        showFeedback(
          'error',
          formatError(
            appsRes.reason,
            'Failed to load recruitment applicants.',
            'নিয়োগ আবেদনকারীদের তালিকা লোড ব্যর্থ হয়েছে।',
          ),
        );
      }
    } finally {
      setLoadingRecruitment(false);
    }
  }, [formatError, showFeedback]);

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

  // Staff Create / Update Handler
  const handleSaveStaff = async (values: {
    employeeId: string;
    name: string;
    department: string;
    designation: string;
    employmentType: HrEmploymentType;
    joiningDate: string;
    status: HrStaffStatus;
    workEmail: string;
    workPhone: string;
  }) => {
    setSavingStaff(true);
    try {
      if (staffModal.mode === 'edit' && staffModal.staff) {
        await apiClient.patch(`/api/v1/hr/staff/${staffModal.staff.id}`, {
          employmentType: values.employmentType,
          department: values.department.trim(),
          designation: values.designation.trim(),
          status: values.status,
          ...(values.workEmail.trim() ? { workEmail: values.workEmail.trim() } : {}),
          ...(values.workPhone.trim() ? { workPhone: values.workPhone.trim() } : {}),
          metadata: { name: values.name.trim() || staffModal.staff.employeeCode },
        });
        showFeedback('success', bi('Staff profile updated.', 'স্টাফ প্রোফাইল আপডেট হয়েছে।'));
      } else {
        await apiClient.post('/api/v1/hr/staff', {
          employeeId: values.employeeId.trim(),
          employmentType: values.employmentType,
          department: values.department.trim(),
          designation: values.designation.trim(),
          joiningDate: values.joiningDate,
          status: 'ACTIVE',
          ...(values.workEmail.trim() ? { workEmail: values.workEmail.trim() } : {}),
          ...(values.workPhone.trim() ? { workPhone: values.workPhone.trim() } : {}),
          metadata: { name: values.name.trim() || values.employeeId.trim() },
        });
        showFeedback(
          'success',
          bi('Staff profile created in database.', 'নতুন স্টাফ প্রোফাইল ডাটাবেসে সংরক্ষিত হয়েছে।'),
        );
      }
      setStaffModal({ open: false, mode: 'create', staff: null });
      await loadStaff();
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to save staff profile.', 'স্টাফ প্রোফাইল সংরক্ষণ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSavingStaff(false);
    }
  };

  // Document Upload & Signed View
  const handleUploadDocument = async (payload: {
    documentType: HrDocumentType;
    title: string;
    fileName: string;
    fileContentBase64: string;
  }) => {
    if (!selectedStaffId) return;
    await apiClient.post(`/api/v1/hr/staff/${selectedStaffId}/documents`, payload);
    showFeedback(
      'success',
      bi('Document compressed & uploaded securely.', 'ডকুমেন্ট সুরক্ষিতভাবে আপলোড হয়েছে।'),
    );
    await loadStaffDetails(selectedStaffId);
  };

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
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to open document.', 'ডকুমেন্ট খুলতে ব্যর্থ হয়েছে।'),
      );
    }
  };

  // Service Record Create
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
      await Promise.all([loadStaffDetails(selectedStaffId), loadStaff()]);
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to add service record.', 'সার্ভিস রেকর্ড যোগ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSavingService(false);
    }
  };

  // Leave Actions
  const handleReviewLeave = async (id: string, level: number, action: 'APPROVE' | 'REJECT') => {
    try {
      await apiClient.post(`/api/v1/hr/leave/applications/${id}/steps/${level}/review`, {
        action,
        remarks: action === 'APPROVE' ? 'Approved from HR dashboard' : 'Rejected from HR dashboard',
      });
      showFeedback(
        'success',
        action === 'APPROVE'
          ? bi('Leave step approved.', 'ছুটির ধাপ অনুমোদিত হয়েছে।')
          : bi('Leave request rejected.', 'ছুটির আবেদন বাতিল করা হয়েছে।'),
      );
      await loadLeaves();
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to review leave request.', 'ছুটির আবেদন আপডেট ব্যর্থ হয়েছে।'),
      );
    }
  };

  const handleCreateLeaveType = async (payload: {
    code: string;
    name: string;
    nameBn?: string;
    daysPerYear: number;
    isPaid: boolean;
  }) => {
    try {
      await apiClient.post('/api/v1/hr/leave/types', payload);
      showFeedback('success', bi('Leave type created.', 'নতুন ছুটির ধরন সংরক্ষিত হয়েছে।'));
      await loadLeaves();
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to create leave type.', 'ছুটির ধরন তৈরি ব্যর্থ হয়েছে।'),
      );
      throw err;
    }
  };

  // Performance Actions
  const handleCreateCycle = async (payload: {
    title: string;
    cycleType: 'ANNUAL' | 'MID_YEAR' | 'PROBATION' | 'SPECIAL';
    startDate: string;
    endDate: string;
  }) => {
    try {
      await apiClient.post('/api/v1/hr/performance/cycles', payload);
      showFeedback('success', bi('Performance cycle created.', 'মূল্যায়ন চক্র তৈরি হয়েছে।'));
      await loadPerformance();
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to create cycle.', 'মূল্যায়ন চক্র তৈরি ব্যর্থ হয়েছে।'),
      );
      throw err;
    }
  };

  const handleAssignPair = async (
    cycleId: string,
    payload: { staffProfileId: string; reviewerStaffProfileId: string },
  ) => {
    try {
      await apiClient.post(`/api/v1/hr/performance/cycles/${cycleId}/assign`, payload);
      showFeedback('success', bi('Review pair assigned.', 'রিভিউ জোড়া নির্ধারণ হয়েছে।'));
      await loadPerformance();
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to assign review pair.', 'রিভিউ নির্ধারণ ব্যর্থ হয়েছে।'),
      );
      throw err;
    }
  };

  // Recruitment Actions
  const handleChangeStage = async (applicantId: string, stage: ApplicantStage) => {
    try {
      await apiClient.patch(`/api/v1/recruitment/applicants/${applicantId}/stage`, { stage });
      showFeedback('success', bi('Applicant stage updated.', 'আবেদনকারীর ধাপ আপডেট হয়েছে।'));
      await loadRecruitment();
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to update applicant stage.', 'ধাপ আপডেট ব্যর্থ হয়েছে।'),
      );
    }
  };

  const handleCreateJobPost = async (payload: {
    jobCode: string;
    title: string;
    department: string;
    designation: string;
    employmentType: HrEmploymentType;
    vacancyCount: number;
    jobDescription: string;
    requirements: string;
    applicationDeadline: string;
  }) => {
    try {
      await apiClient.post('/api/v1/recruitment/jobs', { ...payload, isPublic: true });
      showFeedback('success', bi('Job circular created as draft.', 'নিয়োগ বিজ্ঞপ্তি তৈরি হয়েছে।'));
      await loadRecruitment();
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to create job circular.', 'বিজ্ঞপ্তি তৈরি ব্যর্থ হয়েছে।'),
      );
      throw err;
    }
  };

  const handleToggleJobStatus = async (jobId: string, action: 'publish' | 'close') => {
    try {
      await apiClient.post(`/api/v1/recruitment/jobs/${jobId}/${action}`, {});
      showFeedback(
        'success',
        action === 'publish'
          ? bi('Job post published to careers portal.', 'বিজ্ঞপ্তি পাবলিশ করা হয়েছে।')
          : bi('Job post closed.', 'বিজ্ঞপ্তি বন্ধ করা হয়েছে।'),
      );
      await loadRecruitment();
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to update job status.', 'বিজ্ঞপ্তির স্ট্যাটাস পরিবর্তন ব্যর্থ হয়েছে।'),
      );
    }
  };

  const handleConvertHire = async (
    applicantId: string,
    payload: {
      employeeId: string;
      employmentType: HrEmploymentType;
      joiningDate: string;
      isTeacher: boolean;
    },
  ) => {
    try {
      await apiClient.post(`/api/v1/recruitment/applicants/${applicantId}/convert-hire`, payload);
      showFeedback(
        'success',
        bi('Applicant converted to staff member.', 'আবেদনকারীকে স্টাফ হিসেবে যুক্ত করা হয়েছে।'),
      );
      await Promise.all([loadRecruitment(), loadStaff()]);
    } catch (err) {
      showFeedback(
        'error',
        formatError(err, 'Failed to hire applicant.', 'নিয়োগ রূপান্তর ব্যর্থ হয়েছে।'),
      );
      throw err;
    }
  };

  const departments = useMemo(() => {
    const set = new Set<string>();
    staffList.forEach((s) => {
      if (s.department) set.add(s.department);
    });
    return Array.from(set).sort();
  }, [staffList]);

  const filteredStaff = useMemo(
    () =>
      staffList.filter((s) => {
        const q = searchQuery.toLowerCase();
        const matchesSearch =
          s.name.toLowerCase().includes(q) ||
          s.employeeCode.toLowerCase().includes(q) ||
          s.designation.toLowerCase().includes(q);
        const matchesDept = deptFilter === 'ALL' || s.department === deptFilter;
        return matchesSearch && matchesDept;
      }),
    [staffList, searchQuery, deptFilter],
  );

  const selectedStaff = staffList.find((s) => s.id === selectedStaffId) ?? null;

  const activeStaffCount = staffList.filter((s) => s.status === 'ACTIVE').length;
  const pendingLeaveCount = leaveRequests.filter(
    (l) => l.status === 'PENDING_APPROVAL' || l.status === 'SUBMITTED',
  ).length;

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="bg-white rounded-none shadow-[0_1px_2px_rgba(16,24,40,0.04)] border border-slate-200 p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {bi('HR & Recruitment Management', 'মানবসম্পদ ও নিয়োগ ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Staff master records, personnel files, immutable service history, leave approval, appraisal & recruitment.',
                'স্টাফ মাস্টার রেকর্ড, পার্সোনাল ফাইল, সার্ভিস হিস্ট্রি, ছুটি অনুমোদন, মূল্যায়ন ও নিয়োগ পাইপলাইন।',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-[#C8E6C9] text-xs font-semibold bg-[#EDF7EE] text-[#2E7D32]">
              <LockIcon className="w-3.5 h-3.5" />
              <span>{bi('Restricted Data Class', 'সীমাবদ্ধ অ্যাক্সেস (Restricted)')}</span>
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
            className={`mt-4 px-4 py-2.5 rounded-none text-xs font-medium border flex items-center justify-between gap-3 ${
              feedback.type === 'success'
                ? 'bg-[#EDF7EE] border-[#C8E6C9] text-[#2E7D32]'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircleIcon className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Quick Metrics Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          <div className="border border-slate-200 bg-slate-50/60 p-3 rounded-none">
            <p className="text-[11px] font-bold uppercase text-slate-500">
              {bi('Total Staff', 'মোট স্টাফ')}
            </p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{staffList.length}</p>
          </div>
          <div className="border border-slate-200 bg-slate-50/60 p-3 rounded-none">
            <p className="text-[11px] font-bold uppercase text-slate-500">
              {bi('Active Profiles', 'সক্রিয় প্রোফাইল')}
            </p>
            <p className="text-xl font-bold text-[#2E7D32] mt-0.5">{activeStaffCount}</p>
          </div>
          <div className="border border-slate-200 bg-slate-50/60 p-3 rounded-none">
            <p className="text-[11px] font-bold uppercase text-slate-500">
              {bi('Departments', 'বিভাগ সংখ্যা')}
            </p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{departments.length}</p>
          </div>
          <div className="border border-slate-200 bg-slate-50/60 p-3 rounded-none">
            <p className="text-[11px] font-bold uppercase text-slate-500">
              {bi('Pending Leaves', 'মুলতুবি ছুটি')}
            </p>
            <p className="text-xl font-bold text-amber-700 mt-0.5">{pendingLeaveCount}</p>
          </div>
        </div>

        {/* Boxed Tab Navigation (PeopleDesk Green) */}
        <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'directory', label: bi('Staff Directory', 'স্টাফ ডিরেক্টরি') },
              { id: 'staff-file', label: bi('Staff File & Documents', 'স্টাফ ফাইল ও ডকুমেন্টস') },
              {
                id: 'service-history',
                label: bi('Service History (Immutable)', 'সার্ভিস হিস্ট্রি (অপরিবর্তনীয়)'),
              },
              { id: 'leave', label: bi('Leave Approval', 'ছুটির অনুমোদন') },
              { id: 'reviews', label: bi('Performance Reviews', 'পারফরম্যান্স মূল্যায়ন') },
              { id: 'recruitment', label: bi('Recruitment Pipeline', 'নিয়োগ পাইপলাইন') },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-none border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#C8E6C9]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: STAFF DIRECTORY */}
      {activeTab === 'directory' && (
        <StaffDirectorySection
          staffList={staffList}
          filteredStaff={filteredStaff}
          departments={departments}
          loading={loadingStaff}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          deptFilter={deptFilter}
          onDeptFilterChange={setDeptFilter}
          onOpenAddStaff={() => setStaffModal({ open: true, mode: 'create', staff: null })}
          onOpenEditStaff={(staff) => setStaffModal({ open: true, mode: 'edit', staff })}
          onViewStaffFile={(id) => {
            setSelectedStaffId(id);
            setActiveTab('staff-file');
          }}
          onViewServiceHistory={(id) => {
            setSelectedStaffId(id);
            setActiveTab('service-history');
          }}
        />
      )}

      {/* TAB 2: STAFF FILE & DOCUMENTS */}
      {activeTab === 'staff-file' && (
        <StaffFileSection
          staffList={staffList}
          selectedStaff={selectedStaff}
          selectedStaffId={selectedStaffId}
          onSelectStaff={setSelectedStaffId}
          documents={staffDocuments}
          loading={loadingDocs}
          onViewDocument={(docId) => void handleViewDocument(docId)}
          onUploadDocument={handleUploadDocument}
        />
      )}

      {/* TAB 3: SERVICE HISTORY */}
      {activeTab === 'service-history' && (
        <ServiceHistorySection
          staffList={staffList}
          selectedStaff={selectedStaff}
          selectedStaffId={selectedStaffId}
          onSelectStaff={setSelectedStaffId}
          records={serviceHistoryList}
          loading={loadingServiceHistory}
          onOpenAddRecord={() => setIsAddServiceOpen(true)}
        />
      )}

      {/* TAB 4: LEAVE APPROVAL */}
      {activeTab === 'leave' && (
        <LeaveApprovalSection
          leaveRequests={leaveRequests}
          leaveTypes={leaveTypes}
          loading={loadingLeaves}
          onReviewLeave={handleReviewLeave}
          onCreateLeaveType={handleCreateLeaveType}
        />
      )}

      {/* TAB 5: PERFORMANCE REVIEWS */}
      {activeTab === 'reviews' && (
        <PerformanceReviewsSection
          cycles={reviewCycles}
          reviews={reviewsList}
          staffList={staffList}
          loading={loadingReviews}
          onCreateCycle={handleCreateCycle}
          onAssignPair={handleAssignPair}
        />
      )}

      {/* TAB 6: RECRUITMENT PIPELINE */}
      {activeTab === 'recruitment' && (
        <RecruitmentSection
          jobPosts={jobPosts}
          applicants={applicants}
          loading={loadingRecruitment}
          onChangeStage={handleChangeStage}
          onCreateJobPost={handleCreateJobPost}
          onToggleJobStatus={handleToggleJobStatus}
          onConvertHire={handleConvertHire}
        />
      )}

      {/* CREATE / EDIT STAFF MODAL */}
      {staffModal.open && (
        <StaffFormModal
          mode={staffModal.mode}
          initialStaff={staffModal.staff}
          saving={savingStaff}
          onClose={() => setStaffModal({ open: false, mode: 'create', staff: null })}
          onSubmit={handleSaveStaff}
        />
      )}

      {/* ADD SERVICE RECORD MODAL */}
      {isAddServiceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Add Service Record', 'সার্ভিস রেকর্ড যোগ করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddServiceOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateServiceRecord(e)} className="space-y-3">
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
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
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
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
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
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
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
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Reason / Remarks', 'মন্তব্য')}
                </label>
                <input
                  value={newServiceForm.reason}
                  onChange={(e) => setNewServiceForm({ ...newServiceForm, reason: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddServiceOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-none cursor-pointer"
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={savingService}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#2E7D32] hover:bg-[#256628] rounded-none disabled:opacity-50 cursor-pointer"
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

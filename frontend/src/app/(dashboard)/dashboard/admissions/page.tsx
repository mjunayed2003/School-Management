'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import {
  EditIcon,
  FileTextIcon,
  InfoIcon,
  LockIcon,
  SettingsIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

type AdmissionTab = 'applications' | 'cycles' | 'merit';

interface ApplicationDocumentItem {
  id: string;
  documentType?: string;
  fileName: string;
  mimeType: string;
  fileSize?: number;
}

export interface ApplicationItem {
  id: string;
  trackingCode: string;
  applicantName: string;
  applicantNameBn?: string;
  applicantNameEn?: string;
  appliedClass: string;
  appliedClassBn?: string;
  appliedLevelId?: string | undefined;
  guardianName: string;
  guardianNameBn?: string;
  guardianPhone: string;
  guardianRelationship: string;
  gender: string;
  dateOfBirth?: string;
  birthRegNo?: string;
  religion?: string;
  bloodGroup?: string;
  previousSchool?: string;
  previousSchoolBn?: string;
  previousGpa?: number | null;
  quotaApplied?: string | null;
  quotaAppliedBn?: string | null;
  testScore: number;
  status:
    | 'SUBMITTED'
    | 'UNDER_REVIEW'
    | 'TEST_SCHEDULED'
    | 'TEST_RESULT_ENTERED'
    | 'SHORTLISTED'
    | 'WAITLISTED'
    | 'SELECTED'
    | 'OFFER_SENT'
    | 'ACCEPTED'
    | 'ENROLLED'
    | 'REJECTED'
    | 'WITHDRAWN';
  appliedDate: string;
  cycleId?: string;
  documents: ApplicationDocumentItem[];
}

interface AcademicSection {
  id: string;
  name: string;
  levelId: string;
  academicYearId: string;
}

interface AdmissionCycleItem {
  id: string;
  name: string;
  nameBn?: string | null;
  status: 'DRAFT' | 'OPEN' | 'CLOSED' | 'ARCHIVED';
  openDate: string;
  closeDate: string;
  applicationFee: number;
  totalSeats?: number;
  seatCount?: number;
  levelId?: string;
  academicYearId?: string;
  academicYear?: { id: string; name: string };
  level?: { id: string; name: string; nameBn?: string | null };
}

interface MeritRankingItem {
  applicationId: string;
  trackingCode: string;
  applicantNameEn?: string;
  calculatedScore: number;
  rank: number;
  selectionStatus: string;
  quotaApplied?: string | null;
}

interface MeritListItem {
  id: string;
  cycleId: string;
  listTitle: string;
  isFrozen: boolean;
  frozenAt?: string | null;
  rankings?: MeritRankingItem[];
  createdAt: string;
  cycle?: {
    id: string;
    name: string;
    level?: { id: string; name: string; nameBn?: string | null };
  };
}

interface AcademicLevelItem {
  id: string;
  name: string;
  nameBn?: string | null;
}

interface AcademicYearItem {
  id: string;
  name: string;
  status?: string;
}

export default function AdmissionsPage() {
  const { locale, bi } = useDashboardI18n();
  const pickName = useCallback(
    (en?: string | null, bn?: string | null, fallback = '') =>
      locale === 'bn' ? bn || en || fallback : en || bn || fallback,
    [locale],
  );

  const [activeTab, setActiveTab] = useState<AdmissionTab>('applications');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Search, Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Live DB data
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [isLoadingApplications, setIsLoadingApplications] = useState(false);

  const [cycles, setCycles] = useState<AdmissionCycleItem[]>([]);
  const [sections, setSections] = useState<AcademicSection[]>([]);
  const [levels, setLevels] = useState<AcademicLevelItem[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYearItem[]>([]);
  const [meritLists, setMeritLists] = useState<MeritListItem[]>([]);
  const [isLoadingCycles, setIsLoadingCycles] = useState(false);

  // Merit List Controls
  const [meritCycleId, setMeritCycleId] = useState('');
  const [isGeneratingMerit, setIsGeneratingMerit] = useState(false);
  const [freezingMeritList, setFreezingMeritList] = useState<MeritListItem | null>(null);
  const [isFreezing, setIsFreezing] = useState(false);

  // Cycle Create/Edit Modal State
  const [showCycleModal, setShowCycleModal] = useState(false);
  const [editingCycle, setEditingCycle] = useState<AdmissionCycleItem | null>(null);
  const [cycleForm, setCycleForm] = useState({
    name: '',
    academicYearId: '',
    levelId: '',
    levelIds: [] as string[],
    openDate: '',
    closeDate: '',
    seatCount: 60,
    applicationFee: 500,
    status: 'OPEN' as 'DRAFT' | 'OPEN' | 'CLOSED' | 'ARCHIVED',
  });
  const [isSavingCycle, setIsSavingCycle] = useState(false);

  // View Details & Document Preview Modal State
  const [viewingApp, setViewingApp] = useState<ApplicationItem | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    fileName: string;
    mimeType: string;
    url: string;
  } | null>(null);
  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);

  // Edit Application Modal State
  const [editingApp, setEditingApp] = useState<ApplicationItem | null>(null);
  const [editForm, setEditForm] = useState({
    nameBn: '',
    nameEn: '',
    dateOfBirth: '',
    gender: 'MALE',
    birthRegNo: '',
    guardianNameEn: '',
    guardianNameBn: '',
    guardianPhone: '',
    guardianRelationship: 'FATHER',
    previousSchool: '',
    previousGpa: '',
    quotaApplied: '',
    bloodGroup: '',
    religion: '',
  });
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);

  // Action Modals State
  const [selectedApp, setSelectedApp] = useState<ApplicationItem | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Enroll Modal State
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrollSection, setEnrollSection] = useState('');
  const [enrollRoll, setEnrollRoll] = useState('1');
  const [isEnrolling, setIsEnrolling] = useState(false);

  // Test Marks Modal State
  const [showTestMarksModal, setShowTestMarksModal] = useState(false);
  const [testMarksInput, setTestMarksInput] = useState<string>('');
  const [isSavingTestMarks, setIsSavingTestMarks] = useState(false);

  // Workflow Settings (Auto Enroll / Send to Review toggleable ON/OFF) & Score Sorting
  const [workflowSettings, setWorkflowSettings] = useState<{
    enabled: boolean;
    autoShowEnroll: boolean;
    autoShowReview: boolean;
  }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem('sc_admission_workflow_settings');
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<{
            enabled: boolean;
            autoShowEnroll: boolean;
            autoShowReview: boolean;
          }>;
          return {
            enabled: parsed.enabled ?? true,
            autoShowEnroll: parsed.autoShowEnroll ?? true,
            autoShowReview: parsed.autoShowReview ?? true,
          };
        }
      } catch {
        // Ignore storage errors
      }
    }
    return { enabled: true, autoShowEnroll: true, autoShowReview: true };
  });
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  const [scoreSort, setScoreSort] = useState<'desc' | 'asc'>('desc');

  const updateWorkflowSettings = (
    updater: (prev: { enabled: boolean; autoShowEnroll: boolean; autoShowReview: boolean }) => {
      enabled: boolean;
      autoShowEnroll: boolean;
      autoShowReview: boolean;
    },
  ) => {
    setWorkflowSettings((prev) => {
      const next = updater(prev);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('sc_admission_workflow_settings', JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
  };

  // Load Metadata (Cycles, Sections, Levels, Years, Merit Lists) from live DB
  const loadMetadata = useCallback(async () => {
    setIsLoadingCycles(true);
    try {
      const [cyclesRes, sectionsRes, levelsRes, yearsRes, meritRes] = await Promise.all([
        apiClient.get<AdmissionCycleItem[]>('/api/admissions/cycles').catch(() => []),
        apiClient.get<AcademicSection[]>('/api/academic-structure/sections').catch(() => []),
        apiClient.get<AcademicLevelItem[]>('/api/academic-structure/levels').catch(() => []),
        apiClient.get<AcademicYearItem[]>('/api/academic-structure/years').catch(() => []),
        apiClient.get<MeritListItem[]>('/api/admissions/merit-lists').catch(() => []),
      ]);
      if (Array.isArray(cyclesRes)) {
        setCycles(cyclesRes);
        if (cyclesRes.length > 0 && !meritCycleId) {
          setMeritCycleId(cyclesRes[0]?.id || '');
        }
      }
      if (Array.isArray(sectionsRes)) {
        setSections(sectionsRes);
        if (sectionsRes.length > 0 && !enrollSection) {
          setEnrollSection(sectionsRes[0]?.id || '');
        }
      }
      if (Array.isArray(levelsRes)) setLevels(levelsRes);
      if (Array.isArray(yearsRes)) setAcademicYears(yearsRes);
      if (Array.isArray(meritRes)) setMeritLists(meritRes);
    } catch {
      // Ignore background metadata errors
    } finally {
      setIsLoadingCycles(false);
    }
  }, [enrollSection, meritCycleId]);

  // Load Applications from live DB
  const loadApplications = useCallback(async () => {
    setIsLoadingApplications(true);
    try {
      const queryParams = new URLSearchParams();
      if (statusFilter) queryParams.set('status', statusFilter);
      interface RawAdmissionApplication {
        id: string;
        trackingCode: string;
        nameEn?: string;
        nameBn?: string;
        applicantNameEn?: string;
        applicantNameBn?: string;
        cycle?: { level?: { id?: string; name?: string; nameBn?: string } };
        guardianNameEn?: string;
        guardianNameBn?: string;
        guardianPhone?: string;
        guardianRelationship?: string;
        gender?: string;
        dateOfBirth?: string;
        birthRegNo?: string;
        religion?: string;
        bloodGroup?: string;
        previousSchool?: string;
        previousGpa?: number | string | null;
        quotaApplied?: string | null;
        testMarks?: number | string | null;
        meritScore?: number | string | null;
        status: ApplicationItem['status'];
        createdAt?: string;
        cycleId?: string;
        documents?: ApplicationDocumentItem[];
      }
      const res = await apiClient.get<
        RawAdmissionApplication[] | { data?: RawAdmissionApplication[] }
      >(`/api/admissions/applications?${queryParams.toString()}`);
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      const mapped: ApplicationItem[] = list.map((a) => {
        const nameEn = a.nameEn || a.applicantNameEn || '';
        const nameBn = a.nameBn || a.applicantNameBn || '';
        return {
          id: a.id,
          trackingCode: a.trackingCode,
          applicantName: nameEn || nameBn || '',
          applicantNameBn: nameBn || nameEn || '',
          applicantNameEn: nameEn || nameBn || '',
          appliedClass: a.cycle?.level?.name || a.cycle?.level?.nameBn || '—',
          appliedClassBn: a.cycle?.level?.nameBn || a.cycle?.level?.name || '—',
          appliedLevelId: a.cycle?.level?.id,
          guardianName: a.guardianNameEn || a.guardianNameBn || '',
          guardianNameBn: a.guardianNameBn || a.guardianNameEn || '',
          guardianPhone: a.guardianPhone || '—',
          guardianRelationship: a.guardianRelationship || 'FATHER',
          gender: a.gender || '',
          dateOfBirth: a.dateOfBirth ? a.dateOfBirth.split('T')[0] || '' : '',
          birthRegNo: a.birthRegNo || '',
          religion: a.religion || '',
          bloodGroup: a.bloodGroup || '',
          previousSchool: a.previousSchool || '',
          previousGpa:
            a.previousGpa !== null && a.previousGpa !== undefined ? Number(a.previousGpa) : null,
          quotaApplied: a.quotaApplied || null,
          testScore: a.testMarks ? Number(a.testMarks) : a.meritScore ? Number(a.meritScore) : 0,
          status: a.status,
          appliedDate: a.createdAt ? new Date(a.createdAt).toISOString().split('T')[0]! : '',
          cycleId: a.cycleId || '',
          documents: Array.isArray(a.documents) ? a.documents : [],
        };
      });
      setApplications(mapped);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      }
    } finally {
      setIsLoadingApplications(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadMetadata();
    void loadApplications();
  }, [loadMetadata, loadApplications]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, scoreSort]);

  // Preview uploaded applicant document via signed URL
  const handlePreviewDocument = async (doc: ApplicationDocumentItem) => {
    setLoadingDocId(doc.id);
    setErrorMessage(null);
    try {
      const res = await apiClient.get<{
        signedUrl: string;
        fileName: string;
        mimeType: string;
      }>(`/api/admissions/documents/${encodeURIComponent(doc.id)}/signed-url`);
      if (res?.signedUrl) {
        setPreviewDoc({
          fileName: res.fileName || doc.fileName,
          mimeType: res.mimeType || doc.mimeType,
          url: res.signedUrl,
        });
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Unable to load document preview.', 'ডকুমেন্ট প্রিভিউ লোড করা যায়নি।'),
      );
    } finally {
      setLoadingDocId(null);
    }
  };

  // Open Edit Application Modal
  const handleOpenEdit = (app: ApplicationItem) => {
    setEditingApp(app);
    setEditForm({
      nameBn: app.applicantNameBn || app.applicantName || '',
      nameEn: app.applicantNameEn || app.applicantName || '',
      dateOfBirth: app.dateOfBirth || '',
      gender: app.gender || 'MALE',
      birthRegNo: app.birthRegNo || '',
      guardianNameEn: app.guardianName || '',
      guardianNameBn: app.guardianNameBn || app.guardianName || '',
      guardianPhone:
        app.guardianPhone.includes('*') || app.guardianPhone === '—' ? '' : app.guardianPhone,
      guardianRelationship: app.guardianRelationship || 'FATHER',
      previousSchool: pickName(app.previousSchool, app.previousSchoolBn),
      previousGpa:
        app.previousGpa !== null && app.previousGpa !== undefined ? String(app.previousGpa) : '',
      quotaApplied: pickName(app.quotaApplied, app.quotaAppliedBn),
      bloodGroup: app.bloodGroup || '',
      religion: app.religion || '',
    });
  };

  // Save Edited Application (strictly live DB API, zero fake fallback)
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApp) return;
    setIsUpdatingApp(true);
    setErrorMessage(null);
    try {
      await apiClient.patch(`/api/admissions/applications/${editingApp.id}`, {
        nameBn: editForm.nameBn.trim(),
        nameEn: editForm.nameEn.trim(),
        dateOfBirth: editForm.dateOfBirth || undefined,
        gender: editForm.gender,
        birthRegNo: editForm.birthRegNo.trim() || undefined,
        guardianNameEn: editForm.guardianNameEn.trim(),
        guardianNameBn: editForm.guardianNameBn.trim() || undefined,
        guardianPhone: editForm.guardianPhone.trim() || undefined,
        guardianRelationship: editForm.guardianRelationship,
        previousSchool: editForm.previousSchool.trim() || undefined,
        previousGpa: editForm.previousGpa ? parseFloat(editForm.previousGpa) : undefined,
        quotaApplied: editForm.quotaApplied.trim() || undefined,
        bloodGroup: editForm.bloodGroup || undefined,
        religion: editForm.religion || undefined,
      });

      setSuccessMessage(
        bi(
          `Applicant "${editForm.nameEn || editForm.nameBn}" updated successfully.`,
          `আবেদনকারী "${editForm.nameBn}"-এর তথ্য সফলভাবে সংশোধন করা হয়েছে।`,
        ),
      );
      setEditingApp(null);
      await loadApplications();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to update application details.', 'আবেদনের তথ্য সংরক্ষণ করা যায়নি।'),
      );
    } finally {
      setIsUpdatingApp(false);
    }
  };

  // Update Application Status (live DB API)
  const handleUpdateStatus = async (
    appId: string,
    newStatus: ApplicationItem['status'],
    note?: string,
  ) => {
    setErrorMessage(null);
    try {
      await apiClient.post(`/api/admissions/applications/${appId}/status`, {
        toStatus: newStatus,
        note: note || undefined,
      });
      setSuccessMessage(
        bi(
          `Application status updated to ${newStatus}.`,
          `আবেদনের স্ট্যাটাস পরিবর্তিত হয়েছে: ${newStatus}`,
        ),
      );
      await loadApplications();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to update application status.', 'আবেদনের স্ট্যাটাস পরিবর্তন করা যায়নি।'),
      );
    }
  };

  // Reject Application
  const handleConfirmReject = async () => {
    if (!selectedApp) return;
    await handleUpdateStatus(selectedApp.id, 'REJECTED', rejectReason);
    setShowRejectModal(false);
    setSelectedApp(null);
    setRejectReason('');
  };

  // Generate Live Merit List via Backend API
  const handleGenerateMeritList = async () => {
    if (!meritCycleId) {
      setErrorMessage(
        bi('Please select an admission cycle first.', 'আগে একটি ভর্তি সেশন নির্বাচন করুন।'),
      );
      return;
    }
    const targetCycle = cycles.find((c) => c.id === meritCycleId);
    const title = targetCycle
      ? `${pickName(targetCycle.name, targetCycle.nameBn)} — Merit List`
      : 'Admission Merit List';

    setIsGeneratingMerit(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/admissions/merit-lists/generate', {
        cycleId: meritCycleId,
        listTitle: title,
      });
      setSuccessMessage(
        bi(
          'Merit list generated from database scores. Review and click Freeze to finalize.',
          'ডাটাবেস স্কোর থেকে মেধাতালিকা তৈরি হয়েছে। যাচাই করে ফ্রিজ করুন।',
        ),
      );
      await loadMetadata();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to generate merit list.', 'মেধাতালিকা তৈরি করা যায়নি।'),
      );
    } finally {
      setIsGeneratingMerit(false);
    }
  };

  // Freeze Merit List via Live Backend API
  const handleFreezeMeritList = async () => {
    if (!freezingMeritList) return;
    setIsFreezing(true);
    setErrorMessage(null);
    try {
      await apiClient.post(`/api/admissions/merit-lists/${freezingMeritList.id}/freeze`, {});
      setFreezingMeritList(null);
      setSuccessMessage(
        bi(
          'Merit list frozen. Top candidates are now marked SELECTED.',
          'মেধাতালিকা চূড়ান্ত (Frozen) করা হয়েছে এবং নির্বাচিতদের স্ট্যাটাস আপডেট হয়েছে।',
        ),
      );
      await Promise.all([loadMetadata(), loadApplications()]);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to freeze merit list.', 'মেধাতালিকা ফ্রিজ করা যায়নি।'),
      );
    } finally {
      setIsFreezing(false);
    }
  };

  // Eligible sections for selected applicant
  const enrollSectionOptions = useMemo(() => {
    if (selectedApp?.appliedLevelId) {
      const matched = sections.filter((s) => s.levelId === selectedApp.appliedLevelId);
      if (matched.length > 0) return matched;
    }
    return sections;
  }, [sections, selectedApp]);

  // Open Enroll Modal
  const handleOpenEnrollModal = (app: ApplicationItem) => {
    setSelectedApp(app);
    const matching = app.appliedLevelId
      ? sections.filter((s) => s.levelId === app.appliedLevelId)
      : sections;
    const pool = matching.length > 0 ? matching : sections;
    setEnrollSection(pool[0]?.id || '');
    setEnrollRoll('1');
    setShowEnrollModal(true);
  };

  // Enroll Applicant (live DB API, zero fake fallback)
  const handleConfirmEnroll = async () => {
    if (!selectedApp || !enrollSection) return;
    const displayApplicantName = pickName(
      selectedApp.applicantNameEn || selectedApp.applicantName,
      selectedApp.applicantNameBn,
    );
    setIsEnrolling(true);
    setErrorMessage(null);
    try {
      const isDirectEnroll =
        workflowSettings.enabled &&
        workflowSettings.autoShowEnroll &&
        selectedApp.status !== 'SELECTED' &&
        selectedApp.status !== 'ACCEPTED';

      await apiClient.post(`/api/admissions/applications/${selectedApp.id}/enroll`, {
        sectionId: enrollSection,
        rollNumber: enrollRoll,
        ...(isDirectEnroll ? { allowDirectEnroll: true } : {}),
      });

      setSuccessMessage(
        bi(
          `Applicant "${displayApplicantName}" enrolled successfully (Roll ${enrollRoll}).`,
          `শিক্ষার্থী "${displayApplicantName}" সফলভাবে ভর্তি হয়েছে (রোল ${formatDigits(enrollRoll, locale)})।`,
        ),
      );
      setShowEnrollModal(false);
      setSelectedApp(null);
      await loadApplications();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to complete student enrollment.', 'শিক্ষার্থী ভর্তি সম্পন্ন করা যায়নি।'),
      );
    } finally {
      setIsEnrolling(false);
    }
  };

  // Save Test Marks (live DB API, zero fake fallback)
  const handleSaveTestMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;
    setIsSavingTestMarks(true);
    setErrorMessage(null);
    try {
      const marks = parseFloat(testMarksInput);
      await apiClient.post(`/api/admissions/applications/${selectedApp.id}/test-marks`, {
        testMarks: marks,
      });
      setSuccessMessage(
        bi(
          `Admission test marks (${marks}) saved successfully.`,
          `ভর্তি পরীক্ষার নম্বর (${formatDigits(marks, locale)}) সংরক্ষণ করা হয়েছে।`,
        ),
      );
      setShowTestMarksModal(false);
      setSelectedApp(null);
      await loadApplications();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save test marks.', 'পরীক্ষার নম্বর সংরক্ষণ করা যায়নি।'),
      );
    } finally {
      setIsSavingTestMarks(false);
    }
  };

  // Open Cycle Create Modal
  const handleOpenCreateCycle = () => {
    setEditingCycle(null);
    const currentYear = new Date().getFullYear();
    setCycleForm({
      name: bi(
        `Admission Circular ${currentYear}`,
        `ভর্তি সার্কুলার ${formatDigits(currentYear, 'bn')}`,
      ),
      academicYearId: academicYears[0]?.id || '',
      levelId: levels[0]?.id || '',
      levelIds: levels.map((lvl) => lvl.id),
      openDate: new Date().toISOString().split('T')[0]!,
      closeDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]!,
      seatCount: 60,
      applicationFee: 500,
      status: 'OPEN',
    });
    setShowCycleModal(true);
  };

  // Open Cycle Edit Modal
  const handleOpenEditCycle = (c: AdmissionCycleItem) => {
    setEditingCycle(c);
    const targetLevelId = c.levelId || c.level?.id || levels[0]?.id || '';
    setCycleForm({
      name: pickName(c.name, c.nameBn),
      academicYearId: c.academicYearId || c.academicYear?.id || academicYears[0]?.id || '',
      levelId: targetLevelId,
      levelIds: targetLevelId ? [targetLevelId] : [],
      openDate: c.openDate ? c.openDate.split('T')[0]! : '',
      closeDate: c.closeDate ? c.closeDate.split('T')[0]! : '',
      seatCount: Number(c.seatCount || c.totalSeats || 60),
      applicationFee: Number(c.applicationFee || 0),
      status: c.status,
    });
    setShowCycleModal(true);
  };

  const handleToggleLevelSelection = (lvlId: string) => {
    setCycleForm((prev) => {
      const exists = prev.levelIds.includes(lvlId);
      const updated = exists
        ? prev.levelIds.filter((id) => id !== lvlId)
        : [...prev.levelIds, lvlId];
      return {
        ...prev,
        levelIds: updated,
        levelId: updated[0] || '',
      };
    });
  };

  const handleSelectAllLevels = () => {
    setCycleForm((prev) => ({
      ...prev,
      levelIds: levels.map((l) => l.id),
      levelId: levels[0]?.id || '',
    }));
  };

  const handleClearAllLevels = () => {
    setCycleForm((prev) => ({
      ...prev,
      levelIds: [],
      levelId: '',
    }));
  };

  // Save Cycle (Create / Update)
  const handleSaveCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cycleForm.academicYearId) {
      setErrorMessage(bi('Please select an academic year.', 'অনুগ্রহ করে শিক্ষাবর্ষ নির্বাচন করুন।'));
      return;
    }

    if (editingCycle) {
      if (!cycleForm.levelId) {
        setErrorMessage(bi('Please select a class.', 'অনুগ্রহ করে শ্রেণি নির্বাচন করুন।'));
        return;
      }
    } else if (cycleForm.levelIds.length === 0) {
      setErrorMessage(
        bi('Please select at least one class.', 'অনুগ্রহ করে অন্তত একটি শ্রেণি নির্বাচন করুন।'),
      );
      return;
    }

    setIsSavingCycle(true);
    setErrorMessage(null);
    try {
      if (editingCycle) {
        await apiClient.put(`/api/admissions/cycles/${editingCycle.id}`, {
          name: cycleForm.name,
          academicYearId: cycleForm.academicYearId,
          levelId: cycleForm.levelId,
          openDate: new Date(cycleForm.openDate).toISOString(),
          closeDate: new Date(cycleForm.closeDate).toISOString(),
          seatCount: Number(cycleForm.seatCount),
          applicationFee: Number(cycleForm.applicationFee),
          status: cycleForm.status,
        });
        setSuccessMessage(
          bi(
            `Admission circular "${cycleForm.name}" updated successfully.`,
            `ভর্তি সার্কুলার "${cycleForm.name}" হালনাগাদ করা হয়েছে।`,
          ),
        );
      } else {
        const promises = cycleForm.levelIds.map((lvlId) => {
          const matchedLvl = levels.find((l) => l.id === lvlId);
          const lvlName = pickName(matchedLvl?.name, matchedLvl?.nameBn);
          const cycleName =
            cycleForm.levelIds.length === 1 ? cycleForm.name : `${cycleForm.name} - ${lvlName}`;

          return apiClient.post('/api/admissions/cycles', {
            name: cycleName,
            academicYearId: cycleForm.academicYearId,
            levelId: lvlId,
            openDate: new Date(cycleForm.openDate).toISOString(),
            closeDate: new Date(cycleForm.closeDate).toISOString(),
            seatCount: Number(cycleForm.seatCount),
            applicationFee: Number(cycleForm.applicationFee),
            status: cycleForm.status,
          });
        });

        await Promise.all(promises);
        setSuccessMessage(
          bi(
            `Admission circulars created for ${cycleForm.levelIds.length} class(es).`,
            `${formatDigits(cycleForm.levelIds.length, locale)} টি শ্রেণির ভর্তি সার্কুলার তৈরি হয়েছে।`,
          ),
        );
      }

      setShowCycleModal(false);
      setEditingCycle(null);
      await loadMetadata();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to save admission circular.', 'ভর্তি সার্কুলার সংরক্ষণ করা যায়নি।'),
      );
    } finally {
      setIsSavingCycle(false);
    }
  };

  // Filter & Sort applications
  const filteredApplications = useMemo(() => {
    const filtered = applications.filter((app) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        searchQuery === '' ||
        app.applicantName.toLowerCase().includes(q) ||
        (app.applicantNameBn && app.applicantNameBn.toLowerCase().includes(q)) ||
        (app.applicantNameEn && app.applicantNameEn.toLowerCase().includes(q)) ||
        app.trackingCode.toLowerCase().includes(q) ||
        app.guardianPhone.includes(searchQuery);

      const matchesStatus = statusFilter === '' || app.status === statusFilter;
      return matchesSearch && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      const scoreA = typeof a.testScore === 'number' && a.testScore > 0 ? a.testScore : -1;
      const scoreB = typeof b.testScore === 'number' && b.testScore > 0 ? b.testScore : -1;
      if (scoreSort === 'desc') return scoreB - scoreA;
      if (scoreA === -1 && scoreB === -1) return 0;
      if (scoreA === -1) return 1;
      if (scoreB === -1) return -1;
      return scoreA - scoreB;
    });
  }, [applications, searchQuery, statusFilter, scoreSort]);

  const totalPages = Math.max(1, Math.ceil(filteredApplications.length / pageSize));
  const paginatedApplications = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredApplications.slice(start, start + pageSize);
  }, [filteredApplications, currentPage]);

  // Crisp 4-corner Status Badges (PeopleDesk Green palette)
  const getStatusBadge = (status: ApplicationItem['status']) => {
    switch (status) {
      case 'SUBMITTED':
        return (
          <span className="inline-block text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200">
            {bi('Submitted', 'দাখিলকৃত')}
          </span>
        );
      case 'UNDER_REVIEW':
        return (
          <span className="inline-block text-[11px] font-semibold px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200">
            {bi('Under Review', 'যাচাইাধীন')}
          </span>
        );
      case 'TEST_SCHEDULED':
        return (
          <span className="inline-block text-[11px] font-semibold px-2 py-0.5 bg-sky-50 text-sky-800 border border-sky-200">
            {bi('Test Scheduled', 'পরীক্ষা নির্ধারিত')}
          </span>
        );
      case 'TEST_RESULT_ENTERED':
        return (
          <span className="inline-block text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-800 border border-slate-300">
            {bi('Marks Entered', 'নম্বর সংরক্ষিত')}
          </span>
        );
      case 'SHORTLISTED':
        return (
          <span className="inline-block text-[11px] font-semibold px-2 py-0.5 bg-[#EDF7EE] text-[#2E7D32] border border-emerald-200">
            {bi('Shortlisted', 'বাছাইকৃত')}
          </span>
        );
      case 'SELECTED':
      case 'ACCEPTED':
        return (
          <span className="inline-block text-[11px] font-bold px-2 py-0.5 bg-[#EDF7EE] text-[#2E7D32] border border-emerald-300">
            {bi('Selected on Merit', 'মেধাতালিকায় নির্বাচিত')}
          </span>
        );
      case 'WAITLISTED':
        return (
          <span className="inline-block text-[11px] font-semibold px-2 py-0.5 bg-orange-50 text-orange-800 border border-orange-200">
            {bi('Waitlisted', 'অপেক্ষমাণ')}
          </span>
        );
      case 'ENROLLED':
        return (
          <span className="inline-block text-[11px] font-bold px-2 py-0.5 bg-[#2E7D32] text-white border border-[#2E7D32]">
            {bi('Enrolled', 'ভর্তিকৃত')}
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-block text-[11px] font-semibold px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200">
            {bi('Rejected', 'বাতিল')}
          </span>
        );
      case 'WITHDRAWN':
        return (
          <span className="inline-block text-[11px] font-semibold px-2 py-0.5 bg-slate-200 text-slate-700 border border-slate-300">
            {bi('Withdrawn', 'প্রত্যাহারকৃত')}
          </span>
        );
      default:
        return (
          <span className="inline-block text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Clean Header Card (PeopleDesk Green Style) */}
      <div className="bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {bi('Admissions & Applications', 'ভর্তি কার্যক্রম ও আবেদন ব্যবস্থাপনা')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {bi(
              'Manage admission circulars, review applications, publish merit lists, and enroll students.',
              'ভর্তি সার্কুলার, আবেদন যাচাই, মেধাতালিকা এবং শিক্ষার্থী ভর্তি পরিচালনা করুন।',
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadMetadata();
            void loadApplications();
          }}
          className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] text-slate-700 transition-colors cursor-pointer self-start sm:self-auto"
        >
          {bi('Refresh', 'রিফ্রেশ')}
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center justify-between gap-2"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label={bi('Dismiss', 'বন্ধ করুন')}
            className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] text-xs font-medium flex items-center justify-between gap-2">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            aria-label={bi('Dismiss', 'বন্ধ করুন')}
            className="text-[#2E7D32] hover:text-[#1B5E20] p-1 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Boxed Navigation Tabs (PeopleDesk Green, 4-corner) */}
      <div className="bg-white border border-slate-200/90 p-2 flex flex-wrap gap-1.5">
        {(
          [
            {
              id: 'applications',
              label: bi(
                `Applications (${formatDigits(filteredApplications.length, locale)})`,
                `আবেদন তালিকা (${formatDigits(filteredApplications.length, locale)})`,
              ),
            },
            {
              id: 'cycles',
              label: bi(
                `Admission Cycles (${formatDigits(cycles.length, locale)})`,
                `ভর্তি সেশন (${formatDigits(cycles.length, locale)})`,
              ),
            },
            {
              id: 'merit',
              label: bi(
                `Merit Lists (${formatDigits(meritLists.length, locale)})`,
                `মেধাতালিকা (${formatDigits(meritLists.length, locale)})`,
              ),
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: APPLICATIONS LIST */}
      {/* ========================================================================= */}
      {activeTab === 'applications' && (
        <Can
          permission="admission.read"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi(
                'You do not have permission to view applications.',
                'আবেদন তালিকা দেখার অনুমতি নেই।',
              )}
            </p>
          }
        >
          <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4">
            {/* Admission Workflow Settings Bar */}
            <div className="border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <SettingsIcon className="w-4 h-4 text-[#2E7D32]" />
                    <span>{bi('Enrollment & Review Settings', 'ভর্তি ও রিভিউ সেটিংস')}</span>
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold border ${
                      workflowSettings.enabled
                        ? 'bg-[#EDF7EE] text-[#2E7D32] border-emerald-200'
                        : 'bg-slate-200 text-slate-600 border-slate-300'
                    }`}
                  >
                    {workflowSettings.enabled
                      ? bi('Auto Actions: ON', 'অটো অ্যাকশন: চালু')
                      : bi('Auto Actions: OFF', 'অটো অ্যাকশন: বন্ধ')}
                  </span>
                  {workflowSettings.enabled && (
                    <span className="text-[11px] text-slate-500">
                      {workflowSettings.autoShowEnroll &&
                        bi('Direct Enroll (any score)', 'যেকোনো স্কোরে সরাসরি ভর্তি')}
                      {workflowSettings.autoShowEnroll && workflowSettings.autoShowReview
                        ? ' · '
                        : ''}
                      {workflowSettings.autoShowReview && bi('Re-send to Review', 'পুনরায় রিভিউ')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="toggle-workflow-master"
                    onClick={() =>
                      updateWorkflowSettings((prev) => ({ ...prev, enabled: !prev.enabled }))
                    }
                    className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      workflowSettings.enabled
                        ? 'bg-[#2E7D32] hover:bg-[#256628] text-white'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                    }`}
                  >
                    {workflowSettings.enabled
                      ? bi('Turn OFF', 'বন্ধ করুন')
                      : bi('Turn ON', 'চালু করুন')}
                  </button>
                  <button
                    type="button"
                    data-testid="toggle-settings-panel"
                    onClick={() => setShowSettingsPanel((v) => !v)}
                    className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:text-[#2E7D32] hover:border-[#2E7D32] text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {showSettingsPanel ? bi('Hide Options', 'লুকান') : bi('Configure', 'কনফিগার')}
                  </button>
                </div>
              </div>

              {showSettingsPanel && (
                <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-start gap-2.5 p-3 bg-white border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="setting-auto-enroll"
                      checked={workflowSettings.autoShowEnroll}
                      disabled={!workflowSettings.enabled}
                      onChange={(e) =>
                        updateWorkflowSettings((prev) => ({
                          ...prev,
                          autoShowEnroll: e.target.checked,
                        }))
                      }
                      className="mt-0.5 accent-[#2E7D32]"
                    />
                    <div className="text-xs">
                      <span className="font-semibold text-slate-800 block">
                        {bi('Direct Enroll Action', 'সরাসরি ভর্তি বাটন দেখান')}
                      </span>
                      <span className="text-slate-500">
                        {bi(
                          'Allow enrolling applicants directly from Submitted, Under Review, or Marks Entered.',
                          'দাখিলকৃত, যাচাইাধীন বা নম্বর প্রদানের পর সরাসরি ভর্তি করার সুবিধা চালু রাখুন।',
                        )}
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 bg-white border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="setting-auto-review"
                      checked={workflowSettings.autoShowReview}
                      disabled={!workflowSettings.enabled}
                      onChange={(e) =>
                        updateWorkflowSettings((prev) => ({
                          ...prev,
                          autoShowReview: e.target.checked,
                        }))
                      }
                      className="mt-0.5 accent-[#2E7D32]"
                    />
                    <div className="text-xs">
                      <span className="font-semibold text-slate-800 block">
                        {bi('Re-send to Review Action', 'রিভিউতে পাঠানোর বাটন দেখান')}
                      </span>
                      <span className="text-slate-500">
                        {bi(
                          'Allow moving selected, waitlisted, or rejected applicants back to Under Review.',
                          'নির্বাচিত, অপেক্ষমাণ বা বাতিল আবেদনকারীদের পুনরায় যাচাইাধীন অবস্থায় পাঠান।',
                        )}
                      </span>
                    </div>
                  </label>
                </div>
              )}
            </div>

            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-6">
                <Input
                  placeholder={bi(
                    'Search by tracking code, applicant name or mobile...',
                    'ট্র্যাকিং কোড, শিক্ষার্থীর নাম বা মোবাইল দিয়ে খুঁজুন...',
                  )}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3">
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  options={[
                    { value: '', label: bi('All Statuses', 'সকল স্ট্যাটাস') },
                    { value: 'SUBMITTED', label: bi('Submitted', 'দাখিলকৃত') },
                    { value: 'UNDER_REVIEW', label: bi('Under Review', 'যাচাইাধীন') },
                    { value: 'TEST_RESULT_ENTERED', label: bi('Marks Entered', 'নম্বর সংরক্ষিত') },
                    { value: 'SHORTLISTED', label: bi('Shortlisted', 'বাছাইকৃত') },
                    { value: 'SELECTED', label: bi('Selected on Merit', 'মেধাতালিকায় নির্বাচিত') },
                    { value: 'ENROLLED', label: bi('Enrolled', 'ভর্তিকৃত') },
                    { value: 'REJECTED', label: bi('Rejected', 'বাতিল') },
                  ]}
                />
              </div>
              <div className="sm:col-span-3">
                <Select
                  value={scoreSort}
                  onChange={(e) => setScoreSort(e.target.value as 'desc' | 'asc')}
                  options={[
                    { value: 'desc', label: bi('Score: High → Low', 'নম্বর: বেশি → কম') },
                    { value: 'asc', label: bi('Score: Low → High', 'নম্বর: কম → বেশি') },
                  ]}
                />
              </div>
            </div>

            {/* Applications Table */}
            <div className="overflow-x-auto border border-slate-200">
              <table className="w-full text-xs text-left rtl:text-right">
                <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3.5 font-bold">{bi('Tracking Code', 'ট্র্যাকিং কোড')}</th>
                    <th className="py-3 px-3.5 font-bold">{bi('Applicant', 'আবেদনকারী')}</th>
                    <th className="py-3 px-3.5 font-bold">{bi('Applied Class', 'আবেদিত শ্রেণি')}</th>
                    <th className="py-3 px-3.5 font-bold">{bi('Score', 'স্কোর')}</th>
                    <th className="py-3 px-3.5 font-bold">{bi('Status', 'স্ট্যাটাস')}</th>
                    <th className="py-3 px-3.5 font-bold text-center">
                      {bi('Actions', 'কার্যক্রম')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoadingApplications ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        {bi('Loading applications...', 'আবেদন লোড হচ্ছে...')}
                      </td>
                    </tr>
                  ) : paginatedApplications.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        {bi('No applications found.', 'কোনো আবেদন পাওয়া যায়নি।')}
                      </td>
                    </tr>
                  ) : (
                    paginatedApplications.map((app) => (
                      <tr key={app.id} className="hover:bg-[#EDF7EE]/40 transition-colors">
                        <td className="py-3 px-3.5 font-mono font-bold text-[#2E7D32] text-xs whitespace-nowrap">
                          {app.trackingCode}
                        </td>
                        <td className="py-3 px-3.5">
                          <p className="font-bold text-slate-900">
                            {pickName(
                              app.applicantNameEn || app.applicantName,
                              app.applicantNameBn,
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono">
                            {bi('Guardian:', 'অভিভাবক:')}{' '}
                            {pickName(app.guardianName, app.guardianNameBn)} ({app.guardianPhone})
                          </p>
                        </td>
                        <td className="py-3 px-3.5 text-slate-700 font-medium">
                          {pickName(app.appliedClass, app.appliedClassBn)}
                        </td>
                        <td className="py-3 px-3.5 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {app.testScore > 0
                            ? `${formatDigits(app.testScore, locale)} / ${formatDigits(100, locale)}`
                            : '—'}
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {getStatusBadge(app.status)}
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setViewingApp(app)}
                              className="px-2.5 py-1 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                            >
                              {bi('View', 'দেখুন')}
                            </button>

                            <Can permission="admission.manage">
                              {app.status !== 'ENROLLED' && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(app)}
                                  className="px-2.5 py-1 text-xs font-semibold border border-amber-300 bg-white hover:bg-amber-50 text-amber-800 cursor-pointer"
                                >
                                  {bi('Edit', 'সংশোধন')}
                                </button>
                              )}
                            </Can>

                            <Can permission="admission.review">
                              {(app.status === 'SUBMITTED' ||
                                (workflowSettings.enabled &&
                                  workflowSettings.autoShowReview &&
                                  app.status !== 'UNDER_REVIEW' &&
                                  app.status !== 'ENROLLED')) && (
                                <button
                                  type="button"
                                  onClick={() => void handleUpdateStatus(app.id, 'UNDER_REVIEW')}
                                  className="px-2.5 py-1 text-xs font-semibold border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32] text-slate-700 cursor-pointer"
                                >
                                  {app.status === 'SUBMITTED'
                                    ? bi('Start Review', 'যাচাই শুরু')
                                    : bi('Send to Review', 'রিভিউতে দিন')}
                                </button>
                              )}
                            </Can>

                            <Can permission="admission.review">
                              {app.status === 'UNDER_REVIEW' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedApp(app);
                                    setTestMarksInput(
                                      app.testScore > 0 ? String(app.testScore) : '',
                                    );
                                    setShowTestMarksModal(true);
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold border border-sky-300 bg-white hover:bg-sky-50 text-sky-800 cursor-pointer"
                                >
                                  {bi('Enter Marks', 'নম্বর দিন')}
                                </button>
                              )}
                            </Can>

                            <Can permission="admission.enroll">
                              {(app.status === 'SELECTED' ||
                                app.status === 'ACCEPTED' ||
                                (workflowSettings.enabled &&
                                  workflowSettings.autoShowEnroll &&
                                  app.status !== 'ENROLLED' &&
                                  app.status !== 'REJECTED')) && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEnrollModal(app)}
                                  className="px-2.5 py-1 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white cursor-pointer"
                                >
                                  {bi('Enroll', 'ভর্তি করুন')}
                                </button>
                              )}
                            </Can>

                            <Can permission="admission.review">
                              {app.status !== 'REJECTED' && app.status !== 'ENROLLED' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedApp(app);
                                    setShowRejectModal(true);
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
                                >
                                  {bi('Reject', 'বাতিল')}
                                </button>
                              )}
                            </Can>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Working Pagination */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
              <p>
                {bi(
                  `Showing ${formatDigits(paginatedApplications.length, locale)} of ${formatDigits(filteredApplications.length, locale)} application(s)`,
                  `মোট ${formatDigits(filteredApplications.length, locale)} টির মধ্যে ${formatDigits(paginatedApplications.length, locale)} টি আবেদন প্রদর্শিত হচ্ছে`,
                )}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-[#EDF7EE] text-slate-700 font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  {bi('Previous', 'পূর্ববর্তী')}
                </button>
                <span className="px-2 font-semibold">
                  {bi(
                    `Page ${formatDigits(currentPage, locale)} / ${formatDigits(totalPages, locale)}`,
                    `পৃষ্ঠা ${formatDigits(currentPage, locale)} / ${formatDigits(totalPages, locale)}`,
                  )}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-[#EDF7EE] text-slate-700 font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  {bi('Next', 'পরবর্তী')}
                </button>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: ADMISSION CYCLES */}
      {/* ========================================================================= */}
      {activeTab === 'cycles' && (
        <Can
          permission="admission.manage"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi('You do not have permission to view this section.', 'এই অংশ দেখার অনুমতি নেই।')}
            </p>
          }
        >
          <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Admission Cycles & Circulars', 'ভর্তি সেশন ও সার্কুলার')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    'Configure admission dates, seat capacity, fees, and online application status.',
                    'ভর্তি আবেদনের তারিখ, আসন সংখ্যা, আবেদন ফি ও স্ট্যাটাস নিয়ন্ত্রণ করুন।',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenCreateCycle}
                className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer self-start sm:self-auto"
              >
                {bi('+ New Admission Cycle', '+ নতুন ভর্তি সার্কুলার')}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {isLoadingCycles ? (
                <div className="col-span-2 py-8 text-center text-slate-400 text-xs">
                  {bi('Loading admission cycles...', 'ভর্তি সার্কুলার লোড হচ্ছে...')}
                </div>
              ) : cycles.length > 0 ? (
                cycles.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 bg-white border border-slate-200 border-l-[3px] border-l-[#2E7D32] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900 text-sm block">
                          {pickName(c.name, c.nameBn)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {pickName(
                            c.level?.name,
                            c.level?.nameBn,
                            bi('Class not specified', 'শ্রেণি নির্দিষ্ট নয়'),
                          )}{' '}
                          · {c.academicYear?.name || bi('Academic Year', 'শিক্ষাবর্ষ')}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 border ${
                          c.status === 'OPEN'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-emerald-200'
                            : c.status === 'DRAFT'
                              ? 'bg-slate-100 text-slate-700 border-slate-200'
                              : c.status === 'CLOSED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {c.status === 'OPEN'
                          ? bi('Open', 'চলমান')
                          : c.status === 'DRAFT'
                            ? bi('Draft', 'খসড়া')
                            : c.status === 'CLOSED'
                              ? bi('Closed', 'বন্ধ')
                              : bi('Archived', 'সংরক্ষিত')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100">
                      <div>
                        <span className="block text-slate-400 text-[11px]">
                          {bi('Open Date', 'শুরুর তারিখ')}
                        </span>
                        <span className="font-semibold text-slate-800">
                          {c.openDate ? c.openDate.split('T')[0] : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400 text-[11px]">
                          {bi('Close Date', 'শেষ তারিখ')}
                        </span>
                        <span className="font-semibold text-slate-800">
                          {c.closeDate ? c.closeDate.split('T')[0] : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400 text-[11px]">
                          {bi('Application Fee', 'আবেদন ফি')}
                        </span>
                        <span className="font-semibold text-slate-800 font-mono">
                          ৳ {formatDigits(c.applicationFee ?? 0, locale)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400 text-[11px]">
                          {bi('Total Seats', 'মোট আসন')}
                        </span>
                        <span className="font-semibold text-slate-800 font-mono">
                          {formatDigits(c.seatCount ?? c.totalSeats ?? 0, locale)}{' '}
                          {bi('seats', 'টি')}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleOpenEditCycle(c)}
                        className="px-3 py-1.5 text-xs font-semibold border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] cursor-pointer"
                      >
                        {bi('Edit Cycle', 'সম্পাদনা করুন')}
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 bg-slate-50 border border-dashed border-slate-300 text-center space-y-3 col-span-2">
                  <p className="text-slate-600 text-xs font-medium">
                    {bi('No admission cycles found.', 'কোনো ভর্তি সার্কুলার পাওয়া যায়নি।')}
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreateCycle}
                    className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer"
                  >
                    {bi('+ Create New Cycle', '+ নতুন সার্কুলার তৈরি করুন')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </Can>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: MERIT LIST & FREEZING (100% LIVE DB API) */}
      {/* ========================================================================= */}
      {activeTab === 'merit' && (
        <Can
          permission="admission.manage"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi('You do not have permission to view this section.', 'এই অংশ দেখার অনুমতি নেই।')}
            </p>
          }
        >
          <div className="space-y-5">
            {/* Generate Merit List Card */}
            <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex-1 max-w-md">
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    {bi(
                      'Select Admission Cycle to Generate Merit List',
                      'মেধাতালিকা তৈরির ভর্তি সেশন',
                    )}
                  </label>
                  <select
                    value={meritCycleId}
                    onChange={(e) => setMeritCycleId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 bg-white text-slate-800"
                  >
                    <option value="">{bi('Select a cycle...', 'সেশন নির্বাচন করুন...')}</option>
                    {cycles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pickName(c.name, c.nameBn)} (
                        {pickName(c.level?.name, c.level?.nameBn, bi('Class', 'শ্রেণি'))})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={!meritCycleId || isGeneratingMerit}
                  onClick={() => void handleGenerateMeritList()}
                  className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isGeneratingMerit
                    ? bi('Generating...', 'তৈরি হচ্ছে...')
                    : bi('Generate Merit List', 'মেধাতালিকা তৈরি করুন')}
                </button>
              </div>
            </div>

            {/* Persisted Merit Lists from DB */}
            <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                {bi('Generated Merit Lists', 'প্রণীত মেধাতালিকাসমূহ')}
              </h2>

              {meritLists.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  {bi(
                    'No merit lists generated yet. Select a cycle above and click "Generate Merit List".',
                    'এখনও কোনো মেধাতালিকা তৈরি করা হয়নি। উপরে সেশন নির্বাচন করে তৈরি করুন।',
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {meritLists.map((ml) => {
                    const rankings = Array.isArray(ml.rankings) ? ml.rankings : [];
                    return (
                      <div key={ml.id} className="border border-slate-200">
                        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-xs text-slate-900 block">
                              {ml.listTitle}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {formatDigits(rankings.length, locale)}{' '}
                              {bi('ranked candidate(s)', 'জন পরীক্ষার্থী')}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {ml.isFrozen ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#EDF7EE] border border-emerald-200 text-[#2E7D32] text-[11px] font-bold">
                                <LockIcon className="w-3.5 h-3.5" />
                                <span>{bi('Frozen (Final)', 'ফ্রিজড (চূড়ান্ত)')}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setFreezingMeritList(ml)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer"
                              >
                                <LockIcon className="w-3.5 h-3.5" />
                                <span>{bi('Freeze Merit List', 'মেধাতালিকা ফ্রিজ করুন')}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {rankings.length === 0 ? (
                          <div className="p-4 text-center text-xs text-slate-400">
                            {bi(
                              'No ranked candidates in this cycle.',
                              'এই সেশনে কোনো পরীক্ষার্থী নেই।',
                            )}
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100">
                            {rankings.map((item) => (
                              <div
                                key={`${ml.id}-${item.applicationId}`}
                                className="px-4 py-2.5 flex items-center justify-between text-xs hover:bg-slate-50"
                              >
                                <div className="flex items-center gap-3">
                                  <span className="font-mono font-bold text-[#2E7D32] w-7">
                                    #{formatDigits(item.rank, locale)}
                                  </span>
                                  <div>
                                    <span className="font-bold text-slate-900 block">
                                      {item.applicantNameEn || item.trackingCode}
                                    </span>
                                    <span className="text-[11px] font-mono text-slate-400">
                                      {item.trackingCode}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold text-[#2E7D32] bg-[#EDF7EE] px-2 py-0.5 border border-emerald-200">
                                    {formatDigits(item.calculatedScore, locale)}
                                  </span>
                                  <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200">
                                    {item.selectionStatus}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Can>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: VIEW APPLICANT DETAILS & DOCUMENTS */}
      {/* ========================================================================= */}
      {viewingApp && (
        <Modal
          isOpen={Boolean(viewingApp)}
          onClose={() => setViewingApp(null)}
          title={bi('Applicant Details', 'আবেদনকারীর বিস্তারিত তথ্য')}
          size="lg"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  {pickName(
                    viewingApp.applicantNameEn || viewingApp.applicantName,
                    viewingApp.applicantNameBn,
                  )}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {locale === 'bn'
                    ? `English: ${viewingApp.applicantNameEn || '—'}`
                    : `Bangla: ${viewingApp.applicantNameBn || '—'}`}
                </p>
                <p className="text-xs text-[#2E7D32] font-mono font-bold mt-1">
                  {bi('Tracking Code:', 'ট্র্যাকিং কোড:')} {viewingApp.trackingCode}
                </p>
              </div>
              <div className="text-right space-y-1">
                <div>{getStatusBadge(viewingApp.status)}</div>
                <span className="block text-xs font-mono font-bold text-slate-600">
                  {bi('Score:', 'স্কোর:')}{' '}
                  {viewingApp.testScore > 0
                    ? `${formatDigits(viewingApp.testScore, locale)}/${formatDigits(100, locale)}`
                    : bi('Pending', 'অপেক্ষমাণ')}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 bg-white border border-slate-200 space-y-2">
                <h4 className="font-bold text-slate-700 uppercase tracking-wide border-b border-slate-100 pb-1.5 text-[11px]">
                  {bi('Personal & Academic Info', 'ব্যক্তিগত ও একাডেমিক তথ্য')}
                </h4>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">{bi('Date of Birth:', 'জন্ম তারিখ:')}</span>
                  <span className="font-semibold text-slate-800">
                    {viewingApp.dateOfBirth || '—'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">{bi('Gender:', 'লিঙ্গ:')}</span>
                  <span className="font-semibold text-slate-800">{viewingApp.gender || '—'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">{bi('Birth Reg (BRN):', 'জন্ম নিবন্ধন:')}</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {viewingApp.birthRegNo || '—'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">{bi('Blood Group:', 'রক্তের গ্রুপ:')}</span>
                  <span className="font-semibold text-slate-800">
                    {viewingApp.bloodGroup || '—'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">{bi('Previous School:', 'পূর্বের বিদ্যালয়:')}</span>
                  <span className="font-semibold text-slate-800">
                    {viewingApp.previousSchool || viewingApp.previousSchoolBn
                      ? `${pickName(viewingApp.previousSchool, viewingApp.previousSchoolBn)} (GPA: ${viewingApp.previousGpa ?? '—'})`
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="p-3.5 bg-white border border-slate-200 space-y-2">
                <h4 className="font-bold text-slate-700 uppercase tracking-wide border-b border-slate-100 pb-1.5 text-[11px]">
                  {bi('Guardian & Application Info', 'অভিভাবক ও আবেদনের তথ্য')}
                </h4>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">{bi('Guardian Name:', 'অভিভাবকের নাম:')}</span>
                  <span className="font-semibold text-slate-800">
                    {pickName(viewingApp.guardianName, viewingApp.guardianNameBn) || '—'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">{bi('Relationship:', 'সম্পর্ক:')}</span>
                  <span className="font-semibold text-slate-800">
                    {viewingApp.guardianRelationship || '—'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">{bi('Mobile Number:', 'মোবাইল নম্বর:')}</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {viewingApp.guardianPhone}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">{bi('Quota:', 'কোটা:')}</span>
                  <span className="font-semibold text-slate-800">
                    {pickName(
                      viewingApp.quotaApplied,
                      viewingApp.quotaAppliedBn,
                      bi('General', 'সাধারণ'),
                    )}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">{bi('Applied Date:', 'আবেদনের তারিখ:')}</span>
                  <span className="font-semibold text-slate-800">
                    {viewingApp.appliedDate || '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Uploaded Documents */}
            {viewingApp.documents.length > 0 && (
              <div className="p-3.5 bg-white border border-slate-200 space-y-2">
                <h4 className="font-bold text-slate-700 uppercase tracking-wide border-b border-slate-100 pb-1.5 text-[11px]">
                  {bi('Uploaded Documents', 'সংযুক্ত ডকুমেন্টসমূহ')}
                </h4>
                <div className="divide-y divide-slate-100">
                  {viewingApp.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileTextIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />
                        <span className="font-medium text-slate-800 truncate">{doc.fileName}</span>
                      </div>
                      <button
                        type="button"
                        disabled={loadingDocId === doc.id}
                        onClick={() => void handlePreviewDocument(doc)}
                        className="px-2.5 py-1 border border-[#2E7D32] bg-white hover:bg-[#EDF7EE] text-[#2E7D32] text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {loadingDocId === doc.id ? bi('Opening...', 'খুলছে...') : bi('View', 'দেখুন')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <Can permission="admission.manage">
                {viewingApp.status !== 'ENROLLED' && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingApp;
                      setViewingApp(null);
                      handleOpenEdit(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-amber-300 bg-white hover:bg-amber-50 text-amber-800 cursor-pointer"
                  >
                    <EditIcon className="w-3.5 h-3.5" />
                    <span>{bi('Edit Details', 'তথ্য সংশোধন করুন')}</span>
                  </button>
                )}
              </Can>
              <button
                type="button"
                onClick={() => setViewingApp(null)}
                className="px-4 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold cursor-pointer ml-auto"
              >
                {bi('Close', 'বন্ধ করুন')}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Document In-Page Preview Modal */}
      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setPreviewDoc(null)} />
          <div className="relative bg-white border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[88vh] flex flex-col z-10">
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900 truncate">{previewDoc.fileName}</h3>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold"
                >
                  {bi('Download', 'ডাউনলোড')}
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                  aria-label={bi('Close', 'বন্ধ করুন')}
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-white flex items-center justify-center">
              {previewDoc.mimeType.startsWith('image/') ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.fileName}
                  className="max-h-[70vh] max-w-full object-contain border border-slate-200"
                />
              ) : (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.fileName}
                  className="w-full h-[70vh] border border-slate-200"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: EDIT APPLICATION DETAILS */}
      {/* ========================================================================= */}
      {editingApp && (
        <Modal
          isOpen={Boolean(editingApp)}
          onClose={() => setEditingApp(null)}
          title={bi('Edit Applicant Details', 'আবেদনকারীর তথ্য সংশোধন')}
          size="lg"
        >
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="p-3 bg-[#EDF7EE] border border-emerald-200 text-xs text-[#2E7D32] flex items-start gap-2">
              <InfoIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {bi(
                  'Update any mistakes in applicant name, birth registration, or guardian details below.',
                  'আবেদনকারীর নাম, জন্মনিবন্ধন বা অভিভাবকের তথ্যে ভুল থাকলে নিচে সংশোধন করে সংরক্ষণ করুন।',
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={bi('Student Name (Bangla)', 'শিক্ষার্থীর নাম (বাংলা)')}
                value={editForm.nameBn}
                onChange={(e) => setEditForm({ ...editForm, nameBn: e.target.value })}
                required
              />
              <Input
                label={bi('Student Name (English)', 'শিক্ষার্থীর নাম (ইংরেজি)')}
                value={editForm.nameEn}
                onChange={(e) => setEditForm({ ...editForm, nameEn: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label={bi('Date of Birth', 'জন্ম তারিখ')}
                type="date"
                value={editForm.dateOfBirth}
                onChange={(e) => setEditForm({ ...editForm, dateOfBirth: e.target.value })}
              />
              <Select
                label={bi('Gender', 'লিঙ্গ')}
                value={editForm.gender}
                onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                options={[
                  { value: 'MALE', label: bi('Male', 'ছাত্র') },
                  { value: 'FEMALE', label: bi('Female', 'ছাত্রী') },
                  { value: 'OTHER', label: bi('Other', 'অন্যান্য') },
                ]}
              />
              <Input
                label={bi('Birth Registration No', 'জন্ম নিবন্ধন নম্বর')}
                value={editForm.birthRegNo}
                onChange={(e) => setEditForm({ ...editForm, birthRegNo: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label={bi('Guardian Name', 'অভিভাবকের নাম')}
                value={editForm.guardianNameBn}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    guardianNameBn: e.target.value,
                    guardianNameEn: e.target.value,
                  })
                }
                required
              />
              <Input
                label={bi('Guardian Mobile', 'অভিভাবকের মোবাইল')}
                value={editForm.guardianPhone}
                onChange={(e) => setEditForm({ ...editForm, guardianPhone: e.target.value })}
                placeholder={bi('Leave blank to keep existing', 'অপরিবর্তিত রাখতে খালি রাখুন')}
              />
              <Select
                label={bi('Relationship', 'সম্পর্ক')}
                value={editForm.guardianRelationship}
                onChange={(e) => setEditForm({ ...editForm, guardianRelationship: e.target.value })}
                options={[
                  { value: 'FATHER', label: bi('Father', 'পিতা') },
                  { value: 'MOTHER', label: bi('Mother', 'মাতা') },
                  { value: 'LEGAL_GUARDIAN', label: bi('Legal Guardian', 'আইনগত অভিভাবক') },
                  { value: 'OTHER', label: bi('Other', 'অন্যান্য') },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={bi('Previous School', 'পূর্ববর্তী বিদ্যালয়')}
                value={editForm.previousSchool}
                onChange={(e) => setEditForm({ ...editForm, previousSchool: e.target.value })}
                placeholder={bi('School name...', 'স্কুলের নাম...')}
              />
              <Input
                label={bi('Previous Exam GPA', 'পূর্ববর্তী পরীক্ষার জিপিএ')}
                type="number"
                step="0.01"
                value={editForm.previousGpa}
                onChange={(e) => setEditForm({ ...editForm, previousGpa: e.target.value })}
                placeholder="5.00"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingApp(null)}
                disabled={isUpdatingApp}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isUpdatingApp}>
                {bi('Save Changes', 'সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: TEST MARKS ENTRY */}
      {/* ========================================================================= */}
      {showTestMarksModal && selectedApp && (
        <Modal
          isOpen={showTestMarksModal}
          onClose={() => setShowTestMarksModal(false)}
          title={bi('Enter Admission Test Marks', 'ভর্তি পরীক্ষার নম্বর প্রদান')}
          size="sm"
        >
          <form onSubmit={handleSaveTestMarks} className="space-y-4">
            <p className="text-xs text-slate-600">
              {bi('Applicant:', 'আবেদনকারী:')}{' '}
              <strong className="text-slate-900">
                {pickName(
                  selectedApp.applicantNameEn || selectedApp.applicantName,
                  selectedApp.applicantNameBn,
                )}
              </strong>{' '}
              ({pickName(selectedApp.appliedClass, selectedApp.appliedClassBn)})
            </p>
            <Input
              label={bi('Obtained Marks (out of 100)', 'প্রাপ্ত নম্বর (১০০-এর মধ্যে)')}
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={testMarksInput}
              onChange={(e) => setTestMarksInput(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setShowTestMarksModal(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isSavingTestMarks}>
                {bi('Save Marks', 'সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: FREEZE MERIT LIST CONFIRMATION */}
      {/* ========================================================================= */}
      <ConfirmDialog
        isOpen={Boolean(freezingMeritList)}
        onCancel={() => setFreezingMeritList(null)}
        onConfirm={handleFreezeMeritList}
        title={bi('Freeze Merit List', 'মেধাতালিকা ফ্রিজ নিশ্চিতকরণ')}
        message={bi(
          'Once frozen, merit rankings are locked and selected candidates will be marked SELECTED.',
          'মেধাতালিকা ফ্রিজ করার পর ক্রমতালিকা লক হবে এবং নির্বাচিতদের স্ট্যাটাস SELECTED হবে।',
        )}
        confirmLabel={bi('Yes, Freeze', 'হ্যাঁ, ফ্রিজ করুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={false}
        isLoading={isFreezing}
      />

      {/* ========================================================================= */}
      {/* MODAL 5: REJECT APPLICATION */}
      {/* ========================================================================= */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => setShowRejectModal(false)}
        title={bi('Reject Application', 'আবেদন বাতিল করুন')}
        size="md"
      >
        <div className="space-y-4">
          <Input
            label={bi('Reason for Rejection', 'বাতিলের কারণ')}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder={bi('Enter reason...', 'কারণ লিখুন...')}
            required
          />
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowRejectModal(false)}>
              {bi('Cancel', 'বাতিল')}
            </Button>
            <Button type="button" variant="danger" onClick={handleConfirmReject}>
              {bi('Confirm Reject', 'আবেদন বাতিল করুন')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 6: ENROLL APPLICANT (REAL DB SECTIONS ONLY) */}
      {/* ========================================================================= */}
      <Modal
        isOpen={showEnrollModal}
        onClose={() => setShowEnrollModal(false)}
        title={bi('Enroll Student & Assign Roll', 'চূড়ান্ত ভর্তি ও রোল বরাদ্দ')}
        size="md"
      >
        {selectedApp && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              {bi('Applicant:', 'আবেদনকারী:')}{' '}
              <span className="font-bold text-slate-900">
                {pickName(
                  selectedApp.applicantNameEn || selectedApp.applicantName,
                  selectedApp.applicantNameBn,
                )}
              </span>{' '}
              ({pickName(selectedApp.appliedClass, selectedApp.appliedClassBn)})
            </p>
            {enrollSectionOptions.length === 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                {bi(
                  'No sections found in database. Create a section in Academic Setup first.',
                  'ডাটাবেসে কোনো সেকশন পাওয়া যায়নি। আগে একাডেমিক সেটআপ থেকে সেকশন তৈরি করুন।',
                )}
              </div>
            ) : (
              <Select
                label={bi('Select Section', 'সেকশন নির্বাচন করুন')}
                value={enrollSection}
                onChange={(e) => setEnrollSection(e.target.value)}
                options={enrollSectionOptions.map((s) => ({ value: s.id, label: s.name }))}
              />
            )}
            <Input
              label={bi('Class Roll Number', 'শ্রেণি রোল নম্বর')}
              type="number"
              value={enrollRoll}
              onChange={(e) => setEnrollRoll(e.target.value)}
              required
            />
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setShowEnrollModal(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                type="button"
                variant="primary"
                isLoading={isEnrolling}
                disabled={!enrollSection || enrollSectionOptions.length === 0}
                onClick={handleConfirmEnroll}
              >
                {bi('Complete Enrollment', 'ভর্তি সম্পন্ন করুন')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 7: CREATE / EDIT ADMISSION CYCLE */}
      {/* ========================================================================= */}
      <Modal
        isOpen={showCycleModal}
        onClose={() => {
          setShowCycleModal(false);
          setEditingCycle(null);
        }}
        title={
          editingCycle
            ? bi('Edit Admission Cycle', 'ভর্তি সার্কুলার সম্পাদনা')
            : bi('Create Admission Cycle', 'নতুন ভর্তি সার্কুলার তৈরি')
        }
        size="lg"
      >
        <form onSubmit={handleSaveCycle} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Input
                label={bi('Circular / Cycle Name *', 'সার্কুলার / সেশনের নাম *')}
                value={cycleForm.name}
                onChange={(e) => setCycleForm({ ...cycleForm, name: e.target.value })}
                placeholder={bi('e.g. Admission Cycle 2026', 'যেমন: ভর্তি সেশন ২০২৬')}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Academic Year *', 'শিক্ষাবর্ষ *')}
              </label>
              <select
                className="w-full px-3 py-2 text-xs border border-slate-300 bg-white focus:outline-none focus:border-[#2E7D32]"
                value={cycleForm.academicYearId}
                onChange={(e) => setCycleForm({ ...cycleForm, academicYearId: e.target.value })}
                required
              >
                <option value="">{bi('Select Academic Year', 'শিক্ষাবর্ষ নির্বাচন করুন')}</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {editingCycle
                    ? bi('Class / Level *', 'শ্রেণি *')
                    : bi('Select Classes *', 'শ্রেণি নির্বাচন করুন *')}
                </label>
                {!editingCycle && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={handleSelectAllLevels}
                      className="text-[#2E7D32] hover:underline font-semibold cursor-pointer"
                    >
                      {bi('Select All', 'সবগুলো')}
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={handleClearAllLevels}
                      className="text-slate-500 hover:underline cursor-pointer"
                    >
                      {bi('Clear', 'মুছুন')}
                    </button>
                  </div>
                )}
              </div>

              {editingCycle ? (
                <select
                  className="w-full px-3 py-2 text-xs border border-slate-300 bg-white focus:outline-none focus:border-[#2E7D32]"
                  value={cycleForm.levelId}
                  onChange={(e) => setCycleForm({ ...cycleForm, levelId: e.target.value })}
                  required
                >
                  <option value="">{bi('Select Class', 'শ্রেণি নির্বাচন করুন')}</option>
                  {levels.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {pickName(lvl.name, lvl.nameBn)}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="border border-slate-200 p-2.5 bg-slate-50/50 max-h-48 overflow-y-auto space-y-1.5">
                  {levels.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2 text-center">
                      {bi('No classes found.', 'কোনো শ্রেণি পাওয়া যায়নি।')}
                    </p>
                  ) : (
                    levels.map((lvl) => {
                      const isChecked = cycleForm.levelIds.includes(lvl.id);
                      return (
                        <label
                          key={lvl.id}
                          className={`flex items-center justify-between p-2 border text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-[#EDF7EE] border-emerald-300 text-slate-900 font-semibold'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleLevelSelection(lvl.id)}
                              className="accent-[#2E7D32] w-4 h-4 cursor-pointer"
                            />
                            <span>{pickName(lvl.name, lvl.nameBn)}</span>
                          </div>
                          {isChecked && (
                            <span className="text-[10px] bg-[#2E7D32] text-white font-bold px-2 py-0.5">
                              {bi('Selected', 'নির্বাচিত')}
                            </span>
                          )}
                        </label>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <Input
              label={bi('Open Date *', 'শুরুর তারিখ *')}
              type="date"
              value={cycleForm.openDate}
              onChange={(e) => setCycleForm({ ...cycleForm, openDate: e.target.value })}
              required
            />

            <Input
              label={bi('Close Date *', 'শেষ তারিখ *')}
              type="date"
              value={cycleForm.closeDate}
              onChange={(e) => setCycleForm({ ...cycleForm, closeDate: e.target.value })}
              required
            />

            <Input
              label={bi('Total Seats *', 'মোট আসন সংখ্যা *')}
              type="number"
              min="1"
              value={cycleForm.seatCount}
              onChange={(e) =>
                setCycleForm({ ...cycleForm, seatCount: parseInt(e.target.value, 10) || 0 })
              }
              required
            />

            <Input
              label={bi('Application Fee (BDT) *', 'আবেদন ফি (টাকা) *')}
              type="number"
              min="0"
              value={cycleForm.applicationFee}
              onChange={(e) =>
                setCycleForm({ ...cycleForm, applicationFee: parseInt(e.target.value, 10) || 0 })
              }
              required
            />

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Circular Status *', 'সার্কুলার স্ট্যাটাস *')}
              </label>
              <select
                className="w-full px-3 py-2 text-xs border border-slate-300 bg-white focus:outline-none focus:border-[#2E7D32]"
                value={cycleForm.status}
                onChange={(e) =>
                  setCycleForm({ ...cycleForm, status: e.target.value as typeof cycleForm.status })
                }
              >
                <option value="OPEN">
                  {bi('Open — Accepting applications', 'চলমান — আবেদন গ্রহণ চলছে')}
                </option>
                <option value="DRAFT">{bi('Draft — Not published', 'খসড়া — প্রকাশিত নয়')}</option>
                <option value="CLOSED">
                  {bi('Closed — Applications ended', 'বন্ধ — আবেদন শেষ')}
                </option>
                <option value="ARCHIVED">{bi('Archived', 'সংরক্ষিত')}</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowCycleModal(false);
                setEditingCycle(null);
              }}
            >
              {bi('Cancel', 'বাতিল')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSavingCycle}>
              {editingCycle
                ? bi('Save Changes', 'পরিবর্তন সংরক্ষণ')
                : bi('Publish Circular', 'সার্কুলার প্রকাশ করুন')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

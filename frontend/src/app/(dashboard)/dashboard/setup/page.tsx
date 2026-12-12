'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  LockIcon,
  SettingsIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { compressFileForUpload } from '@/lib/image-compress';
import { AcademicModals } from './_components/AcademicModals';
import { AcademicSetupTab } from './_components/AcademicSetupTab';
import { BrandingSetupTab } from './_components/BrandingSetupTab';
import { FeesModals } from './_components/FeesModals';
import { FeesSetupTab } from './_components/FeesSetupTab';
import { GradingSetupTab } from './_components/GradingSetupTab';
import { SetupSummaryCards } from './_components/SetupSummaryCards';
import { TemplatesSetupTab } from './_components/TemplatesSetupTab';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  getLevelDisplayName,
  type AcademicYear,
  type BrandingFormState,
  type DbFeeHead,
  type DbFeePlan,
  type GradePresetSummary,
  type GradeScaleRecord,
  type GradingPolicyRecord,
  type Level,
  type PlanUpgradeRequestItem,
  type SectionItem,
  type SetupTab,
  type ShiftItem,
  type Subject,
  type TemplateCode,
  type TemplatePreviewData,
} from './_components/types';

export default function SetupPage() {
  const { user, hasPermission, hasAnyPermission } = useAuth();
  const { locale, bi } = useDashboardI18n();

  const canAcademic = hasPermission('academic.manage');
  const canGrading = hasPermission('grading.manage');
  const canFees = hasPermission('feeconfig.manage');
  const canBranding = hasPermission('branding.manage');
  const canAccessSetup = hasAnyPermission([
    'academic.manage',
    'grading.manage',
    'feeconfig.manage',
    'branding.manage',
  ]);

  const [activeTab, setActiveTabState] = useState<SetupTab>('academic');

  // Sync URL query param & default to first permitted tab
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') as SetupTab | null;
      if (tabParam && ['academic', 'templates', 'grading', 'fees', 'branding'].includes(tabParam)) {
        setActiveTabState(tabParam);
        return;
      }
    }
    if (canAcademic) setActiveTabState('academic');
    else if (canGrading) setActiveTabState('grading');
    else if (canFees) setActiveTabState('fees');
    else if (canBranding) setActiveTabState('branding');
  }, [canAcademic, canBranding, canFees, canGrading]);

  const setActiveTab = (tab: SetupTab) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('tab', tab);
        window.history.replaceState({}, '', url.toString());
      } catch {
        // Ignore history error in restricted environments
      }
    }
  };

  // Core Domain State (Zero mock data — always hydrated from live APIs)
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [levels, setLevels] = useState<Level[]>([]);
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [gradeScales, setGradeScales] = useState<GradeScaleRecord[]>([]);
  const [gradingPolicies, setGradingPolicies] = useState<GradingPolicyRecord[]>([]);
  const [gradePresets, setGradePresets] = useState<GradePresetSummary[]>([]);
  const [dbFeeHeads, setDbFeeHeads] = useState<DbFeeHead[]>([]);
  const [dbFeePlans, setDbFeePlans] = useState<DbFeePlan[]>([]);
  const [planRequests, setPlanRequests] = useState<PlanUpgradeRequestItem[]>([]);
  const [brandingForm, setBrandingForm] = useState<BrandingFormState>({
    institutionNameBn: '',
    institutionNameEn: '',
    primaryColor: '#2E7D32',
    accentColor: '#43A047',
    address: '',
    phone: '',
    email: '',
    website: '',
    eiin: '',
    logoUrl: null,
  });

  // Template Preview & Selection
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateCode>(
    (user?.institutionType as TemplateCode) || 'SCHOOL',
  );
  const [templatePreview, setTemplatePreview] = useState<TemplatePreviewData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Filters & Feedback
  const [selectedLevelFilter, setSelectedLevelFilter] = useState('ALL');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Modals State
  const [showApplyTemplateDialog, setShowApplyTemplateDialog] = useState(false);
  const [showPlanRequestModal, setShowPlanRequestModal] = useState(false);
  const [showAddLevelModal, setShowAddLevelModal] = useState(false);
  const [editingLevel, setEditingLevel] = useState<{
    id: string;
    nameBn: string;
    name: string;
    code: string;
  } | null>(null);
  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<{
    id: string;
    nameBn: string;
    nameEn: string;
    code: string;
    levelIds: string[];
  } | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);

  const [managingSectionLevel, setManagingSectionLevel] = useState<Level | null>(null);
  const [currentLevelSections, setCurrentLevelSections] = useState<SectionItem[]>([]);
  const [isLoadingSections, setIsLoadingSections] = useState(false);

  const [editingClassFeeLevel, setEditingClassFeeLevel] = useState<Level | null>(null);
  const [editingFeeHead, setEditingFeeHead] = useState<DbFeeHead | null>(null);
  const [showAddFeeHeadModal, setShowAddFeeHeadModal] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  const handleApiError = useCallback(
    (err: unknown, fallbackEn: string, fallbackBn: string) => {
      setSuccessMessage(null);
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
        setErrorRequestId(null);
      } else {
        setErrorMessage(bi(fallbackEn, fallbackBn));
        setErrorRequestId(null);
      }
    },
    [bi],
  );

  const showSuccess = useCallback((msg: string) => {
    setErrorMessage(null);
    setErrorRequestId(null);
    setSuccessMessage(msg);
  }, []);

  const loadAllSetupData = useCallback(async () => {
    if (!canAccessSetup) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [
        yearsRes,
        levelsRes,
        subjectsRes,
        shiftsRes,
        sectionsRes,
        planReqRes,
        scalesRes,
        policiesRes,
        presetsRes,
        feeHeadsRes,
        feePlansRes,
        brandingRes,
      ] = await Promise.all([
        canAcademic
          ? apiClient
              .get<
                Array<{
                  id: string;
                  name: string;
                  startDate?: string;
                  endDate?: string;
                  status?: string;
                }>
              >('/api/v1/academic-structure/years')
              .catch(() => null)
          : Promise.resolve(null),
        canAcademic
          ? apiClient
              .get<
                Array<{
                  id: string;
                  name: string;
                  nameBn?: string;
                  nameEn?: string;
                  code: string;
                  _count?: { sections?: number };
                  sections?: unknown[];
                }>
              >('/api/v1/academic-structure/levels')
              .catch(() => null)
          : Promise.resolve(null),
        canAcademic
          ? apiClient
              .get<
                Array<{
                  id: string;
                  name: string;
                  nameBn?: string;
                  nameEn?: string;
                  code: string;
                  levelSubjects?: Array<{ levelId?: string }>;
                }>
              >('/api/v1/academic-structure/subjects')
              .catch(() => null)
          : Promise.resolve(null),
        canAcademic
          ? apiClient.get<ShiftItem[]>('/api/v1/academic-structure/shifts').catch(() => null)
          : Promise.resolve(null),
        canAcademic
          ? apiClient
              .get<Array<{ levelId?: string }>>('/api/v1/academic-structure/sections')
              .catch(() => null)
          : Promise.resolve(null),
        canAcademic
          ? apiClient
              .get<PlanUpgradeRequestItem[]>('/api/v1/academic-structure/plan-requests/my')
              .catch(() => null)
          : Promise.resolve(null),
        canGrading
          ? apiClient.get<GradeScaleRecord[]>('/api/v1/grading/scales').catch(() => null)
          : Promise.resolve(null),
        canGrading
          ? apiClient.get<GradingPolicyRecord[]>('/api/v1/grading/policies').catch(() => null)
          : Promise.resolve(null),
        canGrading
          ? apiClient.get<GradePresetSummary[]>('/api/v1/grading/scales/presets').catch(() => null)
          : Promise.resolve(null),
        canFees
          ? apiClient.get<DbFeeHead[]>('/api/v1/fee-structure/heads').catch(() => null)
          : Promise.resolve(null),
        canFees
          ? apiClient.get<DbFeePlan[]>('/api/v1/fee-structure/plans').catch(() => null)
          : Promise.resolve(null),
        canBranding
          ? apiClient
              .get<Record<string, string | null | undefined>>('/api/v1/branding')
              .catch(() => null)
          : Promise.resolve(null),
      ]);

      if (Array.isArray(yearsRes)) {
        setAcademicYears(
          yearsRes.map((y) => ({
            id: y.id,
            name: y.name,
            startDate: y.startDate ? String(y.startDate).slice(0, 10) : '',
            endDate: y.endDate ? String(y.endDate).slice(0, 10) : '',
            isCurrent: y.status === 'ACTIVE',
          })),
        );
      }

      const sectionCountByLevelId: Record<string, number> = {};
      if (Array.isArray(sectionsRes)) {
        for (const sec of sectionsRes) {
          if (sec.levelId) {
            sectionCountByLevelId[sec.levelId] = (sectionCountByLevelId[sec.levelId] || 0) + 1;
          }
        }
      }

      if (Array.isArray(levelsRes)) {
        setLevels(
          levelsRes.map((lvl) => ({
            id: lvl.id,
            name: lvl.nameEn || lvl.name || lvl.nameBn || '',
            nameBn: lvl.nameBn || lvl.name,
            nameEn: lvl.nameEn || lvl.name,
            code: lvl.code,
            sectionsCount:
              sectionCountByLevelId[lvl.id] ?? lvl._count?.sections ?? (lvl.sections?.length || 0),
          })),
        );
      }

      if (Array.isArray(subjectsRes)) {
        setSubjects(
          subjectsRes.map((sub) => ({
            id: sub.id,
            nameBn: sub.nameBn || sub.name,
            nameEn: sub.nameEn || sub.name,
            code: sub.code,
            maxMarks: 100,
            levelIds: Array.isArray(sub.levelSubjects)
              ? sub.levelSubjects.map((ls) => ls.levelId).filter((id): id is string => Boolean(id))
              : [],
          })),
        );
      }

      if (Array.isArray(shiftsRes)) setShifts(shiftsRes);
      if (Array.isArray(planReqRes)) setPlanRequests(planReqRes);
      if (Array.isArray(scalesRes)) setGradeScales(scalesRes);
      if (Array.isArray(policiesRes)) setGradingPolicies(policiesRes);
      if (Array.isArray(presetsRes)) setGradePresets(presetsRes);
      if (Array.isArray(feeHeadsRes)) setDbFeeHeads(feeHeadsRes);
      if (Array.isArray(feePlansRes)) setDbFeePlans(feePlansRes);

      if (brandingRes && typeof brandingRes === 'object') {
        setBrandingForm({
          institutionNameBn: brandingRes.institutionNameBn || '',
          institutionNameEn: brandingRes.institutionNameEn || '',
          primaryColor: brandingRes.primaryColor || '#2E7D32',
          accentColor: brandingRes.secondaryColor || '#43A047',
          address: brandingRes.address || '',
          phone: brandingRes.phone || '',
          email: brandingRes.email || '',
          website: brandingRes.website || '',
          eiin: brandingRes.eiin || '',
          logoUrl: brandingRes.logoUrl || null,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [canAcademic, canAccessSetup, canBranding, canFees, canGrading]);

  useEffect(() => {
    void loadAllSetupData();
  }, [loadAllSetupData]);

  useEffect(() => {
    if (user?.institutionType) {
      setSelectedTemplate(user.institutionType as TemplateCode);
    }
  }, [user?.institutionType]);

  // Fetch live backend preview whenever selected template changes
  useEffect(() => {
    if (!canAcademic || activeTab !== 'templates') return;
    let active = true;
    setLoadingPreview(true);
    apiClient
      .get<TemplatePreviewData>(`/api/v1/academic-structure/templates/preview/${selectedTemplate}`)
      .then((res) => {
        if (active) setTemplatePreview(res);
      })
      .catch(() => {
        if (active) setTemplatePreview(null);
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, canAcademic, selectedTemplate]);

  // --- Academic Handlers ---
  const handleActivateNextYear = async () => {
    setSubmitting(true);
    try {
      const nextYr = new Date().getFullYear() + (academicYears.length > 0 ? 1 : 0);
      await apiClient.post('/api/v1/academic-structure/years', {
        name: String(nextYr),
        startDate: `${nextYr}-01-01`,
        endDate: `${nextYr}-12-31`,
        status: 'ACTIVE',
      });
      showSuccess(
        bi(`Academic year ${nextYr} activated.`, `শিক্ষাবর্ষ ${nextYr} সফলভাবে সক্রিয় করা হয়েছে।`),
      );
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to activate academic year.', 'শিক্ষাবর্ষ সক্রিয় করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLevel = async (payload: { nameBn: string; name: string; code: string }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/academic-structure/levels', {
        name: payload.name || payload.nameBn,
        nameBn: payload.nameBn,
        code: payload.code.trim().toUpperCase(),
        orderIndex: levels.length + 1,
      });
      setShowAddLevelModal(false);
      showSuccess(bi('Class created successfully.', 'নতুন শ্রেণি সফলভাবে যুক্ত করা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to create class.', 'নতুন শ্রেণি তৈরি করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveLevel = async (payload: { id: string; nameBn: string; name: string }) => {
    setSubmitting(true);
    try {
      await apiClient.patch(`/api/v1/academic-structure/levels/${payload.id}`, {
        name: payload.name,
        nameBn: payload.nameBn,
      });
      setEditingLevel(null);
      showSuccess(bi('Class updated successfully.', 'শ্রেণির তথ্য আপডেট করা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to update class.', 'শ্রেণি আপডেট করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddPresetLevels = async (type: 'PRIMARY' | 'HIGH_SCHOOL') => {
    setSubmitting(true);
    try {
      const list =
        type === 'PRIMARY'
          ? [
              { name: 'Class 1', nameBn: '১ম শ্রেণি', code: 'CLS-01', order: 4 },
              { name: 'Class 2', nameBn: '২য় শ্রেণি', code: 'CLS-02', order: 5 },
              { name: 'Class 3', nameBn: '৩য় শ্রেণি', code: 'CLS-03', order: 6 },
              { name: 'Class 4', nameBn: '৪র্থ শ্রেণি', code: 'CLS-04', order: 7 },
              { name: 'Class 5', nameBn: '৫ম শ্রেণি', code: 'CLS-05', order: 8 },
            ]
          : [
              { name: 'Class 6', nameBn: '৬ষ্ঠ শ্রেণি', code: 'CLS-06', order: 9 },
              { name: 'Class 7', nameBn: '৭ম শ্রেণি', code: 'CLS-07', order: 10 },
              { name: 'Class 8', nameBn: '৮ম শ্রেণি', code: 'CLS-08', order: 11 },
              { name: 'Class 9', nameBn: '৯ম শ্রেণি', code: 'CLS-09', order: 12 },
              { name: 'Class 10', nameBn: '১০ম শ্রেণি', code: 'CLS-10', order: 13 },
            ];
      for (const item of list) {
        if (!levels.some((l) => l.code === item.code)) {
          await apiClient.post('/api/v1/academic-structure/levels', {
            name: item.name,
            nameBn: item.nameBn,
            code: item.code,
            orderIndex: item.order,
          });
        }
      }
      showSuccess(bi('Preset classes synchronized.', 'প্রমিত শ্রেণিসমূহ যুক্ত করা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to add class batch.', 'শ্রেণি ব্যাচ যুক্ত করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenManageSections = async (level: Level) => {
    setManagingSectionLevel(level);
    setIsLoadingSections(true);
    try {
      const activeYear = academicYears.find((y) => y.isCurrent) ?? academicYears[0];
      const qs = new URLSearchParams({ levelId: level.id });
      if (activeYear) qs.set('academicYearId', activeYear.id);
      const res = await apiClient.get<SectionItem[]>(
        `/api/v1/academic-structure/sections?${qs.toString()}`,
      );
      setCurrentLevelSections(Array.isArray(res) ? res : []);
    } catch {
      setCurrentLevelSections([]);
    } finally {
      setIsLoadingSections(false);
    }
  };

  const handleCreateSection = async (payload: {
    name: string;
    capacity: number;
    shiftId: string;
  }) => {
    if (!managingSectionLevel) return;
    const activeYear = academicYears.find((y) => y.isCurrent) ?? academicYears[0];
    if (!activeYear) {
      handleApiError(
        new Error(bi('Create/activate an academic year first.', 'প্রথমে একটি শিক্ষাবর্ষ সক্রিয় করুন।')),
        '',
        '',
      );
      return;
    }

    setSubmitting(true);
    try {
      let shiftId = payload.shiftId || shifts[0]?.id;
      if (!shiftId) {
        const createdShift = await apiClient.post<ShiftItem>('/api/v1/academic-structure/shifts', {
          name: bi('Morning', 'সকাল (Morning)'),
          startTime: '08:00',
          endTime: '13:00',
        });
        shiftId = createdShift.id;
      }

      await apiClient.post('/api/v1/academic-structure/sections', {
        academicYearId: activeYear.id,
        levelId: managingSectionLevel.id,
        shiftId,
        name: payload.name.trim(),
        capacity: payload.capacity || 40,
      });

      showSuccess(bi('Section created successfully.', 'শাখা সফলভাবে যুক্ত করা হয়েছে।'));
      await handleOpenManageSections(managingSectionLevel);
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to create section.', 'শাখা তৈরি করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSection = async (sectionId: string) => {
    if (!managingSectionLevel) return;
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/academic-structure/sections/${sectionId}`);
      showSuccess(bi('Section deleted successfully.', 'শাখা মুছে ফেলা হয়েছে।'));
      await handleOpenManageSections(managingSectionLevel);
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to delete section.', 'শাখা মুছে ফেলতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSubject = async (payload: {
    nameBn: string;
    nameEn: string;
    code: string;
    levelIds: string[];
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/academic-structure/subjects', {
        name: payload.nameEn || payload.nameBn,
        nameBn: payload.nameBn,
        nameEn: payload.nameEn,
        code: payload.code.trim().toUpperCase(),
        levelIds: payload.levelIds,
      });
      setShowAddSubjectModal(false);
      showSuccess(bi('Subject added successfully.', 'বিষয় সফলভাবে যুক্ত করা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to create subject.', 'বিষয় যুক্ত করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSubject = async (payload: {
    id: string;
    nameBn: string;
    nameEn: string;
    code: string;
    levelIds: string[];
  }) => {
    setSubmitting(true);
    try {
      await apiClient.patch(`/api/v1/academic-structure/subjects/${payload.id}`, {
        name: payload.nameEn || payload.nameBn,
        nameBn: payload.nameBn,
        nameEn: payload.nameEn,
        levelIds: payload.levelIds,
      });
      setEditingSubject(null);
      showSuccess(bi('Subject updated successfully.', 'বিষয়ের তথ্য আপডেট করা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to update subject.', 'বিষয় আপডেট করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeleteSubject = async (subjectId: string) => {
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/academic-structure/subjects/${subjectId}`);
      setDeletingSubject(null);
      showSuccess(bi('Subject deleted successfully.', 'বিষয় মুছে ফেলা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to delete subject.', 'বিষয় মুছতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  // --- Templates & Plan Request Handlers ---
  const handleConfirmApplyTemplate = async () => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/academic-structure/templates/apply', {
        institutionType: selectedTemplate,
        updateTenantType: true,
      });
      setShowApplyTemplateDialog(false);
      showSuccess(
        bi(
          `"${selectedTemplate}" template applied cleanly.`,
          `"${selectedTemplate}" টেমপ্লেট সফলভাবে প্রয়োগ করা হয়েছে।`,
        ),
      );
      await loadAllSetupData();
      setActiveTab('academic');
    } catch (err) {
      handleApiError(err, 'Failed to apply template.', 'টেমপ্লেট প্রয়োগে সমস্যা হয়েছে।');
      setShowApplyTemplateDialog(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPlanRequest = async (reason: string) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/academic-structure/plan-requests', {
        requestedType: selectedTemplate,
        requestedPlan: 'STANDARD',
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      setShowPlanRequestModal(false);
      showSuccess(
        bi('Plan upgrade request sent to platform admin.', 'প্ল্যান আপগ্রেডের অনুরোধ পাঠানো হয়েছে।'),
      );
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to submit plan request.', 'অনুরোধ পাঠাতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  // --- Grading Handlers (100% Real API) ---
  const handleInitializeGradingPreset = async (presetKey: 'GPA_5' | 'CGPA_4' | 'PERCENTAGE') => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/grading/scales/preset/${presetKey}`, {});
      showSuccess(
        bi(`Preset grade scale "${presetKey}" created.`, `"${presetKey}" গ্রেডিং স্কেল যুক্ত হয়েছে।`),
      );
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to initialize grade scale.', 'গ্রেডিং স্কেল তৈরিতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteGradeScale = async (scaleId: string) => {
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/grading/scales/${scaleId}`);
      showSuccess(bi('Grade scale deleted.', 'গ্রেডিং স্কেল মুছে ফেলা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to delete grade scale.', 'গ্রেডিং স্কেল মুছতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateGradingPolicy = async (payload: {
    name: string;
    code: string;
    gradeScaleId: string;
    passMarkPercentage: number;
    componentPassRequired: boolean;
    failAnySubjectFailsAll: boolean;
    roundingRule: 'HALF_UP' | 'FLOOR' | 'CEIL' | 'NONE';
    isDefault: boolean;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/grading/policies', payload);
      showSuccess(bi('Grading policy created.', 'গ্রেডিং নীতি সফলভাবে তৈরি হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to create grading policy.', 'গ্রেডিং নীতি তৈরিতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  // --- Fees Handlers ---
  const handleInitializeDefaultFees = async () => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/fee-structure/initialize-defaults', {});
      showSuccess(bi('Standard fee structure initialized.', 'প্রমিত ফি কাঠামো প্রস্তুত করা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to initialize fees.', 'ফি কাঠামো প্রস্তুত করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveClassFees = async (levelId: string, amountsTaka: Record<string, string>) => {
    const defaultPlan = dbFeePlans.find((p) => p.isDefault) ?? dbFeePlans[0];
    if (!defaultPlan) return;
    setSubmitting(true);
    try {
      for (const [feeHeadId, amountTaka] of Object.entries(amountsTaka)) {
        const amountPoisha = Math.round(Number(amountTaka || 0) * 100);
        await apiClient.post(`/api/v1/fee-structure/plans/${defaultPlan.id}/items/upsert`, {
          feeHeadId,
          levelId,
          amount: String(amountPoisha),
        });
      }
      const lvl = levels.find((l) => l.id === levelId);
      setEditingClassFeeLevel(null);
      showSuccess(
        bi(
          `Fees updated for ${lvl ? getLevelDisplayName(lvl, locale) : 'class'}.`,
          'শ্রেণিভিত্তিক ফি সফলভাবে সংরক্ষণ করা হয়েছে।',
        ),
      );
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to save class fees.', 'শ্রেণির ফি সংরক্ষণে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveFeeHead = async (head: DbFeeHead) => {
    setSubmitting(true);
    try {
      await apiClient.patch(`/api/v1/fee-structure/heads/${head.id}`, {
        name: head.name,
        nameBn: head.nameBn || head.name,
        nameEn: head.nameEn || head.name,
        frequency: head.frequency,
      });
      setEditingFeeHead(null);
      showSuccess(bi('Fee head updated.', 'ফি খাত আপডেট করা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to update fee head.', 'ফি খাত আপডেট ব্যর্থ হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFeeHead = async (payload: {
    nameBn: string;
    nameEn: string;
    code: string;
    type: string;
    frequency: string;
    isRefundable?: boolean;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/fee-structure/heads', {
        name: locale === 'bn' ? payload.nameBn : payload.nameEn,
        nameBn: payload.nameBn,
        nameEn: payload.nameEn,
        code: payload.code.trim().toUpperCase(),
        type: payload.type,
        frequency: payload.frequency,
        isRefundable: payload.isRefundable ?? false,
      });
      setShowAddFeeHeadModal(false);
      showSuccess(bi('Fee head created.', 'নতুন ফি খাত তৈরি করা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to create fee head.', 'ফি খাত তৈরি করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteFeeHead = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/fee-structure/heads/${id}`);
      showSuccess(bi('Fee head deleted.', 'ফি খাত মুছে ফেলা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to delete fee head.', 'ফি খাত মুছতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  // --- Branding Handlers ---
  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    const hexRegex = /^#[0-9A-F]{6}$/;
    const primaryColor = (brandingForm.primaryColor || '#2E7D32').trim().toUpperCase();
    const secondaryColor = (brandingForm.accentColor || '#43A047').trim().toUpperCase();

    if (!hexRegex.test(primaryColor) || !hexRegex.test(secondaryColor)) {
      handleApiError(
        new Error(
          bi(
            'Brand colors must be valid 6-digit hex codes.',
            'ব্র্যান্ড কালার ৬ অঙ্কের হেক্স কোড হতে হবে।',
          ),
        ),
        '',
        '',
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.put('/api/v1/branding', {
        institutionNameBn: brandingForm.institutionNameBn.trim(),
        institutionNameEn: brandingForm.institutionNameEn.trim(),
        primaryColor,
        secondaryColor,
        address: brandingForm.address.trim() || null,
        phone: brandingForm.phone.trim() || null,
        email: brandingForm.email.trim() || null,
        website: brandingForm.website.trim() || null,
        eiin: brandingForm.eiin.trim() || null,
      });
      showSuccess(bi('Branding settings saved.', 'ব্র্যান্ডিং ও প্রতিষ্ঠানের তথ্য সংরক্ষণ করা হয়েছে।'));
      await loadAllSetupData();
    } catch (err) {
      handleApiError(err, 'Failed to save branding.', 'ব্র্যান্ডিং সংরক্ষণে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadLogo = async (file: File) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      handleApiError(
        new Error(
          bi(
            'Only PNG, JPEG, or WebP images are allowed.',
            'শুধুমাত্র PNG, JPEG বা WebP ছবি অনুমোদিত।',
          ),
        ),
        '',
        '',
      );
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      handleApiError(
        new Error(bi('Logo file must be under 2MB.', 'লোগো ফাইল সর্বোচ্চ ২ মেগাবাইট হতে পারবে।')),
        '',
        '',
      );
      return;
    }

    setIsUploadingLogo(true);
    try {
      const compressed = await compressFileForUpload(file, {
        maxWidth: 512,
        maxHeight: 512,
        quality: 0.85,
      });
      const res = await apiClient.post<{ logoUrl?: string | null }>(
        '/api/v1/branding/upload/logo',
        {
          file: compressed.dataUrl,
        },
      );
      if (res?.logoUrl) {
        setBrandingForm((prev) => ({ ...prev, logoUrl: res.logoUrl ?? null }));
      }
      showSuccess(bi('Institution logo uploaded.', 'প্রতিষ্ঠানের লোগো সফলভাবে আপলোড হয়েছে।'));
    } catch (err) {
      handleApiError(err, 'Failed to upload logo.', 'লোগো আপলোড করতে সমস্যা হয়েছে।');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const TABS: Array<{ id: SetupTab; permission: string; en: string; bn: string }> = [
    {
      id: 'academic',
      permission: 'academic.manage',
      en: 'Academic Years & Classes',
      bn: 'অ্যাকাডেমিক বছর ও শ্রেণি',
    },
    {
      id: 'templates',
      permission: 'academic.manage',
      en: 'Curriculum Templates',
      bn: 'কারিকুলাম টেমপ্লেট',
    },
    {
      id: 'grading',
      permission: 'grading.manage',
      en: 'Grading Scale & Policy',
      bn: 'গ্রেডিং স্কেল ও নীতি',
    },
    { id: 'fees', permission: 'feeconfig.manage', en: 'Fee Heads & Plans', bn: 'ফি হেড ও প্ল্যান' },
    {
      id: 'branding',
      permission: 'branding.manage',
      en: 'Branding Settings',
      bn: 'ব্র্যান্ডিং সেটিংস',
    },
  ];

  const defaultFeePlan = dbFeePlans.find((p) => p.isDefault) ?? dbFeePlans[0];

  return (
    <Can
      anyPermissions={['academic.manage', 'grading.manage', 'feeconfig.manage', 'branding.manage']}
      fallback={
        <div className={`${CARD_CLASS} p-10 text-center space-y-3`}>
          <div className="w-12 h-12 mx-auto bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
            <LockIcon className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            {bi('Setup Access Restricted', 'সেটআপ প্রবেশাধিকার সংরক্ষিত')}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {bi(
              'You do not have permission to configure academic hierarchy, grading scales, fee structures, or branding.',
              'অ্যাকাডেমিক কাঠামো, গ্রেডিং স্কেল, ফি বা ব্র্যান্ডিং কনফিগার করার অনুমতি আপনার নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* PeopleDesk Page Header */}
        <div
          className={`${CARD_CLASS} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/25 flex items-center justify-center text-[#2E7D32] shrink-0">
              <SettingsIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi(
                  'Academic Setup & Curriculum Configuration',
                  'অ্যাকাডেমিক সেটআপ ও কারিকুলাম কনফিগারেশন',
                )}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Configure academic sessions, classes, textbooks, grading policies, fee schedules, and campus branding from PostgreSQL.',
                  'শিক্ষাবর্ষ, শ্রেণি, বিষয়, গ্রেডিং নীতি, ফি প্ল্যান এবং প্রতিষ্ঠানের ব্র্যান্ডিং পরিচালনা করুন।',
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              clearApiCache('/api/v1/academic-structure');
              clearApiCache('/api/v1/grading');
              clearApiCache('/api/v1/fee-structure');
              clearApiCache('/api/v1/branding');
              void loadAllSetupData();
            }}
            className={OUTLINE_BTN_CLASS}
          >
            {bi('Refresh Data', 'রিফ্রেশ করুন')}
          </button>
        </div>

        <SetupSummaryCards
          academicYears={academicYears}
          levels={levels}
          subjects={subjects}
          gradeScales={gradeScales}
          feePlans={dbFeePlans}
          bi={bi}
        />

        {/* Alerts */}
        {errorMessage && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between text-xs text-rose-800"
          >
            <div className="flex items-start gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{errorMessage}</p>
                {errorRequestId && (
                  <p className="text-[11px] font-mono text-rose-600">
                    Request ID: {errorRequestId}
                  </p>
                )}
              </div>
            </div>
            <button type="button" onClick={() => setErrorMessage(null)} className="cursor-pointer">
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="bg-[#EDF7EE] border border-[#2E7D32]/30 px-4 py-3 flex items-center justify-between text-xs font-medium text-[#2E7D32]"
          >
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              className="cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="border-b border-slate-200 flex overflow-x-auto gap-1.5">
          {TABS.map((tab) => {
            if (!hasPermission(tab.permission)) return null;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {bi(tab.en, tab.bn)}
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'academic' && (
          <Can permission="academic.manage">
            <AcademicSetupTab
              locale={locale}
              academicYears={academicYears}
              levels={levels}
              subjects={subjects}
              selectedLevelFilter={selectedLevelFilter}
              onSelectLevelFilter={setSelectedLevelFilter}
              isActivatingYear={submitting}
              isAddingBatchLevels={submitting}
              onActivateNextYear={() => void handleActivateNextYear()}
              onOpenAddLevel={() => setShowAddLevelModal(true)}
              onAddPresetLevels={(t) => void handleAddPresetLevels(t)}
              onOpenManageSections={(lvl) => void handleOpenManageSections(lvl)}
              onOpenEditLevel={(lvl) =>
                setEditingLevel({
                  id: lvl.id,
                  name: lvl.nameEn || lvl.name,
                  nameBn: lvl.nameBn || lvl.name,
                  code: lvl.code,
                })
              }
              onOpenAddSubject={() => setShowAddSubjectModal(true)}
              onOpenEditSubject={(sub, linkedLevelIds) =>
                setEditingSubject({
                  id: sub.id,
                  nameBn: sub.nameBn,
                  nameEn: sub.nameEn,
                  code: sub.code,
                  levelIds: linkedLevelIds,
                })
              }
              onRequestDeleteSubject={setDeletingSubject}
              bi={bi}
            />
          </Can>
        )}

        {activeTab === 'templates' && (
          <Can permission="academic.manage">
            <TemplatesSetupTab
              locale={locale}
              levels={levels}
              userInstitutionType={user?.institutionType}
              selectedTemplate={selectedTemplate}
              onSelectTemplate={setSelectedTemplate}
              templatePreview={templatePreview}
              loadingPreview={loadingPreview}
              planRequests={planRequests}
              isApplyingTemplate={submitting}
              onRequestApplyTemplate={() => setShowApplyTemplateDialog(true)}
              onOpenPlanRequest={(code) => {
                setSelectedTemplate(code);
                setShowPlanRequestModal(true);
              }}
              bi={bi}
            />
          </Can>
        )}

        {activeTab === 'grading' && (
          <Can permission="grading.manage">
            <GradingSetupTab
              gradeScales={gradeScales}
              gradingPolicies={gradingPolicies}
              presets={gradePresets}
              submitting={submitting}
              onInitializePreset={handleInitializeGradingPreset}
              onDeleteScale={handleDeleteGradeScale}
              onCreatePolicy={handleCreateGradingPolicy}
              bi={bi}
            />
          </Can>
        )}

        {activeTab === 'fees' && (
          <Can permission="feeconfig.manage">
            <FeesSetupTab
              locale={locale}
              levels={levels}
              dbFeeHeads={dbFeeHeads}
              dbFeePlans={dbFeePlans}
              isInitializingFees={submitting}
              onInitializeDefaultFees={handleInitializeDefaultFees}
              onOpenEditClassFees={setEditingClassFeeLevel}
              onOpenAddFeeHead={() => setShowAddFeeHeadModal(true)}
              onOpenEditFeeHead={setEditingFeeHead}
              onDeleteFeeHead={handleDeleteFeeHead}
              onAddPresetFeeHead={handleCreateFeeHead}
              bi={bi}
            />
          </Can>
        )}

        {activeTab === 'branding' && (
          <Can permission="branding.manage">
            <BrandingSetupTab
              brandingForm={brandingForm}
              onChangeBranding={setBrandingForm}
              isSaving={submitting}
              isUploadingLogo={isUploadingLogo}
              onSaveBranding={handleSaveBranding}
              onUploadLogo={handleUploadLogo}
              bi={bi}
            />
          </Can>
        )}

        {/* Modals */}
        <AcademicModals
          locale={locale}
          levels={levels}
          shifts={shifts}
          showApplyTemplateDialog={showApplyTemplateDialog}
          selectedTemplate={selectedTemplate}
          isApplyingTemplate={submitting}
          onCancelApplyTemplate={() => setShowApplyTemplateDialog(false)}
          onConfirmApplyTemplate={handleConfirmApplyTemplate}
          showPlanRequestModal={showPlanRequestModal}
          onClosePlanRequest={() => setShowPlanRequestModal(false)}
          onSubmitPlanRequest={handleSubmitPlanRequest}
          isSubmittingPlanRequest={submitting}
          showAddSubjectModal={showAddSubjectModal}
          onCloseAddSubject={() => setShowAddSubjectModal(false)}
          onCreateSubject={handleCreateSubject}
          editingSubject={editingSubject}
          onCloseEditSubject={() => setEditingSubject(null)}
          onSaveSubject={handleSaveSubject}
          deletingSubject={deletingSubject}
          onCancelDeleteSubject={() => setDeletingSubject(null)}
          onConfirmDeleteSubject={handleConfirmDeleteSubject}
          showAddLevelModal={showAddLevelModal}
          onCloseAddLevel={() => setShowAddLevelModal(false)}
          onCreateLevel={handleCreateLevel}
          editingLevel={editingLevel}
          onCloseEditLevel={() => setEditingLevel(null)}
          onSaveLevel={handleSaveLevel}
          managingSectionLevel={managingSectionLevel}
          currentLevelSections={currentLevelSections}
          isLoadingSections={isLoadingSections}
          onCloseSectionModal={() => setManagingSectionLevel(null)}
          onCreateSection={handleCreateSection}
          onDeleteSection={handleDeleteSection}
          submitting={submitting}
          bi={bi}
        />

        <FeesModals
          locale={locale}
          dbFeeHeads={dbFeeHeads}
          defaultPlan={defaultFeePlan}
          editingClassFeeLevel={editingClassFeeLevel}
          onCloseClassFee={() => setEditingClassFeeLevel(null)}
          onSaveClassFees={handleSaveClassFees}
          editingFeeHead={editingFeeHead}
          onCloseEditFeeHead={() => setEditingFeeHead(null)}
          onSaveFeeHead={handleSaveFeeHead}
          showAddFeeHeadModal={showAddFeeHeadModal}
          onCloseAddFeeHead={() => setShowAddFeeHeadModal(false)}
          onCreateFeeHead={handleCreateFeeHead}
          submitting={submitting}
          bi={bi}
        />
      </div>
    </Can>
  );
}

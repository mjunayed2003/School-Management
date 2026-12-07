'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type SetupTab = 'academic' | 'templates' | 'grading' | 'fees' | 'branding';
type TemplateCode = 'SCHOOL' | 'MADRASA' | 'COLLEGE' | 'KG' | 'POLYTECHNIC';

interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

interface Level {
  id: string;
  name: string;
  nameBn?: string;
  nameEn?: string;
  code: string;
  sectionsCount: number;
}

interface SectionItem {
  id: string;
  name: string;
  capacity: number;
  levelId: string;
  academicYearId: string;
  shiftId: string;
  shift?: { id: string; name: string };
  level?: { id: string; name: string };
}

interface ShiftItem {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
}

interface Subject {
  id: string;
  nameBn: string;
  nameEn: string;
  code: string;
  maxMarks: number;
  levelIds?: string[];
}

interface GradingScaleEntry {
  letter: string;
  gradePoint: number;
  minPercentage: number;
  maxPercentage: number;
}

interface DbFeeHead {
  id: string;
  name: string;
  nameBn?: string | null;
  nameEn?: string | null;
  code: string;
  type: string;
  frequency: string;
  isRefundable?: boolean;
  description?: string | null;
}

interface DbFeePlanItem {
  id: string;
  feePlanId: string;
  feeHeadId: string;
  levelId?: string | null;
  amount: string | number;
  feeHead?: DbFeeHead;
  level?: { id: string; name: string; nameBn?: string; code: string };
}

interface DbFeePlan {
  id: string;
  name: string;
  code: string;
  academicYearId: string;
  isDefault: boolean;
  isLocked: boolean;
  items?: DbFeePlanItem[];
}

// Client-side in-memory cache to prevent page re-fetching and UI flickering on navigation
interface SetupDataCache {
  academicYears: AcademicYear[];
  levels: Level[];
  subjects: Subject[];
  dbFeeHeads: DbFeeHead[];
  dbFeePlans: DbFeePlan[];
  brandingForm: {
    institutionNameBn: string;
    institutionNameEn: string;
    primaryColor: string;
    accentColor: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    eiin: string;
    logoUrl: string | null;
  };
  cachedAt: number;
}

let setupDataCache: SetupDataCache | null = null;

const getInitialSetupTab = (): SetupTab => {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') as SetupTab | null;
      if (tabParam && ['academic', 'templates', 'grading', 'fees', 'branding'].includes(tabParam)) {
        return tabParam;
      }
      const saved = sessionStorage.getItem('smart_campus_setup_tab') as SetupTab | null;
      if (saved && ['academic', 'templates', 'grading', 'fees', 'branding'].includes(saved)) {
        return saved;
      }
    } catch {
      // Safe fallback
    }
  }
  return 'academic';
};

export default function SetupPage() {
  const { user } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const getLevelName = (lvl: Pick<Level, 'name' | 'nameBn' | 'nameEn'>) =>
    locale === 'bn' ? lvl.nameBn || lvl.name : lvl.nameEn || lvl.name;
  const [activeTab, setActiveTabState] = useState<SetupTab>(getInitialSetupTab);

  useEffect(() => {
    const initial = getInitialSetupTab();
    if (initial !== activeTab) {
      setActiveTabState(initial);
    }
  }, []);

  const setActiveTab = (tab: SetupTab) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('smart_campus_setup_tab', tab);
        const url = new URL(window.location.href);
        url.searchParams.set('tab', tab);
        window.history.replaceState({}, '', url.toString());
      } catch {
        // Safe fallback
      }
    }
  };

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [_isLoadingData, setIsLoadingData] = useState(false);

  // Academic State (instantly restores from cache on navigation)
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>(
    () => setupDataCache?.academicYears || [],
  );
  const [levels, setLevels] = useState<Level[]>(() => setupDataCache?.levels || []);
  const [subjects, setSubjects] = useState<Subject[]>(() => setupDataCache?.subjects || []);

  // Branding State (instantly restores from cache on navigation)
  const [brandingForm, setBrandingForm] = useState(
    () =>
      setupDataCache?.brandingForm || {
        institutionNameBn: '',
        institutionNameEn: '',
        primaryColor: '#1E40AF',
        accentColor: '#0F766E',
        address: '',
        phone: '',
        email: '',
        website: '',
        eiin: '',
        logoUrl: null as string | null,
      },
  );
  const [isSavingBranding, setIsSavingBranding] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);

  // Template State
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateCode>(
    (user?.institutionType as TemplateCode) || 'SCHOOL',
  );
  const [showApplyTemplateDialog, setShowApplyTemplateDialog] = useState(false);
  const [isApplyingTemplate, setIsApplyingTemplate] = useState(false);

  // Plan Upgrade / Access Request State
  interface PlanUpgradeRequestItem {
    id: string;
    requestedPlan: string;
    requestedType: TemplateCode;
    currentPlan: string;
    currentType: TemplateCode;
    reason?: string | null;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reviewedAt?: string | null;
    reviewNote?: string | null;
    createdAt: string;
  }
  const [planRequests, setPlanRequests] = useState<PlanUpgradeRequestItem[]>([]);
  const [_isLoadingPlanRequests, setIsLoadingPlanRequests] = useState(false);
  const [showPlanRequestModal, setShowPlanRequestModal] = useState(false);
  const [planRequestReason, setPlanRequestReason] = useState('');
  const [isSubmittingPlanRequest, setIsSubmittingPlanRequest] = useState(false);

  // Subject filtering and editing state
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<string>('ALL');
  const [editingSubject, setEditingSubject] = useState<{
    id: string;
    nameBn: string;
    nameEn: string;
    code: string;
    levelIds: string[];
  } | null>(null);
  const [isSavingSubject, setIsSavingSubject] = useState(false);

  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [newSubjectForm, setNewSubjectForm] = useState<{
    nameBn: string;
    nameEn: string;
    code: string;
    levelIds: string[];
  }>({
    nameBn: '',
    nameEn: '',
    code: '',
    levelIds: [],
  });
  const [isAddingSubject, setIsAddingSubject] = useState(false);

  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);
  const [isDeletingSubject, setIsDeletingSubject] = useState(false);

  // Section Management State
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [managingSectionLevel, setManagingSectionLevel] = useState<Level | null>(null);
  const [currentLevelSections, setCurrentLevelSections] = useState<SectionItem[]>([]);
  const [isLoadingSections, setIsLoadingSections] = useState(false);
  const [isAddingSection, setIsAddingSection] = useState(false);
  const [newSectionForm, setNewSectionForm] = useState({
    name: '',
    shiftId: '',
    capacity: 40,
  });
  const [deletingSectionId, setDeletingSectionId] = useState<string | null>(null);

  // Level editing state
  const [editingLevel, setEditingLevel] = useState<{
    id: string;
    nameBn: string;
    name: string;
    code: string;
  } | null>(null);
  const [isSavingLevel, setIsSavingLevel] = useState(false);

  const [showAddLevelModal, setShowAddLevelModal] = useState(false);
  const [newLevelForm, setNewLevelForm] = useState({
    nameBn: '',
    name: '',
    code: '',
  });
  const [isAddingLevel, setIsAddingLevel] = useState(false);
  const [isAddingBatchLevels, setIsAddingBatchLevels] = useState(false);

  const handleCreateLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAddingLevel(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/academic-structure/levels', {
        name: newLevelForm.name || newLevelForm.nameBn,
        nameBn: newLevelForm.nameBn,
        code: newLevelForm.code.trim().toUpperCase(),
        orderIndex: levels.length + 1,
      });
      setSuccessMessage(bi('New class added successfully.', 'নতুন শ্রেণি সফলভাবে যুক্ত করা হয়েছে।'));
      setShowAddLevelModal(false);
      setNewLevelForm({ nameBn: '', name: '', code: '' });
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to add new class.', 'নতুন শ্রেণি যোগ করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsAddingLevel(false);
    }
  };

  const handleAddPresetLevels = async (type: 'PRIMARY' | 'HIGH_SCHOOL') => {
    setIsAddingBatchLevels(true);
    setErrorMessage(null);
    try {
      const primaryPresets = [
        { name: 'Class 1', nameBn: '১ম শ্রেণি', code: 'CLS-01', order: 4 },
        { name: 'Class 2', nameBn: '২য় শ্রেণি', code: 'CLS-02', order: 5 },
        { name: 'Class 3', nameBn: '৩য় শ্রেণি', code: 'CLS-03', order: 6 },
        { name: 'Class 4', nameBn: '৪র্থ শ্রেণি', code: 'CLS-04', order: 7 },
        { name: 'Class 5', nameBn: '৫ম শ্রেণি', code: 'CLS-05', order: 8 },
      ];
      const highPresets = [
        { name: 'Class 6', nameBn: '৬ষ্ঠ শ্রেণি', code: 'CLS-06', order: 9 },
        { name: 'Class 7', nameBn: '৭ম শ্রেণি', code: 'CLS-07', order: 10 },
        { name: 'Class 8', nameBn: '৮ম শ্রেণি', code: 'CLS-08', order: 11 },
        { name: 'Class 9', nameBn: '৯ম শ্রেণি', code: 'CLS-09', order: 12 },
        { name: 'Class 10', nameBn: '১০ম শ্রেণি', code: 'CLS-10', order: 13 },
      ];
      const targetList = type === 'PRIMARY' ? primaryPresets : highPresets;

      for (const item of targetList) {
        const alreadyExists = levels.some((l) => l.code === item.code);
        if (!alreadyExists) {
          await apiClient.post('/api/academic-structure/levels', {
            name: item.name,
            nameBn: item.nameBn,
            code: item.code,
            orderIndex: item.order,
          });
        }
      }
      setSuccessMessage(
        type === 'PRIMARY'
          ? bi(
              'Primary level (Class 1 to Class 5) added successfully.',
              'প্রাথমিক স্তর (১ম হতে ৫ম শ্রেণি) সফলভাবে যুক্ত হয়েছে।',
            )
          : bi(
              'Secondary level (Class 6 to Class 10) added successfully.',
              'মাধ্যমিক স্তর (৬ষ্ঠ হতে ১০ম শ্রেণি) সফলভাবে যুক্ত হয়েছে।',
            ),
      );
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to add class batch.', 'শ্রেণি ব্যাচ যুক্ত করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsAddingBatchLevels(false);
    }
  };

  // Year activating state
  const [isActivatingYear, setIsActivatingYear] = useState(false);

  const handleActivateCurrentYear = async () => {
    setIsActivatingYear(true);
    setErrorMessage(null);
    try {
      const currentYear = new Date().getFullYear();
      await apiClient.post('/api/academic-structure/years', {
        name: bi(`${currentYear} Academic Year`, `${currentYear} শিক্ষাবর্ষ`),
        startDate: `${currentYear}-01-01`,
        endDate: `${currentYear}-12-31`,
        status: 'ACTIVE',
      });
      setSuccessMessage(
        bi(
          `Academic year ${currentYear} activated successfully.`,
          `${currentYear} শিক্ষাবর্ষ সফলভাবে সক্রিয় করা হয়েছে।`,
        ),
      );
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(
          bi('Failed to activate academic year.', 'শিক্ষাবর্ষ সক্রিয় করতে সমস্যা হয়েছে।'),
        );
      }
    } finally {
      setIsActivatingYear(false);
    }
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject) return;
    setIsSavingSubject(true);
    setErrorMessage(null);
    try {
      await apiClient.patch(`/api/academic-structure/subjects/${editingSubject.id}`, {
        name: editingSubject.nameEn || editingSubject.nameBn,
        nameBn: editingSubject.nameBn,
        nameEn: editingSubject.nameEn,
        code: editingSubject.code.trim().toUpperCase(),
        levelIds: editingSubject.levelIds,
      });
      setSuccessMessage(bi('Subject updated successfully.', 'বিষয়ের তথ্য সফলভাবে আপডেট করা হয়েছে।'));
      setEditingSubject(null);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to update subject.', 'বিষয় আপডেট করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsSavingSubject(false);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAddingSubject(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/academic-structure/subjects', {
        name: newSubjectForm.nameEn || newSubjectForm.nameBn,
        nameBn: newSubjectForm.nameBn,
        nameEn: newSubjectForm.nameEn,
        code: newSubjectForm.code.trim().toUpperCase(),
        type: 'THEORY',
        levelIds: newSubjectForm.levelIds,
      });
      setSuccessMessage(bi('New subject added successfully.', 'নতুন বিষয় সফলভাবে যুক্ত করা হয়েছে।'));
      setShowAddSubjectModal(false);
      setNewSubjectForm({ nameBn: '', nameEn: '', code: '', levelIds: [] });
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to add new subject.', 'নতুন বিষয় যুক্ত করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsAddingSubject(false);
    }
  };

  const handleDeleteSubject = async () => {
    if (!deletingSubject) return;
    setIsDeletingSubject(true);
    setErrorMessage(null);
    try {
      await apiClient.delete(`/api/academic-structure/subjects/${deletingSubject.id}`);
      setSuccessMessage(bi('Subject deleted successfully.', 'বিষয় সফলভাবে মুছে ফেলা হয়েছে।'));
      setDeletingSubject(null);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to delete subject.', 'বিষয়টি মুছে ফেলা সম্ভব হয়নি।'));
      }
    } finally {
      setIsDeletingSubject(false);
    }
  };

  const handleSaveLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLevel) return;
    setIsSavingLevel(true);
    setErrorMessage(null);
    try {
      await apiClient.patch(`/api/academic-structure/levels/${editingLevel.id}`, {
        name: editingLevel.name,
        nameBn: editingLevel.nameBn,
        code: editingLevel.code.trim().toUpperCase(),
      });
      setSuccessMessage(
        bi('Class details updated successfully.', 'শ্রেণির তথ্য সফলভাবে আপডেট করা হয়েছে।'),
      );
      setEditingLevel(null);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to update class.', 'শ্রেণি আপডেট করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsSavingLevel(false);
    }
  };

  // Section Management Handlers
  const handleOpenSectionModal = async (lvl: Level) => {
    setManagingSectionLevel(lvl);
    setIsLoadingSections(true);
    setErrorMessage(null);
    try {
      const activeYear = academicYears.find((y) => y.isCurrent) || academicYears[0];
      const res = await apiClient.get<SectionItem[]>(
        `/api/academic-structure/sections?levelId=${lvl.id}${activeYear ? `&academicYearId=${activeYear.id}` : ''}`,
      );
      const items = Array.isArray(res) ? res : [];
      setCurrentLevelSections(items);

      // Preselect first shift if available
      if (shifts.length > 0 && shifts[0]) {
        setNewSectionForm((prev) => ({
          ...prev,
          shiftId: prev.shiftId || shifts[0]!.id,
        }));
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to load section list.', 'সেকশন তালিকা লোড করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsLoadingSections(false);
    }
  };

  const handleCreateSection = async (e?: React.FormEvent, customName?: string) => {
    if (e) e.preventDefault();
    if (!managingSectionLevel) return;

    const sectionName = (customName || newSectionForm.name).trim();
    if (!sectionName) {
      setErrorMessage(bi('Please enter a section name.', 'সেকশনের নাম প্রদান করুন'));
      return;
    }

    const activeYear = academicYears.find((y) => y.isCurrent) || academicYears[0];
    if (!activeYear) {
      setErrorMessage(
        bi(
          'No active academic year found. Please activate an academic year.',
          'কোনো সক্রিয় শিক্ষাবর্ষ পাওয়া যায়নি। অনুগ্রহ করে শিক্ষাবর্ষ সক্রিয় করুন।',
        ),
      );
      return;
    }

    // Resolve shiftId (from form, or first available shift, or create a default shift)
    let shiftId = newSectionForm.shiftId || shifts[0]?.id;
    if (!shiftId) {
      try {
        const newShift = await apiClient.post<ShiftItem>('/api/academic-structure/shifts', {
          name: bi('Morning', 'সকাল (Morning)'),
          startTime: '08:00',
          endTime: '13:00',
        });
        if (newShift?.id) {
          shiftId = newShift.id;
          setShifts((prev) => [...prev, newShift]);
        }
      } catch {
        // Fallback or handle error
      }
    }

    if (!shiftId) {
      setErrorMessage(
        bi(
          'No shift found. Please ensure a shift exists.',
          'কোনো শিফট পাওয়া যায়নি। অনুগ্রহ করে শিফট নিশ্চিত করুন।',
        ),
      );
      return;
    }

    setIsAddingSection(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/academic-structure/sections', {
        academicYearId: activeYear.id,
        levelId: managingSectionLevel.id,
        shiftId,
        name: sectionName,
        capacity: newSectionForm.capacity || 40,
      });
      setSuccessMessage(
        bi(
          `Section "${sectionName}" created successfully.`,
          `"${sectionName}" শাখা সফলভাবে তৈরি করা হয়েছে।`,
        ),
      );
      setNewSectionForm((prev) => ({ ...prev, name: '' }));

      // Refresh sections
      const res = await apiClient.get<SectionItem[]>(
        `/api/academic-structure/sections?levelId=${managingSectionLevel.id}&academicYearId=${activeYear.id}`,
      );
      const updatedList = Array.isArray(res) ? res : [];
      setCurrentLevelSections(updatedList);

      // Optimistically update the level's sectionsCount in state immediately
      setLevels((prevLevels) =>
        prevLevels.map((l) =>
          l.id === managingSectionLevel.id ? { ...l, sectionsCount: updatedList.length } : l,
        ),
      );

      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to create section.', 'শাখা বা সেকশন তৈরি করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsAddingSection(false);
    }
  };

  const handleDeleteSection = async (sectionId: string, sectionName: string) => {
    if (
      !confirm(
        bi(
          `Are you sure you want to delete section "${sectionName}"?`,
          `আপনি কি নিশ্চিতভাবে "${sectionName}" শাখাটি মুছে ফেলতে চান?`,
        ),
      )
    )
      return;
    setDeletingSectionId(sectionId);
    setErrorMessage(null);
    try {
      await apiClient.delete(`/api/academic-structure/sections/${sectionId}`);
      setSuccessMessage(
        bi(`Section "${sectionName}" deleted.`, `"${sectionName}" শাখা মুছে ফেলা হয়েছে।`),
      );
      if (managingSectionLevel) {
        const activeYear = academicYears.find((y) => y.isCurrent) || academicYears[0];
        const res = await apiClient.get<SectionItem[]>(
          `/api/academic-structure/sections?levelId=${managingSectionLevel.id}${activeYear ? `&academicYearId=${activeYear.id}` : ''}`,
        );
        const updatedList = Array.isArray(res) ? res : [];
        setCurrentLevelSections(updatedList);

        // Optimistically update the level's sectionsCount in state immediately
        setLevels((prevLevels) =>
          prevLevels.map((l) =>
            l.id === managingSectionLevel.id ? { ...l, sectionsCount: updatedList.length } : l,
          ),
        );
      }
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to delete section.', 'শাখাটি মুছে ফেলা সম্ভব হয়নি।'));
      }
    } finally {
      setDeletingSectionId(null);
    }
  };

  const handleOpenEditClassFees = (lvl: Level) => {
    setEditingClassFeeLevel(lvl);
    const defaultPlan = dbFeePlans[0];
    const initialAmounts: Record<string, string> = {};
    for (const head of dbFeeHeads) {
      if (defaultPlan?.items) {
        const item = defaultPlan.items.find((i) => i.levelId === lvl.id && i.feeHeadId === head.id);
        if (item) {
          const poisha =
            typeof item.amount === 'string' ? Number(item.amount) : Number(item.amount || 0);
          initialAmounts[head.id] = String(poisha / 100);
        } else {
          initialAmounts[head.id] = '0';
        }
      } else {
        initialAmounts[head.id] = '0';
      }
    }
    setClassFeeAmounts(initialAmounts);
  };

  const handleSaveClassFees = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClassFeeLevel || !dbFeePlans[0]) return;
    setIsSavingClassFee(true);
    setErrorMessage(null);
    try {
      const planId = dbFeePlans[0].id;
      for (const [headId, amountTaka] of Object.entries(classFeeAmounts)) {
        const amountPoisha = Math.round(Number(amountTaka || 0) * 100);
        await apiClient.post(`/api/fee-structure/plans/${planId}/items/upsert`, {
          feeHeadId: headId,
          levelId: editingClassFeeLevel.id,
          amount: String(amountPoisha),
        });
      }
      setSuccessMessage(
        bi(
          `Tuition and fees for ${getLevelName(editingClassFeeLevel)} saved successfully.`,
          `${editingClassFeeLevel.nameBn || editingClassFeeLevel.name}-এর বেতন ও ফি সফলভাবে সংরক্ষণ করা হয়েছে।`,
        ),
      );
      setEditingClassFeeLevel(null);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to save class fees.', 'শ্রেণির ফি সংরক্ষণ করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsSavingClassFee(false);
    }
  };

  const handleSaveFeeHead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFeeHead) return;
    setIsSavingFeeHead(true);
    setErrorMessage(null);
    try {
      await apiClient.patch(`/api/fee-structure/heads/${editingFeeHead.id}`, {
        name: editingFeeHead.name,
        nameBn: editingFeeHead.nameBn || editingFeeHead.name,
        nameEn: editingFeeHead.nameEn || editingFeeHead.name,
        frequency: editingFeeHead.frequency,
      });
      setSuccessMessage(
        bi('Fee head updated successfully.', 'ফি খাতের তথ্য সফলভাবে আপডেট করা হয়েছে।'),
      );
      setEditingFeeHead(null);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to update fee head.', 'ফি খাতের তথ্য আপডেট করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsSavingFeeHead(false);
    }
  };

  const [feeHeadFilter, setFeeHeadFilter] = useState<string>('ALL');

  const handleAddPresetFeeHead = async (preset: {
    nameBn: string;
    nameEn: string;
    code: string;
    type: string;
    frequency: string;
    isRefundable?: boolean;
  }) => {
    try {
      await apiClient.post('/api/fee-structure/heads', {
        name: locale === 'bn' ? preset.nameBn : preset.nameEn,
        nameBn: preset.nameBn,
        nameEn: preset.nameEn,
        code: preset.code,
        type: preset.type,
        frequency: preset.frequency,
        isRefundable: preset.isRefundable ?? false,
      });
      setSuccessMessage(
        bi(
          `"${preset.nameEn}" fee head added successfully.`,
          `"${preset.nameBn}" ফি খাত সফলভাবে যুক্ত করা হয়েছে।`,
        ),
      );
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to create fee head.', 'ফি খাত তৈরিতে সমস্যা হয়েছে।'));
      }
    }
  };

  const handleCreateFeeHead = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingFeeHead(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/fee-structure/heads', {
        name: newFeeHeadForm.nameBn || newFeeHeadForm.name,
        nameBn: newFeeHeadForm.nameBn || newFeeHeadForm.name,
        nameEn: newFeeHeadForm.nameEn || newFeeHeadForm.name,
        code: newFeeHeadForm.code.trim().toUpperCase(),
        type: newFeeHeadForm.type,
        frequency: newFeeHeadForm.frequency,
      });
      setSuccessMessage(
        bi('New fee head created successfully.', 'নতুন ফি খাত সফলভাবে তৈরি করা হয়েছে।'),
      );
      setShowAddFeeHeadModal(false);
      setNewFeeHeadForm({
        name: '',
        nameBn: '',
        nameEn: '',
        code: '',
        type: 'CUSTOM',
        frequency: 'MONTHLY',
      });
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to create new fee head.', 'নতুন ফি খাত তৈরিতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsCreatingFeeHead(false);
    }
  };

  const handleDeleteFeeHead = async (id: string, name: string) => {
    if (
      !confirm(
        bi(
          `Are you sure you want to delete fee head "${name}"?`,
          `আপনি কি নিশ্চিতভাবে "${name}" ফি খাতটি মুছে ফেলতে চান?`,
        ),
      )
    )
      return;
    try {
      await apiClient.delete(`/api/fee-structure/heads/${id}`);
      setSuccessMessage(bi('Fee head deleted successfully.', 'ফি খাত সফলভাবে মুছে ফেলা হয়েছে।'));
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to delete fee head.', 'ফি খাতটি মুছে ফেলা সম্ভব হয়নি।'));
      }
    }
  };

  const handleInitializeDefaultFees = async () => {
    setIsInitializingFees(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/fee-structure/initialize-defaults', {});
      setSuccessMessage(
        bi(
          'Standard fee & tuition structure initialized successfully.',
          'প্রমিত ফি ও বেতন কাঠামো সফলভাবে তৈরি করা হয়েছে।',
        ),
      );
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to initialize fee structure.', 'ফি কাঠামো তৈরিতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsInitializingFees(false);
    }
  };

  const handleSaveBranding = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!brandingForm.institutionNameBn.trim() || !brandingForm.institutionNameEn.trim()) {
      setErrorMessage(
        bi(
          'Institution name (both English and Bangla) is required.',
          'প্রতিষ্ঠানের নাম (বাংলা এবং ইংরেজি) উভয়ই আবশ্যক।',
        ),
      );
      return;
    }

    if (brandingForm.email?.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(brandingForm.email.trim())) {
        setErrorMessage(
          bi(
            'Please provide a valid email address.',
            'অনুগ্রহ করে সঠিক ফরম্যাটের ইমেইল ঠিকানা প্রদান করুন।',
          ),
        );
        return;
      }
    }

    const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    const primaryColor = (brandingForm.primaryColor || '#1E40AF').trim().toUpperCase();
    const secondaryColor = (brandingForm.accentColor || '#0F766E').trim().toUpperCase();

    if (!hexRegex.test(primaryColor)) {
      setErrorMessage(
        bi(
          'Brand primary color must be a valid hex code (e.g. #1E40AF).',
          'ব্র্যান্ড প্রাথমিক রঙ সঠিক হেক্স কোড হতে হবে (যেমন: #1E40AF)',
        ),
      );
      return;
    }
    if (!hexRegex.test(secondaryColor)) {
      setErrorMessage(
        bi(
          'Accent color must be a valid hex code (e.g. #0F766E).',
          'অ্যাকসেন্ট রঙ সঠিক হেক্স কোড হতে হবে (যেমন: #0F766E)',
        ),
      );
      return;
    }

    setIsSavingBranding(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.put<{ logoUrl?: string | null }>('/api/branding', {
        institutionNameBn: brandingForm.institutionNameBn.trim(),
        institutionNameEn: brandingForm.institutionNameEn.trim(),
        primaryColor,
        secondaryColor,
        address: brandingForm.address?.trim() || null,
        phone: brandingForm.phone?.trim() || null,
        email: brandingForm.email?.trim() || null,
        website: brandingForm.website?.trim() || null,
        eiin: brandingForm.eiin?.trim() || null,
      });

      setSuccessMessage(
        bi(
          'Branding and institution details saved successfully.',
          'ব্র্যান্ডিং ও প্রতিষ্ঠানের তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।',
        ),
      );
      if (res && res.logoUrl) {
        setBrandingForm((prev) => ({ ...prev, logoUrl: res.logoUrl ?? null }));
      }
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(
          bi('Failed to save branding details.', 'ব্র্যান্ডিং তথ্য সংরক্ষণে সমস্যা হয়েছে।'),
        );
      }
    } finally {
      setIsSavingBranding(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMessage(
        bi(
          'Only PNG, JPEG, or WebP images can be uploaded.',
          'শুধুমাত্র PNG, JPEG বা WebP ফরম্যাটের ছবি আপলোড করা যাবে।',
        ),
      );
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage(
        bi('Image size must not exceed 2MB.', 'ছবির সাইজ সর্বোচ্চ ২ মেগাবাইট (2MB) হতে পারবে।'),
      );
      return;
    }

    setIsUploadingLogo(true);
    setErrorMessage(null);
    try {
      const reader = new FileReader();
      const base64Data = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await apiClient.post<{ logoUrl?: string | null }>('/api/branding/upload/logo', {
        file: base64Data,
      });

      if (res && res.logoUrl) {
        setBrandingForm((prev) => ({ ...prev, logoUrl: res.logoUrl ?? null }));
        setSuccessMessage(
          bi(
            'Institution logo uploaded and updated successfully.',
            'প্রতিষ্ঠানের লোগো সফলভাবে আপলোড ও আপডেট করা হয়েছে।',
          ),
        );
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to upload logo.', 'লোগো আপলোড করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsUploadingLogo(false);
      if (logoFileInputRef.current) {
        logoFileInputRef.current.value = '';
      }
    }
  };

  // Sync selectedTemplate when user.institutionType is loaded
  useEffect(() => {
    if (user?.institutionType) {
      setSelectedTemplate(user.institutionType as TemplateCode);
    }
  }, [user?.institutionType]);

  const loadAcademicData = useCallback(async (force = false) => {
    // If cache is fresh (< 3 minutes) and not a forced reload, skip network calls
    const isCacheFresh = setupDataCache && Date.now() - setupDataCache.cachedAt < 3 * 60 * 1000;
    if (!force && isCacheFresh) {
      return;
    }

    if (!setupDataCache) {
      setIsLoadingData(true);
    }
    try {
      const [
        yearsRes,
        levelsRes,
        subjectsRes,
        feeHeadsRes,
        feePlansRes,
        brandingRes,
        shiftsRes,
        sectionsRes,
      ] = await Promise.all([
        apiClient
          .get<
            Array<{
              id: string;
              name: string;
              startDate?: string;
              endDate?: string;
              status?: string;
            }>
          >('/api/academic-structure/years')
          .catch(() => null),
        apiClient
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
          >('/api/academic-structure/levels')
          .catch(() => null),
        apiClient
          .get<
            Array<{
              id: string;
              name: string;
              nameBn?: string;
              nameEn?: string;
              code: string;
              levelSubjects?: Array<{ levelId?: string }>;
            }>
          >('/api/academic-structure/subjects')
          .catch(() => null),
        apiClient.get<DbFeeHead[]>('/api/fee-structure/heads').catch(() => null),
        apiClient.get<DbFeePlan[]>('/api/fee-structure/plans').catch(() => null),
        apiClient.get<Record<string, string | null | undefined>>('/api/branding').catch(() => null),
        apiClient.get<ShiftItem[]>('/api/academic-structure/shifts').catch(() => null),
        apiClient
          .get<Array<{ levelId?: string }>>('/api/academic-structure/sections')
          .catch(() => null),
      ]);

      if (Array.isArray(shiftsRes)) {
        setShifts(
          shiftsRes.map((s) => ({
            id: s.id,
            name: s.name,
            startTime: s.startTime,
            endTime: s.endTime,
          })),
        );
      }

      let newYears = setupDataCache?.academicYears || [];
      if (Array.isArray(yearsRes)) {
        newYears = yearsRes.map((y) => ({
          id: y.id,
          name: y.name,
          startDate: y.startDate ? String(y.startDate).slice(0, 10) : '',
          endDate: y.endDate ? String(y.endDate).slice(0, 10) : '',
          isCurrent: y.status === 'ACTIVE',
        }));
        setAcademicYears(newYears);
      }

      // Calculate section counts per level from live sections endpoint if available
      const sectionCountByLevelId: Record<string, number> = {};
      if (Array.isArray(sectionsRes)) {
        for (const sec of sectionsRes) {
          if (sec.levelId) {
            sectionCountByLevelId[sec.levelId] = (sectionCountByLevelId[sec.levelId] || 0) + 1;
          }
        }
      }

      let newLevels = setupDataCache?.levels || [];
      if (Array.isArray(levelsRes)) {
        newLevels = levelsRes.map((lvl) => {
          const directCount = sectionCountByLevelId[lvl.id];
          const calculatedCount =
            typeof directCount === 'number'
              ? directCount
              : (lvl._count?.sections ?? (lvl.sections?.length || 1));
          return {
            id: lvl.id,
            name: lvl.nameEn || lvl.name || lvl.nameBn || '',
            nameBn: lvl.nameBn || lvl.name,
            nameEn: lvl.nameEn || lvl.name,
            code: lvl.code,
            sectionsCount: calculatedCount,
          };
        });
        setLevels(newLevels);
      }

      let newSubjects = setupDataCache?.subjects || [];
      if (Array.isArray(subjectsRes)) {
        newSubjects = subjectsRes.map((sub) => ({
          id: sub.id,
          nameBn: sub.nameBn || sub.name,
          nameEn: sub.nameEn || sub.name,
          code: sub.code,
          maxMarks: 100,
          levelIds: Array.isArray(sub.levelSubjects)
            ? sub.levelSubjects
                .map((ls: { levelId?: string }) => ls.levelId)
                .filter((id: string | undefined): id is string => Boolean(id))
            : [],
        }));
        setSubjects(newSubjects);
      }

      let newFeeHeads = setupDataCache?.dbFeeHeads || [];
      if (Array.isArray(feeHeadsRes)) {
        newFeeHeads = feeHeadsRes;
        setDbFeeHeads(newFeeHeads);
      }

      let newFeePlans = setupDataCache?.dbFeePlans || [];
      if (Array.isArray(feePlansRes)) {
        newFeePlans = feePlansRes;
        setDbFeePlans(newFeePlans);
      }

      let newBranding = setupDataCache?.brandingForm || {
        institutionNameBn: '',
        institutionNameEn: '',
        primaryColor: '#1E40AF',
        accentColor: '#0F766E',
        address: '',
        phone: '',
        email: '',
        website: '',
        eiin: '',
        logoUrl: null,
      };
      if (brandingRes && typeof brandingRes === 'object' && 'institutionNameBn' in brandingRes) {
        newBranding = {
          institutionNameBn: brandingRes.institutionNameBn || '',
          institutionNameEn: brandingRes.institutionNameEn || '',
          primaryColor: brandingRes.primaryColor || '#1E40AF',
          accentColor: brandingRes.secondaryColor || '#0F766E',
          address: brandingRes.address || '',
          phone: brandingRes.phone || '',
          email: brandingRes.email || '',
          website: brandingRes.website || '',
          eiin: brandingRes.eiin || '',
          logoUrl: brandingRes.logoUrl || null,
        };
        setBrandingForm(newBranding);
      }

      setupDataCache = {
        academicYears: newYears,
        levels: newLevels,
        subjects: newSubjects,
        dbFeeHeads: newFeeHeads,
        dbFeePlans: newFeePlans,
        brandingForm: newBranding,
        cachedAt: Date.now(),
      };
    } catch {
      // Keep silent or existing data
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void loadAcademicData();
  }, [loadAcademicData]);

  // Grading Policy State
  const [gradingScales] = useState<GradingScaleEntry[]>([
    { letter: 'A+', gradePoint: 5.0, minPercentage: 80, maxPercentage: 100 },
    { letter: 'A', gradePoint: 4.0, minPercentage: 70, maxPercentage: 79 },
    { letter: 'A-', gradePoint: 3.5, minPercentage: 60, maxPercentage: 69 },
    { letter: 'B', gradePoint: 3.0, minPercentage: 50, maxPercentage: 59 },
    { letter: 'C', gradePoint: 2.0, minPercentage: 40, maxPercentage: 49 },
    { letter: 'D', gradePoint: 1.0, minPercentage: 33, maxPercentage: 39 },
    { letter: 'F', gradePoint: 0.0, minPercentage: 0, maxPercentage: 32 },
  ]);

  // Database Fee Structure State (initialized from cache if available)
  const [dbFeeHeads, setDbFeeHeads] = useState<DbFeeHead[]>(() => setupDataCache?.dbFeeHeads || []);
  const [dbFeePlans, setDbFeePlans] = useState<DbFeePlan[]>(() => setupDataCache?.dbFeePlans || []);
  const [feeSubTab, setFeeSubTab] = useState<'class_wise' | 'heads'>('class_wise');

  // Class Fee Edit State
  const [editingClassFeeLevel, setEditingClassFeeLevel] = useState<Level | null>(null);
  const [classFeeAmounts, setClassFeeAmounts] = useState<Record<string, string>>({});
  const [isSavingClassFee, setIsSavingClassFee] = useState(false);

  // Fee Head Edit State
  const [editingFeeHead, setEditingFeeHead] = useState<DbFeeHead | null>(null);
  const [isSavingFeeHead, setIsSavingFeeHead] = useState(false);

  // Add Fee Head State
  const [showAddFeeHeadModal, setShowAddFeeHeadModal] = useState(false);
  const [isCreatingFeeHead, setIsCreatingFeeHead] = useState(false);
  const [newFeeHeadForm, setNewFeeHeadForm] = useState({
    name: '',
    nameBn: '',
    nameEn: '',
    code: '',
    type: 'CUSTOM',
    frequency: 'MONTHLY',
  });

  const [isInitializingFees, setIsInitializingFees] = useState(false);

  const handleApplyTemplate = async () => {
    setIsApplyingTemplate(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      await apiClient.post('/api/academic-structure/templates/apply', {
        institutionType: selectedTemplate,
        updateTenantType: true,
      });
      setSuccessMessage(
        bi(
          `"${selectedTemplate}" curriculum template applied successfully. Classes, shifts, and subjects are ready!`,
          `"${selectedTemplate}" কারিকুলাম টেমপ্লেট সফলভাবে প্রয়োগ করা হয়েছে। ক্লাস, শিফট এবং বিষয়াবলি প্রস্তুত!`,
        ),
      );
      await loadAcademicData(true);
      setActiveTab('academic');
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage(bi('Failed to apply template.', 'টেমপ্লেট প্রয়োগে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsApplyingTemplate(false);
      setShowApplyTemplateDialog(false);
    }
  };

  const loadPlanRequests = useCallback(async () => {
    setIsLoadingPlanRequests(true);
    try {
      const res = await apiClient.get<PlanUpgradeRequestItem[]>(
        '/api/academic-structure/plan-requests/my',
      );
      if (Array.isArray(res)) {
        setPlanRequests(res);
      }
    } catch (err) {
      console.warn('Failed to load plan requests:', err);
    } finally {
      setIsLoadingPlanRequests(false);
    }
  }, []);

  useEffect(() => {
    void loadPlanRequests();
  }, [loadPlanRequests]);

  const handleOpenPlanRequestModal = (templateId: TemplateCode) => {
    setSelectedTemplate(templateId);
    setPlanRequestReason('');
    setShowPlanRequestModal(true);
  };

  const handleSubmitPlanRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingPlanRequest(true);
    try {
      await apiClient.post('/api/academic-structure/plan-requests', {
        requestedType: selectedTemplate,
        requestedPlan: 'STANDARD',
        reason: planRequestReason.trim() || undefined,
      });
      setSuccessMessage(
        bi(
          'Your plan upgrade / access request has been sent to the Super Admin.',
          'আপনার প্ল্যান আপগ্রেড / অ্যাক্সেস অনুরোধ সুপার অ্যাডমিনের কাছে সফলভাবে পাঠানো হয়েছে।',
        ),
      );
      setShowPlanRequestModal(false);
      setPlanRequestReason('');
      await loadPlanRequests();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage(bi('Failed to submit plan request.', 'প্ল্যান অনুরোধ পাঠাতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsSubmittingPlanRequest(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {bi(
              'Academic Setup & Curriculum Configuration',
              'অ্যাকাডেমিক সেটআপ ও কারিকুলাম কনফিগারেশন',
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {bi(
              'Manage institution curriculum, classes & sections, subjects, grading policy, and fee plans',
              'প্রতিষ্ঠান কারিকুলাম, ক্লাস-সেকশন, বিষয়, গ্রেডিং নীতি এবং ফি প্ল্যান পরিচালনা করুন',
            )}
          </p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm space-y-1"
        >
          <p className="font-semibold">{errorMessage}</p>
          {errorRequestId && (
            <p className="text-[11px] font-mono text-rose-600">
              {bi('Request ID:', 'অনুরোধ আইডি (Request ID):')} {errorRequestId}
            </p>
          )}
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
          {successMessage}
        </div>
      )}

      {/* Navigation Tabs - Mobile Scrollable */}
      <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('academic')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'academic'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Academic Years & Classes', 'অ্যাকাডেমিক বছর ও শ্রেণি')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('templates')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'templates'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Curriculum Templates', 'কারিকুলাম টেমপ্লেট')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('grading')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'grading'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Grading Scale & Policy', 'গ্রেডিং স্কেল ও নীতি')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('fees')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'fees'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Fee Heads & Plans', 'ফি হেড ও প্ল্যান')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('branding')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'branding'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {bi('Branding Settings', 'ব্র্যান্ডিং সেটিংস')}
        </button>
      </div>

      {/* Tab 1: Academic Years & Levels */}
      {activeTab === 'academic' && (
        <Can
          permission="academic.manage"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi('You do not have permission to view this section.', 'এই অংশ দেখার অনুমতি নেই।')}
            </p>
          }
        >
          {/* Combined Campus Info Banner */}
          <div className="p-3.5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl flex items-center justify-between gap-3 text-xs text-blue-900 shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="text-base">🏫</span>
              <span>
                <strong>
                  {bi('Combined Institution (KG + School):', 'সমন্বিত প্রতিষ্ঠান (কেজি + স্কুল):')}
                </strong>{' '}
                {bi(
                  'You can manage pre-primary (Play, Nursery, KG) and primary/secondary (Class 1–10) together in the same account. Use the batch buttons below to add new classes.',
                  'একই অ্যাকাউন্টে প্রাক-প্রাথমিক (প্লে, নার্সারি, কেজি) এবং প্রাথমিক ও মাধ্যমিক (১ম-১০ম শ্রেণি) একসাথে পরিচালনা করতে পারবেন। নতুন ক্লাস যুক্ত করতে নিচের ব্যাচ বাটন ব্যবহার করুন।',
                )}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Academic Years Card */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                  {bi('Academic Years', 'শিক্ষাবর্ষ তালিকা')}
                </h2>
                {academicYears.some((y) => y.isCurrent) ? (
                  <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-medium">
                    {bi('Current Year Active', 'চলতি বছর সক্রিয়')}
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleActivateCurrentYear}
                    isLoading={isActivatingYear}
                  >
                    {bi('+ Activate 2026 Academic Year', '+ ২০২৬ শিক্ষাবর্ষ চালু করুন')}
                  </Button>
                )}
              </div>
              <div className="divide-y divide-slate-100">
                {academicYears.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 space-y-3">
                    <p>{bi('No academic year configured.', 'কোনো শিক্ষাবর্ষ সেট করা নেই।')}</p>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleActivateCurrentYear}
                      isLoading={isActivatingYear}
                    >
                      {bi('+ Activate 2026 Academic Year', '+ ২০২৬ শিক্ষাবর্ষ সক্রিয় করুন')}
                    </Button>
                  </div>
                ) : (
                  academicYears.map((ay) => (
                    <div key={ay.id} className="py-3 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-slate-800 text-sm">{ay.name}</p>
                        <p className="text-xs text-slate-500 font-mono">
                          {ay.startDate} {bi('to', 'হতে')} {ay.endDate}
                        </p>
                      </div>
                      {ay.isCurrent && (
                        <span className="text-[11px] bg-brand-primary/10 text-brand-primary font-semibold px-2 py-0.5 rounded">
                          {bi('Current', 'বর্তমান')}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Levels Card */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                    {bi('Classes & Sections Structure', 'শ্রেণি ও সেকশন বিন্যাস')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {bi(
                      `Total ${levels.length} active classes`,
                      `মোট ${levels.length} টি শ্রেণি সক্রিয়`,
                    )}
                  </p>
                </div>
                <div className="flex items-center space-x-1.5 flex-wrap gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleAddPresetLevels('PRIMARY')}
                    isLoading={isAddingBatchLevels}
                    className="text-xs"
                    title={bi('Add Class 1 to Class 5 together', '১ম হতে ৫ম শ্রেণি একসাথে যুক্ত করুন')}
                  >
                    {bi('+ Class 1–5', '+ ১ম-৫ম শ্রেণি')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleAddPresetLevels('HIGH_SCHOOL')}
                    isLoading={isAddingBatchLevels}
                    className="text-xs"
                    title={bi(
                      'Add Class 6 to Class 10 together',
                      '৬ষ্ঠ হতে ১০ম শ্রেণি একসাথে যুক্ত করুন',
                    )}
                  >
                    {bi('+ Class 6–10', '+ ৬ষ্ঠ-১০ম শ্রেণি')}
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setShowAddLevelModal(true)}
                    className="text-xs"
                  >
                    {bi('+ New Class', '+ নতুন শ্রেণি')}
                  </Button>
                </div>
              </div>
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {levels.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 space-y-2">
                    <p>
                      {bi('No classes or levels created yet.', 'কোনো শ্রেণি বা ক্লাস তৈরি করা হয়নি।')}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('templates')}
                      className="text-amber-800 font-semibold underline text-xs"
                    >
                      {bi('Apply Curriculum Template', 'কারিকুলাম টেমপ্লেট প্রয়োগ করুন')} &rarr;
                    </button>
                  </div>
                ) : (
                  levels.map((lvl) => (
                    <div key={lvl.id} className="py-3 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-slate-800 text-sm">{getLevelName(lvl)}</p>
                        <p className="text-xs text-slate-500">
                          {bi('Code:', 'কোড:')} {lvl.code}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => handleOpenSectionModal(lvl)}
                          className="text-xs font-semibold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-md transition-colors flex items-center gap-1"
                          title={bi('Manage sections', 'শাখা বা সেকশন পরিচালনা করুন')}
                        >
                          <span>🌿</span>
                          <span>
                            {bi(`${lvl.sectionsCount} sections`, `${lvl.sectionsCount} টি শাখা`)}
                          </span>
                          <span className="text-[10px] text-emerald-600 underline ml-0.5">
                            {bi('Manage', 'ম্যানেজ')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingLevel({
                              id: lvl.id,
                              name: lvl.nameEn || lvl.name,
                              nameBn: lvl.nameBn || lvl.name,
                              code: lvl.code,
                            })
                          }
                          className="px-2 py-1 text-xs text-slate-600 hover:text-amber-800 hover:bg-slate-100 rounded transition-colors"
                          title={bi('Edit class name', 'শ্রেণি নাম সম্পাদনা করুন')}
                        >
                          ✏️ {bi('Edit', 'এডিট')}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Subjects Table */}
            <div className="lg:col-span-2 bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                    {bi('Subjects & Textbooks', 'বিষয় ও পাঠ্যবই তালিকা')}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {bi(
                      'Configure and edit textbooks/subjects separately for each class',
                      'প্রতিটি শ্রেণির জন্য আলাদা বই/বিষয় কনফিগার ও সম্পাদনা করুন',
                    )}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const preselectedLevel =
                      selectedLevelFilter !== 'ALL'
                        ? levels.find((l) => l.code === selectedLevelFilter)
                        : undefined;
                    setNewSubjectForm({
                      nameBn: '',
                      nameEn: '',
                      code: '',
                      levelIds: preselectedLevel ? [preselectedLevel.id] : [],
                    });
                    setShowAddSubjectModal(true);
                  }}
                  className="whitespace-nowrap"
                >
                  {bi('+ Add New Subject', '+ নতুন বিষয় যুক্ত করুন')}
                </Button>
              </div>

              {/* Class Filter Pills */}
              <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedLevelFilter('ALL')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                    selectedLevelFilter === 'ALL'
                      ? 'bg-amber-800 text-white shadow-2xs font-bold'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {bi(`All Subjects (${subjects.length})`, `সব বিষয় (${subjects.length})`)}
                </button>
                {levels.map((lvl) => {
                  const count = subjects.filter((s) => {
                    if (s.levelIds && s.levelIds.length > 0) {
                      return s.levelIds.includes(lvl.id);
                    }
                    if (lvl.code === 'PLAY') return s.code.startsWith('PLAY');
                    if (lvl.code === 'NURSERY') return s.code.startsWith('NUR');
                    if (lvl.code === 'KG') return s.code.startsWith('KG');
                    return s.code.startsWith(lvl.code);
                  }).length;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setSelectedLevelFilter(lvl.code)}
                      className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap ${
                        selectedLevelFilter === lvl.code
                          ? 'bg-amber-800 text-white shadow-2xs font-bold'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {getLevelName(lvl)} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Subject Code', 'বিষয় কোড')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Subject Name (Bangla)', 'বিষয়ের নাম (বাংলা)')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Subject Name (English)', 'বিষয়ের নাম (ইংরেজি)')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">{bi('Class', 'শ্রেণি')}</th>
                      <th className="py-2.5 px-4 font-semibold text-right rtl:text-left">
                        {bi('Max Marks', 'সর্বোচ্চ নম্বর')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold text-center">
                        {bi('Actions', 'অ্যাকশন')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {subjects.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                          {bi(
                            'No subjects added yet. Subjects will load automatically when you apply a curriculum template.',
                            'কোনো বিষয় এন্ট্রি করা নেই। টেমপ্লেট প্রয়োগ করলে স্বয়ংক্রিয়ভাবে বিষয়গুলো লোড হবে।',
                          )}
                        </td>
                      </tr>
                    ) : (
                      subjects
                        .filter((sub) => {
                          if (selectedLevelFilter === 'ALL') return true;
                          const matchedLevel = levels.find((l) => l.code === selectedLevelFilter);
                          if (sub.levelIds && sub.levelIds.length > 0 && matchedLevel) {
                            return sub.levelIds.includes(matchedLevel.id);
                          }
                          if (selectedLevelFilter === 'PLAY') return sub.code.startsWith('PLAY');
                          if (selectedLevelFilter === 'NURSERY') return sub.code.startsWith('NUR');
                          if (selectedLevelFilter === 'KG') return sub.code.startsWith('KG');
                          return sub.code.startsWith(selectedLevelFilter);
                        })
                        .map((sub) => {
                          const linkedLevels = levels.filter((lvl) => {
                            if (sub.levelIds && sub.levelIds.length > 0) {
                              return sub.levelIds.includes(lvl.id);
                            }
                            if (lvl.code === 'PLAY') return sub.code.startsWith('PLAY');
                            if (lvl.code === 'NURSERY') return sub.code.startsWith('NUR');
                            if (lvl.code === 'KG') return sub.code.startsWith('KG');
                            return sub.code.startsWith(lvl.code);
                          });
                          return (
                            <tr key={sub.id} className="hover:bg-slate-50/50">
                              <td className="py-2.5 px-4 font-mono font-medium text-slate-700">
                                <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-xs">
                                  {sub.code}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 font-medium text-slate-900">
                                {sub.nameBn}
                              </td>
                              <td className="py-2.5 px-4 text-slate-600">{sub.nameEn}</td>
                              <td className="py-2.5 px-4">
                                {linkedLevels.length > 0 ? (
                                  <div className="flex flex-wrap gap-1">
                                    {linkedLevels.map((lvl) => (
                                      <span
                                        key={lvl.id}
                                        className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-semibold"
                                      >
                                        {getLevelName(lvl)}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                    {bi('Not assigned', 'শ্রেণি নেই')}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-right rtl:text-left font-mono font-bold text-slate-800">
                                {sub.maxMarks}
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <div className="flex items-center justify-center space-x-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingSubject({
                                        id: sub.id,
                                        nameBn: sub.nameBn,
                                        nameEn: sub.nameEn,
                                        code: sub.code,
                                        levelIds:
                                          sub.levelIds && sub.levelIds.length > 0
                                            ? sub.levelIds
                                            : linkedLevels.map((l) => l.id),
                                      })
                                    }
                                    className="px-2.5 py-1 text-xs rounded bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200 font-semibold transition-all"
                                    title={bi(
                                      'Edit textbook / subject name',
                                      'বই / বিষয়ের নাম পরিবর্তন করুন',
                                    )}
                                  >
                                    ✏️ {bi('Edit', 'এডিট')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeletingSubject(sub)}
                                    className="px-2.5 py-1 text-xs rounded bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 font-semibold transition-all"
                                    title={bi('Delete', 'মুছে ফেলুন')}
                                  >
                                    🗑️
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 2: Curriculum Templates */}
      {activeTab === 'templates' && (
        <Can
          permission="academic.manage"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi('You do not have permission to view this section.', 'এই অংশ দেখার অনুমতি নেই।')}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {bi(
                  'Curriculum Templates by Institution Type',
                  'শিক্ষা প্রতিষ্ঠান ধরন অনুযায়ী কারিকুলাম টেমপ্লেট',
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {bi(
                  'Standard structures approved by Bangladesh Education Board & Madrasah Board instead of hardcoded rules',
                  'হার্ডকোডেড শর্তাবলীর পরিবর্তে বাংলাদেশ শিক্ষা বোর্ড ও মাদ্রাসা বোর্ডের অনুমোদিত প্রমিত কাঠামো',
                )}
              </p>
            </div>

            {/* Active Multi-Curriculum / Combined Status Banner */}
            {(() => {
              const activeList = [
                { id: 'KG' as TemplateCode, name: bi('Kindergarten (KG)', 'কিন্ডারগার্টেন (KG)') },
                { id: 'SCHOOL' as TemplateCode, name: bi('General School', 'সাধারণ স্কুল (School)') },
                { id: 'MADRASA' as TemplateCode, name: bi('Madrasa', 'মাদ্রাসা (Madrasa)') },
                { id: 'COLLEGE' as TemplateCode, name: bi('College', 'কলেজ (College)') },
                {
                  id: 'POLYTECHNIC' as TemplateCode,
                  name: bi('Polytechnic', 'পলিটেকনিক (Polytechnic)'),
                },
              ].filter((t) => {
                if (t.id === 'KG')
                  return (
                    levels.some((l) => ['PLAY', 'NURSERY', 'KG'].includes(l.code.toUpperCase())) ||
                    user?.institutionType === 'KG'
                  );
                if (t.id === 'SCHOOL')
                  return (
                    levels.some((l) => l.code.toUpperCase().startsWith('CLS-')) ||
                    user?.institutionType === 'SCHOOL'
                  );
                if (t.id === 'MADRASA')
                  return (
                    levels.some(
                      (l) =>
                        l.code.toUpperCase().startsWith('IBT-') ||
                        l.code.toUpperCase().startsWith('DKH-') ||
                        l.code.toUpperCase().startsWith('ALM-') ||
                        l.code.toUpperCase().startsWith('EBT-') ||
                        l.code.toUpperCase().startsWith('DAK-'),
                    ) || user?.institutionType === 'MADRASA'
                  );
                if (t.id === 'COLLEGE')
                  return (
                    levels.some(
                      (l) =>
                        l.code.toUpperCase().startsWith('HSC-') ||
                        l.code.toUpperCase().startsWith('DEG-') ||
                        l.code.toUpperCase().startsWith('HON-'),
                    ) || user?.institutionType === 'COLLEGE'
                  );
                if (t.id === 'POLYTECHNIC')
                  return (
                    levels.some(
                      (l) =>
                        l.code.toUpperCase().startsWith('SEM-') ||
                        l.code.toUpperCase().startsWith('DIP-'),
                    ) || user?.institutionType === 'POLYTECHNIC'
                  );
                return false;
              });

              if (activeList.length > 1) {
                return (
                  <div className="p-4 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border border-emerald-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
                        ✓
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-sm text-emerald-950">
                            {bi(
                              `Combined Campus: ${activeList.length} packages active`,
                              `সমন্বিত ক্যাম্পাস (Combined Campus): ${activeList.length}টি প্যাকেজ সক্রিয় রয়েছে`,
                            )}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900 text-[10px] font-bold">
                            {bi('Managed Together', 'একসাথে পরিচালিত')}
                          </span>
                        </div>
                        <p className="text-xs text-emerald-800 mt-0.5">
                          {locale === 'bn' ? (
                            <>
                              আপনার প্রতিষ্ঠানে বর্তমানে{' '}
                              <strong>{activeList.map((t) => t.name).join(' ও ')}</strong> উভয়ের
                              শ্রেণি ও বিষয়াবলি একই সাথে চালু রয়েছে।
                            </>
                          ) : (
                            <>
                              Classes and subjects for{' '}
                              <strong>{activeList.map((t) => t.name).join(' & ')}</strong> are
                              currently active together in your institution.
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {activeList.map((t) => (
                        <span
                          key={t.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-bold shadow-2xs"
                        >
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          {t.name}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              }
              return null;
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {[
                {
                  id: 'SCHOOL' as TemplateCode,
                  name: bi('General School', 'সাধারণ স্কুল (General School)'),
                  desc: bi(
                    'Class 1 to 10, NCTB Curriculum, Bangla & English',
                    '১ম হতে ১০ম শ্রেণি, NCTB কারিকুলাম, বাংলা ও ইংরেজি',
                  ),
                },
                {
                  id: 'MADRASA' as TemplateCode,
                  name: bi('Madrasa / Dakhil', 'মাদ্রাসা (Madrasa / Dakhil)'),
                  desc: bi(
                    'Ebtedayee & Dakhil levels, Arabic & Islamic Studies',
                    'ইবতেদায়ি ও দাখিল স্তর, আরবি ও ইসলামিক স্টাডিজ',
                  ),
                },
                {
                  id: 'COLLEGE' as TemplateCode,
                  name: bi('HSC College', 'উচ্চ মাধ্যমিক কলেজ (HSC College)'),
                  desc: bi(
                    'Class XI & XII, Science / Humanities / Business',
                    'একাদশ ও দ্বাদশ শ্রেণি, বিজ্ঞান/মানবিক/ব্যবসায়',
                  ),
                },
                {
                  id: 'KG' as TemplateCode,
                  name: bi('KG School', 'কিন্ডারগার্টেন (KG School)'),
                  desc: bi(
                    'Play, Nursery & KG 1–2 pre-primary levels',
                    'প্লে, নার্সারি ও কেজি ১-২ প্রাক-প্রাথমিক স্তর',
                  ),
                },
                {
                  id: 'POLYTECHNIC' as TemplateCode,
                  name: bi('Polytechnic (BTEB)', 'কারিগরি / পলিটেকনিক (BTEB)'),
                  desc: bi(
                    'Diploma in Engineering, Technical Board & Semesters',
                    'ডিপ্লোমা ইন ইঞ্জিনিয়ারিং, কারিগরি বোর্ড ও সেমিস্টার',
                  ),
                },
              ].map((tpl) => {
                let isActive = false;
                let activeCount = 0;
                if (tpl.id === 'KG') {
                  const kgL = levels.filter((l) =>
                    ['PLAY', 'NURSERY', 'KG'].includes(l.code.toUpperCase()),
                  );
                  activeCount = kgL.length;
                  isActive = activeCount > 0 || user?.institutionType === 'KG';
                } else if (tpl.id === 'SCHOOL') {
                  const scL = levels.filter((l) => l.code.toUpperCase().startsWith('CLS-'));
                  activeCount = scL.length;
                  isActive = scL.length > 0 || user?.institutionType === 'SCHOOL';
                } else if (tpl.id === 'MADRASA') {
                  const mdL = levels.filter(
                    (l) =>
                      l.code.toUpperCase().startsWith('IBT-') ||
                      l.code.toUpperCase().startsWith('DKH-') ||
                      l.code.toUpperCase().startsWith('ALM-') ||
                      l.code.toUpperCase().startsWith('EBT-') ||
                      l.code.toUpperCase().startsWith('DAK-'),
                  );
                  activeCount = mdL.length;
                  isActive = mdL.length > 0 || user?.institutionType === 'MADRASA';
                } else if (tpl.id === 'COLLEGE') {
                  const clL = levels.filter(
                    (l) =>
                      l.code.toUpperCase().startsWith('HSC-') ||
                      l.code.toUpperCase().startsWith('DEG-') ||
                      l.code.toUpperCase().startsWith('HON-'),
                  );
                  activeCount = clL.length;
                  isActive = clL.length > 0 || user?.institutionType === 'COLLEGE';
                } else if (tpl.id === 'POLYTECHNIC') {
                  const ptL = levels.filter(
                    (l) =>
                      l.code.toUpperCase().startsWith('SEM-') ||
                      l.code.toUpperCase().startsWith('DIP-'),
                  );
                  activeCount = ptL.length;
                  isActive = ptL.length > 0 || user?.institutionType === 'POLYTECHNIC';
                }
                const isSelected = selectedTemplate === tpl.id;

                return (
                  <div
                    key={tpl.id}
                    onClick={() => setSelectedTemplate(tpl.id as TemplateCode)}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all relative flex flex-col justify-between ${
                      isSelected
                        ? 'border-brand-primary bg-brand-primary/5 shadow-xs ring-2 ring-brand-primary/20'
                        : isActive
                          ? 'border-emerald-300 bg-emerald-50/15 hover:border-emerald-400'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1.5 mb-2">
                        <span className="font-bold text-sm text-slate-900 leading-snug">
                          {tpl.name}
                        </span>
                        <input
                          type="radio"
                          name="templateRadio"
                          checked={isSelected}
                          onChange={() => setSelectedTemplate(tpl.id as TemplateCode)}
                          className="text-brand-primary focus:ring-brand-primary mt-0.5 shrink-0"
                        />
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{tpl.desc}</p>
                    </div>

                    <div className="mt-4 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                          {bi('Active Package', 'সক্রিয় প্যাকেজ')}{' '}
                          {activeCount > 0
                            ? bi(`(${activeCount} classes)`, `(${activeCount} শ্রেণি)`)
                            : ''}
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 font-medium">
                            {bi('Inactive', 'নিষ্ক্রিয়')}
                          </span>
                          {(() => {
                            const pendingReq = planRequests.find(
                              (r) => r.requestedType === tpl.id && r.status === 'PENDING',
                            );
                            if (pendingReq) {
                              return (
                                <span className="text-[9px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                  {bi('Request Pending', 'অনুরোধ অপেক্ষমান')}
                                </span>
                              );
                            }
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenPlanRequestModal(tpl.id as TemplateCode);
                                }}
                                className="text-[10px] font-bold text-brand-primary hover:text-brand-primary/80 bg-brand-primary/10 hover:bg-brand-primary/20 px-2 py-0.5 rounded transition-colors"
                              >
                                {bi('Request Access →', 'অনুরোধ পাঠান →')}
                              </button>
                            );
                          })()}
                        </div>
                      )}
                      {user?.institutionType === tpl.id && (
                        <span className="text-[9px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                          {bi('Primary Type', 'প্রাথমিক ধরন')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Template Apply Preview Action */}
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-emerald-900 leading-relaxed">
                  <span className="font-bold">
                    {bi('Combined KG & School Management:', 'কেজি ও স্কুল একসাথে পরিচালনা:')}
                  </span>{' '}
                  {bi(
                    'If your institution offers both pre-primary (Play, Nursery, KG) and school (Class 1–10), applying a template will never delete existing classes or data. Classes and subjects for the newly selected structure will be added automatically.',
                    'আপনার প্রতিষ্ঠানে যদি প্রাক-প্রাথমিক (প্লে, নার্সারি, কেজি) এবং স্কুল (১ম-১০ম শ্রেণি) উভয়ই থাকে, তবে টেমপ্লেট প্রয়োগ করলেও আগের তৈরি করা কোনো শ্রেণি বা ডেটা মুছে যাবে না। নতুন নির্বাচিত কাঠামোর শ্রেণি ও বিষয়াবলি স্বয়ংক্রিয়ভাবে যুক্ত হবে।',
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {(() => {
                    // Check if selected template is inactive and user wants access
                    let isCurSelectedActive = false;
                    if (selectedTemplate === 'KG') {
                      isCurSelectedActive =
                        levels.some((l) =>
                          ['PLAY', 'NURSERY', 'KG'].includes(l.code.toUpperCase()),
                        ) || user?.institutionType === 'KG';
                    } else if (selectedTemplate === 'SCHOOL') {
                      isCurSelectedActive =
                        levels.some((l) => l.code.toUpperCase().startsWith('CLS-')) ||
                        user?.institutionType === 'SCHOOL';
                    } else if (selectedTemplate === 'MADRASA') {
                      isCurSelectedActive =
                        levels.some(
                          (l) =>
                            l.code.toUpperCase().startsWith('IBT-') ||
                            l.code.toUpperCase().startsWith('DKH-') ||
                            l.code.toUpperCase().startsWith('ALM-') ||
                            l.code.toUpperCase().startsWith('EBT-') ||
                            l.code.toUpperCase().startsWith('DAK-'),
                        ) || user?.institutionType === 'MADRASA';
                    } else if (selectedTemplate === 'COLLEGE') {
                      isCurSelectedActive =
                        levels.some(
                          (l) =>
                            l.code.toUpperCase().startsWith('HSC-') ||
                            l.code.toUpperCase().startsWith('DEG-') ||
                            l.code.toUpperCase().startsWith('HON-'),
                        ) || user?.institutionType === 'COLLEGE';
                    } else if (selectedTemplate === 'POLYTECHNIC') {
                      isCurSelectedActive =
                        levels.some(
                          (l) =>
                            l.code.toUpperCase().startsWith('SEM-') ||
                            l.code.toUpperCase().startsWith('DIP-'),
                        ) || user?.institutionType === 'POLYTECHNIC';
                    }

                    const pendingReq = planRequests.find(
                      (r) => r.requestedType === selectedTemplate && r.status === 'PENDING',
                    );

                    if (!isCurSelectedActive) {
                      if (pendingReq) {
                        return (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 text-xs font-semibold">
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
                            {bi(
                              'Request in progress (Awaiting Super Admin approval)',
                              'অনুরোধ প্রক্রিয়াধীন (সুপার অ্যাডমিনের অনুমোদনের অপেক্ষায়)',
                            )}
                          </div>
                        );
                      }
                      return (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => handleOpenPlanRequestModal(selectedTemplate)}
                          className="whitespace-nowrap shrink-0 border-indigo-300 text-indigo-700 hover:bg-indigo-50"
                        >
                          {bi(
                            '🔒 Request Access to This Package',
                            '🔒 এই প্যাকেজ অ্যাক্সেসের অনুরোধ পাঠান',
                          )}
                        </Button>
                      );
                    }

                    return (
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => setShowApplyTemplateDialog(true)}
                        className="whitespace-nowrap shrink-0"
                      >
                        {bi('Preview & Apply Template', 'টেমপ্লেট প্রিভিউ ও প্রয়োগ করুন')}
                      </Button>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Plan Requests History for Principal */}
            {planRequests.length > 0 && (
              <div className="mt-6 border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                <h3 className="font-bold text-xs sm:text-sm text-slate-800 flex items-center justify-between">
                  <span>
                    {bi('Curriculum Plan Request History', 'কারিকুলাম প্ল্যান অনুরোধের ইতিহাস')}
                  </span>
                  <span className="text-[11px] text-slate-500 font-normal">
                    {bi(
                      `Total ${planRequests.length} requests`,
                      `মোট ${planRequests.length}টি অনুরোধ`,
                    )}
                  </span>
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100/70 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 font-semibold">
                          {bi('Requested Package', 'অনুরোধকৃত প্যাকেজ')}
                        </th>
                        <th className="py-2 px-3 font-semibold">{bi('Date', 'তারিখ')}</th>
                        <th className="py-2 px-3 font-semibold">
                          {bi('Reason / Details', 'বিবরণ / কারণ')}
                        </th>
                        <th className="py-2 px-3 font-semibold">{bi('Status', 'অবস্থা')}</th>
                        <th className="py-2 px-3 font-semibold">
                          {bi('Super Admin Note', 'সুপার অ্যাডমিন মন্তব্য')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60 bg-white">
                      {planRequests.map((req) => (
                        <tr key={req.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            {req.requestedType} ({req.requestedPlan})
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                            {new Date(req.createdAt).toLocaleDateString(
                              locale === 'bn' ? 'bn-BD' : 'en-US',
                              {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              },
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 max-w-xs truncate">
                            {req.reason || '-'}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {req.status === 'APPROVED' && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-300">
                                {bi('✓ Approved', '✓ অনুমোদিত (Approved)')}
                              </span>
                            )}
                            {req.status === 'PENDING' && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold border border-amber-300">
                                {bi('⏳ Pending', '⏳ অপেক্ষমান (Pending)')}
                              </span>
                            )}
                            {req.status === 'REJECTED' && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold border border-rose-300">
                                {bi('✕ Rejected', '✕ বাতিল (Rejected)')}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                            {req.reviewNote || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </Can>
      )}

      {/* Tab 3: Grading Policy */}
      {activeTab === 'grading' && (
        <Can
          permission="grading.manage"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi('You do not have permission to view this section.', 'এই অংশ দেখার অনুমতি নেই।')}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi(
                    'National Education Board Grading Scale (GPA 5.0)',
                    'জাতীয় শিক্ষা বোর্ড গ্রেডিং স্কেল (GPA 5.0)',
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {bi(
                    'Letter grades and grade point ranges for result calculation',
                    'ফলাফল গণনার জন্য লেটার গ্রেড এবং গ্রেড পয়েন্ট সীমা',
                  )}
                </p>
              </div>
              <span className="text-xs bg-brand-primary/10 text-brand-primary font-bold px-3 py-1 rounded-full">
                {bi('Policy Version v1.0', 'নীতি সংস্করণ v1.0')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">
                      {bi('Letter Grade', 'লেটার গ্রেড')}
                    </th>
                    <th className="py-2.5 px-4 font-semibold">
                      {bi('Grade Point (GP)', 'গ্রেড পয়েন্ট (GP)')}
                    </th>
                    <th className="py-2.5 px-4 font-semibold">
                      {bi('Marks Percentage Range (%)', 'নম্বর শতকরা সীমা (%)')}
                    </th>
                    <th className="py-2.5 px-4 font-semibold">{bi('Remarks', 'মন্তব্য')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gradingScales.map((scale) => (
                    <tr key={scale.letter} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-4 font-bold text-slate-900 text-base">
                        {scale.letter}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-700">
                        {scale.gradePoint.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-600">
                        {scale.minPercentage}% - {scale.maxPercentage}%
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500">
                        {scale.letter === 'F'
                          ? bi('Fail', 'অকৃতকার্য (Fail)')
                          : bi('Passed', 'উত্তীর্ণ (Passed)')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 4: Fee Heads and Plans */}
      {activeTab === 'fees' && (
        <Can
          permission="feeconfig.manage"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi('You do not have permission to view this section.', 'এই অংশ দেখার অনুমতি নেই।')}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            {/* Header with Sub-tabs and Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi(
                    'Fee Structure & Class-wise Tuition List',
                    'ফি কাঠামো ও শ্রেণিভিত্তিক বেতন তালিকা',
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {bi(
                    'Set and edit monthly tuition, session charges, and exam fees separately for each class',
                    'প্রতিটি ক্লাসের মাসিক বেতন, সেশন চার্জ এবং পরীক্ষার ফি আলাদাভাবে নির্ধারণ ও এডিট করুন',
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setFeeSubTab('class_wise')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                      feeSubTab === 'class_wise'
                        ? 'bg-white text-brand-primary shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {bi('🎓 Class-wise Tuition & Fees', '🎓 শ্রেণিভিত্তিক বেতন ও ফি')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeeSubTab('heads')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                      feeSubTab === 'heads'
                        ? 'bg-white text-brand-primary shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {bi(
                      `🏷️ Fee Heads (${dbFeeHeads.length})`,
                      `🏷️ ফি খাতের তালিকা (${dbFeeHeads.length})`,
                    )}
                  </button>
                </div>

                {feeSubTab === 'heads' ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setShowAddFeeHeadModal(true)}
                  >
                    {bi('+ New Fee Head', '+ নতুন ফি খাত')}
                  </Button>
                ) : (
                  dbFeePlans.length === 0 && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleInitializeDefaultFees}
                      isLoading={isInitializingFees}
                    >
                      {bi('+ Initialize Standard Fees', '+ প্রমিত ফি চালু করুন')}
                    </Button>
                  )
                )}
              </div>
            </div>

            {/* Active Fee Plan Info Banner */}
            {dbFeePlans.length > 0 && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-xs text-blue-900">
                <div className="flex items-center gap-2">
                  <span className="text-base">📋</span>
                  <span>
                    {bi('Active Plan:', 'সক্রিয় প্ল্যান:')} <strong>{dbFeePlans[0]?.name}</strong> (
                    {dbFeePlans[0]?.code}) • {bi('Version: v1.0', 'সংস্করণ: v1.0')}
                  </span>
                </div>
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-semibold text-[10px]">
                  {bi('Saved in Database', 'ডাটাবেজে সংরক্ষিত')}
                </span>
              </div>
            )}

            {/* Sub-tab 1: Class-wise Fee Structure */}
            {feeSubTab === 'class_wise' && (
              <div className="space-y-4">
                {levels.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs">
                    {bi(
                      'No classes found. Please create classes in the Academic tab first.',
                      'কোনো শ্রেণি পাওয়া যায়নি। অনুগ্রহ করে প্রথমে অ্যাকাডেমিক ট্যাবে শ্রেণি তৈরি করুন।',
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm text-left rtl:text-right border border-slate-200 rounded-xl overflow-hidden">
                      <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4 font-bold">
                            {bi('Class / Level', 'শ্রেণি / ক্লাস')}
                          </th>
                          <th className="py-3 px-4 font-bold text-center">
                            {bi('Monthly Tuition', 'মাসিক বেতন (Tuition)')}
                          </th>
                          <th className="py-3 px-4 font-bold text-center">
                            {bi('Admission Fee', 'ভর্তি ফি (Admission)')}
                          </th>
                          <th className="py-3 px-4 font-bold text-center">
                            {bi('Session & Development Fee', 'সেশন ও উন্নয়ন ফি')}
                          </th>
                          <th className="py-3 px-4 font-bold text-center">
                            {bi('Exam Fee', 'পরীক্ষার ফি')}
                          </th>
                          <th className="py-3 px-4 font-bold text-center">
                            {bi('Other Annual Charges', 'অন্যান্য বার্ষিক চার্জ')}
                          </th>
                          <th className="py-3 px-4 font-bold text-right">
                            {bi('Actions', 'অ্যাকশন')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {levels.map((lvl) => {
                          const defaultPlan = dbFeePlans[0];
                          const getAmount = (headCode: string) => {
                            if (!defaultPlan?.items) return 0;
                            const head = dbFeeHeads.find((h) => h.code === headCode);
                            if (!head) return 0;
                            const item = defaultPlan.items.find(
                              (i) => i.levelId === lvl.id && i.feeHeadId === head.id,
                            );
                            if (!item) return 0;
                            const poisha =
                              typeof item.amount === 'string'
                                ? Number(item.amount)
                                : Number(item.amount || 0);
                            return poisha / 100;
                          };

                          const tuition = getAmount('TUITION');
                          const admission = getAmount('ADMISSION');
                          const session = getAmount('SESSION');
                          const exam = getAmount('EXAM');

                          // Calculate other annual fees sum (sports, scout, library, diary, etc.)
                          let otherAnnualSum = 0;
                          if (defaultPlan?.items) {
                            for (const item of defaultPlan.items) {
                              if (item.levelId === lvl.id) {
                                const head = dbFeeHeads.find((h) => h.id === item.feeHeadId);
                                if (
                                  head &&
                                  !['TUITION', 'ADMISSION', 'SESSION', 'EXAM'].includes(head.code)
                                ) {
                                  const poisha =
                                    typeof item.amount === 'string'
                                      ? Number(item.amount)
                                      : Number(item.amount || 0);
                                  otherAnnualSum += poisha / 100;
                                }
                              }
                            }
                          }

                          const numberLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

                          return (
                            <tr key={lvl.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3.5 px-4 font-bold text-slate-900">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-brand-primary"></span>
                                  <span>{getLevelName(lvl)}</span>
                                </div>
                                <span className="text-[10px] text-slate-400 font-mono ml-4">
                                  {lvl.code}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md text-sm border border-emerald-200">
                                  ৳ {tuition.toLocaleString(numberLocale)}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="font-mono font-semibold text-blue-800 bg-blue-50 px-2 py-1 rounded-md text-xs border border-blue-100">
                                  ৳ {admission.toLocaleString(numberLocale)}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md text-xs">
                                  ৳ {session.toLocaleString(numberLocale)}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="font-mono font-semibold text-slate-700 bg-slate-50 px-2 py-1 rounded-md text-xs">
                                  ৳ {exam.toLocaleString(numberLocale)}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="font-mono text-slate-700 bg-slate-100/70 px-2 py-1 rounded-md text-xs">
                                  ৳ {otherAnnualSum.toLocaleString(numberLocale)}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleOpenEditClassFees(lvl)}
                                  className="text-xs whitespace-nowrap"
                                >
                                  {bi('✏️ Set & Edit All Fees', '✏️ সকল ফি নির্ধারণ ও এডিট')}
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Sub-tab 2: Fee Heads Management */}
            {feeSubTab === 'heads' && (
              <div className="space-y-5">
                {/* Filter and Counter Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      {
                        key: 'ALL',
                        label: bi(
                          `All Heads (${dbFeeHeads.length})`,
                          `সকল খাত (${dbFeeHeads.length})`,
                        ),
                      },
                      {
                        key: 'MONTHLY',
                        label: bi(
                          `Monthly (${dbFeeHeads.filter((h) => h.frequency === 'MONTHLY').length})`,
                          `মাসিক (${dbFeeHeads.filter((h) => h.frequency === 'MONTHLY').length})`,
                        ),
                      },
                      {
                        key: 'YEARLY',
                        label: bi(
                          `Yearly (${dbFeeHeads.filter((h) => h.frequency === 'YEARLY').length})`,
                          `বার্ষিক (${dbFeeHeads.filter((h) => h.frequency === 'YEARLY').length})`,
                        ),
                      },
                      {
                        key: 'TERM',
                        label: bi(
                          `Term (${dbFeeHeads.filter((h) => h.frequency === 'TERM').length})`,
                          `টার্ম / সাময়িক (${dbFeeHeads.filter((h) => h.frequency === 'TERM').length})`,
                        ),
                      },
                      {
                        key: 'ONE_TIME',
                        label: bi(
                          `One-Time (${dbFeeHeads.filter((h) => h.frequency === 'ONE_TIME').length})`,
                          `এককালীন (${dbFeeHeads.filter((h) => h.frequency === 'ONE_TIME').length})`,
                        ),
                      },
                    ].map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setFeeHeadFilter(f.key)}
                        className={`px-3 py-1 text-xs rounded-lg font-medium transition-colors ${
                          feeHeadFilter === f.key
                            ? 'bg-brand-primary text-white font-bold shadow-xs'
                            : 'text-slate-600 hover:bg-slate-200/60'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <span className="text-xs text-slate-500">
                    {bi(
                      `Total ${dbFeeHeads.length} fee heads ready for receipts`,
                      `রসিদে ব্যবহারের জন্য মোট ${dbFeeHeads.length} টি ফি খাত প্রস্তুত`,
                    )}
                  </span>
                </div>

                {/* Quick Add Presets Section */}
                <div className="p-4 bg-gradient-to-r from-amber-50/70 to-orange-50/70 border border-amber-200 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-amber-950 flex items-center gap-1.5">
                      <span>⚡</span>
                      <span>
                        {bi(
                          'Common Receipt Fee Heads (Add with one click):',
                          'রসিদে বহুল ব্যবহৃত অন্যান্য ফি খাতসমূহ (এক ক্লিকে যুক্ত করুন):',
                        )}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {[
                      {
                        nameBn: 'বনভোজন ও শিক্ষা সফর ফি',
                        nameEn: 'Picnic & Study Tour Fee',
                        code: 'PICNIC_TOUR',
                        type: 'CUSTOM',
                        frequency: 'YEARLY',
                      },
                      {
                        nameBn: 'মিলাদ ও ধর্মীয় অনুষ্ঠান ফি',
                        nameEn: 'Religious & Milad Fee',
                        code: 'RELIGIOUS_EVENT',
                        type: 'CUSTOM',
                        frequency: 'YEARLY',
                      },
                      {
                        nameBn: 'নিরাপত্তা জামানত ফি (ফেরতযোগ্য)',
                        nameEn: 'Security Deposit',
                        code: 'SECURITY_DEPOSIT',
                        type: 'CUSTOM',
                        frequency: 'ONE_TIME',
                        isRefundable: true,
                      },
                      {
                        nameBn: 'পোশাক ও ইউনিফর্ম ফি',
                        nameEn: 'School Uniform Fee',
                        code: 'UNIFORM_FEE',
                        type: 'CUSTOM',
                        frequency: 'ONE_TIME',
                      },
                      {
                        nameBn: 'ডিজিটাল হাজিরা ও SMS চার্জ',
                        nameEn: 'Digital Attendance & SMS Fee',
                        code: 'SMS_ATTENDANCE',
                        type: 'CUSTOM',
                        frequency: 'MONTHLY',
                      },
                    ].map((preset) => {
                      const alreadyExists = dbFeeHeads.some((h) => h.code === preset.code);
                      if (alreadyExists) return null;
                      return (
                        <button
                          key={preset.code}
                          type="button"
                          onClick={() => handleAddPresetFeeHead(preset)}
                          className="px-2.5 py-1 text-xs font-semibold bg-white border border-amber-300 hover:border-amber-400 text-amber-900 rounded-lg shadow-2xs hover:bg-amber-100/50 transition-colors"
                        >
                          + {locale === 'bn' ? preset.nameBn : preset.nameEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fee Heads List */}
                {dbFeeHeads.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs space-y-3">
                    <p>{bi('No fee heads created yet.', 'কোনো ফি খাত তৈরি করা নেই।')}</p>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleInitializeDefaultFees}
                      isLoading={isInitializingFees}
                    >
                      {bi('+ Initialize Standard Fee Heads', '+ প্রমিত ফি খাতসমূহ প্রস্তুত করুন')}
                    </Button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                    {dbFeeHeads
                      .filter((h) => feeHeadFilter === 'ALL' || h.frequency === feeHeadFilter)
                      .map((head) => (
                        <div
                          key={head.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50"
                        >
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 text-sm">
                                {locale === 'bn'
                                  ? head.nameBn || head.name
                                  : head.nameEn || head.name}
                              </span>
                              {(locale === 'bn' ? head.nameEn : head.nameBn) && (
                                <span className="text-xs text-slate-400 font-sans">
                                  ({locale === 'bn' ? head.nameEn : head.nameBn})
                                </span>
                              )}
                              <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200">
                                {head.code}
                              </span>
                              {head.isRefundable && (
                                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                  {bi('Refundable', 'ফেরতযোগ্য (Refundable)')}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                              <span>
                                {bi('Frequency:', 'ফ্রিকোয়েন্সি:')}{' '}
                                <strong className="text-slate-700">
                                  {head.frequency === 'MONTHLY'
                                    ? bi('Monthly', 'মাসিক')
                                    : head.frequency === 'YEARLY'
                                      ? bi('Yearly', 'বার্ষিক')
                                      : head.frequency === 'TERM'
                                        ? bi('Term', 'টার্ম / সাময়িক')
                                        : bi('One-Time', 'এককালীন')}
                                </strong>
                              </span>
                              <span>•</span>
                              <span>
                                {bi('Type:', 'ধরন:')} {head.type}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingFeeHead(head)}
                              className="text-xs"
                            >
                              ✏️ {bi('Edit', 'এডিট')}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                handleDeleteFeeHead(
                                  head.id,
                                  locale === 'bn'
                                    ? head.nameBn || head.name
                                    : head.nameEn || head.name,
                                )
                              }
                              className="text-xs text-red-600 hover:bg-red-50 hover:border-red-200"
                            >
                              🗑️
                            </Button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </Can>
      )}

      {/* Tab 5: Branding Settings */}
      {activeTab === 'branding' && (
        <Can
          permission="branding.manage"
          fallback={
            <p className="text-slate-500 text-sm">
              {bi('You do not have permission to view this section.', 'এই অংশ দেখার অনুমতি নেই।')}
            </p>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 max-w-4xl space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {bi(
                  'Institution Branding & Identity Configuration',
                  'প্রতিষ্ঠান ব্র্যান্ডিং ও পরিচিতি কনফিগারেশন',
                )}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {bi(
                  'Manage institution name, EIIN, contact details, brand colors, and official logo.',
                  'প্রতিষ্ঠানের প্রাতিষ্ঠানিক নাম, EIIN, যোগাযোগের তথ্য, ব্র্যান্ড কালার ও অফিশিয়াল লোগো পরিচালনা করুন।',
                )}
              </p>
            </div>

            {/* Hidden Logo File Input */}
            <input
              type="file"
              ref={logoFileInputRef}
              onChange={handleLogoUpload}
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
            />

            <form onSubmit={handleSaveBranding} className="space-y-6">
              {/* Institutional Details */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-brand-primary" />
                  {bi('Institution Name & Identity', 'প্রাতিষ্ঠানিক নাম ও পরিচিতি')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label={bi('Institution Name (Bangla)', 'প্রতিষ্ঠানের নাম (বাংলা)')}
                    value={brandingForm.institutionNameBn}
                    onChange={(e) =>
                      setBrandingForm({ ...brandingForm, institutionNameBn: e.target.value })
                    }
                    placeholder={bi('e.g. স্মার্ট মডেল উচ্চ বিদ্যালয়', 'যেমন: স্মার্ট মডেল উচ্চ বিদ্যালয়')}
                    required
                  />
                  <Input
                    label={bi('Institution Name (English)', 'প্রতিষ্ঠানের নাম (English)')}
                    value={brandingForm.institutionNameEn}
                    onChange={(e) =>
                      setBrandingForm({ ...brandingForm, institutionNameEn: e.target.value })
                    }
                    placeholder="e.g. Smart Model High School"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={bi('EIIN Number', 'EIIN নম্বর')}
                    value={brandingForm.eiin}
                    onChange={(e) => setBrandingForm({ ...brandingForm, eiin: e.target.value })}
                    placeholder={bi('e.g. 130245', 'যেমন: ১৩০২৪৫')}
                  />
                  <Input
                    label={bi('Helpline / Phone Number', 'হেল্পলাইন / ফোন নম্বর')}
                    value={brandingForm.phone}
                    onChange={(e) => setBrandingForm({ ...brandingForm, phone: e.target.value })}
                    placeholder={bi('e.g. 01700-000000', 'যেমন: ০১৭০০-০০০০০০')}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={bi('Official Email Address', 'অফিশিয়াল ইমেইল ঠিকানা')}
                    type="email"
                    value={brandingForm.email}
                    onChange={(e) => setBrandingForm({ ...brandingForm, email: e.target.value })}
                    placeholder="info@school.edu.bd"
                  />
                  <Input
                    label={bi('Website URL', 'ওয়েবসাইট লিংক')}
                    value={brandingForm.website}
                    onChange={(e) => setBrandingForm({ ...brandingForm, website: e.target.value })}
                    placeholder="https://school.edu.bd"
                  />
                </div>

                <Input
                  label={bi('Full Institution Address', 'প্রতিষ্ঠানের পূর্ণাঙ্গ ঠিকানা')}
                  value={brandingForm.address}
                  onChange={(e) => setBrandingForm({ ...brandingForm, address: e.target.value })}
                  placeholder={bi(
                    'e.g. House #12, Road #5, Dhanmondi, Dhaka-1205',
                    'যেমন: বাড়ি #১২, রোড #৫, ধানমন্ডি, ঢাকা-১২০৫',
                  )}
                />
              </div>

              {/* Logo Management */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-brand-primary" />
                  {bi('Institution Logo', 'প্রাতিষ্ঠানিক লোগো (Logo)')}
                </h3>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="relative flex-shrink-0">
                    {brandingForm.logoUrl ? (
                      <img
                        src={brandingForm.logoUrl}
                        alt="Institution Logo"
                        className="w-20 h-20 rounded-xl object-contain border border-slate-300 bg-white p-1.5 shadow-xs"
                      />
                    ) : (
                      <div
                        className="w-20 h-20 rounded-xl flex items-center justify-center text-white text-xl font-bold shadow-xs select-none"
                        style={{ backgroundColor: brandingForm.primaryColor || '#1E40AF' }}
                      >
                        {brandingForm.institutionNameEn?.slice(0, 2).toUpperCase() || 'SC'}
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {brandingForm.logoUrl
                        ? bi('Current logo is saved', 'বর্তমান লোগো সংরক্ষিত আছে')
                        : bi('No logo uploaded', 'কোনো লোগো আপলোড করা নেই')}
                    </p>
                    <p className="text-xs text-slate-500">
                      {bi(
                        'Supported formats: PNG, JPEG or WebP (max 2MB). This will appear automatically on student ID cards, fee receipts, and certificates.',
                        'সমর্থিত ফরম্যাট: PNG, JPEG বা WebP (সর্বোচ্চ ২ মেগাবাইট)। এটি শিক্ষার্থী আইডি কার্ড, ফি রসিদ ও প্রত্যয়নপত্রে স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে।',
                      )}
                    </p>
                    <div className="pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        isLoading={isUploadingLogo}
                        disabled={isUploadingLogo || isSavingBranding}
                        onClick={() => logoFileInputRef.current?.click()}
                        className="text-xs"
                      >
                        📁{' '}
                        {brandingForm.logoUrl
                          ? bi('Change Logo', 'নতুন লোগো পরিবর্তন করুন')
                          : bi('Upload Logo', 'লোগো আপলোড করুন')}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Brand Theme & Colors */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-brand-primary" />
                  {bi('Brand Theme Colors', 'ব্র্যান্ড কালার স্কিম (Theme Colors)')}
                </h3>

                {/* Quick Presets */}
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-2">
                    {bi(
                      'Choose from popular color palettes:',
                      'জনপ্রিয় কালার প্যালেট থেকে পছন্দ করুন:',
                    )}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      {
                        name: bi('Royal Navy', 'রয়্যাল নেভি'),
                        primary: '#1E40AF',
                        accent: '#0F766E',
                      },
                      {
                        name: bi('Deep Emerald', 'গাঢ় পান্না সবুজ'),
                        primary: '#047857',
                        accent: '#0284C7',
                      },
                      {
                        name: bi('Maroon & Red', 'মারুন ও রেড'),
                        primary: '#831843',
                        accent: '#059669',
                      },
                      {
                        name: bi('Royal Indigo', 'রাজকীয় নীল'),
                        primary: '#4338CA',
                        accent: '#D97706',
                      },
                      {
                        name: bi('Classic Charcoal', 'ক্লাসিক চারকোল'),
                        primary: '#0F172A',
                        accent: '#2563EB',
                      },
                    ].map((preset) => (
                      <button
                        key={preset.primary + preset.accent}
                        type="button"
                        onClick={() =>
                          setBrandingForm({
                            ...brandingForm,
                            primaryColor: preset.primary,
                            accentColor: preset.accent,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-slate-300"
                          style={{ backgroundColor: preset.primary }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-slate-300"
                          style={{ backgroundColor: preset.accent }}
                        />
                        <span>{preset.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      {bi('Brand Primary Color', 'ব্র্যান্ড প্রাথমিক রঙ (Primary Color)')}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={brandingForm.primaryColor || '#1E40AF'}
                        onChange={(e) =>
                          setBrandingForm({
                            ...brandingForm,
                            primaryColor: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-10 h-10 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white"
                        title={bi('Pick color', 'রঙ বাছাই করুন')}
                      />
                      <Input
                        value={brandingForm.primaryColor}
                        onChange={(e) =>
                          setBrandingForm({ ...brandingForm, primaryColor: e.target.value })
                        }
                        placeholder="#1E40AF"
                        className="font-mono uppercase text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      {bi('Accent Color (Secondary)', 'অ্যাকসেন্ট রঙ (Secondary Color)')}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={brandingForm.accentColor || '#0F766E'}
                        onChange={(e) =>
                          setBrandingForm({
                            ...brandingForm,
                            accentColor: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-10 h-10 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white"
                        title={bi('Pick color', 'রঙ বাছাই করুন')}
                      />
                      <Input
                        value={brandingForm.accentColor}
                        onChange={(e) =>
                          setBrandingForm({ ...brandingForm, accentColor: e.target.value })
                        }
                        placeholder="#0F766E"
                        className="font-mono uppercase text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Preview Section */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-brand-primary" />
                  {bi(
                    'Receipt & Certificate Live Preview',
                    'রসিদ ও প্রত্যয়নপত্র লাইভ প্রিভিউ (Live Preview)',
                  )}
                </h3>

                {/* Printable Receipt Header Preview */}
                <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-dashed border-slate-200">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {bi(
                        'Official Fee Receipt & Certificate Header Sample',
                        'অফিশিয়াল ফি রসিদ ও প্রত্যয়নপত্র হেডার নমুনা',
                      )}
                    </span>
                    {brandingForm.eiin && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        EIIN: {brandingForm.eiin}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    {brandingForm.logoUrl ? (
                      <img
                        src={brandingForm.logoUrl}
                        alt="Logo"
                        className="w-14 h-14 rounded-lg object-contain border border-slate-200 p-1 flex-shrink-0"
                      />
                    ) : (
                      <div
                        className="w-14 h-14 rounded-lg flex items-center justify-center text-white text-base font-bold flex-shrink-0"
                        style={{ backgroundColor: brandingForm.primaryColor || '#1E40AF' }}
                      >
                        {brandingForm.institutionNameEn?.slice(0, 2).toUpperCase() || 'SC'}
                      </div>
                    )}
                    <div className="space-y-0.5 flex-1 min-w-0">
                      <h4
                        className="text-base sm:text-lg font-bold truncate"
                        style={{ color: brandingForm.primaryColor || '#1E40AF' }}
                      >
                        {brandingForm.institutionNameBn ||
                          bi('Institution Name (Bangla)', 'প্রতিষ্ঠানের নাম (বাংলা)')}
                      </h4>
                      <p className="text-xs font-medium text-slate-600 truncate">
                        {brandingForm.institutionNameEn || 'Institution Name (English)'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {[
                          brandingForm.address || bi('Institution Address', 'প্রতিষ্ঠানের ঠিকানা'),
                          brandingForm.phone
                            ? `${bi('Phone:', 'ফোন:')} ${brandingForm.phone}`
                            : null,
                          brandingForm.email
                            ? `${bi('Email:', 'ইমেইল:')} ${brandingForm.email}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Portal Navbar Preview */}
                <div
                  className="p-3 rounded-xl flex items-center justify-between text-white shadow-xs"
                  style={{ backgroundColor: brandingForm.primaryColor || '#1E40AF' }}
                >
                  <div className="flex items-center gap-2.5">
                    {brandingForm.logoUrl ? (
                      <img
                        src={brandingForm.logoUrl}
                        alt="Logo"
                        className="w-7 h-7 rounded-md object-contain bg-white/90 p-0.5"
                      />
                    ) : (
                      <span className="w-7 h-7 rounded-md bg-white/20 flex items-center justify-center text-xs font-bold">
                        {brandingForm.institutionNameEn?.slice(0, 1).toUpperCase() || 'S'}
                      </span>
                    )}
                    <div>
                      <p className="text-xs font-bold leading-tight">
                        {brandingForm.institutionNameBn ||
                          bi('Smart Campus Portal', 'স্মার্ট ক্যাম্পাস পোর্টাল')}
                      </p>
                      <p className="text-[10px] text-white/80 leading-tight">
                        {brandingForm.institutionNameEn || 'Smart Campus Portal'}
                      </p>
                    </div>
                  </div>
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                    style={{ backgroundColor: brandingForm.accentColor || '#0F766E' }}
                  >
                    {bi('Active Campus', 'সক্রিয় ক্যাম্পাস')}
                  </span>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSavingBranding}
                  disabled={isSavingBranding || isUploadingLogo}
                  className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold"
                >
                  {bi('💾 Save Branding Changes', '💾 ব্র্যান্ডিং পরিবর্তন সংরক্ষণ করুন')}
                </Button>
                <p className="text-xs text-slate-500">
                  {bi(
                    'After saving, the updated branding will take effect across receipts, reports, and the sidebar.',
                    'সংরক্ষণ করার পর রসিদ, রিপোর্ট এবং সাইডবারে নতুন ব্র্যান্ডিং সক্রিয় হবে।',
                  )}
                </p>
              </div>
            </form>
          </div>
        </Can>
      )}

      {/* Confirmation Dialog for Template Apply */}
      <ConfirmDialog
        isOpen={showApplyTemplateDialog}
        onCancel={() => setShowApplyTemplateDialog(false)}
        onConfirm={handleApplyTemplate}
        title={
          user?.institutionType && user.institutionType !== selectedTemplate
            ? bi('Institution Transition & Apply Curriculum', 'প্রতিষ্ঠান রূপান্তর ও কারিকুলাম প্রয়োগ')
            : bi('Confirm Apply Curriculum Template', 'কারিকুলাম টেমপ্লেট প্রয়োগের নিশ্চিতকরণ')
        }
        message={
          user?.institutionType && user.institutionType !== selectedTemplate
            ? bi(
                `Your institution is currently registered as "${user.institutionType}". Do you want to update the type and apply the "${selectedTemplate}" curriculum? Existing classes and data will remain intact, and classes and subjects for the newly selected level will be added.`,
                `আপনার প্রতিষ্ঠান বর্তমানে "${user.institutionType}" হিসেবে নিবন্ধিত। আপনি কি ধরন আপডেট করে "${selectedTemplate}" কারিকুলাম প্রয়োগ করতে চান? পূর্ববর্তী ক্লাস ও ডেটা অপরিবর্তিত থাকবে এবং নতুন নির্বাচিত স্তরের শ্রেণি ও বিষয়াবলি যুক্ত হবে।`,
              )
            : bi(
                `Are you sure you want to apply the "${selectedTemplate}" template? This will configure the default classes and subjects for that level.`,
                `আপনি কি নিশ্চিতভাবে "${selectedTemplate}" টেমপ্লেট প্রয়োগ করতে চান? এটি সংশ্লিষ্ট স্তরের ডিফল্ট ক্লাস এবং বিষয়াবলি সেট করবে।`,
              )
        }
        confirmLabel={bi('Yes, Apply', 'হ্যাঁ, প্রয়োগ করুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={false}
        isLoading={isApplyingTemplate}
      />

      {/* Plan Upgrade / Access Request Modal */}
      {showPlanRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  {bi('Plan / Curriculum Access Request', 'প্ল্যান / কারিকুলাম অ্যাক্সেস অনুরোধ')}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    'This package will be activated after Super Admin approval',
                    'সুপার অ্যাডমিনের অনুমোদনের পর এই প্যাকেজটি সক্রিয় হবে',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPlanRequestModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg"
                aria-label={bi('Close', 'বন্ধ করুন')}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmitPlanRequest} className="space-y-4">
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900 space-y-1">
                <p className="font-semibold">{bi('Requested Package:', 'অনুরোধকৃত প্যাকেজ:')}</p>
                <p className="text-sm font-bold text-indigo-950">
                  {selectedTemplate === 'MADRASA' &&
                    bi('Madrasa / Dakhil Curriculum', 'মাদ্রাসা (Madrasa / Dakhil) কারিকুলাম')}
                  {selectedTemplate === 'COLLEGE' &&
                    bi('HSC College Curriculum', 'উচ্চ মাধ্যমিক কলেজ (HSC College) কারিকুলাম')}
                  {selectedTemplate === 'KG' &&
                    bi('Kindergarten (KG School) Curriculum', 'কিন্ডারগার্টেন (KG School) কারিকুলাম')}
                  {selectedTemplate === 'POLYTECHNIC' &&
                    bi('Polytechnic (BTEB) Curriculum', 'কারিগরি / পলিটেকনিক (BTEB) কারিকুলাম')}
                  {selectedTemplate === 'SCHOOL' &&
                    bi('General School Curriculum', 'সাধারণ স্কুল (General School) কারিকুলাম')}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi(
                    'Reason / Institution Details (Optional)',
                    'অনুরোধের কারণ / প্রতিষ্ঠানের বিবরণ (ঐচ্ছিক)',
                  )}
                </label>
                <textarea
                  value={planRequestReason}
                  onChange={(e) => setPlanRequestReason(e.target.value)}
                  placeholder={bi(
                    'e.g. We would like to add a new Madrasa or College wing...',
                    'যেমন: আমরা নতুন মাদ্রাসা শাখা বা কলেজ শাখা যুক্ত করতে চাই...',
                  )}
                  rows={3}
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-brand-primary focus:border-brand-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowPlanRequestModal(false)}
                  disabled={isSubmittingPlanRequest}
                >
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit" variant="primary" isLoading={isSubmittingPlanRequest}>
                  {bi('Send Request', 'অনুরোধ পাঠান')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Subject Modal */}
      {editingSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">
                {bi('Edit Textbook / Subject', 'বই / বিষয় সম্পাদনা করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
                aria-label={bi('Close', 'বন্ধ করুন')}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveSubject} className="space-y-4">
              <Input
                label={bi('Subject Name (Bangla)', 'বিষয়ের নাম (বাংলা)')}
                value={editingSubject.nameBn}
                onChange={(e) => setEditingSubject({ ...editingSubject, nameBn: e.target.value })}
                required
              />
              <Input
                label={bi('Subject Name (English)', 'বিষয়ের নাম (English)')}
                value={editingSubject.nameEn}
                onChange={(e) => setEditingSubject({ ...editingSubject, nameEn: e.target.value })}
                required
              />
              <Input
                label={bi('Subject Code', 'বিষয় কোড')}
                value={editingSubject.code}
                onChange={(e) => setEditingSubject({ ...editingSubject, code: e.target.value })}
                required
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {bi('Assign to Class(es)', 'কোন শ্রেণির বিষয় (নির্বাচন করুন)')}
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-xl">
                  {levels.map((lvl) => {
                    const checked = editingSubject.levelIds.includes(lvl.id);
                    return (
                      <label
                        key={lvl.id}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                          checked
                            ? 'bg-white border-indigo-400 text-indigo-900 font-semibold'
                            : 'bg-white/70 border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setEditingSubject({
                              ...editingSubject,
                              levelIds: e.target.checked
                                ? [...editingSubject.levelIds, lvl.id]
                                : editingSubject.levelIds.filter((id) => id !== lvl.id),
                            });
                          }}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="truncate">{getLevelName(lvl)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingSubject(null)}
                  disabled={isSavingSubject}
                >
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit" variant="primary" isLoading={isSavingSubject}>
                  {bi('Save', 'সংরক্ষণ করুন')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add New Subject Modal */}
      {showAddSubjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">
                {bi('Add New Subject or Textbook', 'নতুন বিষয় বা বই যুক্ত করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddSubjectModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg"
                aria-label={bi('Close', 'বন্ধ করুন')}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateSubject} className="space-y-4">
              <Input
                label={bi('Subject Name (Bangla)', 'বিষয়ের নাম (বাংলা)')}
                value={newSubjectForm.nameBn}
                onChange={(e) => setNewSubjectForm({ ...newSubjectForm, nameBn: e.target.value })}
                placeholder={bi('e.g. ছড়া ও ড্রয়িং', 'যেমন: ছড়া ও ড্রয়িং')}
                required
              />
              <Input
                label={bi('Subject Name (English)', 'বিষয়ের নাম (English)')}
                value={newSubjectForm.nameEn}
                onChange={(e) => setNewSubjectForm({ ...newSubjectForm, nameEn: e.target.value })}
                placeholder={bi('e.g. Rhymes & Drawing', 'যেমন: Rhymes & Drawing')}
                required
              />
              <Input
                label={bi('Subject Code', 'বিষয় কোড')}
                value={newSubjectForm.code}
                onChange={(e) => setNewSubjectForm({ ...newSubjectForm, code: e.target.value })}
                placeholder={bi('e.g. PLAY-RHY', 'যেমন: PLAY-RHY')}
                required
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {bi('Assign to Class(es)', 'কোন শ্রেণির বিষয় (নির্বাচন করুন)')}
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-xl">
                  {levels.map((lvl) => {
                    const checked = newSubjectForm.levelIds.includes(lvl.id);
                    return (
                      <label
                        key={lvl.id}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                          checked
                            ? 'bg-white border-indigo-400 text-indigo-900 font-semibold'
                            : 'bg-white/70 border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setNewSubjectForm({
                              ...newSubjectForm,
                              levelIds: e.target.checked
                                ? [...newSubjectForm.levelIds, lvl.id]
                                : newSubjectForm.levelIds.filter((id) => id !== lvl.id),
                            });
                          }}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="truncate">{getLevelName(lvl)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddSubjectModal(false)}
                  disabled={isAddingSubject}
                >
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit" variant="primary" isLoading={isAddingSubject}>
                  {bi('Add', 'যোগ করুন')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Level Modal */}
      {editingLevel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">
                {bi('Edit Class Name', 'শ্রেণির নাম সম্পাদনা করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingLevel(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
                aria-label={bi('Close', 'বন্ধ করুন')}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveLevel} className="space-y-4">
              <Input
                label={bi('Class Name (Bangla)', 'শ্রেণির নাম (বাংলা)')}
                value={editingLevel.nameBn}
                onChange={(e) => setEditingLevel({ ...editingLevel, nameBn: e.target.value })}
                required
              />
              <Input
                label={bi('Class Name (English)', 'শ্রেণির নাম (English)')}
                value={editingLevel.name}
                onChange={(e) => setEditingLevel({ ...editingLevel, name: e.target.value })}
                required
              />
              <Input
                label={bi('Class Code', 'শ্রেণি কোড')}
                value={editingLevel.code}
                onChange={(e) => setEditingLevel({ ...editingLevel, code: e.target.value })}
                required
              />
              <div className="flex justify-end space-x-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingLevel(null)}
                  disabled={isSavingLevel}
                >
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit" variant="primary" isLoading={isSavingLevel}>
                  {bi('Save', 'সংরক্ষণ করুন')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Level Modal */}
      {showAddLevelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">
                {bi('Add New Class / Level', 'নতুন শ্রেণি / ক্লাস যুক্ত করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddLevelModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg"
                aria-label={bi('Close', 'বন্ধ করুন')}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateLevel} className="space-y-4">
              <Input
                label={bi('Class Name (Bangla)', 'শ্রেণির নাম (বাংলা)')}
                value={newLevelForm.nameBn}
                onChange={(e) => setNewLevelForm({ ...newLevelForm, nameBn: e.target.value })}
                placeholder={bi('e.g. ১ম শ্রেণি or ৬ষ্ঠ শ্রেণি', 'যেমন: ১ম শ্রেণি বা ৬ষ্ঠ শ্রেণি')}
                required
              />
              <Input
                label={bi('Class Name (English)', 'শ্রেণির নাম (English)')}
                value={newLevelForm.name}
                onChange={(e) => setNewLevelForm({ ...newLevelForm, name: e.target.value })}
                placeholder={bi('e.g. Class 1 or Class 6', 'যেমন: Class 1 বা Class 6')}
                required
              />
              <Input
                label={bi('Class Code', 'শ্রেণি কোড')}
                value={newLevelForm.code}
                onChange={(e) => setNewLevelForm({ ...newLevelForm, code: e.target.value })}
                placeholder={bi('e.g. CLS-01 or CLS-06', 'যেমন: CLS-01 বা CLS-06')}
                required
              />
              <div className="flex justify-end space-x-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddLevelModal(false)}
                  disabled={isAddingLevel}
                >
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit" variant="primary" isLoading={isAddingLevel}>
                  {bi('Add', 'যোগ করুন')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Subject Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingSubject)}
        onCancel={() => setDeletingSubject(null)}
        onConfirm={handleDeleteSubject}
        title={bi('Confirm Delete Subject', 'বিষয় মুছে ফেলার নিশ্চিতকরণ')}
        message={bi(
          `Are you sure you want to delete "${deletingSubject?.nameEn || deletingSubject?.nameBn}"?`,
          `আপনি কি নিশ্চিতভাবে "${deletingSubject?.nameBn || deletingSubject?.nameEn}" বিষয়টি মুছে ফেলতে চান?`,
        )}
        confirmLabel={bi('Yes, Delete', 'হ্যাঁ, মুছে ফেলুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={true}
        isLoading={isDeletingSubject}
      />

      {/* Section Management Modal */}
      {managingSectionLevel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-xl w-full shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <span>
                    {bi(
                      `🌿 Manage Sections — ${getLevelName(managingSectionLevel)}`,
                      `🌿 শাখা বা সেকশন পরিচালনা — ${managingSectionLevel.nameBn || managingSectionLevel.name}`,
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    `Code: ${managingSectionLevel.code} • Create and manage multiple sections for a class (e.g. A, B, C or Padma, Meghna)`,
                    `কোড: ${managingSectionLevel.code} • একটি ক্লাসের একাধিক শাখা (যেমন: ক, খ, গ অথবা A, B অথবা পদ্মা, মেঘনা) তৈরি ও পরিচালনা করুন`,
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingSectionLevel(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
                aria-label={bi('Close', 'বন্ধ করুন')}
              >
                ✕
              </button>
            </div>

            {/* Current Sections List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  {bi('Current Sections:', 'বর্তমান শাখাসমূহ:')}
                </span>
                <span className="text-xs text-slate-400">
                  {bi(
                    `Total ${currentLevelSections.length} sections`,
                    `মোট ${currentLevelSections.length} টি শাখা`,
                  )}
                </span>
              </div>
              {isLoadingSections ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  {bi('Loading sections...', 'শাখা তালিকা লোড হচ্ছে...')}
                </div>
              ) : currentLevelSections.length === 0 ? (
                <div className="p-4 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-800 text-center">
                  {bi(
                    'No sections in this class yet. Use the quick buttons or form below to add a section.',
                    'এই শ্রেণিতে এখনও কোনো শাখা নেই। নিচের দ্রুত বাটন বা ফর্ম ব্যবহার করে শাখা যুক্ত করুন।',
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {currentLevelSections.map((sec) => (
                    <div
                      key={sec.id}
                      className="p-3 bg-white flex items-center justify-between hover:bg-slate-50"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-slate-900">
                            {bi('Section:', 'শাখা:')} {sec.name}
                          </span>
                          {sec.shift && (
                            <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                              {sec.shift.name}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {bi(
                            `Capacity: ${sec.capacity} students`,
                            `ধারণক্ষমতা: ${sec.capacity} জন শিক্ষার্থী`,
                          )}
                        </p>
                      </div>
                      <div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteSection(sec.id, sec.name)}
                          disabled={deletingSectionId === sec.id}
                          className="text-xs text-rose-600 hover:bg-rose-50 border-rose-200 hover:border-rose-300"
                        >
                          {deletingSectionId === sec.id
                            ? bi('Deleting...', 'মুছছে...')
                            : bi('🗑️ Delete', '🗑️ মুছুন')}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Add Presets */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <span className="text-xs font-semibold text-slate-700">
                {bi('Quick Add Common Sections:', 'দ্রুত সাধারণ শাখা যুক্ত করুন:')}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { en: 'Ka', bn: 'ক' },
                  { en: 'Kha', bn: 'খ' },
                  { en: 'Ga', bn: 'গ' },
                  { en: 'Gha', bn: 'ঘ' },
                ].map((bnSec) => {
                  const secValue = locale === 'bn' ? bnSec.bn : bnSec.en;
                  const alreadyExists = currentLevelSections.some(
                    (s) => s.name === bnSec.bn || s.name === bnSec.en,
                  );
                  return (
                    <button
                      key={bnSec.en}
                      type="button"
                      disabled={alreadyExists || isAddingSection}
                      onClick={() => handleCreateSection(undefined, secValue)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                        alreadyExists
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'
                      }`}
                    >
                      + {bi('Section', 'শাখা')} &quot;{secValue}&quot;{' '}
                      {alreadyExists ? bi('(Added)', '(যুক্ত আছে)') : ''}
                    </button>
                  );
                })}
                {['A', 'B', 'C'].map((engLetter) => {
                  const alreadyExists = currentLevelSections.some((s) => s.name === engLetter);
                  return (
                    <button
                      key={engLetter}
                      type="button"
                      disabled={alreadyExists || isAddingSection}
                      onClick={() => handleCreateSection(undefined, engLetter)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                        alreadyExists
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : 'bg-white text-blue-700 border-blue-300 hover:bg-blue-50'
                      }`}
                    >
                      + Section &quot;{engLetter}&quot;{' '}
                      {alreadyExists ? bi('(Added)', '(যুক্ত)') : ''}
                    </button>
                  );
                })}
                {[
                  { en: 'Padma', bn: 'পদ্মা' },
                  { en: 'Meghna', bn: 'মেঘনা' },
                  { en: 'Jamuna', bn: 'যমুনা' },
                ].map((river) => {
                  const riverLabel = locale === 'bn' ? river.bn : river.en;
                  const alreadyExists = currentLevelSections.some(
                    (s) => s.name === river.bn || s.name === river.en,
                  );
                  return (
                    <button
                      key={river.en}
                      type="button"
                      disabled={alreadyExists || isAddingSection}
                      onClick={() => handleCreateSection(undefined, riverLabel)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                        alreadyExists
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : 'bg-white text-purple-700 border-purple-300 hover:bg-purple-50'
                      }`}
                    >
                      + &quot;{riverLabel}&quot; {alreadyExists ? bi('(Added)', '(যুক্ত)') : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Add Form */}
            <form
              onSubmit={handleCreateSection}
              className="p-4 bg-white border border-slate-200 rounded-xl space-y-3"
            >
              <span className="text-xs font-bold text-slate-800">
                {bi('Create Custom Section:', 'পছন্দমতো নতুন শাখা তৈরি করুন:')}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <Input
                    label={bi('Section Name *', 'শাখার নাম *')}
                    value={newSectionForm.name}
                    onChange={(e) => setNewSectionForm({ ...newSectionForm, name: e.target.value })}
                    placeholder={bi('e.g. Shapla or Golap', 'যেমন: শাপলা বা গোলাপ')}
                    required
                  />
                </div>
                <div className="sm:col-span-1">
                  <Input
                    label={bi('Capacity (Students) *', 'ধারণক্ষমতা (জন) *')}
                    type="number"
                    value={String(newSectionForm.capacity)}
                    onChange={(e) =>
                      setNewSectionForm({
                        ...newSectionForm,
                        capacity: Number(e.target.value) || 40,
                      })
                    }
                    min="1"
                    max="500"
                    required
                  />
                </div>
                <div className="sm:col-span-1">
                  <Select
                    label={bi('Shift *', 'শিফট *')}
                    value={newSectionForm.shiftId || shifts[0]?.id || ''}
                    onChange={(e) =>
                      setNewSectionForm({ ...newSectionForm, shiftId: e.target.value })
                    }
                    options={
                      shifts.length > 0
                        ? shifts.map((s) => ({ value: s.id, label: s.name }))
                        : [{ value: '', label: bi('Morning', 'সকাল (Morning)') }]
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <Button type="submit" variant="primary" size="sm" isLoading={isAddingSection}>
                  {bi('+ Save New Section', '+ নতুন শাখা সংরক্ষণ করুন')}
                </Button>
              </div>
            </form>

            <div className="flex justify-end pt-2 border-t">
              <Button type="button" variant="outline" onClick={() => setManagingSectionLevel(null)}>
                {bi('Close', 'বন্ধ করুন')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Class Fee Amounts Modal */}
      {editingClassFeeLevel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-xl w-full shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <span>
                    {bi(
                      `Set Tuition & Receipt Fees - ${getLevelName(editingClassFeeLevel)}`,
                      `বেতন ও রসিদ ফি নির্ধারণ - ${editingClassFeeLevel.nameBn || editingClassFeeLevel.name}`,
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    `Code: ${editingClassFeeLevel.code} • Enter amounts in Taka (৳)`,
                    `কোড: ${editingClassFeeLevel.code} • পরিমাণগুলো টাকায় (৳) লিখুন`,
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingClassFeeLevel(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
                aria-label={bi('Close', 'বন্ধ করুন')}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveClassFees} className="space-y-5">
              {/* Grouped Fee Inputs */}
              {[
                {
                  title: bi('📅 Monthly Charges', '📅 মাসিক ফিসমূহ (Monthly Charges)'),
                  freq: 'MONTHLY',
                  bg: 'bg-emerald-50/50',
                  border: 'border-emerald-200',
                },
                {
                  title: bi(
                    '🏅 Annual & Session Charges',
                    '🏅 বাৎসরিক ও সেশন চার্জ (Annual Charges)',
                  ),
                  freq: 'YEARLY',
                  bg: 'bg-amber-50/50',
                  border: 'border-amber-200',
                },
                {
                  title: bi('📝 Term & Exam Charges', '📝 টার্ম ও পরীক্ষার ফি (Term Charges)'),
                  freq: 'TERM',
                  bg: 'bg-indigo-50/50',
                  border: 'border-indigo-200',
                },
                {
                  title: bi(
                    '🎓 Admission & One-Time Charges',
                    '🎓 ভর্তি ও এককালীন ফি (One-Time Charges)',
                  ),
                  freq: 'ONE_TIME',
                  bg: 'bg-blue-50/50',
                  border: 'border-blue-200',
                },
              ].map((grp) => {
                const groupHeads = dbFeeHeads.filter((h) => h.frequency === grp.freq);
                if (groupHeads.length === 0) return null;
                return (
                  <div
                    key={grp.freq}
                    className={`p-3.5 rounded-xl border ${grp.border} ${grp.bg} space-y-2.5`}
                  >
                    <h4 className="font-bold text-xs text-slate-800">{grp.title}</h4>
                    <div className="space-y-2">
                      {groupHeads.map((head) => (
                        <div
                          key={head.id}
                          className="flex items-center justify-between gap-3 p-2 bg-white rounded-lg border border-slate-200 shadow-2xs"
                        >
                          <div className="flex-1">
                            <p className="font-bold text-slate-900 text-xs">
                              {locale === 'bn'
                                ? head.nameBn || head.name
                                : head.nameEn || head.name}
                            </p>
                            {(locale === 'bn' ? head.nameEn : head.nameBn) && (
                              <p className="text-[10px] text-slate-400 font-sans">
                                {locale === 'bn' ? head.nameEn : head.nameBn}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 w-32 shrink-0">
                            <span className="font-bold text-slate-500 text-xs">৳</span>
                            <Input
                              type="number"
                              min="0"
                              value={classFeeAmounts[head.id] || '0'}
                              onChange={(e) =>
                                setClassFeeAmounts({
                                  ...classFeeAmounts,
                                  [head.id]: e.target.value,
                                })
                              }
                              className="text-right font-mono font-bold text-xs py-1"
                              required
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Live Totals Summary Card */}
              {(() => {
                let monthlySum = 0;
                let yearlySum = 0;
                let termSum = 0;
                let oneTimeSum = 0;
                for (const head of dbFeeHeads) {
                  const val = Number(classFeeAmounts[head.id] || 0);
                  if (head.frequency === 'MONTHLY') monthlySum += val;
                  else if (head.frequency === 'YEARLY') yearlySum += val;
                  else if (head.frequency === 'TERM') termSum += val;
                  else if (head.frequency === 'ONE_TIME') oneTimeSum += val;
                }
                const annualEstimated = monthlySum * 12 + yearlySum + termSum * 3 + oneTimeSum;
                const numLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

                return (
                  <div className="p-3 bg-slate-900 text-white rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-300">
                        {bi('Monthly Payable:', 'মাসিক প্রদেয়:')} ৳{' '}
                        {monthlySum.toLocaleString(numLocale)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {bi('Annual Charges:', 'বার্ষিক এককালীন:')} ৳{' '}
                        {yearlySum.toLocaleString(numLocale)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-400">
                        {bi('Estimated Annual Total:', 'আনুমানিক বাৎসরিক মোট:')}
                      </p>
                      <p className="font-bold text-emerald-400 text-sm font-mono">
                        ৳ {annualEstimated.toLocaleString(numLocale)}
                      </p>
                    </div>
                  </div>
                );
              })()}

              <div className="flex justify-end space-x-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingClassFeeLevel(null)}
                  disabled={isSavingClassFee}
                >
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit" variant="primary" isLoading={isSavingClassFee}>
                  {bi('Save', 'সংরক্ষণ করুন')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Fee Head Modal */}
      {editingFeeHead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">
                {bi('Edit Fee Head', 'ফি খাত সম্পাদনা করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingFeeHead(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
                aria-label={bi('Close', 'বন্ধ করুন')}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveFeeHead} className="space-y-4">
              <Input
                label={bi('Fee Head Name (Bangla)', 'খাতের নাম (বাংলা)')}
                value={editingFeeHead.nameBn || editingFeeHead.name}
                onChange={(e) =>
                  setEditingFeeHead({
                    ...editingFeeHead,
                    name: e.target.value,
                    nameBn: e.target.value,
                  })
                }
                required
              />
              <Input
                label={bi('Fee Head Name (English)', 'খাতের নাম (English)')}
                value={editingFeeHead.nameEn || ''}
                onChange={(e) => setEditingFeeHead({ ...editingFeeHead, nameEn: e.target.value })}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Frequency', 'ফ্রিকোয়েন্সি')}
                </label>
                <select
                  value={editingFeeHead.frequency}
                  onChange={(e) =>
                    setEditingFeeHead({ ...editingFeeHead, frequency: e.target.value })
                  }
                  className="w-full text-sm rounded-lg border border-slate-300 p-2.5 focus:border-brand-primary focus:ring-1 focus:ring-brand-primary bg-white"
                >
                  <option value="MONTHLY">{bi('Monthly', 'মাসিক (Monthly)')}</option>
                  <option value="YEARLY">
                    {bi('Yearly / Annual', 'বার্ষিক (Yearly / Annual)')}
                  </option>
                  <option value="TERM">{bi('Term', 'টার্ম / সাময়িক (Term)')}</option>
                  <option value="ONE_TIME">{bi('One-Time', 'এককালীন (One-Time)')}</option>
                </select>
              </div>
              <div className="flex justify-end space-x-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingFeeHead(null)}
                  disabled={isSavingFeeHead}
                >
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit" variant="primary" isLoading={isSavingFeeHead}>
                  {bi('Save', 'সংরক্ষণ করুন')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add New Fee Head Modal */}
      {showAddFeeHeadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">
                {bi('Create New Fee Head', 'নতুন ফি খাত তৈরি করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddFeeHeadModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg"
                aria-label={bi('Close', 'বন্ধ করুন')}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateFeeHead} className="space-y-4">
              <Input
                label={bi('Fee Head Name (Bangla)', 'খাতের নাম (বাংলা)')}
                value={newFeeHeadForm.nameBn}
                onChange={(e) =>
                  setNewFeeHeadForm({
                    ...newFeeHeadForm,
                    nameBn: e.target.value,
                    name: e.target.value,
                  })
                }
                placeholder={bi(
                  'e.g. মডেল টেস্ট ফি বা পরিবহন ফি',
                  'যেমন: মডেল টেস্ট ফি বা পরিবহন ফি',
                )}
                required
              />
              <Input
                label={bi('Fee Head Name (English)', 'খাতের নাম (English)')}
                value={newFeeHeadForm.nameEn}
                onChange={(e) => setNewFeeHeadForm({ ...newFeeHeadForm, nameEn: e.target.value })}
                placeholder={bi(
                  'e.g. Model Test Fee or Transport Fee',
                  'যেমন: Model Test Fee বা Transport Fee',
                )}
                required
              />
              <Input
                label={bi('Head Code', 'খাত কোড')}
                value={newFeeHeadForm.code}
                onChange={(e) => setNewFeeHeadForm({ ...newFeeHeadForm, code: e.target.value })}
                placeholder={bi('e.g. MODEL_TEST or TRANSPORT', 'যেমন: MODEL_TEST বা TRANSPORT')}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Type', 'ধরন (Type)')}
                  </label>
                  <select
                    value={newFeeHeadForm.type}
                    onChange={(e) => setNewFeeHeadForm({ ...newFeeHeadForm, type: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 p-2 focus:border-brand-primary bg-white"
                  >
                    <option value="CUSTOM">{bi('Custom Fee', 'কাস্টম ফি')}</option>
                    <option value="TUITION">{bi('Monthly Tuition', 'মাসিক বেতন')}</option>
                    <option value="SESSION">{bi('Session Charge', 'সেশন চার্জ')}</option>
                    <option value="EXAM">{bi('Exam Fee', 'পরীক্ষার ফি')}</option>
                    <option value="TRANSPORT">{bi('Transport Fee', 'পরিবহন ফি')}</option>
                    <option value="HOSTEL">{bi('Hostel Fee', 'হোস্টেল ফি')}</option>
                    <option value="LABORATORY">{bi('Lab & ICT', 'ল্যাব ও আইসিটি')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Frequency', 'ফ্রিকোয়েন্সি')}
                  </label>
                  <select
                    value={newFeeHeadForm.frequency}
                    onChange={(e) =>
                      setNewFeeHeadForm({ ...newFeeHeadForm, frequency: e.target.value })
                    }
                    className="w-full text-xs rounded-lg border border-slate-300 p-2 focus:border-brand-primary bg-white"
                  >
                    <option value="MONTHLY">{bi('Monthly', 'মাসিক')}</option>
                    <option value="YEARLY">{bi('Yearly', 'বার্ষিক')}</option>
                    <option value="TERM">{bi('Term', 'টার্ম')}</option>
                    <option value="ONE_TIME">{bi('One-Time', 'এককালীন')}</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddFeeHeadModal(false)}
                  disabled={isCreatingFeeHead}
                >
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit" variant="primary" isLoading={isCreatingFeeHead}>
                  {bi('Add', 'যোগ করুন')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

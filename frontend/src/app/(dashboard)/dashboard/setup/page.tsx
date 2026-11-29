'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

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
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Academic State (instantly restores from cache on navigation)
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>(
    () => setupDataCache?.academicYears || [],
  );
  const [levels, setLevels] = useState<Level[]>(
    () => setupDataCache?.levels || [],
  );
  const [subjects, setSubjects] = useState<Subject[]>(
    () => setupDataCache?.subjects || [],
  );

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

  // Subject filtering and editing state
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<string>('ALL');
  const [editingSubject, setEditingSubject] = useState<{
    id: string;
    nameBn: string;
    nameEn: string;
    code: string;
  } | null>(null);
  const [isSavingSubject, setIsSavingSubject] = useState(false);

  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [newSubjectForm, setNewSubjectForm] = useState({
    nameBn: '',
    nameEn: '',
    code: '',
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
      setSuccessMessage('নতুন শ্রেণি সফলভাবে যুক্ত করা হয়েছে।');
      setShowAddLevelModal(false);
      setNewLevelForm({ nameBn: '', name: '', code: '' });
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('নতুন শ্রেণি যোগ করতে সমস্যা হয়েছে।');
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
          ? 'প্রাথমিক স্তর (১ম হতে ৫ম শ্রেণি) সফলভাবে যুক্ত হয়েছে।'
          : 'মাধ্যমিক স্তর (৬ষ্ঠ হতে ১০ম শ্রেণি) সফলভাবে যুক্ত হয়েছে।',
      );
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('শ্রেণি ব্যাচ যুক্ত করতে সমস্যা হয়েছে।');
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
        name: `${currentYear} শিক্ষাবর্ষ`,
        startDate: `${currentYear}-01-01`,
        endDate: `${currentYear}-12-31`,
        status: 'ACTIVE',
      });
      setSuccessMessage(`${currentYear} শিক্ষাবর্ষ সফলভাবে সক্রিয় করা হয়েছে।`);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('শিক্ষাবর্ষ সক্রিয় করতে সমস্যা হয়েছে।');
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
      });
      setSuccessMessage('বিষয়ের তথ্য সফলভাবে আপডেট করা হয়েছে।');
      setEditingSubject(null);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('বিষয় আপডেট করতে সমস্যা হয়েছে।');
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
      });
      setSuccessMessage('নতুন বিষয় সফলভাবে যুক্ত করা হয়েছে।');
      setShowAddSubjectModal(false);
      setNewSubjectForm({ nameBn: '', nameEn: '', code: '' });
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('নতুন বিষয় যুক্ত করতে সমস্যা হয়েছে।');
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
      setSuccessMessage('বিষয় সফলভাবে মুছে ফেলা হয়েছে।');
      setDeletingSubject(null);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('বিষয়টি মুছে ফেলা সম্ভব হয়নি।');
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
      setSuccessMessage('শ্রেণির তথ্য সফলভাবে আপডেট করা হয়েছে।');
      setEditingLevel(null);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('শ্রেণি আপডেট করতে সমস্যা হয়েছে।');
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
        setErrorMessage('সেকশন তালিকা লোড করতে সমস্যা হয়েছে।');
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
      setErrorMessage('সেকশনের নাম প্রদান করুন');
      return;
    }

    const activeYear = academicYears.find((y) => y.isCurrent) || academicYears[0];
    if (!activeYear) {
      setErrorMessage('কোনো সক্রিয় শিক্ষাবর্ষ পাওয়া যায়নি। অনুগ্রহ করে শিক্ষাবর্ষ সক্রিয় করুন।');
      return;
    }

    // Resolve shiftId (from form, or first available shift, or create a default shift)
    let shiftId = newSectionForm.shiftId || (shifts[0]?.id);
    if (!shiftId) {
      try {
        const newShift = await apiClient.post<any>('/api/academic-structure/shifts', {
          name: 'সকাল (Morning)',
          startTime: '08:00',
          endTime: '13:00',
        });
        if (newShift?.id) {
          shiftId = newShift.id;
          setShifts((prev) => [...prev, newShift]);
        }
      } catch (err: unknown) {
        // Fallback or handle error
      }
    }

    if (!shiftId) {
      setErrorMessage('কোনো শিফট পাওয়া যায়নি। অনুগ্রহ করে শিফট নিশ্চিত করুন।');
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
      setSuccessMessage(`"${sectionName}" শাখা সফলভাবে তৈরি করা হয়েছে।`);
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
        setErrorMessage('শাখা বা সেকশন তৈরি করতে সমস্যা হয়েছে।');
      }
    } finally {
      setIsAddingSection(false);
    }
  };

  const handleDeleteSection = async (sectionId: string, sectionName: string) => {
    if (!confirm(`আপনি কি নিশ্চিতভাবে "${sectionName}" শাখাটি মুছে ফেলতে চান?`)) return;
    setDeletingSectionId(sectionId);
    setErrorMessage(null);
    try {
      await apiClient.delete(`/api/academic-structure/sections/${sectionId}`);
      setSuccessMessage(`"${sectionName}" শাখা মুছে ফেলা হয়েছে।`);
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
        setErrorMessage('শাখাটি মুছে ফেলা সম্ভব হয়নি।');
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
        const item = defaultPlan.items.find(
          (i) => i.levelId === lvl.id && i.feeHeadId === head.id,
        );
        if (item) {
          const poisha = typeof item.amount === 'string' ? Number(item.amount) : Number(item.amount || 0);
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
      setSuccessMessage(`${editingClassFeeLevel.name}-এর বেতন ও ফি সফলভাবে সংরক্ষণ করা হয়েছে।`);
      setEditingClassFeeLevel(null);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('শ্রেণির ফি সংরক্ষণ করতে সমস্যা হয়েছে।');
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
      setSuccessMessage('ফি খাতের তথ্য সফলভাবে আপডেট করা হয়েছে।');
      setEditingFeeHead(null);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('ফি খাতের তথ্য আপডেট করতে সমস্যা হয়েছে।');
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
        name: preset.nameBn,
        nameBn: preset.nameBn,
        nameEn: preset.nameEn,
        code: preset.code,
        type: preset.type,
        frequency: preset.frequency,
        isRefundable: preset.isRefundable ?? false,
      });
      setSuccessMessage(`"${preset.nameBn}" ফি খাত সফলভাবে যুক্ত করা হয়েছে।`);
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('ফি খাত তৈরিতে সমস্যা হয়েছে।');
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
      setSuccessMessage('নতুন ফি খাত সফলভাবে তৈরি করা হয়েছে।');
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
        setErrorMessage('নতুন ফি খাত তৈরিতে সমস্যা হয়েছে।');
      }
    } finally {
      setIsCreatingFeeHead(false);
    }
  };

  const handleDeleteFeeHead = async (id: string, name: string) => {
    if (!confirm(`আপনি কি নিশ্চিতভাবে "${name}" ফি খাতটি মুছে ফেলতে চান?`)) return;
    try {
      await apiClient.delete(`/api/fee-structure/heads/${id}`);
      setSuccessMessage('ফি খাত সফলভাবে মুছে ফেলা হয়েছে।');
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('ফি খাতটি মুছে ফেলা সম্ভব হয়নি।');
      }
    }
  };

  const handleInitializeDefaultFees = async () => {
    setIsInitializingFees(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/fee-structure/initialize-defaults', {});
      setSuccessMessage('প্রমিত ফি ও বেতন কাঠামো সফলভাবে তৈরি করা হয়েছে।');
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('ফি কাঠামো তৈরিতে সমস্যা হয়েছে।');
      }
    } finally {
      setIsInitializingFees(false);
    }
  };

  const handleSaveBranding = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!brandingForm.institutionNameBn.trim() || !brandingForm.institutionNameEn.trim()) {
      setErrorMessage('প্রতিষ্ঠানের নাম (বাংলা এবং ইংরেজি) উভয়ই আবশ্যক।');
      return;
    }

    if (brandingForm.email?.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(brandingForm.email.trim())) {
        setErrorMessage('অনুগ্রহ করে সঠিক ফরম্যাটের ইমেইল ঠিকানা প্রদান করুন।');
        return;
      }
    }

    const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    const primaryColor = (brandingForm.primaryColor || '#1E40AF').trim().toUpperCase();
    const secondaryColor = (brandingForm.accentColor || '#0F766E').trim().toUpperCase();

    if (!hexRegex.test(primaryColor)) {
      setErrorMessage('ব্র্যান্ড প্রাথমিক রঙ সঠিক হেক্স কোড হতে হবে (যেমন: #1E40AF)');
      return;
    }
    if (!hexRegex.test(secondaryColor)) {
      setErrorMessage('অ্যাকসেন্ট রঙ সঠিক হেক্স কোড হতে হবে (যেমন: #0F766E)');
      return;
    }

    setIsSavingBranding(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.put<any>('/api/branding', {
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

      setSuccessMessage('ব্র্যান্ডিং ও প্রতিষ্ঠানের তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।');
      if (res && res.logoUrl) {
        setBrandingForm((prev) => ({ ...prev, logoUrl: res.logoUrl }));
      }
      await loadAcademicData(true);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('ব্র্যান্ডিং তথ্য সংরক্ষণে সমস্যা হয়েছে।');
      }
    } finally {
      setIsSavingBranding(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMessage('শুধুমাত্র PNG, JPEG বা WebP ফরম্যাটের ছবি আপলোড করা যাবে।');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage('ছবির সাইজ সর্বোচ্চ ২ মেগাবাইট (2MB) হতে পারবে।');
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

      const res = await apiClient.post<any>('/api/branding/upload/logo', {
        file: base64Data,
      });

      if (res && res.logoUrl) {
        setBrandingForm((prev) => ({ ...prev, logoUrl: res.logoUrl }));
        setSuccessMessage('প্রতিষ্ঠানের লোগো সফলভাবে আপলোড ও আপডেট করা হয়েছে।');
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
      } else {
        setErrorMessage('লোগো আপলোড করতে সমস্যা হয়েছে।');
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
      const [yearsRes, levelsRes, subjectsRes, feeHeadsRes, feePlansRes, brandingRes, shiftsRes, sectionsRes] = await Promise.all([
        apiClient.get<any[]>('/api/academic-structure/years').catch(() => null),
        apiClient.get<any[]>('/api/academic-structure/levels').catch(() => null),
        apiClient.get<any[]>('/api/academic-structure/subjects').catch(() => null),
        apiClient.get<any[]>('/api/fee-structure/heads').catch(() => null),
        apiClient.get<any[]>('/api/fee-structure/plans').catch(() => null),
        apiClient.get<any>('/api/branding').catch(() => null),
        apiClient.get<any[]>('/api/academic-structure/shifts').catch(() => null),
        apiClient.get<any[]>('/api/academic-structure/sections').catch(() => null),
      ]);

      if (Array.isArray(shiftsRes)) {
        setShifts(shiftsRes.map((s) => ({
          id: s.id,
          name: s.name,
          startTime: s.startTime,
          endTime: s.endTime,
        })));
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
            name: lvl.nameBn || lvl.name,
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
          institutionNameBn: (brandingRes as any).institutionNameBn || '',
          institutionNameEn: (brandingRes as any).institutionNameEn || '',
          primaryColor: (brandingRes as any).primaryColor || '#1E40AF',
          accentColor: (brandingRes as any).secondaryColor || '#0F766E',
          address: (brandingRes as any).address || '',
          phone: (brandingRes as any).phone || '',
          email: (brandingRes as any).email || '',
          website: (brandingRes as any).website || '',
          eiin: (brandingRes as any).eiin || '',
          logoUrl: (brandingRes as any).logoUrl || null,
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
  const [gradingScales, setGradingScales] = useState<GradingScaleEntry[]>([
    { letter: 'A+', gradePoint: 5.0, minPercentage: 80, maxPercentage: 100 },
    { letter: 'A', gradePoint: 4.0, minPercentage: 70, maxPercentage: 79 },
    { letter: 'A-', gradePoint: 3.5, minPercentage: 60, maxPercentage: 69 },
    { letter: 'B', gradePoint: 3.0, minPercentage: 50, maxPercentage: 59 },
    { letter: 'C', gradePoint: 2.0, minPercentage: 40, maxPercentage: 49 },
    { letter: 'D', gradePoint: 1.0, minPercentage: 33, maxPercentage: 39 },
    { letter: 'F', gradePoint: 0.0, minPercentage: 0, maxPercentage: 32 },
  ]);

  // Database Fee Structure State (initialized from cache if available)
  const [dbFeeHeads, setDbFeeHeads] = useState<DbFeeHead[]>(
    () => setupDataCache?.dbFeeHeads || [],
  );
  const [dbFeePlans, setDbFeePlans] = useState<DbFeePlan[]>(
    () => setupDataCache?.dbFeePlans || [],
  );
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
        `"${selectedTemplate}" কারিকুলাম টেমপ্লেট সফলভাবে প্রয়োগ করা হয়েছে। ক্লাস, শিফট এবং বিষয়াবলি প্রস্তুত!`,
      );
      await loadAcademicData(true);
      setActiveTab('academic');
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage('টেমপ্লেট প্রয়োগে সমস্যা হয়েছে।');
      }
    } finally {
      setIsApplyingTemplate(false);
      setShowApplyTemplateDialog(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            অ্যাকাডেমিক সেটআপ ও কারিকুলাম কনফিগারেশন
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            প্রতিষ্ঠান কারিকুলাম, ক্লাস-সেকশন, বিষয়, গ্রেডিং নীতি এবং ফি প্ল্যান পরিচালনা করুন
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
              অনুরোধ আইডি (Request ID): {errorRequestId}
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
          অ্যাকাডেমিক বছর ও শ্রেণি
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
          কারিকুলাম টেমপ্লেট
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
          গ্রেডিং স্কেল ও নীতি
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
          ফি হেড ও প্ল্যান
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
          ব্র্যান্ডিং সেটিংস
        </button>
      </div>

      {/* Tab 1: Academic Years & Levels */}
      {activeTab === 'academic' && (
        <Can
          permission="academic.manage"
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          {/* Combined Campus Info Banner */}
          <div className="p-3.5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl flex items-center justify-between gap-3 text-xs text-blue-900 shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="text-base">🏫</span>
              <span>
                <strong>সমন্বিত প্রতিষ্ঠান (কেজি + স্কুল):</strong> একই অ্যাকাউন্টে প্রাক-প্রাথমিক (প্লে, নার্সারি, কেজি) এবং প্রাথমিক ও মাধ্যমিক (১ম-১০ম শ্রেণি) একসাথে পরিচালনা করতে পারবেন। নতুন ক্লাস যুক্ত করতে নিচের ব্যাচ বাটন ব্যবহার করুন।
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Academic Years Card */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900 text-sm sm:text-base">শিক্ষাবর্ষ তালিকা</h2>
                {academicYears.some((y) => y.isCurrent) ? (
                  <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-medium">
                    চলতি বছর সক্রিয়
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleActivateCurrentYear}
                    isLoading={isActivatingYear}
                  >
                    + ২০২৬ শিক্ষাবর্ষ চালু করুন
                  </Button>
                )}
              </div>
              <div className="divide-y divide-slate-100">
                {academicYears.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 space-y-3">
                    <p>কোনো শিক্ষাবর্ষ সেট করা নেই।</p>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleActivateCurrentYear}
                      isLoading={isActivatingYear}
                    >
                      + ২০২৬ শিক্ষাবর্ষ সক্রিয় করুন
                    </Button>
                  </div>
                ) : (
                  academicYears.map((ay) => (
                    <div key={ay.id} className="py-3 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-slate-800 text-sm">{ay.name}</p>
                        <p className="text-xs text-slate-500 font-mono">
                          {ay.startDate} হতে {ay.endDate}
                        </p>
                      </div>
                      {ay.isCurrent && (
                        <span className="text-[11px] bg-brand-primary/10 text-brand-primary font-semibold px-2 py-0.5 rounded">
                          বর্তমান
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
                    শ্রেণি ও সেকশন বিন্যাস
                  </h2>
                  <p className="text-xs text-slate-500">মোট {levels.length} টি শ্রেণি সক্রিয়</p>
                </div>
                <div className="flex items-center space-x-1.5 flex-wrap gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleAddPresetLevels('PRIMARY')}
                    isLoading={isAddingBatchLevels}
                    className="text-xs"
                    title="১ম হতে ৫ম শ্রেণি একসাথে যুক্ত করুন"
                  >
                    + ১ম-৫ম শ্রেণি
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleAddPresetLevels('HIGH_SCHOOL')}
                    isLoading={isAddingBatchLevels}
                    className="text-xs"
                    title="৬ষ্ঠ হতে ১০ম শ্রেণি একসাথে যুক্ত করুন"
                  >
                    + ৬ষ্ঠ-১০ম শ্রেণি
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setShowAddLevelModal(true)}
                    className="text-xs"
                  >
                    + নতুন শ্রেণি
                  </Button>
                </div>
              </div>
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {levels.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 space-y-2">
                    <p>কোনো শ্রেণি বা ক্লাস তৈরি করা হয়নি।</p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('templates')}
                      className="text-amber-800 font-semibold underline text-xs"
                    >
                      কারিকুলাম টেমপ্লেট প্রয়োগ করুন &rarr;
                    </button>
                  </div>
                ) : (
                  levels.map((lvl) => (
                    <div key={lvl.id} className="py-3 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-slate-800 text-sm">{lvl.name}</p>
                        <p className="text-xs text-slate-500">কোড: {lvl.code}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => handleOpenSectionModal(lvl)}
                          className="text-xs font-semibold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-md transition-colors flex items-center gap-1"
                          title="শাখা বা সেকশন পরিচালনা করুন"
                        >
                          <span>🌿</span>
                          <span>{lvl.sectionsCount} টি শাখা</span>
                          <span className="text-[10px] text-emerald-600 underline ml-0.5">ম্যানেজ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingLevel({
                              id: lvl.id,
                              name: lvl.name,
                              nameBn: lvl.name,
                              code: lvl.code,
                            })
                          }
                          className="px-2 py-1 text-xs text-slate-600 hover:text-amber-800 hover:bg-slate-100 rounded transition-colors"
                          title="শ্রেণি নাম সম্পাদনা করুন"
                        >
                          ✏️ এডিট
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
                    বিষয় ও পাঠ্যবই তালিকা
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    প্রতিটি শ্রেণির জন্য আলাদা বই/বিষয় কনফিগার ও সম্পাদনা করুন
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setShowAddSubjectModal(true)}
                  className="whitespace-nowrap"
                >
                  + নতুন বিষয় যুক্ত করুন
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
                  সব বিষয় ({subjects.length})
                </button>
                {levels.map((lvl) => {
                  const count = subjects.filter((s) => {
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
                      {lvl.name} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">বিষয় কোড</th>
                      <th className="py-2.5 px-4 font-semibold">বিষয়ের নাম (বাংলা)</th>
                      <th className="py-2.5 px-4 font-semibold">বিষয়ের নাম (ইংরেজি)</th>
                      <th className="py-2.5 px-4 font-semibold text-right rtl:text-left">
                        সর্বোচ্চ নম্বর
                      </th>
                      <th className="py-2.5 px-4 font-semibold text-center">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {subjects.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                          কোনো বিষয় এন্ট্রি করা নেই। টেমপ্লেট প্রয়োগ করলে স্বয়ংক্রিয়ভাবে বিষয়গুলো লোড হবে।
                        </td>
                      </tr>
                    ) : (
                      subjects
                        .filter((sub) => {
                          if (selectedLevelFilter === 'ALL') return true;
                          if (selectedLevelFilter === 'PLAY') return sub.code.startsWith('PLAY');
                          if (selectedLevelFilter === 'NURSERY') return sub.code.startsWith('NUR');
                          if (selectedLevelFilter === 'KG') return sub.code.startsWith('KG');
                          return sub.code.startsWith(selectedLevelFilter);
                        })
                        .map((sub) => (
                          <tr key={sub.id} className="hover:bg-slate-50/50">
                            <td className="py-2.5 px-4 font-mono font-medium text-slate-700">
                              <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-xs">
                                {sub.code}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 font-medium text-slate-900">{sub.nameBn}</td>
                            <td className="py-2.5 px-4 text-slate-600">{sub.nameEn}</td>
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
                                    })
                                  }
                                  className="px-2.5 py-1 text-xs rounded bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200 font-semibold transition-all"
                                  title="বই / বিষয়ের নাম পরিবর্তন করুন"
                                >
                                  ✏️ এডিট
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingSubject(sub)}
                                  className="px-2.5 py-1 text-xs rounded bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 font-semibold transition-all"
                                  title="মুছে ফেলুন"
                                >
                                  🗑️
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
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
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                শিক্ষা প্রতিষ্ঠান ধরন অনুযায়ী কারিকুলাম টেমপ্লেট
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                হার্ডকোডেড শর্তাবলীর পরিবর্তে বাংলাদেশ শিক্ষা বোর্ড ও মাদ্রাসা বোর্ডের অনুমোদিত প্রমিত কাঠামো
              </p>
            </div>

            {/* Active Multi-Curriculum / Combined Status Banner */}
            {(() => {
              const activeList = [
                { id: 'KG' as TemplateCode, name: 'কিন্ডারগার্টেন (KG)' },
                { id: 'SCHOOL' as TemplateCode, name: 'সাধারণ স্কুল (School)' },
                { id: 'MADRASA' as TemplateCode, name: 'মাদ্রাসা (Madrasa)' },
                { id: 'COLLEGE' as TemplateCode, name: 'কলেজ (College)' },
                { id: 'POLYTECHNIC' as TemplateCode, name: 'পলিটেকনিক (Polytechnic)' },
              ].filter((t) => {
                if (t.id === 'KG') return levels.some((l) => ['PLAY', 'NURSERY', 'KG'].includes(l.code.toUpperCase())) || user?.institutionType === 'KG';
                if (t.id === 'SCHOOL') return levels.some((l) => l.code.toUpperCase().startsWith('CLS-')) || user?.institutionType === 'SCHOOL';
                if (t.id === 'MADRASA') return levels.some((l) => l.code.toUpperCase().startsWith('EBT-') || l.code.toUpperCase().startsWith('DAK-')) || user?.institutionType === 'MADRASA';
                if (t.id === 'COLLEGE') return levels.some((l) => l.code.toUpperCase().startsWith('HSC-')) || user?.institutionType === 'COLLEGE';
                if (t.id === 'POLYTECHNIC') return levels.some((l) => l.code.toUpperCase().startsWith('DIP-')) || user?.institutionType === 'POLYTECHNIC';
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
                            সমন্বিত ক্যাম্পাস (Combined Campus): {activeList.length}টি প্যাকেজ সক্রিয় রয়েছে
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900 text-[10px] font-bold">
                            একসাথে পরিচালিত
                          </span>
                        </div>
                        <p className="text-xs text-emerald-800 mt-0.5">
                          আপনার প্রতিষ্ঠানে বর্তমানে{' '}
                          <strong>{activeList.map((t) => t.name).join(' ও ')}</strong> উভয়ের শ্রেণি ও বিষয়াবলি একই সাথে চালু রয়েছে।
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
                  name: 'সাধারণ স্কুল (General School)',
                  desc: '১ম হতে ১০ম শ্রেণি, NCTB কারিকুলাম, বাংলা ও ইংরেজি',
                },
                {
                  id: 'MADRASA' as TemplateCode,
                  name: 'মাদ্রাসা (Madrasa / Dakhil)',
                  desc: 'ইবতেদায়ি ও দাখিল স্তর, আরবি ও ইসলামিক স্টাডিজ',
                },
                {
                  id: 'COLLEGE' as TemplateCode,
                  name: 'উচ্চ মাধ্যমিক কলেজ (HSC College)',
                  desc: 'একাদশ ও দ্বাদশ শ্রেণি, বিজ্ঞান/মানবিক/ব্যবসায়',
                },
                {
                  id: 'KG' as TemplateCode,
                  name: 'কিন্ডারগার্টেন (KG School)',
                  desc: 'প্লে, নার্সারি ও কেজি ১-২ প্রাক-প্রাথমিক স্তর',
                },
                {
                  id: 'POLYTECHNIC' as TemplateCode,
                  name: 'কারিগরি / পলিটেকনিক (BTEB)',
                  desc: 'ডিপ্লোমা ইন ইঞ্জিনিয়ারিং, কারিগরি বোর্ড ও সেমিস্টার',
                },
              ].map((tpl) => {
                let isActive = false;
                let activeCount = 0;
                if (tpl.id === 'KG') {
                  const kgL = levels.filter((l) => ['PLAY', 'NURSERY', 'KG'].includes(l.code.toUpperCase()));
                  activeCount = kgL.length;
                  isActive = activeCount > 0 || user?.institutionType === 'KG';
                } else if (tpl.id === 'SCHOOL') {
                  const scL = levels.filter((l) => l.code.toUpperCase().startsWith('CLS-'));
                  activeCount = scL.length;
                  isActive = scL.length > 0 || user?.institutionType === 'SCHOOL';
                } else if (tpl.id === 'MADRASA') {
                  const mdL = levels.filter((l) => l.code.toUpperCase().startsWith('EBT-') || l.code.toUpperCase().startsWith('DAK-'));
                  activeCount = mdL.length;
                  isActive = mdL.length > 0 || user?.institutionType === 'MADRASA';
                } else if (tpl.id === 'COLLEGE') {
                  const clL = levels.filter((l) => l.code.toUpperCase().startsWith('HSC-'));
                  activeCount = clL.length;
                  isActive = clL.length > 0 || user?.institutionType === 'COLLEGE';
                } else if (tpl.id === 'POLYTECHNIC') {
                  const ptL = levels.filter((l) => l.code.toUpperCase().startsWith('DIP-'));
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
                        <span className="font-bold text-sm text-slate-900 leading-snug">{tpl.name}</span>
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
                          সক্রিয় প্যাকেজ {activeCount > 0 ? `(${activeCount} শ্রেণি)` : ''}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400">নিষ্ক্রিয়</span>
                      )}
                      {user?.institutionType === tpl.id && (
                        <span className="text-[9px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                          প্রাথমিক ধরন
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
                  <span className="font-bold">কেজি ও স্কুল একসাথে পরিচালনা:</span> আপনার প্রতিষ্ঠানে যদি প্রাক-প্রাথমিক (প্লে, নার্সারি, কেজি) এবং স্কুল (১ম-১০ম শ্রেণি) উভয়ই থাকে, তবে টেমপ্লেট প্রয়োগ করলেও আগের তৈরি করা কোনো শ্রেণি বা ডেটা মুছে যাবে না। নতুন নির্বাচিত কাঠামোর শ্রেণি ও বিষয়াবলি স্বয়ংক্রিয়ভাবে যুক্ত হবে।
                </div>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => setShowApplyTemplateDialog(true)}
                  className="whitespace-nowrap shrink-0"
                >
                  টেমপ্লেট প্রিভিউ ও প্রয়োগ করুন
                </Button>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 3: Grading Policy */}
      {activeTab === 'grading' && (
        <Can
          permission="grading.manage"
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  জাতীয় শিক্ষা বোর্ড গ্রেডিং স্কেল (GPA 5.0)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  ফলাফল গণনার জন্য লেটার গ্রেড এবং গ্রেড পয়েন্ট সীমা
                </p>
              </div>
              <span className="text-xs bg-brand-primary/10 text-brand-primary font-bold px-3 py-1 rounded-full">
                নীতি সংস্করণ v1.0
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">লেটার গ্রেড</th>
                    <th className="py-2.5 px-4 font-semibold">গ্রেড পয়েন্ট (GP)</th>
                    <th className="py-2.5 px-4 font-semibold">নম্বর শতকরা সীমা (%)</th>
                    <th className="py-2.5 px-4 font-semibold">মন্তব্য</th>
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
                        {scale.letter === 'F' ? 'অকৃতকার্য (Fail)' : 'উত্তীর্ণ (Passed)'}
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
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            {/* Header with Sub-tabs and Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">ফি কাঠামো ও শ্রেণিভিত্তিক বেতন তালিকা</h2>
                <p className="text-xs text-slate-500 mt-1">
                  প্রতিটি ক্লাসের মাসিক বেতন, সেশন চার্জ এবং পরীক্ষার ফি আলাদাভাবে নির্ধারণ ও এডিট করুন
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
                    🎓 শ্রেণিভিত্তিক বেতন ও ফি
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
                    🏷️ ফি খাতের তালিকা ({dbFeeHeads.length})
                  </button>
                </div>

                {feeSubTab === 'heads' ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setShowAddFeeHeadModal(true)}
                  >
                    + নতুন ফি খাত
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
                      + প্রমিত ফি চালু করুন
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
                    সক্রিয় প্ল্যান: <strong>{dbFeePlans[0]?.name}</strong> ({dbFeePlans[0]?.code}) • সংস্করণ: v1.0
                  </span>
                </div>
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-semibold text-[10px]">
                  ডাটাবেজে সংরক্ষিত
                </span>
              </div>
            )}

            {/* Sub-tab 1: Class-wise Fee Structure */}
            {feeSubTab === 'class_wise' && (
              <div className="space-y-4">
                {levels.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs">
                    কোনো শ্রেণি পাওয়া যায়নি। অনুগ্রহ করে প্রথমে অ্যাকাডেমিক ট্যাবে শ্রেণি তৈরি করুন।
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm text-left rtl:text-right border border-slate-200 rounded-xl overflow-hidden">
                      <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4 font-bold">শ্রেণি / ক্লাস</th>
                          <th className="py-3 px-4 font-bold text-center">মাসিক বেতন (Tuition)</th>
                          <th className="py-3 px-4 font-bold text-center">ভর্তি ফি (Admission)</th>
                          <th className="py-3 px-4 font-bold text-center">সেশন ও উন্নয়ন ফি</th>
                          <th className="py-3 px-4 font-bold text-center">পরীক্ষার ফি</th>
                          <th className="py-3 px-4 font-bold text-center">অন্যান্য বার্ষিক চার্জ</th>
                          <th className="py-3 px-4 font-bold text-right">অ্যাকশন</th>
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
                            const poisha = typeof item.amount === 'string' ? Number(item.amount) : Number(item.amount || 0);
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
                                if (head && !['TUITION', 'ADMISSION', 'SESSION', 'EXAM'].includes(head.code)) {
                                  const poisha = typeof item.amount === 'string' ? Number(item.amount) : Number(item.amount || 0);
                                  otherAnnualSum += poisha / 100;
                                }
                              }
                            }
                          }

                          return (
                            <tr key={lvl.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3.5 px-4 font-bold text-slate-900">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-brand-primary"></span>
                                  <span>{lvl.name}</span>
                                </div>
                                <span className="text-[10px] text-slate-400 font-mono ml-4">{lvl.code}</span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md text-sm border border-emerald-200">
                                  ৳ {tuition.toLocaleString('bn-BD')}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="font-mono font-semibold text-blue-800 bg-blue-50 px-2 py-1 rounded-md text-xs border border-blue-100">
                                  ৳ {admission.toLocaleString('bn-BD')}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md text-xs">
                                  ৳ {session.toLocaleString('bn-BD')}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="font-mono font-semibold text-slate-700 bg-slate-50 px-2 py-1 rounded-md text-xs">
                                  ৳ {exam.toLocaleString('bn-BD')}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="font-mono text-slate-700 bg-slate-100/70 px-2 py-1 rounded-md text-xs">
                                  ৳ {otherAnnualSum.toLocaleString('bn-BD')}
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
                                  ✏️ সকল ফি নির্ধারণ ও এডিট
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
                      { key: 'ALL', label: `সকল খাত (${dbFeeHeads.length})` },
                      { key: 'MONTHLY', label: `মাসিক (${dbFeeHeads.filter((h) => h.frequency === 'MONTHLY').length})` },
                      { key: 'YEARLY', label: `বার্ষিক (${dbFeeHeads.filter((h) => h.frequency === 'YEARLY').length})` },
                      { key: 'TERM', label: `টার্ম / সাময়িক (${dbFeeHeads.filter((h) => h.frequency === 'TERM').length})` },
                      { key: 'ONE_TIME', label: `এককালীন (${dbFeeHeads.filter((h) => h.frequency === 'ONE_TIME').length})` },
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
                    রসিদে ব্যবহারের জন্য মোট {dbFeeHeads.length} টি ফি খাত প্রস্তুত
                  </span>
                </div>

                {/* Quick Add Presets Section */}
                <div className="p-4 bg-gradient-to-r from-amber-50/70 to-orange-50/70 border border-amber-200 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-amber-950 flex items-center gap-1.5">
                      <span>⚡</span>
                      <span>রসিদে বহুল ব্যবহৃত অন্যান্য ফি খাতসমূহ (এক ক্লিকে যুক্ত করুন):</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {[
                      { nameBn: 'বনভোজন ও শিক্ষা সফর ফি', nameEn: 'Picnic & Study Tour Fee', code: 'PICNIC_TOUR', type: 'CUSTOM', frequency: 'YEARLY' },
                      { nameBn: 'মিলাদ ও ধর্মীয় অনুষ্ঠান ফি', nameEn: 'Religious & Milad Fee', code: 'RELIGIOUS_EVENT', type: 'CUSTOM', frequency: 'YEARLY' },
                      { nameBn: 'নিরাপত্তা জামানত ফি (ফেরতযোগ্য)', nameEn: 'Security Deposit', code: 'SECURITY_DEPOSIT', type: 'CUSTOM', frequency: 'ONE_TIME', isRefundable: true },
                      { nameBn: 'পোশাক ও ইউনিফর্ম ফি', nameEn: 'School Uniform Fee', code: 'UNIFORM_FEE', type: 'CUSTOM', frequency: 'ONE_TIME' },
                      { nameBn: 'ডিজিটাল হাজিরা ও SMS চার্জ', nameEn: 'Digital Attendance & SMS Fee', code: 'SMS_ATTENDANCE', type: 'CUSTOM', frequency: 'MONTHLY' },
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
                          + {preset.nameBn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fee Heads List */}
                {dbFeeHeads.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs space-y-3">
                    <p>কোনো ফি খাত তৈরি করা নেই।</p>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleInitializeDefaultFees}
                      isLoading={isInitializingFees}
                    >
                      + প্রমিত ফি খাতসমূহ প্রস্তুত করুন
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
                                {head.nameBn || head.name}
                              </span>
                              {head.nameEn && (
                                <span className="text-xs text-slate-400 font-sans">
                                  ({head.nameEn})
                                </span>
                              )}
                              <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200">
                                {head.code}
                              </span>
                              {head.isRefundable && (
                                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                  ফেরতযোগ্য (Refundable)
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                              <span>
                                ফ্রিকোয়েন্সি:{' '}
                                <strong className="text-slate-700">
                                  {head.frequency === 'MONTHLY'
                                    ? 'মাসিক'
                                    : head.frequency === 'YEARLY'
                                      ? 'বার্ষিক'
                                      : head.frequency === 'TERM'
                                        ? 'টার্ম / সাময়িক'
                                        : 'এককালীন'}
                                </strong>
                              </span>
                              <span>•</span>
                              <span>ধরন: {head.type}</span>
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
                              ✏️ এডিট
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteFeeHead(head.id, head.nameBn || head.name)}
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
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 max-w-4xl space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">প্রতিষ্ঠান ব্র্যান্ডিং ও পরিচিতি কনফিগারেশন</h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                প্রতিষ্ঠানের প্রাতিষ্ঠানিক নাম, EIIN, যোগাযোগের তথ্য, ব্র্যান্ড কালার ও অফিশিয়াল লোগো পরিচালনা করুন।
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
                  প্রাতিষ্ঠানিক নাম ও পরিচিতি
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="প্রতিষ্ঠানের নাম (বাংলা)"
                    value={brandingForm.institutionNameBn}
                    onChange={(e) =>
                      setBrandingForm({ ...brandingForm, institutionNameBn: e.target.value })
                    }
                    placeholder="যেমন: স্মার্ট মডেল উচ্চ বিদ্যালয়"
                    required
                  />
                  <Input
                    label="প্রতিষ্ঠানের নাম (English)"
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
                    label="EIIN নম্বর"
                    value={brandingForm.eiin}
                    onChange={(e) =>
                      setBrandingForm({ ...brandingForm, eiin: e.target.value })
                    }
                    placeholder="যেমন: ১৩০২৪৫"
                  />
                  <Input
                    label="হেল্পলাইন / ফোন নম্বর"
                    value={brandingForm.phone}
                    onChange={(e) =>
                      setBrandingForm({ ...brandingForm, phone: e.target.value })
                    }
                    placeholder="যেমন: ০১৭০০-০০০০০০"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="অফিশিয়াল ইমেইল ঠিকানা"
                    type="email"
                    value={brandingForm.email}
                    onChange={(e) =>
                      setBrandingForm({ ...brandingForm, email: e.target.value })
                    }
                    placeholder="info@school.edu.bd"
                  />
                  <Input
                    label="ওয়েবসাইট লিংক"
                    value={brandingForm.website}
                    onChange={(e) =>
                      setBrandingForm({ ...brandingForm, website: e.target.value })
                    }
                    placeholder="https://school.edu.bd"
                  />
                </div>

                <Input
                  label="প্রতিষ্ঠানের পূর্ণাঙ্গ ঠিকানা"
                  value={brandingForm.address}
                  onChange={(e) =>
                    setBrandingForm({ ...brandingForm, address: e.target.value })
                  }
                  placeholder="যেমন: বাড়ি #১২, রোড #৫, ধানমন্ডি, ঢাকা-১২০৫"
                />
              </div>

              {/* Logo Management */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-brand-primary" />
                  প্রাতিষ্ঠানিক লোগো (Logo)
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
                      {brandingForm.logoUrl ? 'বর্তমান লোগো সংরক্ষিত আছে' : 'কোনো লোগো আপলোড করা নেই'}
                    </p>
                    <p className="text-xs text-slate-500">
                      সমর্থিত ফরম্যাট: PNG, JPEG বা WebP (সর্বোচ্চ ২ মেগাবাইট)। এটি শিক্ষার্থী আইডি কার্ড, ফি রসিদ ও প্রত্যয়নপত্রে স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে।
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
                        📁 {brandingForm.logoUrl ? 'নতুন লোগো পরিবর্তন করুন' : 'লোগো আপলোড করুন'}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Brand Theme & Colors */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-brand-primary" />
                  ব্র্যান্ড কালার স্কিম (Theme Colors)
                </h3>

                {/* Quick Presets */}
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-2">
                    জনপ্রিয় কালার প্যালেট থেকে পছন্দ করুন:
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { name: 'রয়্যাল নেভি', primary: '#1E40AF', accent: '#0F766E' },
                      { name: 'গাঢ় পান্না সবুজ', primary: '#047857', accent: '#0284C7' },
                      { name: 'মারুন ও রেড', primary: '#831843', accent: '#059669' },
                      { name: 'রাজকীয় নীল', primary: '#4338CA', accent: '#D97706' },
                      { name: 'ক্লাসিক চারকোল', primary: '#0F172A', accent: '#2563EB' },
                    ].map((preset) => (
                      <button
                        key={preset.name}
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
                      ব্র্যান্ড প্রাথমিক রঙ (Primary Color)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={brandingForm.primaryColor || '#1E40AF'}
                        onChange={(e) =>
                          setBrandingForm({ ...brandingForm, primaryColor: e.target.value.toUpperCase() })
                        }
                        className="w-10 h-10 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white"
                        title="রঙ বাছাই করুন"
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
                      অ্যাকসেন্ট রঙ (Secondary Color)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={brandingForm.accentColor || '#0F766E'}
                        onChange={(e) =>
                          setBrandingForm({ ...brandingForm, accentColor: e.target.value.toUpperCase() })
                        }
                        className="w-10 h-10 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white"
                        title="রঙ বাছাই করুন"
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
                  রসিদ ও প্রত্যয়নপত্র লাইভ প্রিভিউ (Live Preview)
                </h3>

                {/* Printable Receipt Header Preview */}
                <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-dashed border-slate-200">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      অফিশিয়াল ফি রসিদ ও প্রত্যয়নপত্র হেডার নমুনা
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
                        {brandingForm.institutionNameBn || 'প্রতিষ্ঠানের নাম (বাংলা)'}
                      </h4>
                      <p className="text-xs font-medium text-slate-600 truncate">
                        {brandingForm.institutionNameEn || 'Institution Name (English)'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {[
                          brandingForm.address || 'প্রতিষ্ঠানের ঠিকানা',
                          brandingForm.phone ? `ফোন: ${brandingForm.phone}` : null,
                          brandingForm.email ? `ইমেইল: ${brandingForm.email}` : null,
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
                        {brandingForm.institutionNameBn || 'স্মার্ট ক্যাম্পাস পোর্টাল'}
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
                    সক্রিয় ক্যাম্পাস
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
                  💾 ব্র্যান্ডিং পরিবর্তন সংরক্ষণ করুন
                </Button>
                <p className="text-xs text-slate-500">
                  সংরক্ষণ করার পর রসিদ, রিপোর্ট এবং সাইডবারে নতুন ব্র্যান্ডিং সক্রিয় হবে।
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
            ? 'প্রতিষ্ঠান রূপান্তর ও কারিকুলাম প্রয়োগ'
            : 'কারিকুলাম টেমপ্লেট প্রয়োগের নিশ্চিতকরণ'
        }
        message={
          user?.institutionType && user.institutionType !== selectedTemplate
            ? `আপনার প্রতিষ্ঠান বর্তমানে "${user.institutionType}" হিসেবে নিবন্ধিত। আপনি কি ধরন আপডেট করে "${selectedTemplate}" কারিকুলাম প্রয়োগ করতে চান? পূর্ববর্তী ক্লাস ও ডেটা অপরিবর্তিত থাকবে এবং নতুন নির্বাচিত স্তরের শ্রেণি ও বিষয়াবলি যুক্ত হবে।`
            : `আপনি কি নিশ্চিতভাবে "${selectedTemplate}" টেমপ্লেট প্রয়োগ করতে চান? এটি সংশ্লিষ্ট স্তরের ডিফল্ট ক্লাস এবং বিষয়াবলি সেট করবে।`
        }
        confirmLabel="হ্যাঁ, প্রয়োগ করুন"
        cancelLabel="বাতিল"
        isDestructive={false}
        isLoading={isApplyingTemplate}
      />

      {/* Edit Subject Modal */}
      {editingSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">বই / বিষয় সম্পাদনা করুন</h3>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveSubject} className="space-y-4">
              <Input
                label="বিষয়ের নাম (বাংলা)"
                value={editingSubject.nameBn}
                onChange={(e) => setEditingSubject({ ...editingSubject, nameBn: e.target.value })}
                required
              />
              <Input
                label="বিষয়ের নাম (English)"
                value={editingSubject.nameEn}
                onChange={(e) => setEditingSubject({ ...editingSubject, nameEn: e.target.value })}
                required
              />
              <Input
                label="বিষয় কোড"
                value={editingSubject.code}
                onChange={(e) => setEditingSubject({ ...editingSubject, code: e.target.value })}
                required
              />
              <div className="flex justify-end space-x-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingSubject(null)}
                  disabled={isSavingSubject}
                >
                  বাতিল
                </Button>
                <Button type="submit" variant="primary" isLoading={isSavingSubject}>
                  সংরক্ষণ করুন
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
              <h3 className="font-bold text-slate-900 text-base">নতুন বিষয় বা বই যুক্ত করুন</h3>
              <button
                type="button"
                onClick={() => setShowAddSubjectModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateSubject} className="space-y-4">
              <Input
                label="বিষয়ের নাম (বাংলা)"
                value={newSubjectForm.nameBn}
                onChange={(e) => setNewSubjectForm({ ...newSubjectForm, nameBn: e.target.value })}
                placeholder="যেমন: ছড়া ও ড্রয়িং"
                required
              />
              <Input
                label="বিষয়ের নাম (English)"
                value={newSubjectForm.nameEn}
                onChange={(e) => setNewSubjectForm({ ...newSubjectForm, nameEn: e.target.value })}
                placeholder="যেমন: Rhymes & Drawing"
                required
              />
              <Input
                label="বিষয় কোড"
                value={newSubjectForm.code}
                onChange={(e) => setNewSubjectForm({ ...newSubjectForm, code: e.target.value })}
                placeholder="যেমন: PLAY-RHY"
                required
              />
              <div className="flex justify-end space-x-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddSubjectModal(false)}
                  disabled={isAddingSubject}
                >
                  বাতিল
                </Button>
                <Button type="submit" variant="primary" isLoading={isAddingSubject}>
                  যোগ করুন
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
              <h3 className="font-bold text-slate-900 text-base">শ্রেণির নাম সম্পাদনা করুন</h3>
              <button
                type="button"
                onClick={() => setEditingLevel(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveLevel} className="space-y-4">
              <Input
                label="শ্রেণির নাম (বাংলা)"
                value={editingLevel.nameBn}
                onChange={(e) => setEditingLevel({ ...editingLevel, nameBn: e.target.value })}
                required
              />
              <Input
                label="শ্রেণির নাম (English)"
                value={editingLevel.name}
                onChange={(e) => setEditingLevel({ ...editingLevel, name: e.target.value })}
                required
              />
              <Input
                label="শ্রেণি কোড"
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
                  বাতিল
                </Button>
                <Button type="submit" variant="primary" isLoading={isSavingLevel}>
                  সংরক্ষণ করুন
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
              <h3 className="font-bold text-slate-900 text-base">নতুন শ্রেণি / ক্লাস যুক্ত করুন</h3>
              <button
                type="button"
                onClick={() => setShowAddLevelModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateLevel} className="space-y-4">
              <Input
                label="শ্রেণির নাম (বাংলা)"
                value={newLevelForm.nameBn}
                onChange={(e) => setNewLevelForm({ ...newLevelForm, nameBn: e.target.value })}
                placeholder="যেমন: ১ম শ্রেণি বা ৬ষ্ঠ শ্রেণি"
                required
              />
              <Input
                label="শ্রেণির নাম (English)"
                value={newLevelForm.name}
                onChange={(e) => setNewLevelForm({ ...newLevelForm, name: e.target.value })}
                placeholder="যেমন: Class 1 বা Class 6"
                required
              />
              <Input
                label="শ্রেণি কোড"
                value={newLevelForm.code}
                onChange={(e) => setNewLevelForm({ ...newLevelForm, code: e.target.value })}
                placeholder="যেমন: CLS-01 বা CLS-06"
                required
              />
              <div className="flex justify-end space-x-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddLevelModal(false)}
                  disabled={isAddingLevel}
                >
                  বাতিল
                </Button>
                <Button type="submit" variant="primary" isLoading={isAddingLevel}>
                  যোগ করুন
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
        title="বিষয় মুছে ফেলার নিশ্চিতকরণ"
        message={`আপনি কি নিশ্চিতভাবে "${deletingSubject?.nameBn || deletingSubject?.nameEn}" বিষয়টি মুছে ফেলতে চান?`}
        confirmLabel="হ্যাঁ, মুছে ফেলুন"
        cancelLabel="বাতিল"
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
                  <span>🌿 শাখা বা সেকশন পরিচালনা — {managingSectionLevel.name}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  কোড: {managingSectionLevel.code} • একটি ক্লাসের একাধিক শাখা (যেমন: ক, খ, গ অথবা A, B অথবা পদ্মা, মেঘনা) তৈরি ও পরিচালনা করুন
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingSectionLevel(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>

            {/* Current Sections List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">বর্তমান শাখাসমূহ:</span>
                <span className="text-xs text-slate-400">মোট {currentLevelSections.length} টি শাখা</span>
              </div>
              {isLoadingSections ? (
                <div className="p-6 text-center text-xs text-slate-500">শাখা তালিকা লোড হচ্ছে...</div>
              ) : currentLevelSections.length === 0 ? (
                <div className="p-4 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-800 text-center">
                  এই শ্রেণিতে এখনও কোনো শাখা নেই। নিচের দ্রুত বাটন বা ফর্ম ব্যবহার করে শাখা যুক্ত করুন।
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {currentLevelSections.map((sec) => (
                    <div key={sec.id} className="p-3 bg-white flex items-center justify-between hover:bg-slate-50">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-slate-900">শাখা: {sec.name}</span>
                          {sec.shift && (
                            <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                              {sec.shift.name}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">ধারণক্ষমতা: {sec.capacity} জন শিক্ষার্থী</p>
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
                          {deletingSectionId === sec.id ? 'মুছছে...' : '🗑️ মুছুন'}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Add Presets */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <span className="text-xs font-semibold text-slate-700">দ্রুত সাধারণ শাখা যুক্ত করুন:</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {['ক', 'খ', 'গ', 'ঘ'].map((banglaLetter) => {
                  const alreadyExists = currentLevelSections.some((s) => s.name === banglaLetter);
                  return (
                    <button
                      key={banglaLetter}
                      type="button"
                      disabled={alreadyExists || isAddingSection}
                      onClick={() => handleCreateSection(undefined, banglaLetter)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                        alreadyExists
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'
                      }`}
                    >
                      + শাখা &quot;{banglaLetter}&quot; {alreadyExists ? '(যুক্ত আছে)' : ''}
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
                      + Section &quot;{engLetter}&quot; {alreadyExists ? '(যুক্ত)' : ''}
                    </button>
                  );
                })}
                {['পদ্মা', 'মেঘনা', 'যমুনা'].map((riverName) => {
                  const alreadyExists = currentLevelSections.some((s) => s.name === riverName);
                  return (
                    <button
                      key={riverName}
                      type="button"
                      disabled={alreadyExists || isAddingSection}
                      onClick={() => handleCreateSection(undefined, riverName)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                        alreadyExists
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : 'bg-white text-purple-700 border-purple-300 hover:bg-purple-50'
                      }`}
                    >
                      + &quot;{riverName}&quot; {alreadyExists ? '(যুক্ত)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Add Form */}
            <form onSubmit={handleCreateSection} className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
              <span className="text-xs font-bold text-slate-800">পছন্দমতো নতুন শাখা তৈরি করুন:</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <Input
                    label="শাখার নাম *"
                    value={newSectionForm.name}
                    onChange={(e) => setNewSectionForm({ ...newSectionForm, name: e.target.value })}
                    placeholder="যেমন: শাপলা বা গোলাপ"
                    required
                  />
                </div>
                <div className="sm:col-span-1">
                  <Input
                    label="ধারণক্ষমতা (জন) *"
                    type="number"
                    value={String(newSectionForm.capacity)}
                    onChange={(e) =>
                      setNewSectionForm({ ...newSectionForm, capacity: Number(e.target.value) || 40 })
                    }
                    min="1"
                    max="500"
                    required
                  />
                </div>
                <div className="sm:col-span-1">
                  <Select
                    label="শিফট *"
                    value={newSectionForm.shiftId || (shifts[0]?.id || '')}
                    onChange={(e) => setNewSectionForm({ ...newSectionForm, shiftId: e.target.value })}
                    options={
                      shifts.length > 0
                        ? shifts.map((s) => ({ value: s.id, label: s.name }))
                        : [{ value: '', label: 'সকাল (Morning)' }]
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <Button type="submit" variant="primary" size="sm" isLoading={isAddingSection}>
                  + নতুন শাখা সংরক্ষণ করুন
                </Button>
              </div>
            </form>

            <div className="flex justify-end pt-2 border-t">
              <Button type="button" variant="outline" onClick={() => setManagingSectionLevel(null)}>
                বন্ধ করুন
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
                  <span>বেতন ও রসিদ ফি নির্ধারণ - {editingClassFeeLevel.name}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  কোড: {editingClassFeeLevel.code} • পরিমাণগুলো টাকায় (৳) লিখুন
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingClassFeeLevel(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveClassFees} className="space-y-5">
              {/* Grouped Fee Inputs */}
              {[
                { title: '📅 মাসিক ফিসমূহ (Monthly Charges)', freq: 'MONTHLY', bg: 'bg-emerald-50/50', border: 'border-emerald-200' },
                { title: '🏅 বাৎসরিক ও সেশন চার্জ (Annual Charges)', freq: 'YEARLY', bg: 'bg-amber-50/50', border: 'border-amber-200' },
                { title: '📝 টার্ম ও পরীক্ষার ফি (Term Charges)', freq: 'TERM', bg: 'bg-indigo-50/50', border: 'border-indigo-200' },
                { title: '🎓 ভর্তি ও এককালীন ফি (One-Time Charges)', freq: 'ONE_TIME', bg: 'bg-blue-50/50', border: 'border-blue-200' },
              ].map((grp) => {
                const groupHeads = dbFeeHeads.filter((h) => h.frequency === grp.freq);
                if (groupHeads.length === 0) return null;
                return (
                  <div key={grp.freq} className={`p-3.5 rounded-xl border ${grp.border} ${grp.bg} space-y-2.5`}>
                    <h4 className="font-bold text-xs text-slate-800">{grp.title}</h4>
                    <div className="space-y-2">
                      {groupHeads.map((head) => (
                        <div
                          key={head.id}
                          className="flex items-center justify-between gap-3 p-2 bg-white rounded-lg border border-slate-200 shadow-2xs"
                        >
                          <div className="flex-1">
                            <p className="font-bold text-slate-900 text-xs">{head.nameBn || head.name}</p>
                            {head.nameEn && (
                              <p className="text-[10px] text-slate-400 font-sans">{head.nameEn}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 w-32 shrink-0">
                            <span className="font-bold text-slate-500 text-xs">৳</span>
                            <Input
                              type="number"
                              min="0"
                              value={classFeeAmounts[head.id] || '0'}
                              onChange={(e) =>
                                setClassFeeAmounts({ ...classFeeAmounts, [head.id]: e.target.value })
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

                return (
                  <div className="p-3 bg-slate-900 text-white rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-300">মাসিক প্রদেয়: ৳ {monthlySum.toLocaleString('bn-BD')}</p>
                      <p className="text-[11px] text-slate-400">বার্ষিক এককালীন: ৳ {yearlySum.toLocaleString('bn-BD')}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-400">আনুমানিক বাৎসরিক মোট:</p>
                      <p className="font-bold text-emerald-400 text-sm font-mono">
                        ৳ {annualEstimated.toLocaleString('bn-BD')}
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
                  বাতিল
                </Button>
                <Button type="submit" variant="primary" isLoading={isSavingClassFee}>
                  সংরক্ষণ করুন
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
              <h3 className="font-bold text-slate-900 text-base">ফি খাত সম্পাদনা করুন</h3>
              <button
                type="button"
                onClick={() => setEditingFeeHead(null)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveFeeHead} className="space-y-4">
              <Input
                label="খাতের নাম (বাংলা)"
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
                label="খাতের নাম (English)"
                value={editingFeeHead.nameEn || ''}
                onChange={(e) => setEditingFeeHead({ ...editingFeeHead, nameEn: e.target.value })}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ফ্রিকোয়েন্সি</label>
                <select
                  value={editingFeeHead.frequency}
                  onChange={(e) =>
                    setEditingFeeHead({ ...editingFeeHead, frequency: e.target.value })
                  }
                  className="w-full text-sm rounded-lg border border-slate-300 p-2.5 focus:border-brand-primary focus:ring-1 focus:ring-brand-primary bg-white"
                >
                  <option value="MONTHLY">মাসিক (Monthly)</option>
                  <option value="YEARLY">বার্ষিক (Yearly / Annual)</option>
                  <option value="TERM">টার্ম / সাময়িক (Term)</option>
                  <option value="ONE_TIME">এককালীন (One-Time)</option>
                </select>
              </div>
              <div className="flex justify-end space-x-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingFeeHead(null)}
                  disabled={isSavingFeeHead}
                >
                  বাতিল
                </Button>
                <Button type="submit" variant="primary" isLoading={isSavingFeeHead}>
                  সংরক্ষণ করুন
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
              <h3 className="font-bold text-slate-900 text-base">নতুন ফি খাত তৈরি করুন</h3>
              <button
                type="button"
                onClick={() => setShowAddFeeHeadModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateFeeHead} className="space-y-4">
              <Input
                label="খাতের নাম (বাংলা)"
                value={newFeeHeadForm.nameBn}
                onChange={(e) =>
                  setNewFeeHeadForm({ ...newFeeHeadForm, nameBn: e.target.value, name: e.target.value })
                }
                placeholder="যেমন: মডেল টেস্ট ফি বা পরিবহন ফি"
                required
              />
              <Input
                label="খাতের নাম (English)"
                value={newFeeHeadForm.nameEn}
                onChange={(e) => setNewFeeHeadForm({ ...newFeeHeadForm, nameEn: e.target.value })}
                placeholder="যেমন: Model Test Fee বা Transport Fee"
                required
              />
              <Input
                label="খাত কোড"
                value={newFeeHeadForm.code}
                onChange={(e) => setNewFeeHeadForm({ ...newFeeHeadForm, code: e.target.value })}
                placeholder="যেমন: MODEL_TEST বা TRANSPORT"
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ধরন (Type)</label>
                  <select
                    value={newFeeHeadForm.type}
                    onChange={(e) => setNewFeeHeadForm({ ...newFeeHeadForm, type: e.target.value })}
                    className="w-full text-xs rounded-lg border border-slate-300 p-2 focus:border-brand-primary bg-white"
                  >
                    <option value="CUSTOM">কাস্টম ফি</option>
                    <option value="TUITION">মাসিক বেতন</option>
                    <option value="SESSION">সেশন চার্জ</option>
                    <option value="EXAM">পরীক্ষার ফি</option>
                    <option value="TRANSPORT">পরিবহন ফি</option>
                    <option value="HOSTEL">হোস্টেল ফি</option>
                    <option value="LABORATORY">ল্যাব ও আইসিটি</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ফ্রিকোয়েন্সি</label>
                  <select
                    value={newFeeHeadForm.frequency}
                    onChange={(e) =>
                      setNewFeeHeadForm({ ...newFeeHeadForm, frequency: e.target.value })
                    }
                    className="w-full text-xs rounded-lg border border-slate-300 p-2 focus:border-brand-primary bg-white"
                  >
                    <option value="MONTHLY">মাসিক</option>
                    <option value="YEARLY">বার্ষিক</option>
                    <option value="TERM">টার্ম</option>
                    <option value="ONE_TIME">এককালীন</option>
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
                  বাতিল
                </Button>
                <Button type="submit" variant="primary" isLoading={isCreatingFeeHead}>
                  যোগ করুন
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

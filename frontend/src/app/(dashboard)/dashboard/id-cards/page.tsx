'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  LockIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { IdCardsGeneratorTab } from './_components/IdCardsGeneratorTab';
import { IdCardsRegistryTab } from './_components/IdCardsRegistryTab';
import { IdCardsSummaryCards } from './_components/IdCardsSummaryCards';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  extractArray,
  normalizeCardsResponse,
  type AcademicOption,
  type CardCodeType,
  type CardLayoutOrientation,
  type CardsPaginationMeta,
  type IdCardsTab,
  type IssuedIdCardRecord,
  type LiveStudentCard,
} from './_components/types';

export default function IdCardsPage() {
  const { bi } = useDashboardI18n();
  const { hasPermission } = useAuth();
  const canGenerate = hasPermission('idcard.generate');

  const [activeTab, setActiveTab] = useState<IdCardsTab>('generator');

  const [years, setYears] = useState<AcademicOption[]>([]);
  const [levels, setLevels] = useState<AcademicOption[]>([]);
  const [sections, setSections] = useState<AcademicOption[]>([]);
  const [students, setStudents] = useState<LiveStudentCard[]>([]);
  const [issuedCards, setIssuedCards] = useState<IssuedIdCardRecord[]>([]);
  const [cardsMeta, setCardsMeta] = useState<CardsPaginationMeta>({
    page: 1,
    limit: 20,
    totalItems: 0,
    totalPages: 1,
  });

  const [selectedYearId, setSelectedYearId] = useState('');
  const [selectedLevelId, setSelectedLevelId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [cardLayout, setCardLayout] = useState<CardLayoutOrientation>('PORTRAIT');
  const [codeType, setCodeType] = useState<CardCodeType>('QR');

  const [registryStatus, setRegistryStatus] = useState('ALL');
  const [registryPage, setRegistryPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingCards, setLoadingCards] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError
        ? err.userMessage
        : err instanceof Error
          ? err.message
          : fallback,
    [],
  );

  const showMessage = useCallback((type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  }, []);

  const loadMetadata = useCallback(async () => {
    if (!canGenerate) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [yRes, lRes, sRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/academic-structure/years'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels'),
        apiClient.get<unknown>('/api/v1/academic-structure/sections'),
      ]);

      if (yRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(yRes.value);
        setYears(list);
        if (list.length > 0 && !selectedYearId) setSelectedYearId(list[0]!.id);
      }
      if (lRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(lRes.value);
        setLevels(list);
        if (list.length > 0 && !selectedLevelId) setSelectedLevelId(list[0]!.id);
      }
      if (sRes.status === 'fulfilled') {
        setSections(extractArray<AcademicOption>(sRes.value));
      }
    } finally {
      setLoading(false);
    }
  }, [canGenerate, selectedLevelId, selectedYearId]);

  const loadIssuedCards = useCallback(async () => {
    if (!canGenerate) {
      setLoadingCards(false);
      return;
    }

    setLoadingCards(true);
    try {
      const qs = new URLSearchParams({
        page: String(registryPage),
        limit: '20',
      });
      if (registryStatus !== 'ALL') qs.set('status', registryStatus);
      const res = await apiClient.get<unknown>(`/api/v1/id-cards?${qs.toString()}`);
      const normalized = normalizeCardsResponse(res);
      setIssuedCards(normalized.items);
      setCardsMeta(normalized.meta);
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to load issued ID cards.', 'ইস্যুকৃত আইডি কার্ড লোড করতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setLoadingCards(false);
    }
  }, [bi, canGenerate, errMsg, registryPage, registryStatus, showMessage]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    void loadIssuedCards();
  }, [loadIssuedCards]);

  const filteredSections = sections.filter(
    (s) => !selectedLevelId || s.levelId === selectedLevelId,
  );

  useEffect(() => {
    if (filteredSections.length > 0 && !filteredSections.some((s) => s.id === selectedSectionId)) {
      setSelectedSectionId(filteredSections[0]!.id);
    } else if (filteredSections.length === 0) {
      setSelectedSectionId('');
    }
  }, [filteredSections, selectedSectionId]);

  useEffect(() => {
    if (!canGenerate || !selectedLevelId) {
      setStudents([]);
      return;
    }

    let active = true;
    async function fetchStudents() {
      setLoadingStudents(true);
      try {
        const qs = new URLSearchParams({ limit: '100', levelId: selectedLevelId });
        if (selectedSectionId) qs.set('sectionId', selectedSectionId);
        const res = await apiClient.get<unknown>(`/api/v1/students?${qs.toString()}`);
        if (!active) return;

        const levelObj = levels.find((l) => l.id === selectedLevelId);
        const secObj = sections.find((s) => s.id === selectedSectionId);

        const mapped: LiveStudentCard[] = extractArray<Record<string, unknown>>(res).map(
          (s, idx) => ({
            id: String(s.id ?? idx),
            studentCode: String(s.studentCode ?? s.studentIdNumber ?? ''),
            nameEn: String(s.nameEn ?? s.nameBn ?? 'Student'),
            nameBn: String(s.nameBn ?? s.nameEn ?? 'শিক্ষার্থী'),
            roll: String(s.currentRollNumber ?? idx + 1),
            className: levelObj?.name ?? 'Class',
            sectionName: secObj?.name ?? '',
            bloodGroup: String(s.bloodGroup ?? '-'),
          }),
        );
        setStudents(mapped);
      } catch {
        if (active) setStudents([]);
      } finally {
        if (active) setLoadingStudents(false);
      }
    }
    void fetchStudents();
    return () => {
      active = false;
    };
  }, [canGenerate, levels, sections, selectedLevelId, selectedSectionId]);

  const handleGenerateBatch = async () => {
    if (!selectedSectionId || !selectedYearId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/id-cards/generate/section', {
        sectionId: selectedSectionId,
        academicYearId: selectedYearId,
      });
      showMessage(
        'success',
        bi(
          'Batch ID cards generated! Print-ready batch PDF is ready for download.',
          'ব্যাচ আইডি কার্ড তৈরি সম্পন্ন হয়েছে! এখন প্রিন্ট-রেডি PDF ডাউনলোড করুন।',
        ),
      );
      await loadIssuedCards();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to generate batch ID cards.', 'ব্যাচ আইডি কার্ড তৈরি ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateSingleStudent = async (studentId: string) => {
    setBusyStudentId(studentId);
    try {
      await apiClient.post('/api/v1/id-cards/generate/single', {
        holderType: 'STUDENT',
        studentId,
        ...(selectedSectionId ? { sectionId: selectedSectionId } : {}),
        ...(selectedYearId ? { academicYearId: selectedYearId } : {}),
        validityMonths: 12,
      });
      showMessage(
        'success',
        bi(
          'Student ID card issued with signed verification QR.',
          'শিক্ষার্থীর আইডি কার্ড ইস্যু সম্পন্ন হয়েছে।',
        ),
      );
      await loadIssuedCards();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to issue single ID card.', 'আইডি কার্ড ইস্যু ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleReissueCard = async (cardId: string, reason: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/id-cards/${cardId}/reissue`, {
        previousCardId: cardId,
        reason,
        validityMonths: 12,
      });
      showMessage(
        'success',
        bi(
          'Replacement ID card issued; previous QR token invalidated.',
          'নতুন আইডি কার্ড পুনঃইস্যু করা হয়েছে এবং পুরোনো টোকেন বাতিল হয়েছে।',
        ),
      );
      await loadIssuedCards();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to reissue ID card.', 'আইডি কার্ড পুনঃইস্যু ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivateCard = async (cardId: string, reason: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/id-cards/${cardId}/deactivate`, { reason });
      showMessage(
        'success',
        bi(
          'ID card deactivated and blacklisted from QR verification.',
          'আইডি কার্ডটি নিষ্ক্রিয় করা হয়েছে।',
        ),
      );
      await loadIssuedCards();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to deactivate ID card.', 'কার্ড নিষ্ক্রিয় করতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activeYearName = years.find((y) => y.id === selectedYearId)?.name ?? years[0]?.name;

  return (
    <Can
      permission="idcard.generate"
      fallback={
        <div className={`${CARD_CLASS} p-10 text-center space-y-3`}>
          <div className="w-12 h-12 mx-auto bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
            <LockIcon className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            {bi('ID Cards Access Restricted', 'আইডি কার্ড প্রবেশাধিকার সংরক্ষিত')}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {bi(
              'You do not have permission (idcard.generate) to issue or manage institutional ID cards.',
              'আইডি কার্ড তৈরি বা পরিচালনার অনুমতি আপনার নেই।',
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
              <ShieldCheckIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi('Student & Staff ID Card Generator', 'শিক্ষার্থী ও স্টাফ আইডি কার্ড জেনারেটর')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Issue batch or individual CR80 PVC ID cards with signed opaque verification QR codes and lifecycle controls.',
                  'শিক্ষার্থী ও স্টাফদের জন্য নিরাপদ কিউআর কোডযুক্ত আইডি কার্ড তৈরি, প্রিন্ট এবং বাতিল বা পুনঃইস্যু করুন।',
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading || loadingCards}
            onClick={() => {
              clearApiCache('/api/v1/id-cards');
              clearApiCache('/api/v1/academic-structure');
              clearApiCache('/api/v1/students');
              void loadMetadata();
              void loadIssuedCards();
            }}
            className={OUTLINE_BTN_CLASS}
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {/* Summary KPI Cards */}
        <IdCardsSummaryCards
          cards={issuedCards}
          totalCardsInDb={cardsMeta.totalItems}
          studentsCount={students.length}
          activeYearName={activeYearName}
          bi={bi}
        />

        {/* Alerts */}
        {error && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between text-xs text-rose-800"
          >
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError(null)} className="cursor-pointer">
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="bg-[#EDF7EE] border border-[#2E7D32]/30 px-4 py-3 flex items-center justify-between text-xs font-medium text-[#2E7D32]"
          >
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
            <button type="button" onClick={() => setSuccess(null)} className="cursor-pointer">
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="border-b border-slate-200 flex overflow-x-auto gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('generator')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'generator'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileTextIcon className="w-4 h-4" />
            {bi('Generate & Preview', 'তৈরি ও প্রিভিউ')}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('registry')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'registry'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <ShieldCheckIcon className="w-4 h-4" />
            {bi(
              `Issued Registry (${cardsMeta.totalItems})`,
              `ইস্যুকৃত তালিকা (${cardsMeta.totalItems})`,
            )}
          </button>
        </div>

        {/* Active View */}
        {activeTab === 'generator' ? (
          <IdCardsGeneratorTab
            years={years}
            levels={levels}
            filteredSections={filteredSections}
            selectedYearId={selectedYearId}
            selectedLevelId={selectedLevelId}
            selectedSectionId={selectedSectionId}
            cardLayout={cardLayout}
            codeType={codeType}
            students={students}
            issuedCards={issuedCards}
            loading={loading}
            loadingStudents={loadingStudents}
            generating={submitting}
            busyStudentId={busyStudentId}
            onYearChange={setSelectedYearId}
            onLevelChange={setSelectedLevelId}
            onSectionChange={setSelectedSectionId}
            onLayoutChange={setCardLayout}
            onCodeTypeChange={setCodeType}
            onGenerateBatch={handleGenerateBatch}
            onGenerateSingleStudent={handleGenerateSingleStudent}
            bi={bi}
          />
        ) : (
          <IdCardsRegistryTab
            cards={issuedCards}
            meta={cardsMeta}
            loading={loadingCards}
            submitting={submitting}
            statusFilter={registryStatus}
            onStatusFilterChange={(st) => {
              setRegistryStatus(st);
              setRegistryPage(1);
            }}
            onPageChange={setRegistryPage}
            onReissue={handleReissueCard}
            onDeactivate={handleDeactivateCard}
            bi={bi}
          />
        )}
      </div>
    </Can>
  );
}

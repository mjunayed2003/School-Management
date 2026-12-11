'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { AdmitStudentModal } from './admit-student-modal';
import { BulkImportTab } from './bulk-import-tab';
import { GuardiansTab } from './guardians-tab';
import { StudentProfileModal } from './student-profile-modal';
import { StudentsDirectoryTab } from './students-directory-tab';
import { TeachersTab } from './teachers-tab';
import {
  mapRawGuardians,
  mapRawStudents,
  mapRawTeachers,
  type AcademicLevel,
  type AcademicSection,
  type AcademicYear,
  type GuardianItem,
  type PeopleInitialData,
  type PeopleTab,
  type RawGuardianApi,
  type RawStudentApi,
  type RawTeacherApi,
  type StudentItem,
  type TeacherItem,
} from './types';

interface PeopleClientShellProps {
  initialData?: PeopleInitialData;
}

interface StudentsCacheEntry {
  data: StudentItem[];
  total: number;
}

function buildStudentsCacheKey(
  page: number,
  search: string,
  levelId: string,
  sectionId: string,
): string {
  return `${page}|${search.trim().toLowerCase()}|${levelId}|${sectionId}`;
}

export function PeopleClientShell({ initialData }: PeopleClientShellProps) {
  const { bi } = useDashboardI18n();
  const { user, hasPermission } = useAuth();
  const normalizedRole = (user?.role ?? '').toUpperCase();
  const isAdmin = ['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'HEADMASTER', 'ADMIN'].includes(
    normalizedRole,
  );
  const isTeacher = normalizedRole === 'TEACHER' || normalizedRole === 'CLASS_TEACHER';
  const canEditStudent = hasPermission('student.update') || isAdmin;
  const canCreateStudent = hasPermission('student.create') || isAdmin;
  const canViewGuardians = hasPermission('guardian.read') || isAdmin;
  const canImportData = hasPermission('import.run') || isAdmin;

  const [activeTab, setActiveTab] = useState<PeopleTab>('students');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);

  // Academic Metadata hydrated from SSR
  const [levels, setLevels] = useState<AcademicLevel[]>(initialData?.levels ?? []);
  const [sections, setSections] = useState<AcademicSection[]>(initialData?.sections ?? []);
  const [activeYear, setActiveYear] = useState<AcademicYear | null>(
    initialData?.activeYear ?? null,
  );

  // Students Directory State hydrated from SSR
  const [students, setStudents] = useState<StudentItem[]>(initialData?.students ?? []);
  const [totalStudents, setTotalStudents] = useState<number>(initialData?.totalStudents ?? 0);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Teachers & Guardians (lazy-loaded once per tab, cached until mutated)
  const [teachers, setTeachers] = useState<TeacherItem[]>(initialData?.teachers ?? []);
  const [isLoadingTeachers, setIsLoadingTeachers] = useState(false);
  const [guardians, setGuardians] = useState<GuardianItem[]>(initialData?.guardians ?? []);

  // Modals State
  const [selectedStudent, setSelectedStudent] = useState<StudentItem | null>(null);
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);

  // In-memory caches to prevent redundant API calls when no data has changed
  const studentsCacheRef = useRef<Map<string, StudentsCacheEntry>>(
    (() => {
      const cache = new Map<string, StudentsCacheEntry>();
      if (initialData?.hydratedFromServer) {
        cache.set(buildStudentsCacheKey(1, '', '', ''), {
          data: initialData.students,
          total: initialData.totalStudents,
        });
      }
      return cache;
    })(),
  );
  const studentDetailCacheRef = useRef<Map<string, StudentItem>>(new Map());
  const metadataLoadedRef = useRef(Boolean(initialData?.hydratedFromServer));
  const teachersLoadedRef = useRef(
    Boolean(initialData?.hydratedFromServer && initialData.teachers.length > 0),
  );
  const guardiansLoadedRef = useRef(
    Boolean(initialData?.hydratedFromServer && initialData.guardians.length > 0),
  );

  const levelsRef = useRef(levels);
  levelsRef.current = levels;
  const sectionsRef = useRef(sections);
  sectionsRef.current = sections;

  // Debounce search input (300ms) so typing does not fire an API call on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadAcademicMetadata = useCallback(async (force = false) => {
    if (!force && metadataLoadedRef.current) return;
    try {
      const [levelsRes, sectionsRes, yearsRes] = await Promise.all([
        apiClient.get<AcademicLevel[]>('/api/academic-structure/levels').catch(() => []),
        apiClient.get<AcademicSection[]>('/api/academic-structure/sections').catch(() => []),
        apiClient.get<AcademicYear[]>('/api/academic-structure/years').catch(() => []),
      ]);
      if (Array.isArray(levelsRes)) setLevels(levelsRes);
      if (Array.isArray(sectionsRes)) setSections(sectionsRes);
      if (Array.isArray(yearsRes)) {
        const active = yearsRes.find((y) => y.status === 'ACTIVE') || yearsRes[0] || null;
        setActiveYear(active);
      }
      metadataLoadedRef.current = true;
    } catch {
      // Keep existing metadata
    }
  }, []);

  const loadStudents = useCallback(
    async (force = false) => {
      const cacheKey = buildStudentsCacheKey(
        currentPage,
        debouncedSearch,
        levelFilter,
        sectionFilter,
      );

      if (!force) {
        const cached = studentsCacheRef.current.get(cacheKey);
        if (cached) {
          setStudents(cached.data);
          setTotalStudents(cached.total);
          return;
        }
      }

      setIsLoadingStudents(true);
      try {
        const queryParams = new URLSearchParams();
        queryParams.set('page', String(currentPage));
        queryParams.set('limit', String(pageSize));
        if (debouncedSearch.trim()) queryParams.set('search', debouncedSearch.trim());
        if (levelFilter) queryParams.set('levelId', levelFilter);
        if (sectionFilter) queryParams.set('sectionId', sectionFilter);

        const res = await apiClient.get<{
          data: RawStudentApi[];
          total: number;
        }>(`/api/students?${queryParams.toString()}`);

        if (res && Array.isArray(res.data)) {
          const mapped = mapRawStudents(res.data, levelsRef.current, sectionsRef.current);
          const total = res.total || mapped.length;
          studentsCacheRef.current.set(cacheKey, { data: mapped, total });
          setStudents(mapped);
          setTotalStudents(total);
        }
      } catch (err: unknown) {
        if (err instanceof ApiClientError) {
          setErrorMessage(err.userMessage);
          setErrorRequestId(err.requestId || null);
        }
      } finally {
        setIsLoadingStudents(false);
      }
    },
    [currentPage, debouncedSearch, levelFilter, sectionFilter],
  );

  const loadTeachers = useCallback(async (force = false) => {
    if (!force && teachersLoadedRef.current) return;
    setIsLoadingTeachers(true);
    try {
      const res = await apiClient.get<{ data: RawTeacherApi[]; total: number }>(
        '/api/teachers?limit=100',
      );
      if (res && Array.isArray(res.data)) {
        setTeachers(mapRawTeachers(res.data, levelsRef.current, sectionsRef.current));
        teachersLoadedRef.current = true;
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      }
    } finally {
      setIsLoadingTeachers(false);
    }
  }, []);

  const loadGuardians = useCallback(async (force = false) => {
    if (!force && guardiansLoadedRef.current) return;
    try {
      const res = await apiClient.get<{ data: RawGuardianApi[] }>('/api/guardians?limit=100');
      if (res && Array.isArray(res.data)) {
        setGuardians(mapRawGuardians(res.data));
        guardiansLoadedRef.current = true;
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      }
    }
  }, []);

  // Only fetch metadata on mount if SSR did not already hydrate it
  useEffect(() => {
    if (!metadataLoadedRef.current) {
      void loadAcademicMetadata();
    }
  }, [loadAcademicMetadata]);

  // Fetch students only on cache miss (SSR pre-seeds page 1 with 0 client calls)
  useEffect(() => {
    void loadStudents(false);
  }, [loadStudents]);

  // Lazy-load Teachers or Guardians ONLY when their tab is opened and not yet cached
  useEffect(() => {
    if (activeTab === 'teachers' && !teachersLoadedRef.current) {
      void loadTeachers(false);
    } else if (activeTab === 'guardians' && !guardiansLoadedRef.current) {
      void loadGuardians(false);
    }
  }, [activeTab, loadTeachers, loadGuardians]);

  const invalidateStudentsAndReload = useCallback(() => {
    studentsCacheRef.current.clear();
    studentDetailCacheRef.current.clear();
    void loadStudents(true);
  }, [loadStudents]);

  return (
    <div className="space-y-5">
      {/* Feedback Banners */}
      {errorMessage && (
        <div
          role="alert"
          className="px-4 py-3 rounded-none bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangleIcon className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">{errorMessage}</p>
              {errorRequestId && (
                <p className="text-[11px] font-mono text-red-600">
                  {bi('Request ID:', 'অনুরোধ আইডি (Request ID):')} {errorRequestId}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-red-500 hover:text-red-700 p-0.5 cursor-pointer"
            aria-label="Dismiss error"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="px-4 py-3 rounded-none bg-[#EDF7EE] border border-[#C8E6C9] text-[#1B5E20] text-xs sm:text-sm font-semibold flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircleIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-[#2E7D32] hover:text-[#1B5E20] p-0.5 cursor-pointer"
            aria-label="Dismiss success"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs + Primary Action */}
      <div className="bg-white border border-slate-200 rounded-none p-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('students')}
            className={`px-4 py-2 text-xs font-semibold rounded-none border transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'students'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE]'
            }`}
          >
            {bi('Students Directory', 'শিক্ষার্থী তালিকা (Students)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('teachers')}
            className={`px-4 py-2 text-xs font-semibold rounded-none border transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'teachers'
                ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE]'
            }`}
          >
            {isTeacher
              ? bi('My Teacher Profile', 'আমার শিক্ষক প্রোফাইল')
              : bi('Teachers & Guide Teachers', 'শিক্ষক তালিকা ও গাইড শিক্ষক (Teachers)')}
          </button>
          {canViewGuardians && (
            <button
              type="button"
              onClick={() => setActiveTab('guardians')}
              className={`px-4 py-2 text-xs font-semibold rounded-none border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'guardians'
                  ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE]'
              }`}
            >
              {bi('Guardians & Linking', 'অভিভাবক ও লিংক (Guardians)')}
            </button>
          )}
          {canImportData && (
            <button
              type="button"
              onClick={() => setActiveTab('import')}
              className={`px-4 py-2 text-xs font-semibold rounded-none border transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'import'
                  ? 'bg-[#2E7D32] text-white border-[#2E7D32]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-[#EDF7EE]'
              }`}
            >
              {bi('Bulk Import Wizard', 'বাল্ক ইমপোর্ট উইজার্ড (Bulk Import)')}
            </button>
          )}
        </div>

        {canCreateStudent && (
          <button
            type="button"
            onClick={() => setShowAddStudentModal(true)}
            className="px-4 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none transition-colors cursor-pointer shrink-0"
          >
            {bi('+ Admit New Student', '+ নতুন শিক্ষার্থী ভর্তি')}
          </button>
        )}
      </div>

      {/* Tab Content Components */}
      {activeTab === 'students' && (
        <StudentsDirectoryTab
          students={students}
          totalStudents={totalStudents}
          isLoadingStudents={isLoadingStudents}
          levels={levels}
          sections={sections}
          searchQuery={searchQuery}
          levelFilter={levelFilter}
          sectionFilter={sectionFilter}
          currentPage={currentPage}
          pageSize={pageSize}
          onSearchChange={(val) => {
            setSearchQuery(val);
            setCurrentPage(1);
          }}
          onLevelFilterChange={(val) => {
            setLevelFilter(val);
            setSectionFilter('');
            setCurrentPage(1);
          }}
          onSectionFilterChange={(val) => {
            setSectionFilter(val);
            setCurrentPage(1);
          }}
          onPageChange={setCurrentPage}
          onOpenProfile={(student) => setSelectedStudent(student)}
          isTeacher={isTeacher}
        />
      )}

      {activeTab === 'teachers' && (
        <TeachersTab
          teachers={teachers}
          isLoadingTeachers={isLoadingTeachers}
          levels={levels}
          sections={sections}
          isAdmin={isAdmin}
          onGuideUpdated={(msg) => {
            setErrorMessage(null);
            setSuccessMessage(msg);
            teachersLoadedRef.current = false;
            void loadAcademicMetadata(true).then(() => {
              void loadTeachers(true);
              invalidateStudentsAndReload();
            });
          }}
          onError={(msg) => setErrorMessage(msg)}
        />
      )}

      {activeTab === 'guardians' && (
        <GuardiansTab
          guardians={guardians}
          students={students}
          onLinked={(msg) => {
            setErrorMessage(null);
            setSuccessMessage(msg);
            guardiansLoadedRef.current = false;
            void loadGuardians(true);
            invalidateStudentsAndReload();
          }}
          onError={(msg) => setErrorMessage(msg)}
        />
      )}

      {activeTab === 'import' && (
        <BulkImportTab
          onImportCommitted={() => {
            invalidateStudentsAndReload();
            teachersLoadedRef.current = false;
            guardiansLoadedRef.current = false;
          }}
        />
      )}

      {/* Modals */}
      <AdmitStudentModal
        isOpen={showAddStudentModal}
        activeYear={activeYear}
        levels={levels}
        sections={sections}
        onClose={() => setShowAddStudentModal(false)}
        onSuccess={(msg) => {
          setErrorMessage(null);
          setSuccessMessage(msg);
          invalidateStudentsAndReload();
        }}
        onError={(msg) => setErrorMessage(msg)}
      />

      <StudentProfileModal
        student={selectedStudent}
        cachedDetail={
          selectedStudent ? studentDetailCacheRef.current.get(selectedStudent.id) : undefined
        }
        levels={levels}
        sections={sections}
        canEditStudent={canEditStudent}
        isTeacher={isTeacher}
        onClose={() => setSelectedStudent(null)}
        onDetailLoaded={(detail) => {
          studentDetailCacheRef.current.set(detail.id, detail);
        }}
        onStudentUpdated={(updated, msg) => {
          // Update in-place in state and caches — no redundant GET needed!
          studentDetailCacheRef.current.set(updated.id, updated);
          setSelectedStudent(updated);
          setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
          for (const [key, entry] of studentsCacheRef.current.entries()) {
            studentsCacheRef.current.set(key, {
              ...entry,
              data: entry.data.map((s) => (s.id === updated.id ? updated : s)),
            });
          }
          setErrorMessage(null);
          setSuccessMessage(msg);
        }}
        onError={(msg, reqId) => {
          setErrorMessage(msg);
          setErrorRequestId(reqId ?? null);
        }}
      />
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { MyStaffAttendanceView } from '@/components/attendance/my-staff-attendance-view';
import { DashboardAnalyticsRow } from './dashboard-analytics-row';
import { DashboardAttendanceSummary } from './dashboard-attendance-summary';
import { DashboardBanner } from './dashboard-banner';
import { DashboardKpisGrid } from './dashboard-kpis-grid';
import { DashboardModulesGrid } from './dashboard-modules-grid';
import { DashboardNoticesCard } from './dashboard-notices-card';
import { DashboardSecurityFooter } from './dashboard-security-footer';
import type {
  DashboardAssignedSection,
  DashboardInitialData,
  DashboardKpis,
  DashboardNotice,
} from './types';

interface DashboardClientShellProps {
  initialData?: DashboardInitialData;
}

const EMPTY_KPIS: DashboardKpis = {
  totalStudents: 0,
  totalStaff: 0,
  activeAdmissions: 0,
  totalExams: 0,
  branchesCount: 1,
  assignedClassesCount: 0,
  assignedSectionsCount: 0,
  assignedSections: [],
  activeYearName: null,
  recentNotices: [],
  loaded: false,
};

interface RawSectionApi {
  id: string;
  name: string;
  levelId: string;
  level?: { name?: string; nameBn?: string | null } | null;
  classTeacher?: { nameEn?: string; nameBn?: string } | null;
}

const dashboardKpisCache = new Map<string, DashboardKpis>();

export function clearDashboardKpisCache(): void {
  dashboardKpisCache.clear();
}

export function DashboardClientShell({ initialData }: DashboardClientShellProps) {
  const { user } = useAuth();
  const role = (user?.role ?? '').toUpperCase();
  const isTeacher = role === 'TEACHER' || role === 'CLASS_TEACHER';
  const isPrincipal =
    role === 'PRINCIPAL' ||
    role === 'HEADMASTER' ||
    role === 'ADMIN' ||
    role === 'SUPER_ADMIN' ||
    role === 'OWNER';
  const cacheKey = `${user?.id ?? 'anon'}|${role}|${user?.activeBranchId ?? 'default'}`;

  const [kpis, setKpis] = useState<DashboardKpis>(() => {
    if (initialData?.hydratedFromServer) {
      return initialData.kpis;
    }
    const cached = dashboardKpisCache.get(cacheKey);
    if (cached) return cached;
    return {
      ...EMPTY_KPIS,
      branchesCount: user?.branches?.length ?? 1,
    };
  });

  const [isRefreshing, setIsRefreshing] = useState(false);
  const hydratedRef = useRef(Boolean(initialData?.hydratedFromServer));

  useEffect(() => {
    if (initialData?.hydratedFromServer) {
      dashboardKpisCache.set(cacheKey, initialData.kpis);
    }
  }, [cacheKey, initialData]);

  useEffect(() => {
    const clear = () => dashboardKpisCache.clear();
    window.addEventListener('auth:session-expired', clear);
    window.addEventListener('auth:inactivity-logout', clear);
    return () => {
      window.removeEventListener('auth:session-expired', clear);
      window.removeEventListener('auth:inactivity-logout', clear);
    };
  }, []);

  const fetchMetrics = useCallback(
    async (force = false) => {
      if (!force) {
        if (hydratedRef.current) return;
        const cached = dashboardKpisCache.get(cacheKey);
        if (cached?.loaded) {
          setKpis(cached);
          return;
        }
      }

      setIsRefreshing(true);
      try {
        const [
          studentsRes,
          teachersRes,
          hrStaffRes,
          cyclesRes,
          examsRes,
          noticesRes,
          yearsRes,
          branchesRes,
          sectionsRes,
        ] = await Promise.allSettled([
          apiClient.get<{ total?: number; data?: unknown[] }>('/api/v1/students?limit=1'),
          isTeacher
            ? Promise.resolve(null)
            : apiClient.get<{ total?: number; data?: unknown[] }>('/api/v1/teachers?limit=1'),
          isTeacher
            ? Promise.resolve(null)
            : apiClient.get<{ total?: number; data?: unknown[] } | unknown[]>('/api/v1/hr/staff'),
          isTeacher
            ? Promise.resolve(null)
            : apiClient.get<Array<{ status?: string }> | { data?: Array<{ status?: string }> }>(
                '/api/v1/admissions/cycles',
              ),
          apiClient.get<unknown[] | { data?: unknown[] }>('/api/v1/exams'),
          apiClient.get<DashboardNotice[] | { data?: DashboardNotice[] }>('/api/v1/notices'),
          apiClient.get<Array<{ name?: string; isActive?: boolean; status?: string }>>(
            '/api/v1/academic-structure/years',
          ),
          isTeacher ? Promise.resolve(null) : apiClient.get<unknown[]>('/api/v1/branches'),
          apiClient.get<RawSectionApi[]>('/api/v1/academic-structure/sections'),
        ]);

        const totalStudents =
          studentsRes.status === 'fulfilled'
            ? (studentsRes.value?.total ?? studentsRes.value?.data?.length ?? 0)
            : 0;
        const teachersCount =
          teachersRes.status === 'fulfilled' && teachersRes.value
            ? (teachersRes.value.total ?? teachersRes.value.data?.length ?? 0)
            : 0;
        const hrCount =
          hrStaffRes.status === 'fulfilled' && hrStaffRes.value
            ? Array.isArray(hrStaffRes.value)
              ? hrStaffRes.value.length
              : (hrStaffRes.value.total ?? hrStaffRes.value.data?.length ?? 0)
            : 0;

        const cyclesList =
          cyclesRes.status === 'fulfilled' && cyclesRes.value
            ? Array.isArray(cyclesRes.value)
              ? cyclesRes.value
              : (cyclesRes.value.data ?? [])
            : [];
        const activeAdmissions =
          cyclesList.filter((c) => c.status === 'OPEN' || c.status === 'ACTIVE').length ||
          cyclesList.length;

        const examsList =
          examsRes.status === 'fulfilled'
            ? Array.isArray(examsRes.value)
              ? examsRes.value
              : (examsRes.value?.data ?? [])
            : [];

        const noticesList =
          noticesRes.status === 'fulfilled'
            ? Array.isArray(noticesRes.value)
              ? noticesRes.value
              : (noticesRes.value?.data ?? [])
            : [];

        const yearsList =
          yearsRes.status === 'fulfilled' && Array.isArray(yearsRes.value) ? yearsRes.value : [];
        const activeYear =
          yearsList.find((y) => y.isActive || y.status === 'ACTIVE') ?? yearsList[0] ?? null;

        const branchesCount =
          branchesRes.status === 'fulfilled' && Array.isArray(branchesRes.value)
            ? branchesRes.value.length
            : (user?.branches?.length ?? 1);

        const rawSections =
          sectionsRes.status === 'fulfilled' && Array.isArray(sectionsRes.value)
            ? sectionsRes.value
            : [];
        const assignedSections: DashboardAssignedSection[] = rawSections.map((s) => ({
          id: s.id,
          name: s.name,
          levelId: s.levelId,
          levelName: s.level?.name || s.level?.nameBn || 'Class',
          levelNameBn: s.level?.nameBn || s.level?.name || 'শ্রেণি',
          classTeacherName: s.classTeacher?.nameBn || s.classTeacher?.nameEn || null,
        }));
        const uniqueLevelIds = new Set(assignedSections.map((s) => s.levelId));

        const nextKpis: DashboardKpis = {
          totalStudents,
          totalStaff: Math.max(teachersCount, hrCount),
          activeAdmissions,
          totalExams: examsList.length,
          branchesCount,
          assignedClassesCount: uniqueLevelIds.size,
          assignedSectionsCount: assignedSections.length,
          assignedSections,
          activeYearName: activeYear?.name ?? null,
          recentNotices: noticesList.slice(0, 5),
          loaded: true,
        };

        dashboardKpisCache.set(cacheKey, nextKpis);
        hydratedRef.current = true;
        setKpis(nextKpis);
      } finally {
        setIsRefreshing(false);
      }
    },
    [cacheKey, isTeacher, user?.branches?.length],
  );

  useEffect(() => {
    void fetchMetrics(false);
  }, [fetchMetrics]);

  return (
    <div className="space-y-5">
      <DashboardBanner
        activeYearName={kpis.activeYearName}
        isRefreshing={isRefreshing}
        onRefresh={() => void fetchMetrics(true)}
      />
      <DashboardKpisGrid kpis={kpis} />
      {isPrincipal || isTeacher ? (
        <DashboardAttendanceSummary />
      ) : (
        <MyStaffAttendanceView compact />
      )}
      {!isTeacher && <DashboardAnalyticsRow kpis={kpis} />}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <DashboardModulesGrid />
        </div>
        <div className="lg:col-span-4">
          <DashboardNoticesCard notices={kpis.recentNotices} />
        </div>
      </div>
      <DashboardSecurityFooter />
    </div>
  );
}

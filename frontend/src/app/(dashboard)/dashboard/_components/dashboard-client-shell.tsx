'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { DashboardBanner } from './dashboard-banner';
import { DashboardKpisGrid } from './dashboard-kpis-grid';
import { DashboardModulesGrid } from './dashboard-modules-grid';
import { DashboardNoticesCard } from './dashboard-notices-card';
import { DashboardSecurityFooter } from './dashboard-security-footer';
import type { DashboardInitialData, DashboardKpis, DashboardNotice } from './types';

interface DashboardClientShellProps {
  initialData?: DashboardInitialData;
}

const EMPTY_KPIS: DashboardKpis = {
  totalStudents: 0,
  totalStaff: 0,
  activeAdmissions: 0,
  totalExams: 0,
  branchesCount: 1,
  activeYearName: null,
  recentNotices: [],
  loaded: false,
};

// Module-level in-memory cache (keyed by userId + activeBranchId, cleared on logout)
// Prevents redundant 8-API-call bursts when navigating back and forth between dashboard tabs.
const dashboardKpisCache = new Map<string, DashboardKpis>();

export function clearDashboardKpisCache(): void {
  dashboardKpisCache.clear();
}

export function DashboardClientShell({ initialData }: DashboardClientShellProps) {
  const { user } = useAuth();
  const cacheKey = `${user?.id ?? 'anon'}|${user?.activeBranchId ?? 'default'}`;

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

  // Seed cache from SSR data so subsequent client navigations back to /dashboard are instant
  useEffect(() => {
    if (initialData?.hydratedFromServer) {
      dashboardKpisCache.set(cacheKey, initialData.kpis);
    }
  }, [cacheKey, initialData]);

  // Clear in-memory cache on logout/session expiry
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
        ] = await Promise.allSettled([
          apiClient.get<{ total?: number; data?: unknown[] }>('/api/v1/students?limit=1'),
          apiClient.get<{ total?: number; data?: unknown[] }>('/api/v1/teachers?limit=1'),
          apiClient.get<{ total?: number; data?: unknown[] } | unknown[]>('/api/v1/hr/staff'),
          apiClient.get<Array<{ status?: string }> | { data?: Array<{ status?: string }> }>(
            '/api/v1/admissions/cycles',
          ),
          apiClient.get<unknown[] | { data?: unknown[] }>('/api/v1/exams'),
          apiClient.get<DashboardNotice[] | { data?: DashboardNotice[] }>('/api/v1/notices'),
          apiClient.get<Array<{ name?: string; isActive?: boolean; status?: string }>>(
            '/api/v1/academic-structure/years',
          ),
          apiClient.get<unknown[]>('/api/v1/branches'),
        ]);

        const totalStudents =
          studentsRes.status === 'fulfilled'
            ? (studentsRes.value?.total ?? studentsRes.value?.data?.length ?? 0)
            : 0;
        const teachersCount =
          teachersRes.status === 'fulfilled'
            ? (teachersRes.value?.total ?? teachersRes.value?.data?.length ?? 0)
            : 0;
        const hrCount =
          hrStaffRes.status === 'fulfilled'
            ? Array.isArray(hrStaffRes.value)
              ? hrStaffRes.value.length
              : (hrStaffRes.value?.total ?? hrStaffRes.value?.data?.length ?? 0)
            : 0;

        const cyclesList =
          cyclesRes.status === 'fulfilled'
            ? Array.isArray(cyclesRes.value)
              ? cyclesRes.value
              : (cyclesRes.value?.data ?? [])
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

        const nextKpis: DashboardKpis = {
          totalStudents,
          totalStaff: Math.max(teachersCount, hrCount),
          activeAdmissions,
          totalExams: examsList.length,
          branchesCount,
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
    [cacheKey, user?.branches?.length],
  );

  useEffect(() => {
    void fetchMetrics(false);
  }, [fetchMetrics]);

  return (
    <div className="space-y-6">
      <DashboardBanner
        activeYearName={kpis.activeYearName}
        isRefreshing={isRefreshing}
        onRefresh={() => void fetchMetrics(true)}
      />
      <DashboardKpisGrid kpis={kpis} />
      <DashboardModulesGrid />
      <DashboardNoticesCard notices={kpis.recentNotices} />
      <DashboardSecurityFooter />
    </div>
  );
}

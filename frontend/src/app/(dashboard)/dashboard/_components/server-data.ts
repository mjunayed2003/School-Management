import { cookies, headers } from 'next/headers';
import type { DashboardAssignedSection, DashboardInitialData, DashboardNotice } from './types';

function getInternalApiBaseUrl(): string {
  const raw =
    process.env.INTERNAL_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:4000/api/v1';
  return raw.replace(/\/$/, '');
}

async function serverFetchJson<T>(
  path: string,
  cookieHeader: string,
  hostHeader: string | null,
): Promise<T | null> {
  const baseUrl = getInternalApiBaseUrl();
  const reqHeaders: Record<string, string> = {
    Accept: 'application/json',
  };
  if (cookieHeader) {
    reqHeaders.Cookie = cookieHeader;
  }
  if (hostHeader) {
    reqHeaders['X-Forwarded-Host'] = hostHeader;
  }

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: reqHeaders,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface RawSectionApi {
  id: string;
  name: string;
  levelId: string;
  level?: { name?: string; nameBn?: string | null } | null;
  classTeacher?: { nameEn?: string; nameBn?: string } | null;
}

/**
 * Fetches Dashboard Home KPIs on the Next.js server (SSR) in parallel.
 * For teachers, skips admin-only endpoints (hr/staff, admissions/cycles, branches, teachers)
 * and loads their assigned sections/classes cleanly with zero 403s.
 */
export async function fetchDashboardInitialData(): Promise<DashboardInitialData> {
  const cookieStore = await cookies();
  const headerStore = await headers();

  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');
  const hostHeader = headerStore.get('x-forwarded-host') || headerStore.get('host');
  const authRole = (cookieStore.get('auth_role')?.value ?? '').toUpperCase();
  const isTeacher = authRole === 'TEACHER' || authRole === 'CLASS_TEACHER';

  if (!cookieHeader) {
    return {
      hydratedFromServer: false,
      kpis: {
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
      },
    };
  }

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
  ] = await Promise.all([
    serverFetchJson<{ total?: number; data?: unknown[] }>(
      '/students?limit=1',
      cookieHeader,
      hostHeader,
    ),
    isTeacher
      ? Promise.resolve(null)
      : serverFetchJson<{ total?: number; data?: unknown[] }>(
          '/teachers?limit=1',
          cookieHeader,
          hostHeader,
        ),
    isTeacher
      ? Promise.resolve(null)
      : serverFetchJson<{ total?: number; data?: unknown[] } | unknown[]>(
          '/hr/staff',
          cookieHeader,
          hostHeader,
        ),
    isTeacher
      ? Promise.resolve(null)
      : serverFetchJson<Array<{ status?: string }> | { data?: Array<{ status?: string }> }>(
          '/admissions/cycles',
          cookieHeader,
          hostHeader,
        ),
    serverFetchJson<unknown[] | { data?: unknown[] }>('/exams', cookieHeader, hostHeader),
    serverFetchJson<DashboardNotice[] | { data?: DashboardNotice[] }>(
      '/notices',
      cookieHeader,
      hostHeader,
    ),
    serverFetchJson<Array<{ name?: string; isActive?: boolean; status?: string }>>(
      '/academic-structure/years',
      cookieHeader,
      hostHeader,
    ),
    isTeacher
      ? Promise.resolve(null)
      : serverFetchJson<unknown[]>('/branches', cookieHeader, hostHeader),
    serverFetchJson<RawSectionApi[]>('/academic-structure/sections', cookieHeader, hostHeader),
  ]);

  const anySucceeded = Boolean(
    studentsRes !== null ||
    teachersRes !== null ||
    hrStaffRes !== null ||
    cyclesRes !== null ||
    examsRes !== null ||
    noticesRes !== null ||
    yearsRes !== null ||
    branchesRes !== null ||
    sectionsRes !== null,
  );

  const totalStudents = studentsRes?.total ?? studentsRes?.data?.length ?? 0;
  const teachersCount = teachersRes?.total ?? teachersRes?.data?.length ?? 0;
  const hrCount = Array.isArray(hrStaffRes)
    ? hrStaffRes.length
    : (hrStaffRes?.total ?? hrStaffRes?.data?.length ?? 0);

  const cyclesList = Array.isArray(cyclesRes) ? cyclesRes : (cyclesRes?.data ?? []);
  const activeAdmissions =
    cyclesList.filter((c) => c.status === 'OPEN' || c.status === 'ACTIVE').length ||
    cyclesList.length;

  const examsList = Array.isArray(examsRes) ? examsRes : (examsRes?.data ?? []);
  const noticesList = Array.isArray(noticesRes) ? noticesRes : (noticesRes?.data ?? []);
  const yearsList = Array.isArray(yearsRes) ? yearsRes : [];
  const activeYear =
    yearsList.find((y) => y.isActive || y.status === 'ACTIVE') ?? yearsList[0] ?? null;
  const branchesCount = Array.isArray(branchesRes) ? branchesRes.length : 1;

  const rawSections = Array.isArray(sectionsRes) ? sectionsRes : [];
  const assignedSections: DashboardAssignedSection[] = rawSections.map((s) => ({
    id: s.id,
    name: s.name,
    levelId: s.levelId,
    levelName: s.level?.name || s.level?.nameBn || 'Class',
    levelNameBn: s.level?.nameBn || s.level?.name || 'শ্রেণি',
    classTeacherName: s.classTeacher?.nameBn || s.classTeacher?.nameEn || null,
  }));
  const uniqueLevelIds = new Set(assignedSections.map((s) => s.levelId));

  return {
    hydratedFromServer: anySucceeded,
    kpis: {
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
      loaded: anySucceeded,
    },
  };
}

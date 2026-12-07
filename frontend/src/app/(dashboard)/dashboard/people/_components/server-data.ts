import { cookies, headers } from 'next/headers';
import {
  mapRawStudents,
  type AcademicLevel,
  type AcademicSection,
  type AcademicYear,
  type PeopleInitialData,
  type RawStudentApi,
} from './types';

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

/**
 * Lean SSR data loader for /dashboard/people.
 * Only fetches data required for the initial visible tab (Students Directory + Academic Structure)
 * so first load is fast and avoids unnecessary API calls for inactive tabs.
 */
export async function fetchPeopleInitialData(): Promise<PeopleInitialData> {
  const cookieStore = await cookies();
  const headerStore = await headers();

  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');
  const hostHeader = headerStore.get('x-forwarded-host') || headerStore.get('host');

  if (!cookieHeader) {
    return {
      hydratedFromServer: false,
      levels: [],
      sections: [],
      academicYears: [],
      activeYear: null,
      students: [],
      totalStudents: 0,
      teachers: [],
      guardians: [],
    };
  }

  const [levelsRes, sectionsRes, yearsRes, studentsRes] = await Promise.all([
    serverFetchJson<AcademicLevel[]>('/academic-structure/levels', cookieHeader, hostHeader),
    serverFetchJson<AcademicSection[]>('/academic-structure/sections', cookieHeader, hostHeader),
    serverFetchJson<AcademicYear[]>('/academic-structure/years', cookieHeader, hostHeader),
    serverFetchJson<{ data: RawStudentApi[]; total: number }>(
      '/students?page=1&limit=10',
      cookieHeader,
      hostHeader,
    ),
  ]);

  const levels = Array.isArray(levelsRes) ? levelsRes : [];
  const sections = Array.isArray(sectionsRes) ? sectionsRes : [];
  const academicYears = Array.isArray(yearsRes) ? yearsRes : [];
  const activeYear = academicYears.find((y) => y.status === 'ACTIVE') || academicYears[0] || null;

  const rawStudents = Array.isArray(studentsRes?.data) ? studentsRes.data : [];
  const students = mapRawStudents(rawStudents, levels, sections);
  const totalStudents = studentsRes?.total ?? students.length;

  const hydratedFromServer = Boolean(
    levelsRes !== null || sectionsRes !== null || studentsRes !== null,
  );

  return {
    hydratedFromServer,
    levels,
    sections,
    academicYears,
    activeYear,
    students,
    totalStudents,
    teachers: [],
    guardians: [],
  };
}

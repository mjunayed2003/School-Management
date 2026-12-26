import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DashboardLayout from '../app/(dashboard)/layout';
import DashboardProfilePage from '../app/(dashboard)/dashboard/profile/page';
import {
  clearDashboardKpisCache,
  DashboardClientShell,
} from '../app/(dashboard)/dashboard/_components/dashboard-client-shell';
import AttendancePage from '../app/(dashboard)/dashboard/attendance/page';
import { apiClient } from '../lib/api-client';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import type { CurrentUser } from '../lib/auth/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
}));

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
}

describe('Dashboard Default English & Header Bangla Toggle', () => {
  const principalUser: CurrentUser = {
    id: 'usr-principal-1',
    name: 'Dr. Mahmudul Hasan',
    role: 'PRINCIPAL',
    permissions: ['*'],
    activeBranchId: 'br-1',
    branches: [
      {
        id: 'br-1',
        nameEn: 'Main Campus',
        nameBn: 'মূল ক্যাম্পাস',
        code: 'MAIN',
        isDefault: true,
      },
    ],
  };

  let memoryStorage: MemoryStorage;

  beforeEach(() => {
    clearDashboardKpisCache();
    memoryStorage = new MemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      value: memoryStorage,
      configurable: true,
      writable: true,
    });
  });

  it('renders dashboard shell and home in English by default with a Bangla toggle button in header', () => {
    render(
      <I18nProvider initialLocale="bn">
        <BrandingProvider>
          <AuthProvider initialUser={principalUser}>
            <DashboardLayout>
              <DashboardClientShell />
            </DashboardLayout>
          </AuthProvider>
        </BrandingProvider>
      </I18nProvider>,
    );

    // Header and sidebar render English by default even when I18nProvider starts at bn
    expect(screen.getAllByText('Smart Education').length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText('Smart Education Portal')).toBeNull();
    expect(screen.getByText('Education Management')).toBeDefined();
    expect(screen.getByText('Dashboard')).toBeDefined();
    expect(screen.getAllByText('Setup & Curriculum').length).toBeGreaterThan(0);
    expect(screen.getByText('Logout')).toBeDefined();
    expect(screen.getByText('Welcome, Dr. Mahmudul Hasan!')).toBeDefined();

    // Header toggle button invites switching to Bangla
    const toggleBtn = screen.getByTestId('dashboard-lang-toggle');
    expect(toggleBtn.textContent).toContain('বাংলা');

    // Top-right user chip navigates to /dashboard/profile
    const profileLink = screen.getByTestId('dashboard-profile-link');
    expect(profileLink.getAttribute('href')).toBe('/dashboard/profile');
  });

  it('renders /dashboard/profile with user identity and security settings link', () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      user: { status: 'ACTIVE', twoFactorEnabled: false },
    });

    render(
      <I18nProvider initialLocale="bn">
        <BrandingProvider>
          <AuthProvider
            initialUser={{
              ...principalUser,
              email: 'principal@school.edu.bd',
            }}
          >
            <DashboardLayout>
              <DashboardProfilePage />
            </DashboardLayout>
          </AuthProvider>
        </BrandingProvider>
      </I18nProvider>,
    );

    expect(screen.getAllByText('Dr. Mahmudul Hasan').length).toBeGreaterThan(0);
    expect(screen.getByText('principal@school.edu.bd')).toBeDefined();
    const securityLinks = screen
      .getAllByRole('link')
      .filter((el) => el.getAttribute('href') === '/dashboard/settings/security');
    expect(securityLinks.length).toBeGreaterThan(0);
  });

  it('switches dashboard layout and pages to Bangla on clicking the header button, and back to English on second click', () => {
    render(
      <I18nProvider initialLocale="bn">
        <BrandingProvider>
          <AuthProvider initialUser={principalUser}>
            <DashboardLayout>
              <DashboardClientShell />
            </DashboardLayout>
          </AuthProvider>
        </BrandingProvider>
      </I18nProvider>,
    );

    const toggleBtn = screen.getByTestId('dashboard-lang-toggle');

    // Switch to Bangla
    fireEvent.click(toggleBtn);

    expect(screen.getAllByText('স্মার্ট এডুকেশন').length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText('স্মার্ট এডুকেশন পোর্টাল')).toBeNull();
    expect(screen.getByText('শিক্ষা ব্যবস্থাপনা')).toBeDefined();
    expect(screen.getByText('ড্যাশবোর্ড')).toBeDefined();
    expect(screen.getByText('লগআউট')).toBeDefined();
    expect(screen.getByText('স্বাগতম, Dr. Mahmudul Hasan!')).toBeDefined();
    expect(toggleBtn.textContent).toContain('English');
    expect(memoryStorage.getItem('sc_dashboard_locale')).toBe('bn');

    // Switch back to English
    fireEvent.click(toggleBtn);

    expect(screen.getAllByText('Smart Education').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Dashboard')).toBeDefined();
    expect(screen.getByText('Welcome, Dr. Mahmudul Hasan!')).toBeDefined();
    expect(toggleBtn.textContent).toContain('বাংলা');
    expect(memoryStorage.getItem('sc_dashboard_locale')).toBe('en');
  });

  it('toggles child dashboard sub-routes (e.g. Attendance) between English default and Bangla', () => {
    render(
      <I18nProvider initialLocale="bn">
        <BrandingProvider>
          <AuthProvider initialUser={principalUser}>
            <DashboardLayout>
              <AttendancePage />
            </DashboardLayout>
          </AuthProvider>
        </BrandingProvider>
      </I18nProvider>,
    );

    // Default English on sub-route
    expect(screen.getByRole('button', { name: /Mark All Present/i })).toBeDefined();

    // Click header toggle to switch to Bangla
    fireEvent.click(screen.getByTestId('dashboard-lang-toggle'));
    expect(screen.getByRole('button', { name: /সবাইকে উপস্থিত চিহ্নিত করুন/i })).toBeDefined();
  });

  it('renders SSR-hydrated KPIs immediately without firing duplicate client API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    try {
      render(
        <I18nProvider initialLocale="bn">
          <BrandingProvider>
            <AuthProvider initialUser={principalUser}>
              <DashboardLayout>
                <DashboardClientShell
                  initialData={{
                    hydratedFromServer: true,
                    kpis: {
                      totalStudents: 245,
                      totalStaff: 18,
                      activeAdmissions: 2,
                      totalExams: 4,
                      branchesCount: 1,
                      assignedClassesCount: 5,
                      assignedSectionsCount: 10,
                      assignedSections: [],
                      activeYearName: '2026',
                      recentNotices: [{ id: 'n-1', title: 'Annual Sports Day' }],
                      loaded: true,
                    },
                  }}
                />
              </DashboardLayout>
            </AuthProvider>
          </BrandingProvider>
        </I18nProvider>,
      );

      expect(screen.getByTestId('kpi-students').textContent).toBe('245');
      expect(screen.getByTestId('kpi-staff').textContent).toBe('18');
      expect(screen.getByText('Annual Sports Day')).toBeDefined();
      const kpiCalls = getSpy.mock.calls.filter(([url]) =>
        [
          '/api/v1/students',
          '/api/v1/teachers',
          '/api/v1/hr/staff',
          '/api/v1/admissions/cycles',
          '/api/v1/exams',
          '/api/v1/notices',
          '/api/v1/academic-structure/years',
        ].some((prefix) => String(url).startsWith(prefix)),
      );
      expect(kpiCalls).toHaveLength(0);
    } finally {
      getSpy.mockRestore();
    }
  });

  it('renders dedicated Teacher Dashboard with My Students, My Classes, My Sections, and hides admin-only modules', () => {
    const teacherUser: CurrentUser = {
      id: 'usr-teacher-1',
      name: 'Md. Karim Teacher',
      role: 'TEACHER',
      permissions: [
        'attendance.read',
        'attendance.mark',
        'student.read',
        'teacher.read',
        'notice.read',
      ],
    };

    render(
      <I18nProvider initialLocale="bn">
        <BrandingProvider>
          <AuthProvider initialUser={teacherUser}>
            <DashboardLayout>
              <DashboardClientShell
                initialData={{
                  hydratedFromServer: true,
                  kpis: {
                    totalStudents: 42,
                    totalStaff: 0,
                    activeAdmissions: 0,
                    totalExams: 2,
                    branchesCount: 1,
                    assignedClassesCount: 2,
                    assignedSectionsCount: 3,
                    assignedSections: [
                      {
                        id: 'sec-1',
                        name: 'A',
                        levelId: 'lvl-1',
                        levelName: 'Class 5',
                        levelNameBn: '৫ম শ্রেণি',
                        classTeacherName: 'Md. Karim Teacher',
                      },
                    ],
                    activeYearName: '2026',
                    recentNotices: [],
                    loaded: true,
                  },
                }}
              />
            </DashboardLayout>
          </AuthProvider>
        </BrandingProvider>
      </I18nProvider>,
    );

    expect(screen.getByText('Teacher Dashboard')).toBeDefined();
    expect(screen.getByTestId('kpi-students').textContent).toBe('42');
    expect(screen.getByTestId('kpi-teacher-classes').textContent).toBe('2');
    expect(screen.getByTestId('kpi-teacher-sections').textContent).toBe('3');
    expect(screen.getByText('Class 5 — A')).toBeDefined();
    expect(screen.queryByText('Academic Setup')).toBeNull();
    expect(screen.queryByText('Payroll & Salaries')).toBeNull();
    expect(screen.queryByText('View Audit Trail')).toBeNull();
  });
});

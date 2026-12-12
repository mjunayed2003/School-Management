import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SetupPage from '../app/(dashboard)/dashboard/setup/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/setup',
  useSearchParams: () => new URLSearchParams(),
}));

const ADMIN_USER: CurrentUser = {
  id: 'usr-admin-1',
  name: 'Principal Rahman',
  role: 'PRINCIPAL',
  institutionType: 'SCHOOL',
  permissions: ['academic.manage', 'grading.manage', 'feeconfig.manage', 'branding.manage'],
};

const TEACHER_USER: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Abdullah Sir',
  role: 'TEACHER',
  permissions: ['student.read', 'marks.enter'],
};

function renderSetup(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <SetupPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Academic Setup Page (/dashboard/setup)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('denies access when user lacks setup permissions and makes zero API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderSetup(TEACHER_USER);

    expect(screen.getByText('Setup Access Restricted')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('loads real academic, grading, fee, and branding data and connects Grading tab strictly to PostgreSQL endpoints', async () => {
    let gradingInitialized = false;

    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/v1/academic-structure/years') {
        return [
          {
            id: 'yr-1',
            name: '2026',
            startDate: '2026-01-01',
            endDate: '2026-12-31',
            status: 'ACTIVE',
          },
        ];
      }
      if (url === '/api/v1/academic-structure/levels') {
        return [
          {
            id: 'lvl-1',
            name: 'Class 6',
            nameBn: '৬ষ্ঠ শ্রেণি',
            nameEn: 'Class 6',
            code: 'CLS-06',
            _count: { sections: 2 },
          },
        ];
      }
      if (url === '/api/v1/academic-structure/subjects') {
        return [
          {
            id: 'sub-1',
            name: 'Mathematics',
            nameBn: 'গণিত',
            nameEn: 'Mathematics',
            code: 'CLS-06-MATH',
            levelSubjects: [{ levelId: 'lvl-1' }],
          },
        ];
      }
      if (url === '/api/v1/academic-structure/shifts') {
        return [{ id: 'sh-1', name: 'Morning', startTime: '08:00', endTime: '13:00' }];
      }
      if (url === '/api/v1/academic-structure/sections') {
        return [
          { id: 'sec-1', levelId: 'lvl-1' },
          { id: 'sec-2', levelId: 'lvl-1' },
        ];
      }
      if (url === '/api/v1/academic-structure/plan-requests/my') {
        return [];
      }
      if (url === '/api/v1/grading/scales') {
        if (!gradingInitialized) return [];
        return [
          {
            id: 'gs-1',
            name: 'Bangladesh National GPA 5.0',
            scaleType: 'GPA_5',
            isDefault: true,
            rows: [
              {
                id: 'r1',
                letter: 'A+',
                gradePoint: 500,
                minPercentage: 8000,
                maxPercentage: 10000,
                isFail: false,
              },
              {
                id: 'r2',
                letter: 'F',
                gradePoint: 0,
                minPercentage: 0,
                maxPercentage: 3299,
                isFail: true,
              },
            ],
          },
        ];
      }
      if (url === '/api/v1/grading/policies') {
        return [];
      }
      if (url === '/api/v1/grading/scales/presets') {
        return [{ key: 'GPA_5', name: 'GPA 5.0 (NCTB)', scaleType: 'GPA_5', rowCount: 7 }];
      }
      if (url === '/api/v1/fee-structure/heads') {
        return [
          {
            id: 'fh-1',
            name: 'Monthly Tuition',
            nameEn: 'Monthly Tuition',
            code: 'TUITION',
            type: 'TUITION',
            frequency: 'MONTHLY',
          },
        ];
      }
      if (url === '/api/v1/fee-structure/plans') {
        return [
          {
            id: 'fp-1',
            name: 'Standard 2026',
            code: 'STD_2026',
            academicYearId: 'yr-1',
            isDefault: true,
            isLocked: false,
            items: [
              {
                id: 'fpi-1',
                feePlanId: 'fp-1',
                feeHeadId: 'fh-1',
                levelId: 'lvl-1',
                amount: '120000',
              },
            ],
          },
        ];
      }
      if (url === '/api/v1/branding') {
        return {
          institutionNameBn: 'গ্রিনভ্যালি হাই স্কুল',
          institutionNameEn: 'Green Valley High School',
          primaryColor: '#2E7D32',
          secondaryColor: '#43A047',
        };
      }
      if (url.startsWith('/api/v1/academic-structure/templates/preview/')) {
        return {
          institutionType: 'MADRASA',
          levels: [{ code: 'EBT-01', name: 'Ebtedayee 1' }],
          subjects: [{ code: 'ARB-101', nameEn: 'Arabic' }],
          shifts: [{ name: 'Morning', startTime: '08:00', endTime: '13:00' }],
        };
      }
      return [];
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url: string) => {
      if (url === '/api/v1/grading/scales/preset/GPA_5') {
        gradingInitialized = true;
        return { id: 'gs-1' };
      }
      return { success: true };
    });

    renderSetup(ADMIN_USER);

    await waitFor(() => {
      expect(screen.getByTestId('setup-active-year').textContent).toBe('2026');
    });

    expect(screen.getByTestId('setup-levels-count').textContent).toBe('1 / 2');
    expect(screen.getByTestId('setup-grading-scale').textContent).toBe('Unconfigured');
    expect(screen.getByTestId('setup-fee-plan').textContent).toBe('Standard 2026');

    // PeopleDesk green button styling verified
    const addClassBtn = screen.getByRole('button', { name: /\+ Add Class/i });
    expect(addClassBtn.className).toContain('bg-[#2E7D32]');
    expect(addClassBtn.className).toContain('rounded-none');

    // Switch to Grading tab: must show empty DB state (NO fake hardcoded rows)
    fireEvent.click(screen.getByRole('button', { name: /Grading Scale & Policy/i }));
    expect(screen.getByText('No grade scales configured in database')).toBeTruthy();

    // Initialize real GPA_5 scale via backend endpoint
    fireEvent.click(
      screen.getByRole('button', { name: /\+ Initialize Bangladesh Board GPA 5.0/i }),
    );

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/grading/scales/preset/GPA_5', {});
    });

    await waitFor(() => {
      expect(screen.getByText('5.00')).toBeTruthy();
      expect(screen.getByText(/80\.00%/)).toBeTruthy();
    });

    // Switch to Templates tab & check live preview fetch
    fireEvent.click(screen.getByRole('button', { name: /Curriculum Templates/i }));
    fireEvent.click(screen.getByText('Madrasa / Dakhil'));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/api/v1/academic-structure/templates/preview/MADRASA');
    });

    // Switch to Fees tab & verify poisha->taka rendering (120000 poisha -> ৳1,200)
    fireEvent.click(screen.getByRole('button', { name: /Fee Heads & Plans/i }));
    expect(screen.getByText(/1,200/)).toBeTruthy();
  });

  it('saves branding details cleanly via PUT /api/v1/branding', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/v1/branding') {
        return {
          institutionNameBn: 'বাংলা নাম',
          institutionNameEn: 'Campus One',
          primaryColor: '#2E7D32',
          secondaryColor: '#43A047',
          eiin: '108234',
        };
      }
      return [];
    });

    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({ success: true });

    renderSetup(ADMIN_USER);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Branding Settings/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Branding Settings/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('Campus One')).toBeTruthy();
    });

    fireEvent.change(screen.getByDisplayValue('Campus One'), { target: { value: 'Campus Two' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Branding' }));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith('/api/v1/branding', {
        institutionNameBn: 'বাংলা নাম',
        institutionNameEn: 'Campus Two',
        primaryColor: '#2E7D32',
        secondaryColor: '#43A047',
        address: null,
        phone: null,
        email: null,
        website: null,
        eiin: '108234',
      });
    });
  });
});

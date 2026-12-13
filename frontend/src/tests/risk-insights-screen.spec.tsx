import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import StudentRiskInsightsPage from '../app/(dashboard)/dashboard/insights/risk/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/insights/risk',
  useSearchParams: () => new URLSearchParams(),
}));

const TEACHER_USER: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Teacher Rahman',
  role: 'TEACHER',
  permissions: ['insights.read'],
};

const GUARDIAN_USER: CurrentUser = {
  id: 'usr-guardian-1',
  name: 'Guardian',
  role: 'GUARDIAN',
  permissions: ['student.read'],
};

function renderRiskPage(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <StudentRiskInsightsPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Student Risk Insights Dashboard Page (/dashboard/insights/risk)', () => {
  afterEach(() => {
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('denies access without insights.read and makes zero API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderRiskPage(GUARDIAN_USER);

    expect(screen.getByText('Risk Insights Access Restricted')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('renders real Prisma overallRiskScore, loads section filters and class analytics, and recalculates snapshots', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/students?')) {
        return {
          data: [
            {
              id: 'stu-1',
              studentCode: 'STD-101',
              nameEn: 'Ayesha Siddika',
              currentLevelId: 'lvl-9',
              currentSectionId: 'sec-9a',
            },
          ],
        };
      }
      if (url === '/api/v1/academic-structure/levels') {
        return [{ id: 'lvl-9', nameEn: 'Class 9' }];
      }
      if (url === '/api/v1/academic-structure/sections') {
        return [{ id: 'sec-9a', name: 'Section A', levelId: 'lvl-9' }];
      }
      if (url === '/api/v1/ai/insights/risk/stu-1') {
        return {
          studentId: 'stu-1',
          riskLevel: 'HIGH',
          overallRiskScore: 78,
          factors: [
            {
              factor: 'ATTENDANCE_DROP',
              explanation: 'attendance dropped 22 percent over 4 weeks',
              score: 55,
            },
          ],
          calculatedAt: '2026-12-10T08:00:00.000Z',
        };
      }
      if (url.startsWith('/api/v1/ai/insights/class/lvl-9')) {
        return {
          classLevelId: 'lvl-9',
          totalStudents: 1,
          highRiskStudentCount: 1,
          mediumRiskStudentCount: 0,
          lowRiskStudentCount: 0,
          weakTopics: [
            {
              topic: 'Algebra',
              totalQuestions: 10,
              avgDifficultyIndex: 0.35,
              recommendation: 'Targeted algebra revision needed.',
            },
          ],
        };
      }
      return [];
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      studentId: 'stu-1',
      riskLevel: 'MEDIUM',
      overallRiskScore: 42,
      factors: [
        {
          factor: 'ATTENDANCE_DROP',
          explanation: 'attendance dropped 15 percent over 4 weeks',
          score: 37.5,
        },
      ],
      calculatedAt: '2026-12-12T08:00:00.000Z',
    });

    renderRiskPage(TEACHER_USER);

    await waitFor(() => {
      expect(screen.getByTestId('risk-score-stu-1').textContent).toBe('78/100');
      expect(screen.getByTestId('risk-high-count').textContent).toBe('1');
      expect(screen.getByText(/attendance dropped 22 percent over 4 weeks/)).toBeTruthy();
    });

    expect(screen.getByText('Refresh').className).toContain('rounded-none');

    // Select Class 9 to fetch class analytics + sections
    fireEvent.change(screen.getByLabelText('Class / Level'), { target: { value: 'lvl-9' } });
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/api/v1/ai/insights/class/lvl-9');
      expect(screen.getByText('Targeted algebra revision needed.')).toBeTruthy();
    });

    // Recalculate Risk updates score cleanly
    fireEvent.click(screen.getByText('Recalculate Risk'));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/ai/insights/risk/compute/stu-1', {});
      expect(screen.getByTestId('risk-score-stu-1').textContent).toBe('42/100');
    });
  });
});

import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AiGeneratorDashboardPage from '../app/(dashboard)/dashboard/ai/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/ai',
  useSearchParams: () => new URLSearchParams(),
}));

const TEACHER_USER: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Teacher Rahman',
  role: 'TEACHER',
  permissions: ['ai.use', 'ai.review'],
};

const PRINCIPAL_ADMIN: CurrentUser = {
  id: 'usr-principal-1',
  name: 'Principal Karim',
  role: 'PRINCIPAL',
  permissions: ['ai.use', 'ai.review', 'ai.admin'],
};

const STUDENT_USER: CurrentUser = {
  id: 'usr-student-1',
  name: 'Student',
  role: 'STUDENT',
  permissions: ['student.read'],
};

function renderAiPage(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <AiGeneratorDashboardPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('AI Generator Dashboard Page (/dashboard/ai)', () => {
  afterEach(() => {
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('denies access when user lacks ai.use and makes zero API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderAiPage(STUDENT_USER);

    expect(screen.getByText('AI Generator Access Restricted')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('skips admin usage/settings calls for teachers, renders backend PENDING_REVIEW nested questions, enforces PiiGuard, and approves lesson plan drafts', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/ai/drafts')) {
        return {
          items: [
            {
              id: 'draft-q-1',
              type: 'QUESTION',
              status: 'PENDING_REVIEW',
              title: 'AI Generated Questions: Kinematics',
              content: {
                questions: [
                  {
                    type: 'MCQ',
                    difficulty: 'MEDIUM',
                    points: 2,
                    questionText: 'What is the SI unit of velocity?',
                    options: [
                      { id: 'opt-1', text: 'm/s' },
                      { id: 'opt-2', text: 'kg' },
                    ],
                    answerKey: { correctOptionIds: ['opt-1'] },
                  },
                ],
              },
              createdAt: '2026-12-10T09:00:00.000Z',
            },
            {
              id: 'draft-lp-1',
              type: 'LESSON_PLAN',
              status: 'PENDING_REVIEW',
              title: 'Newton Laws Lesson Plan',
              content: {
                title: 'Newton Laws Lesson Plan',
                durationMinutes: 45,
                starterActivity: 'Demonstrate inertia using a coin on card.',
                assessmentMethod: '5-minute exit ticket quiz',
              },
              createdAt: '2026-12-10T10:00:00.000Z',
            },
          ],
          meta: { total: 2, totalItems: 2, page: 1, limit: 50, totalPages: 1 },
        };
      }
      if (url === '/api/v1/academic-structure/levels') {
        return [{ id: 'lvl-9', name: 'Class 9' }];
      }
      if (url === '/api/v1/academic-structure/subjects') {
        return [{ id: 'sub-phy', nameEn: 'Physics' }];
      }
      return [];
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });

    renderAiPage(TEACHER_USER);

    await waitFor(() => {
      expect(screen.getByTestId('ai-pending-count').textContent).toBe('2');
      expect(screen.getByText('What is the SI unit of velocity?')).toBeTruthy();
      expect(screen.getByText(/m\/s/)).toBeTruthy();
    });

    expect(getSpy).not.toHaveBeenCalledWith('/api/v1/ai/usage');
    expect(getSpy).not.toHaveBeenCalledWith('/api/v1/ai/settings');
    expect(screen.queryByText('Governance & Usage')).toBeNull();
    expect(screen.getByText('Refresh').className).toContain('rounded-none');

    // Block PII prompt locally
    fireEvent.change(screen.getByLabelText(/Chapter \/ Topic/i), {
      target: { value: 'Student phone 01711000001 kinematics' },
    });
    fireEvent.click(screen.getByText('✨ Generate Questions (Draft)'));
    expect(screen.getByText(/Generation blocked by PiiGuard/i)).toBeTruthy();
    expect(postSpy).not.toHaveBeenCalled();

    // Clean prompt generates draft
    fireEvent.change(screen.getByLabelText(/Chapter \/ Topic/i), {
      target: { value: 'Kinematics Equations' },
    });
    fireEvent.click(screen.getByText('✨ Generate Questions (Draft)'));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/ai/questions/generate',
        expect.objectContaining({
          subjectId: 'sub-phy',
          levelId: 'lvl-9',
          topic: 'Kinematics Equations',
        }),
      );
    });

    // Switch to Lesson Plan tab and approve LESSON_PLAN draft
    fireEvent.click(screen.getByText('Lesson Plan Generator (1)'));
    await waitFor(() => {
      expect(screen.getByText('Newton Laws Lesson Plan')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Approve Lesson Plan'));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/ai/drafts/draft-lp-1/approve', {});
    });
  });

  it('loads AI usage & governance settings for AI admins and saves cap updates', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/ai/drafts')) return { items: [], meta: { total: 0 } };
      if (url === '/api/v1/ai/usage') {
        return {
          currentMonth: '2026-12',
          totalRequests: 8,
          totalTokens: 12000,
          totalCostUsdCents: 420,
          monthlyCostCapUsdCents: 2500,
          isAiEnabled: true,
        };
      }
      if (url === '/api/v1/ai/settings') {
        return {
          isAiEnabled: true,
          isRiskIndicatorEnabled: true,
          monthlyCostCapUsdCents: 2500,
          rateLimitPerMinute: 30,
        };
      }
      return [];
    });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
      isAiEnabled: true,
      isRiskIndicatorEnabled: true,
      monthlyCostCapUsdCents: 3500,
      rateLimitPerMinute: 30,
    });

    renderAiPage(PRINCIPAL_ADMIN);

    await waitFor(() => {
      expect(screen.getByTestId('ai-usage-summary').textContent).toBe('$4.20 / $25.00');
    });

    fireEvent.click(screen.getByText('Governance & Usage'));
    fireEvent.change(screen.getByLabelText(/Monthly Cost Cap/i), { target: { value: '3500' } });
    fireEvent.click(screen.getByText('Save AI Settings'));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        '/api/v1/ai/settings',
        expect.objectContaining({ monthlyCostCapUsdCents: 3500 }),
      );
    });
  });
});

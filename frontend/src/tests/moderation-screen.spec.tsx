import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ModerationDashboardPage from '../app/(dashboard)/dashboard/moderation/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/moderation',
  useSearchParams: () => new URLSearchParams(),
}));

const MODERATOR_USER: CurrentUser = {
  id: 'usr-principal-1',
  name: 'Principal Rahman',
  role: 'PRINCIPAL',
  permissions: ['messaging.moderate', 'message.read'],
};

const TEACHER_USER: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Abdullah Sir',
  role: 'TEACHER',
  permissions: ['message.read', 'message.send'],
};

function renderModeration(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <ModerationDashboardPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Moderation Dashboard Page (/dashboard/moderation)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('denies access when user lacks messaging.moderate permission and makes no API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderModeration(TEACHER_USER);

    expect(screen.getByText('Moderation Access Restricted')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('loads real moderation queue, renders summary KPIs, and supports status filter & search', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/messaging/moderation/queue')) {
        if (url.includes('status=ACTION_TAKEN')) {
          return {
            data: [
              {
                id: 'rep-2',
                reason: 'Harassment',
                status: 'ACTION_TAKEN',
                actionTaken: 'USER_BLOCKED',
                createdAt: '2026-12-10T10:00:00.000Z',
                reporter: { id: 'u2', fullName: 'Tasnim Maam', role: 'TEACHER' },
                message: {
                  id: 'm2',
                  content: 'Previously blocked abuse text',
                  senderUserId: 'u9',
                  sender: { id: 'u9', fullName: 'Guardian X', role: 'GUARDIAN' },
                },
              },
            ],
            meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
            summary: { pending: 1, reviewed: 0, actionTaken: 2, dismissed: 3, total: 6 },
          };
        }

        return {
          data: [
            {
              id: 'rep-1',
              reason: 'AUTOMATED_PROFANITY_FILTER',
              details: 'Flagged terms: idiot',
              status: 'PENDING',
              createdAt: '2026-12-11T09:30:00.000Z',
              reporter: { id: 'u-sys', fullName: 'Safety Engine', role: 'SYSTEM' },
              message: {
                id: 'm1',
                content: 'You are an idiot teacher',
                senderUserId: 'u-g1',
                abuseFlags: ['idiot'],
                sender: { id: 'u-g1', fullName: 'Sultana Guardian', role: 'GUARDIAN' },
              },
            },
          ],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
          summary: { pending: 1, reviewed: 0, actionTaken: 2, dismissed: 3, total: 6 },
        };
      }

      if (url === '/api/v1/messaging/config') {
        return {
          quietHoursEnabled: true,
          quietHoursStartUtc: '16:00',
          quietHoursEndUtc: '01:00',
          retentionDays: 365,
          allowStudentMessaging: false,
          profanityFilterEnabled: true,
          customBlockedWords: ['badword'],
        };
      }

      return {};
    });

    renderModeration(MODERATOR_USER);

    await waitFor(() => {
      expect(screen.getByTestId('moderation-report-rep-1')).toBeTruthy();
    });

    expect(screen.getByTestId('summary-pending-count').textContent).toBe('1');
    expect(screen.getByTestId('summary-action-count').textContent).toBe('2');
    expect(screen.getByTestId('summary-dismissed-count').textContent).toBe('3');
    expect(screen.getByTestId('summary-total-count').textContent).toBe('6');
    expect(screen.getByText(/You are an idiot teacher/)).toBeTruthy();
    expect(screen.getByText(/Sultana Guardian/)).toBeTruthy();

    // Verify PeopleDesk green button styling
    const takeActionBtn = screen.getByRole('button', { name: /Take Action/i });
    expect(takeActionBtn.className).toContain('bg-[#2E7D32]');
    expect(takeActionBtn.className).toContain('rounded-none');

    // Switch filter to Action Taken
    fireEvent.click(screen.getByRole('button', { name: 'Action Taken' }));
    await waitFor(() => {
      expect(screen.getByTestId('moderation-report-rep-2')).toBeTruthy();
    });

    // Submit search
    const searchInput = screen.getByPlaceholderText(/Search reason, sender, or content/i);
    fireEvent.change(searchInput, { target: { value: 'Harassment' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/v1/messaging/moderation/queue?status=ACTION_TAKEN&page=1&limit=20&search=Harassment',
        ),
      );
    });
  });

  it('submits moderation action with notes and dismisses report via real endpoints', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/messaging/moderation/queue')) {
        return {
          data: [
            {
              id: 'rep-10',
              reason: 'Threats',
              status: 'PENDING',
              createdAt: '2026-12-11T09:30:00.000Z',
              message: {
                id: 'm10',
                content: 'Threatening message',
                senderUserId: 'u-g2',
                sender: { id: 'u-g2', fullName: 'Sender Two', role: 'GUARDIAN' },
              },
            },
          ],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
          summary: { pending: 1, reviewed: 0, actionTaken: 0, dismissed: 0, total: 1 },
        };
      }
      if (url === '/api/v1/messaging/config') {
        return {
          quietHoursEnabled: true,
          quietHoursStartUtc: '16:00',
          quietHoursEndUtc: '01:00',
          retentionDays: 365,
          allowStudentMessaging: false,
          profanityFilterEnabled: true,
          customBlockedWords: [],
        };
      }
      return {};
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });

    renderModeration(MODERATOR_USER);

    await waitFor(() => {
      expect(screen.getByTestId('moderation-report-rep-10')).toBeTruthy();
    });

    // Open modal & submit USER_BLOCKED action
    fireEvent.click(screen.getByRole('button', { name: /Take Action/i }));
    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'USER_BLOCKED' } });
    const notesBox = screen.getByPlaceholderText(/audit log/i);
    fireEvent.change(notesBox, { target: { value: 'Confirmed threat, account blocked' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Action' }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/messaging/moderation/reports/rep-10/review', {
        status: 'ACTION_TAKEN',
        actionTaken: 'USER_BLOCKED',
        notes: 'Confirmed threat, account blocked',
      });
    });

    // Dismiss action
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/messaging/moderation/reports/rep-10/review', {
        status: 'DISMISSED',
        actionTaken: 'NONE',
      });
    });
  });

  it('loads and saves tenant messaging safety policy via PUT /api/v1/messaging/config', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/messaging/moderation/queue')) {
        return {
          data: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
          summary: { pending: 0, reviewed: 0, actionTaken: 0, dismissed: 0, total: 0 },
        };
      }
      if (url === '/api/v1/messaging/config') {
        return {
          quietHoursEnabled: true,
          quietHoursStartUtc: '16:00',
          quietHoursEndUtc: '01:00',
          retentionDays: 365,
          allowStudentMessaging: false,
          profanityFilterEnabled: true,
          customBlockedWords: ['spamword'],
        };
      }
      return {};
    });

    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
      quietHoursEnabled: true,
      quietHoursStartUtc: '16:00',
      quietHoursEndUtc: '01:00',
      retentionDays: 730,
      allowStudentMessaging: true,
      profanityFilterEnabled: true,
      customBlockedWords: ['spamword', 'phishing'],
    });

    renderModeration(MODERATOR_USER);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Safety & Quiet Hours/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Safety & Quiet Hours/i }));

    await waitFor(() => {
      expect(screen.getByText('Safety & Quiet Hours Configuration')).toBeTruthy();
    });

    const studentToggle = screen.getByLabelText(/Allow Direct Student Messaging/i);
    fireEvent.click(studentToggle);

    const retentionInput = screen.getByDisplayValue('365');
    fireEvent.change(retentionInput, { target: { value: '730' } });

    const wordsBox = screen.getByDisplayValue('spamword');
    fireEvent.change(wordsBox, { target: { value: 'spamword, phishing' } });

    fireEvent.click(screen.getByRole('button', { name: 'Save Safety Policy' }));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith('/api/v1/messaging/config', {
        quietHoursEnabled: true,
        quietHoursStartUtc: '16:00',
        quietHoursEndUtc: '01:00',
        retentionDays: 730,
        allowStudentMessaging: true,
        profanityFilterEnabled: true,
        customBlockedWords: ['spamword', 'phishing'],
      });
    });
  });
});

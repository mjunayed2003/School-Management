import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { NotificationsClient } from '../app/(dashboard)/dashboard/notifications/_components/notifications-client';
import type { NotificationsInitialData } from '../app/(dashboard)/dashboard/notifications/_components/server-data';
import { calculateSmsSegments } from '../app/(dashboard)/dashboard/notifications/_components/types';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { ApiClientError, apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/notifications',
  useSearchParams: () => new URLSearchParams(),
}));

const ADMIN: CurrentUser = {
  id: 'usr-admin-1',
  name: 'Admin',
  role: 'ADMIN',
  permissions: ['notification.read', 'notification.send', 'wallet.manage'],
};

const READ_ONLY: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Teacher',
  role: 'TEACHER',
  permissions: ['notification.read'],
};

const STUDENT: CurrentUser = {
  id: 'usr-stu-1',
  name: 'Student',
  role: 'STUDENT',
  permissions: [],
};

function renderPage(user: CurrentUser, initialData?: NotificationsInitialData) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <NotificationsClient initialData={initialData} />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Notifications & SMS Gateway Page (/dashboard/notifications)', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('blocks users without notification.read and fires zero API requests', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    renderPage(STUDENT);
    expect(screen.getByText(/Access Restricted/i)).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('skips wallet API calls and hides top-up / create-template actions for read-only users', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    renderPage(READ_ONLY);

    await waitFor(() => {
      const paths = getSpy.mock.calls.map(([p]) => String(p));
      expect(paths).toContain('/api/v1/notifications/templates');
      expect(paths).toContain('/api/v1/notifications/logs?limit=50');
      expect(paths.some((p) => p.includes('/wallet'))).toBe(false);
    });
    expect(screen.queryByTestId('wallet-topup-submit-btn')).toBeNull();

    fireEvent.click(screen.getByText(/Templates & Segment Calculator/i));
    expect(screen.queryByTestId('new-template-btn')).toBeNull();
  });

  it('calculates GSM-7 and Bangla Unicode UCS-2 SMS segments accurately', () => {
    expect(calculateSmsSegments('')).toEqual({ isUnicode: false, charCount: 0, segmentsCount: 0 });
    expect(calculateSmsSegments('A'.repeat(160))).toEqual({
      isUnicode: false,
      charCount: 160,
      segmentsCount: 1,
    });
    expect(calculateSmsSegments('A'.repeat(161))).toEqual({
      isUnicode: false,
      charCount: 161,
      segmentsCount: 2,
    });
    expect(calculateSmsSegments('আ'.repeat(70))).toEqual({
      isUnicode: true,
      charCount: 70,
      segmentsCount: 1,
    });
    expect(calculateSmsSegments('আ'.repeat(71))).toEqual({
      isUnicode: true,
      charCount: 71,
      segmentsCount: 2,
    });
  });

  it('supports wallet top-up in integer poisha, template creation, and masked delivery logs', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path === '/api/v1/notifications/wallet') {
        return {
          walletId: 'w-1',
          balancePoisha: 35000,
          currency: 'BDT',
          lowBalanceThresholdPoisha: 5000,
        };
      }
      if (path.includes('/wallet/topup-requests')) {
        return {
          items: [
            {
              id: 'req-1',
              tenantId: 't-1',
              requestedBy: 'usr-admin-1',
              amountPoisha: 100000,
              paymentMethod: 'BKASH',
              transactionId: 'BKS9A8X2KP',
              senderNumberMasked: '017****5678',
              note: 'Monthly SMS',
              status: 'PENDING',
              reviewedBy: null,
              reviewedAt: null,
              reviewNote: null,
              createdAt: '2026-12-02T10:00:00Z',
              updatedAt: '2026-12-02T10:00:00Z',
            },
          ],
        };
      }
      if (path.includes('/wallet/ledger')) {
        return {
          data: [
            {
              id: 'led-1',
              type: 'CREDIT',
              amountPoisha: 50000,
              description: 'Initial recharge',
              referenceId: 'TRX-1',
              createdAt: '2026-12-01T10:00:00Z',
            },
          ],
        };
      }
      if (path.includes('/templates')) {
        return [];
      }
      if (path.includes('/logs')) {
        return [
          {
            id: 'log-1',
            channel: 'SMS',
            recipientMasked: '017****5678',
            segmentCount: 1,
            status: 'DELIVERED',
            createdAt: '2026-12-02T10:00:00Z',
          },
        ];
      }
      return [];
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });

    renderPage(ADMIN);

    await waitFor(() =>
      expect(screen.getByTestId('wallet-balance-value').textContent).toContain('350.00'),
    );

    fireEvent.change(screen.getByPlaceholderText('BKS9A8X2KP'), {
      target: { value: 'BKS998877' },
    });
    fireEvent.change(screen.getByPlaceholderText('017XXXXXXXX'), {
      target: { value: '01711223344' },
    });
    fireEvent.click(screen.getByTestId('wallet-topup-submit-btn'));
    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/notifications/wallet/topup-requests',
        expect.objectContaining({
          amountPoisha: 100000,
          paymentMethod: 'BKASH',
          transactionId: 'BKS998877',
          senderNumber: '01711223344',
        }),
      ),
    );
    expect(screen.getByTestId('topup-requests-table').textContent).toContain('BKS9A8X2KP');

    // Templates tab + create template
    fireEvent.click(screen.getByText(/Templates & Segment Calculator/i));
    fireEvent.click(screen.getByTestId('new-template-btn'));
    fireEvent.change(screen.getByPlaceholderText('ABSENCE_ALERT'), {
      target: { value: 'fee_due' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Dear Guardian, {{student_name}} was absent on {{date}}.'),
      { target: { value: 'Fee due for {{student_name}}' } },
    );
    fireEvent.click(screen.getByTestId('submit-template-btn'));

    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/notifications/templates',
        expect.objectContaining({
          code: 'FEE_DUE',
          channel: 'SMS',
          body: 'Fee due for {{student_name}}',
        }),
      ),
    );

    // Logs tab shows masked recipient
    fireEvent.click(screen.getByText(/SMS Delivery Logs/i));
    await waitFor(() => {
      expect(screen.getByText('017****5678')).toBeTruthy();
      expect(screen.getByText('DELIVERED')).toBeTruthy();
    });
  });

  it('displays clear inline errors under invalid top-up inputs and clears them on edit', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });

    renderPage(ADMIN);

    await waitFor(() => expect(screen.getByTestId('wallet-topup-submit-btn')).toBeTruthy());

    fireEvent.change(screen.getByLabelText(/Amount Sent \(BDT\)/i), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByPlaceholderText('BKS9A8X2KP'), {
      target: { value: 'AB 1' },
    });
    fireEvent.change(screen.getByPlaceholderText('017XXXXXXXX'), {
      target: { value: '123' },
    });

    fireEvent.click(screen.getByTestId('wallet-topup-submit-btn'));

    expect(postSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('topup-error-amountBDT').textContent).toContain('Minimum recharge');
    expect(screen.getByTestId('topup-error-transactionId').textContent).toContain(
      'only contain letters, numbers',
    );
    expect(screen.getByTestId('topup-error-senderNumber').textContent).toContain(
      'at least 6 characters',
    );
    expect(screen.getByPlaceholderText('017XXXXXXXX').getAttribute('aria-invalid')).toBe('true');

    // Editing clears that specific field's inline error immediately
    fireEvent.change(screen.getByPlaceholderText('017XXXXXXXX'), {
      target: { value: '01711223344' },
    });
    expect(screen.queryByTestId('topup-error-senderNumber')).toBeNull();
  });

  it('maps server-side 400 validation errors directly under the corresponding inputs', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      new ApiClientError({
        status: 400,
        code: 'VALIDATION_ERROR',
        requestId: 'req-val-123',
        userMessage: 'Validation failed',
        validationErrors: [
          {
            field: 'senderNumber',
            message: 'Sender number / account must be at least 6 characters',
          },
          {
            field: 'amountPoisha',
            message: 'Minimum recharge amount is 10 BDT (1000 poisha)',
          },
        ],
      }),
    );

    renderPage(ADMIN);

    await waitFor(() => expect(screen.getByTestId('wallet-topup-submit-btn')).toBeTruthy());

    fireEvent.change(screen.getByPlaceholderText('BKS9A8X2KP'), {
      target: { value: 'BKS998877' },
    });
    fireEvent.change(screen.getByPlaceholderText('017XXXXXXXX'), {
      target: { value: '01711223344' },
    });
    fireEvent.click(screen.getByTestId('wallet-topup-submit-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('topup-error-senderNumber').textContent).toContain(
        'Sender number / account must be at least 6 characters',
      );
      expect(screen.getByTestId('topup-error-amountBDT').textContent).toContain(
        'Minimum recharge amount is 10 BDT',
      );
    });
  });

  it('hydrates from SSR initialData with zero client GET calls on mount', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    renderPage(ADMIN, {
      hydratedFromServer: true,
      walletBalancePoisha: 75000,
      ledgerHistory: [],
      topupRequests: [],
      templates: [],
      sendLogs: [],
    });

    expect(screen.getByTestId('wallet-balance-value').textContent).toContain('750.00');
    expect(getSpy).not.toHaveBeenCalled();
  });
});

import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import WebhooksSettingsPage from '../app/(dashboard)/dashboard/settings/webhooks/page';
import { validateWebhookUrl } from '../app/(dashboard)/dashboard/settings/webhooks/_components/types';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/settings/webhooks',
  useSearchParams: () => new URLSearchParams(),
}));

const ADMIN: CurrentUser = {
  id: 'usr-admin-1',
  name: 'Admin',
  role: 'ADMIN',
  permissions: ['webhook.manage'],
};
const TEACHER: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Teacher',
  role: 'TEACHER',
  permissions: ['student.read'],
};

const ENDPOINT = {
  id: 'ep-1',
  url: 'https://erp.school-gateway.com/hooks',
  description: 'ERP Sync',
  events: ['student.created', 'payment.received'],
  isActive: true,
  failureCount: 0,
  createdAt: '2026-12-01T00:00:00Z',
};

function renderPage(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <WebhooksSettingsPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Webhooks Settings Page (/dashboard/settings/webhooks)', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('blocks users without webhook.manage and fires zero API requests', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    renderPage(TEACHER);
    expect(screen.getByText(/Access Denied/i)).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('validates HTTPS and blocks loopback/metadata SSRF URLs on the client', () => {
    const bi = (en: string) => en;
    expect(validateWebhookUrl('http://example.com/hook', bi)).toMatch(/HTTPS/i);
    expect(validateWebhookUrl('https://localhost:8080/hook', bi)).toMatch(/SSRF/i);
    expect(validateWebhookUrl('https://127.0.0.1/hook', bi)).toMatch(/SSRF/i);
    expect(validateWebhookUrl('https://169.254.169.254/latest/meta-data', bi)).toMatch(/SSRF/i);
    expect(validateWebhookUrl('https://erp.school-gateway.com/hooks', bi)).toBeNull();
  });

  it('registers endpoint with allowlisted fields, shows secret once, and wipes on close', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      id: 'ep-new',
      url: 'https://erp.school-gateway.com/hooks',
      secret: 'whsec_1234567890abcdef1234567890abcdef',
    });

    renderPage(ADMIN);
    await waitFor(() => expect(screen.getByTestId('create-webhook-btn')).toBeTruthy());
    fireEvent.click(screen.getByTestId('create-webhook-btn'));
    fireEvent.change(screen.getByPlaceholderText('https://your-server.com/api/webhooks'), {
      target: { value: 'https://erp.school-gateway.com/hooks' },
    });
    fireEvent.click(screen.getByTestId('submit-create-webhook-btn'));

    await waitFor(() => expect(screen.getByTestId('show-once-webhook-secret-dialog')).toBeTruthy());
    const body = postSpy.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(['events', 'url']);
    expect(
      (screen.getByTestId('webhook-plaintext-secret-value') as HTMLInputElement).value,
    ).toMatch(/^whsec_/);
    fireEvent.click(screen.getByTestId('close-webhook-secret-dialog-btn'));
    expect(screen.queryByTestId('webhook-plaintext-secret-value')).toBeNull();
  });

  it('rotates signing secret, dispatches targeted test event, and toggles active status', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.endsWith('/deliveries')) {
        return [
          {
            id: 'del-1',
            endpointId: 'ep-1',
            endpoint: { url: ENDPOINT.url },
            eventType: 'student.created',
            status: 'DELIVERED',
            statusCode: 200,
            requestDurationMs: 85,
            attemptNumber: 1,
            createdAt: '2026-12-05T10:05:00Z',
          },
        ];
      }
      return [ENDPOINT];
    });
    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (path: string) => {
      if (path.endsWith('/rotate-secret')) {
        return { endpointId: 'ep-1', newSecret: 'whsec_rotatedsecret1234567890abcdef' };
      }
      return { success: true, deliveredToEndpointsCount: 1 };
    });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({ ...ENDPOINT, isActive: false });

    renderPage(ADMIN);
    await waitFor(() => expect(screen.getByTestId('test-webhook-ep-1')).toBeTruthy());

    // Send targeted test event
    fireEvent.click(screen.getByTestId('test-webhook-ep-1'));
    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith('/api/v1/integrations/webhooks/ep-1/test', {
        eventType: 'student.created',
      }),
    );

    // Rotate secret
    fireEvent.click(screen.getByTestId('rotate-webhook-ep-1'));
    fireEvent.click(screen.getByTestId('confirm-rotate-webhook-secret-btn'));
    await waitFor(() => expect(screen.getByTestId('show-once-webhook-secret-dialog')).toBeTruthy());
    expect(postSpy).toHaveBeenCalledWith('/api/v1/integrations/webhooks/ep-1/rotate-secret', {});
    fireEvent.click(screen.getByTestId('close-webhook-secret-dialog-btn'));

    // Toggle active
    fireEvent.click(screen.getByTestId('toggle-webhook-ep-1'));
    await waitFor(() =>
      expect(putSpy).toHaveBeenCalledWith('/api/v1/integrations/webhooks/ep-1', {
        isActive: false,
      }),
    );

    // Switch to delivery logs tab and verify DELIVERED status renders
    fireEvent.click(screen.getByText(/Delivery History Logs/i));
    await waitFor(() => {
      expect(screen.getByText('DELIVERED')).toBeTruthy();
      expect(screen.getByText('200 OK')).toBeTruthy();
    });
  });
});

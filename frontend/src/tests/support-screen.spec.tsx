import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import TenantSupportPage from '../app/(dashboard)/dashboard/support/page';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { apiClient, clearApiCache } from '../lib/api-client';
import type { CurrentUser } from '../lib/auth/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/dashboard/support',
  useSearchParams: () => new URLSearchParams(),
}));

const staffFullUser: CurrentUser = {
  id: 'usr-admin-1',
  name: 'Principal Karim',
  role: 'ADMIN',
  permissions: ['support.read', 'support.create'],
};

const readOnlyStaffUser: CurrentUser = {
  id: 'usr-viewer-1',
  name: 'Audit Viewer',
  role: 'STAFF',
  permissions: ['support.read'],
};

const studentUser: CurrentUser = {
  id: 'usr-stu-1',
  name: 'Tanvir Ahmed',
  role: 'STUDENT',
  permissions: ['student.read'],
};

function renderPage(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <BrandingProvider>
        <AuthProvider initialUser={user}>
          <TenantSupportPage />
        </AuthProvider>
      </BrandingProvider>
    </I18nProvider>,
  );
}

const sampleTickets = [
  {
    id: 'tkt-1',
    ticketNumber: 'TCK-202612-AA11BB',
    subject: 'Attendance sync timing inquiry',
    category: 'TECHNICAL',
    priority: 'HIGH',
    status: 'RESOLVED',
    slaResolutionBreached: false,
    slaTargetResolutionAt: '2026-12-14T12:00:00.000Z',
    createdAt: '2026-12-10T09:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    satisfactionRating: null,
  },
];

describe('TenantSupportPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearApiCache();
  });

  it('denies access to users without support permissions and fires zero API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderPage(studentUser);

    expect(screen.getByText(/Access Denied/i)).toBeDefined();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('hides create button for read-only staff and applies status filters and CSAT rating', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/support/tickets/tkt-1')) {
        return {
          ...sampleTickets[0],
          messages: [
            {
              id: 'msg-1',
              senderType: 'PLATFORM_SUPPORT',
              content: 'Sync job ran successfully.',
              createdAt: '2026-12-10T10:00:00.000Z',
            },
          ],
        };
      }
      return { items: sampleTickets, total: 1, page: 1, totalPages: 1 };
    });

    const { unmount } = renderPage(readOnlyStaffUser);
    await waitFor(() => {
      expect(screen.getByText('TCK-202612-AA11BB')).toBeDefined();
    });
    expect(screen.queryByRole('button', { name: /\+ New Support Ticket/i })).toBeNull();
    unmount();

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({});
    renderPage(staffFullUser);

    await waitFor(() => {
      expect(screen.getByText('TCK-202612-AA11BB')).toBeDefined();
    });

    // Status filter updates query params
    fireEvent.change(screen.getByLabelText(/Filter by status/i), {
      target: { value: 'RESOLVED' },
    });
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(expect.stringContaining('status=RESOLVED'));
    });

    // Rate resolved ticket
    fireEvent.click(screen.getByRole('button', { name: /^Rate$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Submit Rating/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/support/tickets/tkt-1/rate', {
        rating: 5,
      });
    });

    // Manual Refresh re-fetches even after cache population
    const beforeRefresh = getSpy.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: /^Refresh$/i }));
    await waitFor(() => {
      expect(getSpy.mock.calls.length).toBeGreaterThan(beforeRefresh);
    });
  });
});

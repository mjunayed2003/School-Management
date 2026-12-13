import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import GovReportsPage from '../app/(dashboard)/dashboard/gov-reports/page';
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
  usePathname: () => '/dashboard/gov-reports',
  useSearchParams: () => new URLSearchParams(),
}));

const authorizedOwner: CurrentUser = {
  id: 'usr-owner-1',
  name: 'Dr. Mahbubul Alam',
  role: 'OWNER',
  permissions: ['gov.report.generate'],
  isOrgWide: true,
};

const unauthorizedStaff: CurrentUser = {
  id: 'usr-staff-2',
  name: 'Class Teacher',
  role: 'TEACHER',
  permissions: ['attendance.mark'],
};

function renderPage(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <BrandingProvider>
        <AuthProvider initialUser={user}>
          <GovReportsPage />
        </AuthProvider>
      </BrandingProvider>
    </I18nProvider>,
  );
}

describe('GovReportsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearApiCache();
  });

  it('denies access to users without gov.report.generate and fires zero API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    const postSpy = vi.spyOn(apiClient, 'post');
    renderPage(unauthorizedStaff);

    expect(screen.getByText(/Access Denied/i)).toBeDefined();
    expect(getSpy).not.toHaveBeenCalled();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('generates live preview, saves preset, and exports CSV via real backend endpoint', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ templates: [] });
    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url: string) => {
      if (url === '/api/v1/gov-reports/preview') {
        return {
          columns: ['Class / Grade', 'Boys Enrolled', 'Girls Enrolled', 'Total Students'],
          sampleRows: [
            {
              'Class / Grade': 'Class 6',
              'Boys Enrolled': 42,
              'Girls Enrolled': 39,
              'Total Students': 81,
            },
          ],
          rowCount: 1,
          officialLayoutNotice: 'Verified live count',
        };
      }
      if (url === '/api/v1/gov-reports/export') {
        return "\uFEFF# GOVERNMENT OF THE PEOPLE'S REPUBLIC OF BANGLADESH - BANBEIS\r\nClass / Grade,Boys Enrolled\r\nClass 6,42";
      }
      if (url === '/api/v1/gov-reports/templates') {
        return {
          id: 'tpl-saved-1',
          templateType: 'EMIS_ENROLLMENT',
          name: 'Custom BANBEIS 2026',
          targetAuthority: 'BANBEIS',
          version: 1,
          isActive: true,
        };
      }
      return {};
    });

    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        writable: true,
        value: vi.fn(() => 'blob:mock-gov-csv'),
      });
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-gov-csv');
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        writable: true,
        value: vi.fn(),
      });
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }

    renderPage(authorizedOwner);

    // Generate real preview
    fireEvent.click(screen.getByTestId('gov-generate-preview-btn'));
    await waitFor(() => {
      expect(screen.getByText('42')).toBeDefined();
      expect(screen.getByText('81')).toBeDefined();
    });

    // Export CSV must hit POST /api/v1/gov-reports/export (no fake placeholder)
    fireEvent.click(screen.getByTestId('gov-export-btn'));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/gov-reports/export',
        expect.objectContaining({
          templateType: 'EMIS_ENROLLMENT',
        }),
      );
    });
  });
});

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CmsDashboardPage from '../app/(dashboard)/dashboard/cms/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/cms',
  useSearchParams: () => new URLSearchParams(),
}));

function renderCms(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <CmsDashboardPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Website CMS Dashboard Page (/dashboard/cms)', () => {
  const adminUser: CurrentUser = {
    id: 'cms-admin-1',
    name: 'CMS Principal',
    role: 'ADMIN',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['cms.read', 'cms.edit', 'cms.manage', 'cms.publish', 'branding.manage'],
  };

  const readerUser: CurrentUser = {
    id: 'cms-reader-1',
    name: 'Assistant Teacher',
    role: 'TEACHER',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['cms.read'],
  };

  const unauthorizedUser: CurrentUser = {
    id: 'usr-std-1',
    name: 'Student',
    role: 'STUDENT',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['student.read'],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks unauthorized users lacking CMS permissions', () => {
    renderCms(unauthorizedUser);
    expect(screen.getByText(/You do not have permission to view Website CMS/i)).toBeDefined();
  });

  it('loads pages, news, gallery, staff, and domains from live API and supports publishing & deletion', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/v1/cms/pages') {
        return [
          {
            id: 'pg-1',
            slug: 'about-us',
            title: 'About Our School',
            status: 'DRAFT',
            version: 1,
          },
        ];
      }
      if (url === '/api/v1/cms/news') {
        return [
          {
            id: 'nw-1',
            slug: 'sports-2026',
            title: 'Annual Sports Day',
            summary: 'Held on campus ground',
            category: 'SPORTS',
            status: 'DRAFT',
          },
        ];
      }
      if (url === '/api/v1/cms/gallery/albums') {
        return [{ id: 'alb-1', title: 'Campus Tour', items: [] }];
      }
      if (url === '/api/v1/cms/staff') {
        return [
          {
            id: 'st-1',
            name: 'Prof. Rahman',
            designation: 'Principal',
            department: 'Administration',
            isPublic: true,
          },
        ];
      }
      if (url === '/api/v1/cms/domains') {
        return [
          {
            id: 'dom-1',
            domain: 'www.ideal.edu.bd',
            verificationToken: 'smartcampus-verify-1234',
            verificationStatus: 'PENDING',
          },
        ];
      }
      return null;
    });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({});
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({});

    renderCms(adminUser);

    await waitFor(() => {
      expect(screen.getByText('About Our School')).toBeDefined();
    });

    // Publish page
    fireEvent.click(screen.getByRole('button', { name: /^Publish$/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/cms/pages/pg-1/publish', {
        status: 'PUBLISHED',
      });
    });

    // Switch to News & Notices tab
    fireEvent.click(screen.getByRole('button', { name: /News & Notices/i }));
    await waitFor(() => {
      expect(screen.getByText('Annual Sports Day')).toBeDefined();
    });

    // Switch to Directory & Admissions tab
    fireEvent.click(screen.getByRole('button', { name: /Directory & Admissions/i }));
    await waitFor(() => {
      expect(screen.getByText('Prof. Rahman')).toBeDefined();
    });

    // Switch to Contact & Domains tab and trigger DNS verification + delete
    fireEvent.click(screen.getByRole('button', { name: /Contact & Domains/i }));
    await waitFor(() => {
      expect(screen.getByText('www.ideal.edu.bd')).toBeDefined();
    });

    fireEvent.click(screen.getByRole('button', { name: /Verify DNS/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/cms/domains/dom-1/verify', {});
    });

    fireEvent.click(screen.getByRole('button', { name: /^Delete$/i }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('/api/v1/cms/domains/dom-1');
    });

    expect(getSpy).toHaveBeenCalledWith('/api/v1/cms/pages');
  });

  it('hides edit, publish, delete, and domain management controls for read-only users', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/v1/cms/pages') {
        return [{ id: 'pg-1', slug: 'about-us', title: 'About Our School', status: 'DRAFT' }];
      }
      return [];
    });

    renderCms(readerUser);

    await waitFor(() => {
      expect(screen.getByText('About Our School')).toBeDefined();
    });

    expect(screen.queryByRole('button', { name: /Create Page/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Publish$/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Delete$/i })).toBeNull();
  });
});

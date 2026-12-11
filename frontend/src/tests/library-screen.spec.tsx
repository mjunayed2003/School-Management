import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LibraryDashboardPage from '../app/(dashboard)/dashboard/library/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/library',
  useSearchParams: () => new URLSearchParams(),
}));

function renderLibrary(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <LibraryDashboardPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Library Dashboard Page (/dashboard/library)', () => {
  const librarianUser: CurrentUser = {
    id: 'lib-1',
    name: 'Test Librarian',
    role: 'LIBRARIAN',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['library.read', 'library.manage', 'library.circulate'],
  };

  const studentUser: CurrentUser = {
    id: 'stu-user-1',
    name: 'Test Student',
    role: 'STUDENT',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['library.read'],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockLibraryApi(overrides?: { empty?: boolean }) {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/library/books/book-1')) {
        return {
          id: 'book-1',
          title: 'Physics Class 9-10',
          copies: [
            { id: 'copy-1', barcode: 'ACC-PHYS-001', status: 'AVAILABLE', condition: 'GOOD' },
          ],
        };
      }
      if (url.startsWith('/api/v1/library/books')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'book-1',
                  title: 'Physics Class 9-10',
                  author: 'NCTB',
                  language: 'BANGLA',
                  priceMinorUnits: 35000,
                  totalCopies: 3,
                  availableCopies: 2,
                  category: { id: 'cat-1', name: 'Science', code: 'SCI-01' },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/library/categories')) {
        return overrides?.empty ? [] : [{ id: 'cat-1', name: 'Science', code: 'SCI-01' }];
      }
      if (url.startsWith('/api/v1/library/members')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'mem-1',
                  memberType: 'STUDENT',
                  cardNumber: 'LIB-S-101',
                  status: 'ACTIVE',
                  maxBooksAllowed: 3,
                  issueDurationDays: 14,
                  issuedBooksCount: 1,
                  student: { id: 'stu-1', nameEn: 'Rahim Ahmed', studentCode: '101' },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/library/circulation/issues')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'iss-1',
                  status: 'ISSUED',
                  dueDate: '2026-12-20T00:00:00.000Z',
                  fineMinorUnits: 1500,
                  finePaid: false,
                  fineWaived: false,
                  book: { id: 'book-1', title: 'Physics Class 9-10' },
                  copy: { id: 'copy-1', barcode: 'ACC-PHYS-001' },
                  member: {
                    id: 'mem-1',
                    cardNumber: 'LIB-S-101',
                    student: { id: 'stu-1', nameEn: 'Rahim Ahmed' },
                  },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/students')) {
        return { data: [{ id: 'stu-1', nameEn: 'Rahim Ahmed', studentCode: '101' }] };
      }
      if (url.startsWith('/api/v1/teachers')) {
        return { data: [{ id: 'tea-1', nameEn: 'Karim Sir', designation: 'Lecturer' }] };
      }
      if (url.startsWith('/api/v1/library/rules/fines')) {
        return {
          dailyFineMinorUnits: 500,
          gracePeriodDays: 2,
          lostProcessingFeeMinorUnits: 10000,
        };
      }
      if (url.startsWith('/api/v1/library/reports/stock-taking')) {
        return {
          totalBooks: 1,
          totalCopies: 3,
          availableCopies: 2,
          issuedCopies: 1,
          damagedCopies: 0,
          lostCopies: 0,
          overdueIssuesCount: 0,
          totalPendingFinesMinorUnits: 1500,
          copiesByCategory: [{ categoryName: 'Science', count: 3 }],
        };
      }
      return null;
    });
  }

  it('renders live API catalog, stock KPIs, and copies inspector without mock data', async () => {
    mockLibraryApi();
    renderLibrary(librarianUser);

    await waitFor(() => {
      expect(screen.getByText('Physics Class 9-10')).toBeTruthy();
    });

    expect(screen.getByText('BDT 350.00')).toBeTruthy();
    expect(screen.getAllByText('2 / 3').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('BDT 15.00')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Copies$/i }));
    await waitFor(() => {
      expect(screen.getByText('ACC-PHYS-001')).toBeTruthy();
    });
  });

  it('renders honest empty state when database has no books or issues', async () => {
    mockLibraryApi({ empty: true });
    renderLibrary(librarianUser);

    await waitFor(() => {
      expect(screen.getByText('No books found matching current filters.')).toBeTruthy();
    });
    expect(screen.queryByText('Physics Class 9-10')).toBeNull();
  });

  it('handles circulation actions including fine collection and lost reporting', async () => {
    mockLibraryApi();
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ ok: true });

    renderLibrary(librarianUser);
    await waitFor(() => expect(screen.getByText('Physics Class 9-10')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Issue & Return/i }));
    await waitFor(() => expect(screen.getByText('Rahim Ahmed')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Collect Fine/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/library/circulation/settle-fine', {
        issueId: 'iss-1',
        action: 'PAY',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: /Report Lost/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/library/circulation/lost', {
        issueId: 'iss-1',
      });
    });
  });

  it('hides management/issue controls for read-only users (RBAC negative check)', async () => {
    mockLibraryApi();
    renderLibrary(studentUser);

    await waitFor(() => expect(screen.getByText('Physics Class 9-10')).toBeTruthy());
    expect(screen.queryByRole('button', { name: /Save Category/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Add Book Title/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Issue & Return/i }));
    expect(screen.queryByRole('button', { name: /Issue Book/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Collect Fine/i })).toBeNull();
  });

  it('denies access when user lacks all library permissions', () => {
    renderLibrary({
      ...studentUser,
      permissions: [],
    });

    expect(screen.getByText('You do not have permission to view Library.')).toBeTruthy();
  });
});

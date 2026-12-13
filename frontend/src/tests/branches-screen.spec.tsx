import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import BranchesPage from '../app/(dashboard)/dashboard/branches/page';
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
    refresh: vi.fn(),
  }),
  usePathname: () => '/dashboard/branches',
  useSearchParams: () => new URLSearchParams(),
}));

const orgOwnerUser: CurrentUser = {
  id: 'usr-owner-1',
  name: 'Dr. Mahbubul Alam',
  role: 'OWNER',
  permissions: ['branch.manage', 'branch.view', 'branch.switch', 'org.dashboard.read'],
  activeBranchId: 'branch-1',
  allowedBranchIds: ['branch-1', 'branch-2'],
  isOrgWide: true,
};

const unauthorizedStudent: CurrentUser = {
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
          <BranchesPage />
        </AuthProvider>
      </BrandingProvider>
    </I18nProvider>,
  );
}

const sampleBranches = [
  {
    id: 'branch-1',
    nameBn: 'প্রধান ক্যাম্পাস',
    nameEn: 'Main Campus',
    code: 'MAIN',
    address: { city: 'Dhaka' },
    status: 'ACTIVE',
    isDefault: true,
  },
  {
    id: 'branch-2',
    nameBn: 'মিরপুর শাখা',
    nameEn: 'Mirpur Campus',
    code: 'MIRPUR',
    address: { city: 'Dhaka' },
    status: 'ACTIVE',
    isDefault: false,
  },
];

const sampleTransfers = [
  {
    id: 'tx-1001',
    studentId: 'stu-uuid-101',
    fromBranchId: 'branch-1',
    toBranchId: 'branch-2',
    reason: 'Family relocation to Mirpur',
    duesCarriedOverMinor: 150000,
    transferredAt: '2026-12-01T08:30:00.000Z',
    student: { id: 'stu-uuid-101', studentCode: 'STU-2026-09', nameEn: 'Rafi Islam' },
    fromBranch: { id: 'branch-1', nameEn: 'Main Campus', code: 'MAIN' },
    toBranch: { id: 'branch-2', nameEn: 'Mirpur Campus', code: 'MIRPUR' },
  },
];

describe('BranchesPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearApiCache();
  });

  it('denies access to unauthorized users without issuing API requests', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderPage(unauthorizedStudent);

    expect(screen.getByText(/Access Denied/i)).toBeDefined();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('supports editing, archiving a non-default branch, and loading persisted transfer history', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/v1/branches') return sampleBranches;
      if (url === '/api/v1/branches/transfers') return sampleTransfers;
      return [];
    });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({});
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ success: true });

    renderPage(orgOwnerUser);

    await waitFor(() => {
      expect(screen.getByText('Mirpur Campus')).toBeDefined();
    });

    // Edit second branch
    const editButtons = screen.getAllByRole('button', { name: /Edit/i });
    fireEvent.click(editButtons[1]!);

    fireEvent.change(screen.getByTestId('branch-name-en-input'), {
      target: { value: 'Mirpur Annex Campus' },
    });
    fireEvent.click(screen.getByTestId('submit-branch-btn'));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith('/api/v1/branches/branch-2', {
        nameBn: 'মিরপুর শাখা',
        nameEn: 'Mirpur Annex Campus',
        code: 'MIRPUR',
        address: { city: 'Dhaka' },
        status: 'ACTIVE',
      });
    });

    // Archive non-default branch
    fireEvent.click(screen.getByRole('button', { name: /^Archive$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Archive/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('/api/v1/branches/branch-2');
    });

    // Load Transfer History tab from real GET /api/v1/branches/transfers
    fireEvent.click(screen.getByTestId('tab-transfer-history'));
    await waitFor(() => {
      expect(screen.getByText(/Family relocation to Mirpur/)).toBeDefined();
      expect(screen.getByText(/৳1500/)).toBeDefined();
    });

    const beforeRefresh = getSpy.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: /^Refresh$/i }));
    await waitFor(() => {
      expect(getSpy.mock.calls.length).toBeGreaterThan(beforeRefresh);
    });
  });
});

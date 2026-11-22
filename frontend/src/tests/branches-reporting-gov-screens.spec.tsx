import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import BranchesPage from '../app/(dashboard)/dashboard/branches/page';
import ReportsPage from '../app/(dashboard)/dashboard/reports/page';
import GovReportsPage from '../app/(dashboard)/dashboard/gov-reports/page';
import { BranchSwitcher } from '../components/branches/branch-switcher';

import { I18nProvider } from '../lib/i18n/i18n-context';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/dashboard/branches',
  useSearchParams: () => new URLSearchParams(),
}));

function renderWithUser(ui: React.ReactElement, user: CurrentUser) {
  return render(
    <I18nProvider>
      <BrandingProvider>
        <AuthProvider initialUser={user}>{ui}</AuthProvider>
      </BrandingProvider>
    </I18nProvider>,
  );
}

describe('Branches, Reporting & Gov Reports Frontend Screens', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const branchAdminUser: CurrentUser = {
    id: 'usr-branch-admin-1',
    name: 'আহমেদ কবির (Branch Admin)',
    role: 'ADMIN',
    permissions: ['branch.view', 'branch.switch', 'report.view', 'report.build'],
    activeBranchId: 'branch-1',
    allowedBranchIds: ['branch-1'],
    isOrgWide: false,
    branches: [
      {
        id: 'branch-1',
        nameBn: 'প্রধান ক্যাম্পাস',
        nameEn: 'Main Campus',
        code: 'MAIN',
        isDefault: true,
      },
    ],
  };

  const orgOwnerUser: CurrentUser = {
    id: 'usr-owner-1',
    name: 'ড. মাহবুবুল আলম (Chairman)',
    role: 'OWNER',
    permissions: [
      'branch.manage',
      'branch.view',
      'branch.switch',
      'org.dashboard.read',
      'report.view',
      'report.build',
      'report.export',
      'report.schedule',
      'report.sensitive',
      'gov.report.generate',
    ],
    activeBranchId: 'branch-1',
    allowedBranchIds: ['branch-1', 'branch-2'],
    isOrgWide: true,
    branches: [
      {
        id: 'branch-1',
        nameBn: 'প্রধান ক্যাম্পাস',
        nameEn: 'Main Campus',
        code: 'MAIN',
        isDefault: true,
      },
      {
        id: 'branch-2',
        nameBn: 'মিরপুর শাখা',
        nameEn: 'Mirpur Campus',
        code: 'MIRPUR',
        isDefault: false,
      },
    ],
  };

  describe('1. BranchSwitcher Component', () => {
    it('renders single-branch badge when user has only 1 branch', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce([
        {
          id: 'branch-1',
          nameBn: 'প্রধান ক্যাম্পাস',
          nameEn: 'Main Campus',
          code: 'MAIN',
          isDefault: true,
          status: 'ACTIVE',
        },
      ]);

      renderWithUser(<BranchSwitcher />, branchAdminUser);

      await waitFor(() => {
        expect(screen.getByTestId('single-branch-badge')).toBeDefined();
        expect(screen.getByText('প্রধান ক্যাম্পাস')).toBeDefined();
        expect(screen.getByText('MAIN')).toBeDefined();
      });
    });

    it('renders interactive select and calls /api/v1/branches/switch on selection', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce([
        {
          id: 'branch-1',
          nameBn: 'প্রধান ক্যাম্পাস',
          nameEn: 'Main Campus',
          code: 'MAIN',
          isDefault: true,
          status: 'ACTIVE',
        },
        {
          id: 'branch-2',
          nameBn: 'মিরপুর শাখা',
          nameEn: 'Mirpur Campus',
          code: 'MIRPUR',
          isDefault: false,
          status: 'ACTIVE',
        },
      ]);

      const switchSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        activeBranchId: 'branch-2',
        message: 'Branch switched',
      });

      renderWithUser(<BranchSwitcher />, orgOwnerUser);

      await waitFor(() => {
        expect(screen.getByTestId('header-branch-select')).toBeDefined();
      });

      const select = screen.getByTestId('header-branch-select');
      fireEvent.change(select, { target: { value: 'branch-2' } });

      await waitFor(() => {
        expect(switchSpy).toHaveBeenCalledWith('/api/v1/branches/switch', {
          targetBranchId: 'branch-2',
        });
      });
    });
  });

  describe('2. BranchesPage Screen', () => {
    it('renders branch list and hides owner consolidated tab for branch admin', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce([
        {
          id: 'branch-1',
          nameBn: 'প্রধান ক্যাম্পাস',
          nameEn: 'Main Campus',
          code: 'MAIN',
          isDefault: true,
          status: 'ACTIVE',
        },
      ]);

      renderWithUser(<BranchesPage />, branchAdminUser);

      await waitFor(() => {
        expect(screen.getByTestId('branches-table')).toBeDefined();
        expect(screen.getByText('প্রধান ক্যাম্পাস')).toBeDefined();
      });

      // Branch admin has NO 'org.dashboard.read', so consolidated tab is NOT rendered
      expect(screen.queryByTestId('tab-consolidated-dashboard')).toBeNull();
    });

    it('renders consolidated dashboard and comparison charts for org owner', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/api/v1/branches') {
          return [
            { id: 'branch-1', nameBn: 'প্রধান ক্যাম্পাস', nameEn: 'Main Campus', code: 'MAIN', isDefault: true, status: 'ACTIVE' },
            { id: 'branch-2', nameBn: 'মিরপুর শাখা', nameEn: 'Mirpur Campus', code: 'MIRPUR', isDefault: false, status: 'ACTIVE' },
          ];
        }
        if (url === '/api/v1/branches/dashboard/consolidated') {
          return {
            calculatedAt: new Date().toISOString(),
            totalBranches: 2,
            totalStudents: 1500,
            totalSections: 40,
            totalTeachers: 75,
            totalInvoicedMinor: 750000000,
            totalCollectedMinor: 680000000,
            branchBreakdown: [
              { branchId: 'branch-1', code: 'MAIN', nameBn: 'প্রধান ক্যাম্পাস', nameEn: 'Main Campus', isDefault: true, studentCount: 1000, sectionCount: 25, teacherCount: 50, invoicedMinor: 500000000, collectedMinor: 460000000 },
              { branchId: 'branch-2', code: 'MIRPUR', nameBn: 'মিরপুর শাখা', nameEn: 'Mirpur Campus', isDefault: false, studentCount: 500, sectionCount: 15, teacherCount: 25, invoicedMinor: 250000000, collectedMinor: 220000000 },
            ],
          };
        }
        return [];
      });

      renderWithUser(<BranchesPage />, orgOwnerUser);

      await waitFor(() => {
        expect(screen.getByTestId('tab-consolidated-dashboard')).toBeDefined();
      });

      fireEvent.click(screen.getByTestId('tab-consolidated-dashboard'));

      await waitFor(() => {
        expect(screen.getByTestId('consolidated-dashboard-section')).toBeDefined();
        expect(screen.getByText('ক্যাম্পাস-ভিত্তিক শিক্ষার্থী বন্টন')).toBeDefined();
        expect(screen.getByText('ক্যাম্পাস-ভিত্তিক ফি আদায় হার')).toBeDefined();
      });
    });

    it('cross-branch student transfer wizard advances through steps and validates identical branches', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce([
        { id: 'branch-1', nameBn: 'প্রধান ক্যাম্পাস', nameEn: 'Main Campus', code: 'MAIN', isDefault: true, status: 'ACTIVE' },
        { id: 'branch-2', nameBn: 'মিরপুর শাখা', nameEn: 'Mirpur Campus', code: 'MIRPUR', isDefault: false, status: 'ACTIVE' },
      ]);

      renderWithUser(<BranchesPage />, orgOwnerUser);

      await waitFor(() => {
        expect(screen.getByTestId('tab-transfer-wizard')).toBeDefined();
      });

      fireEvent.click(screen.getByTestId('tab-transfer-wizard'));

      // Step 1: Input Student ID
      const studentInput = screen.getByTestId('transfer-student-id-input');
      fireEvent.change(studentInput, { target: { value: 'std-uuid-101' } });
      fireEvent.click(screen.getByText('পরবর্তী ধাপ >'));

      // Step 2: Choose Branches
      await waitFor(() => {
        expect(screen.getByTestId('transfer-from-branch-select')).toBeDefined();
      });

      const fromSelect = screen.getByTestId('transfer-from-branch-select');
      const toSelect = screen.getByTestId('transfer-to-branch-select');

      // Select same branch -> should trigger validation
      fireEvent.change(fromSelect, { target: { value: 'branch-1' } });
      fireEvent.change(toSelect, { target: { value: 'branch-1' } });

      expect(screen.getByText('বর্তমান শাখা ও গন্তব্য শাখা অভিন্ন হতে পারে না!')).toBeDefined();

      // Fix destination
      fireEvent.change(toSelect, { target: { value: 'branch-2' } });
      expect(screen.queryByText('বর্তমান শাখা ও গন্তব্য শাখা অভিন্ন হতে পারে না!')).toBeNull();
    });
  });

  describe('3. ReportsPage Screen & Sensitivity Locking', () => {
    it('locks sensitive fields (phone, healthAllergies) for staff without report.sensitive permission', async () => {
      renderWithUser(<ReportsPage />, branchAdminUser);

      // Verify audit banner is present
      expect(screen.getByTestId('report-audit-notice-banner')).toBeDefined();

      // Check phone field
      const phoneCheckbox = screen.getByTestId('field-checkbox-phone') as HTMLInputElement;
      expect(phoneCheckbox.disabled).toBe(true);
      expect(screen.getByTestId('locked-icon-phone')).toBeDefined();

      // Check health field
      const healthCheckbox = screen.getByTestId('field-checkbox-healthAllergies') as HTMLInputElement;
      expect(healthCheckbox.disabled).toBe(true);
      expect(screen.getByTestId('locked-icon-healthAllergies')).toBeDefined();

      // Standard field (nameBn) is enabled
      const nameCheckbox = screen.getByTestId('field-checkbox-nameBn') as HTMLInputElement;
      expect(nameCheckbox.disabled).toBe(false);
    });

    it('unlocks sensitive fields for owner with report.sensitive permission', async () => {
      renderWithUser(<ReportsPage />, orgOwnerUser);

      const phoneCheckbox = screen.getByTestId('field-checkbox-phone') as HTMLInputElement;
      expect(phoneCheckbox.disabled).toBe(false);
      expect(screen.queryByTestId('locked-icon-phone')).toBeNull();
    });
  });

  describe('4. GovReportsPage Screen', () => {
    it('renders official header block and dynamic mapping table', async () => {
      renderWithUser(<GovReportsPage />, orgOwnerUser);

      expect(screen.getByTestId('gov-layout-assumption-notice')).toBeDefined();
      expect(screen.getByTestId('gov-mapping-table')).toBeDefined();
      expect(screen.getByTestId('gov-preview-section')).toBeDefined();
      expect(screen.getByText(/GOVERNMENT OF THE PEOPLE'S REPUBLIC OF BANGLADESH/i)).toBeDefined();
    });
  });
});

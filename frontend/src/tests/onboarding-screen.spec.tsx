import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import TenantOnboardingWizardPage from '../app/(dashboard)/dashboard/onboarding/page';
import { parseCsvText } from '../app/(dashboard)/dashboard/onboarding/_components/types';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/dashboard/onboarding',
  useSearchParams: () => new URLSearchParams(),
}));

function renderWithUser(ui: React.ReactElement, user: CurrentUser) {
  return render(
    <I18nProvider>
      <BrandingProvider>
        <AuthProvider initialUser={user}>
          <PlatformProvider>{ui}</PlatformProvider>
        </AuthProvider>
      </BrandingProvider>
    </I18nProvider>,
  );
}

describe('Tenant Onboarding Wizard Screen & Security', () => {
  const adminUser: CurrentUser = {
    id: 'admin-onb-1',
    name: 'অধ্যক্ষ মো. রফিকুল ইসলাম',
    role: 'ADMIN',
    permissions: ['onboarding.manage', 'academic.manage'],
    tenantId: 'tenant-1',
  };

  const studentUser: CurrentUser = {
    id: 'stu-onb-1',
    name: 'রাফি আহমেদ',
    role: 'STUDENT',
    permissions: [],
    tenantId: 'tenant-1',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    clearApiCache();
  });

  afterEach(() => {
    cleanup();
  });

  it('blocks unauthorized STUDENT user with Access Denied and fires zero onboarding API requests', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({});

    renderWithUser(<TenantOnboardingWizardPage />, studentUser);

    expect(screen.getByText(/প্রবেশাধিকার নেই — অনবোর্ডিং উইজার্ড/i)).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('parses RFC-4180 CSV with quoted commas and escaped double quotes accurately', () => {
    const csv = [
      'student_code,name_en,address_notes',
      '"STD-001","Md. ""Karim"" Uddin","Mirpur-10, Dhaka, Bangladesh"',
      '"STD-002","Sadia Afrin","Uttara, Sector 7"',
    ].join('\n');

    const { headers, rows } = parseCsvText(csv);

    expect(headers).toEqual(['student_code', 'name_en', 'address_notes']);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      student_code: 'STD-001',
      name_en: 'Md. "Karim" Uddin',
      address_notes: 'Mirpur-10, Dhaka, Bangladesh',
    });
    expect(rows[1]?.address_notes).toBe('Uttara, Sector 7');
  });

  it('uploads CSV in Step 5, executes dry-run validation, and commits migration batch', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.includes('/checklist')) {
        return {
          currentStep: 'DATA_IMPORT',
          status: 'IN_PROGRESS',
          progressPercentage: 50,
          completedSteps: ['BRANDING', 'ACADEMIC_TEMPLATE', 'GRADING_SYSTEM', 'FEE_STRUCTURE'],
          stepData: {},
        };
      }
      if (path.includes('/notifications/wallet')) {
        return { balancePoisha: 25000 };
      }
      if (path.includes('/migration/template')) {
        return {
          entityType: 'STUDENTS',
          columns: [
            {
              key: 'student_code',
              labelEn: 'Student Code',
              labelBn: 'শিক্ষার্থী কোড',
              required: true,
            },
            { key: 'name_en', labelEn: 'Name (English)', labelBn: 'নাম (ইংরেজি)', required: true },
            { key: 'name_bn', labelEn: 'Name (Bangla)', labelBn: 'নাম (বাংলা)', required: false },
          ],
          sampleRows: [],
        };
      }
      return {};
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (path: string) => {
      if (path.includes('/migration/dry-run')) {
        return {
          batchId: 'batch-dry-1',
          totalRows: 1,
          validRows: 1,
          invalidRows: 0,
          errorRows: 0,
          errors: [],
        };
      }
      if (path.includes('/migration/commit')) {
        return {
          batchId: 'batch-dry-1',
          createdCount: 1,
        };
      }
      return {};
    });

    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
      currentStep: 'DATA_IMPORT',
      status: 'IN_PROGRESS',
      progressPercentage: 63,
      completedSteps: [
        'BRANDING',
        'ACADEMIC_TEMPLATE',
        'GRADING_SYSTEM',
        'FEE_STRUCTURE',
        'DATA_IMPORT',
      ],
      stepData: {},
    });

    const { container } = renderWithUser(<TenantOnboardingWizardPage />, adminUser);

    await waitFor(() => {
      expect(screen.getByText(/ধাপ ৩: ড্রাই-রান রিপোর্ট/i)).toBeTruthy();
    });

    const fileInput = container.querySelector('#migrationCsvFile') as HTMLInputElement;
    expect(fileInput).toBeTruthy();

    const csvText = 'student_code,name_en,name_bn\nSTD-101,Nusrat Jahan,"নুসরাত জাহান"';
    const csvFile = new File([csvText], 'students.csv', { type: 'text/csv' });
    Object.defineProperty(csvFile, 'text', {
      value: async () => csvText,
    });

    fireEvent.change(fileInput, { target: { files: [csvFile] } });

    await waitFor(() => {
      expect(screen.getByText(/students\.csv \(1 সারি\)/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /ড্রাই-রান চালান/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/onboarding/migration/dry-run',
        expect.objectContaining({
          entityType: 'STUDENTS',
          fileName: 'students.csv',
          rows: [
            {
              student_code: 'STD-101',
              name_en: 'Nusrat Jahan',
              name_bn: 'নুসরাত জাহান',
            },
          ],
        }),
      );
      expect(screen.getByText(/বৈধ: 1 টি/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('commit-import-btn'));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/onboarding/migration/commit', {
        batchId: 'batch-dry-1',
      });
      expect(putSpy).toHaveBeenCalledWith(
        '/api/v1/onboarding/step',
        expect.objectContaining({ step: 'DATA_IMPORT', markCompleted: true }),
      );
      expect(screen.getByRole('button', { name: /সর্বশেষ ব্যাচ রোলব্যাক করুন/i })).toBeTruthy();
    });
  });

  it('displays PENDING_APPROVAL and REJECTED states in Step 8 and reloads checklist on Refresh', async () => {
    let fetchCount = 0;
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.includes('/checklist')) {
        fetchCount += 1;
        return fetchCount === 1
          ? {
              currentStep: 'GO_LIVE_REVIEW',
              status: 'REJECTED',
              rejectionReason: 'Please top up SMS wallet first.',
              progressPercentage: 88,
              completedSteps: [
                'BRANDING',
                'ACADEMIC_TEMPLATE',
                'GRADING_SYSTEM',
                'FEE_STRUCTURE',
                'DATA_IMPORT',
                'SMS_WALLET',
                'TEST_NOTIFICATION',
              ],
              stepData: {},
            }
          : {
              currentStep: 'GO_LIVE_REVIEW',
              status: 'PENDING_APPROVAL',
              progressPercentage: 100,
              completedSteps: [
                'BRANDING',
                'ACADEMIC_TEMPLATE',
                'GRADING_SYSTEM',
                'FEE_STRUCTURE',
                'DATA_IMPORT',
                'SMS_WALLET',
                'TEST_NOTIFICATION',
                'GO_LIVE_REVIEW',
              ],
              stepData: {},
            };
      }
      if (path.includes('/notifications/wallet')) {
        return { balancePoisha: 50000 };
      }
      return {};
    });

    renderWithUser(<TenantOnboardingWizardPage />, adminUser);

    await waitFor(() => {
      expect(screen.getByText(/Please top up SMS wallet first\./i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /রিফ্রেশ/i }));

    await waitFor(() => {
      expect(screen.getByText(/গো-লাইভ রিভিউ অনুরোধ জমা দেওয়া হয়েছে!/i)).toBeTruthy();
    });
    const checklistCalls = getSpy.mock.calls.filter(([path]) =>
      String(path).includes('/api/v1/onboarding/checklist'),
    );
    expect(checklistCalls).toHaveLength(2);
  });
});

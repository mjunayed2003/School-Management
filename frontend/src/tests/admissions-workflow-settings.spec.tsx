import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AdmissionsPage from '../app/(dashboard)/dashboard/admissions/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { apiClient } from '../lib/api-client';
import type { CurrentUser } from '../lib/auth/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/admissions',
  useSearchParams: () => new URLSearchParams(),
}));

const principalUser: CurrentUser = {
  id: 'prin-01',
  name: 'Principal',
  role: 'PRINCIPAL',
  permissions: ['*'],
};

function renderAdmissions() {
  return render(
    <I18nProvider>
      <DashboardLanguageProvider defaultLocale="en">
        <AuthProvider initialUser={principalUser}>
          <AdmissionsPage />
        </AuthProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Admissions Workflow Settings & Score Sorting', () => {
  beforeEach(() => {
    try {
      window.localStorage?.clear?.();
    } catch {
      // Ignore in Node environments without localStorage file
    }
  });

  it('sorts applicants by highest marks first and allows direct enroll & send-to-review when ON, hiding them when OFF', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/admissions/applications')) {
        return {
          data: [
            {
              id: 'app-1',
              trackingCode: 'ADM-2026-8801',
              applicantNameEn: 'Tahmid Alim',
              applicantNameBn: 'তাহমিদ আলিম',
              guardianNameEn: 'Abdur Rashid',
              guardianPhone: '01712000001',
              testMarks: 88,
              status: 'UNDER_REVIEW',
              cycle: { level: { name: 'Class 6' } },
            },
            {
              id: 'app-2',
              trackingCode: 'ADM-2026-8802',
              applicantNameEn: 'Sadia Jahan',
              applicantNameBn: 'সাদিয়া জাহান',
              guardianNameEn: 'Janedul Islam',
              guardianPhone: '01712000002',
              testMarks: 94,
              status: 'SELECTED',
              cycle: { level: { name: 'Class 6' } },
            },
            {
              id: 'app-3',
              trackingCode: 'ADM-2026-8803',
              applicantNameEn: 'Mahmudul Hasan',
              applicantNameBn: 'মাহমুদুল হাসান',
              guardianNameEn: 'Farida Begum',
              guardianPhone: '01712000003',
              testMarks: 72,
              status: 'SUBMITTED',
              cycle: { level: { name: 'Class 9' } },
            },
            {
              id: 'app-4',
              trackingCode: 'ADM-2026-8804',
              applicantNameEn: 'Nusrat Faria',
              applicantNameBn: 'নুসরাত ফারিয়া',
              guardianNameEn: 'Kamrul Huda',
              guardianPhone: '01712000004',
              testMarks: 91,
              status: 'SELECTED',
              cycle: { level: { name: 'Class 1' } },
            },
          ],
        };
      }
      return [];
    });

    try {
      renderAdmissions();

      // Wait for rows to render
      await waitFor(() => {
        expect(screen.getByText('ADM-2026-8802')).toBeDefined();
      });

      // 1. Verify highest marks first: 94 (8802), 91 (8804), 88 (8801), 72 (8803)
      const rows = screen.getAllByRole('row').slice(1); // skip header
      expect(rows[0]?.textContent).toContain('ADM-2026-8802'); // 94
      expect(rows[1]?.textContent).toContain('ADM-2026-8804'); // 91
      expect(rows[2]?.textContent).toContain('ADM-2026-8801'); // 88
      expect(rows[3]?.textContent).toContain('ADM-2026-8803'); // 72

      // 2. With Auto Actions ON (default), all 4 non-rejected/non-enrolled rows have "Enroll"
      expect(screen.getAllByRole('button', { name: /^Enroll$/i }).length).toBe(4);
      // And SELECTED rows have "Send to Review"
      expect(screen.getAllByRole('button', { name: /Send to Review/i }).length).toBe(2);

      // 3. Turn Auto Actions OFF -> only 2 SELECTED rows show "Enroll", and 0 show "Send to Review"
      fireEvent.click(screen.getByTestId('toggle-workflow-master'));
      expect(screen.getAllByRole('button', { name: /^Enroll$/i }).length).toBe(2);
      expect(screen.queryAllByRole('button', { name: /Send to Review/i }).length).toBe(0);
    } finally {
      getSpy.mockRestore();
    }
  });
});

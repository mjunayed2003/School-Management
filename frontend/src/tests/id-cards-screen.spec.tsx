import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import IdCardsPage from '../app/(dashboard)/dashboard/id-cards/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/id-cards',
  useSearchParams: () => new URLSearchParams(),
}));

const STAFF_USER: CurrentUser = {
  id: 'usr-staff-1',
  name: 'Registrar Karim',
  role: 'STAFF',
  permissions: ['idcard.generate'],
};

const GUARDIAN_USER: CurrentUser = {
  id: 'usr-guardian-1',
  name: 'Guardian',
  role: 'GUARDIAN',
  permissions: ['student.read'],
};

function renderIdCards(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <IdCardsPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('ID Cards Dashboard Page (/dashboard/id-cards)', () => {
  afterEach(() => {
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('denies access when user lacks idcard.generate and makes zero API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderIdCards(GUARDIAN_USER);

    expect(screen.getByText('ID Cards Access Restricted')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('loads live metadata, issues single/batch cards, and handles reissue & deactivate in registry tab', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/v1/academic-structure/years') {
        return [{ id: 'yr-2026', name: '2026', isCurrent: true }];
      }
      if (url === '/api/v1/academic-structure/levels') {
        return [{ id: 'lvl-6', nameEn: 'Class 6' }];
      }
      if (url === '/api/v1/academic-structure/sections') {
        return [{ id: 'sec-6a', name: 'Section A', levelId: 'lvl-6' }];
      }
      if (url.startsWith('/api/v1/students?')) {
        return {
          data: [
            {
              id: 'stu-1',
              studentCode: 'STD-101',
              nameEn: 'Ayesha Rahman',
              nameBn: 'আয়েশা রহমান',
              bloodGroup: 'O+',
              currentEnrollment: {
                section: { id: 'sec-6a', name: 'A', level: { nameEn: 'Class 6' } },
              },
            },
            {
              id: 'stu-2',
              studentCode: 'STD-102',
              nameEn: 'Tanvir Ahmed',
              nameBn: 'তানভীর আহমেদ',
              bloodGroup: 'B+',
              currentEnrollment: {
                section: { id: 'sec-6a', name: 'A', level: { nameEn: 'Class 6' } },
              },
            },
          ],
        };
      }
      if (url.startsWith('/api/v1/id-cards?')) {
        return {
          data: [
            {
              id: 'card-1',
              cardNumber: 'IDC-2026-0001',
              cardHolderType: 'STUDENT',
              studentId: 'stu-1',
              status: 'ACTIVE',
              issueDate: '2026-01-10T00:00:00.000Z',
              expiryDate: '2026-12-31T00:00:00.000Z',
              student: { studentCode: 'STD-101', nameEn: 'Ayesha Rahman', nameBn: 'আয়েশা রহমান' },
              user: null,
            },
          ],
          meta: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
        };
      }
      return [];
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url: string) => {
      if (url === '/api/v1/id-cards/generate/single') {
        return { id: 'card-2', cardNumber: 'IDC-2026-0002' };
      }
      if (url === '/api/v1/id-cards/generate/section') {
        return { generatedCount: 2, skippedCount: 0 };
      }
      if (url.endsWith('/reissue')) {
        return { id: 'card-3', cardNumber: 'IDC-2026-0003' };
      }
      if (url.endsWith('/deactivate')) {
        return { id: 'card-1', status: 'DEACTIVATED' };
      }
      return {};
    });

    renderIdCards(STAFF_USER);

    await waitFor(() => {
      expect(screen.getByTestId('idcards-active-count').textContent).toBe('1');
      expect(screen.getByText('Ayesha Rahman')).toBeTruthy();
      expect(screen.getByText('Tanvir Ahmed')).toBeTruthy();
    });

    // PeopleDesk sharp green theme check
    expect(screen.getByText('Generate Batch Cards').className).toContain('rounded-none');
    expect(screen.getByText('Generate & Preview').className).toContain('border-[#2E7D32]');

    // Issue single card for student without active card (stu-2)
    fireEvent.click(screen.getByText('Issue Card'));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/id-cards/generate/single',
        expect.objectContaining({
          holderType: 'STUDENT',
          studentId: 'stu-2',
          sectionId: 'sec-6a',
          academicYearId: 'yr-2026',
          validityMonths: 12,
        }),
      );
    });

    // Trigger batch generation
    fireEvent.click(screen.getByText('Generate Batch Cards'));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/id-cards/generate/section',
        expect.objectContaining({
          sectionId: 'sec-6a',
          academicYearId: 'yr-2026',
        }),
      );
    });

    // Switch to Issued Registry tab and trigger Reissue + Deactivate
    fireEvent.click(screen.getByText('Issued Registry (1)'));
    await waitFor(() => {
      expect(screen.getByText('IDC-2026-0001')).toBeTruthy();
    });

    fireEvent.click(screen.getByText('Reissue'));
    await waitFor(() => {
      expect(screen.getByText('Reissue ID Card')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Confirm Reissue'));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/id-cards/card-1/reissue',
        expect.objectContaining({
          previousCardId: 'card-1',
          reason: 'Lost / damaged card replacement',
          validityMonths: 12,
        }),
      );
    });

    fireEvent.click(screen.getByText('Deactivate'));
    await waitFor(() => {
      expect(screen.getByText('Deactivate Lost / Damaged ID Card')).toBeTruthy();
    });
    const modalInput = screen.getByRole('textbox') as HTMLInputElement;
    // Registry search box is also a textbox; pick the required modal reason input
    const inputs = document.querySelectorAll('input[required]');
    fireEvent.change(inputs[inputs.length - 1] ?? modalInput, {
      target: { value: 'Student lost card on bus' },
    });
    fireEvent.click(screen.getByText('Confirm Deactivate'));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/id-cards/card-1/deactivate', {
        reason: 'Student lost card on bus',
      });
    });
  });
});

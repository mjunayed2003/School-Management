import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CertificatesPage from '../app/(dashboard)/dashboard/certificates/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/certificates',
  useSearchParams: () => new URLSearchParams(),
}));

const PRINCIPAL_USER: CurrentUser = {
  id: 'usr-principal-1',
  name: 'Principal Rahman',
  role: 'PRINCIPAL',
  permissions: [
    'certificate.request',
    'certificate.approve',
    'certificate.issue',
    'certificate.revoke',
  ],
};

const GUARDIAN_USER: CurrentUser = {
  id: 'usr-guardian-1',
  name: 'Guardian',
  role: 'GUARDIAN',
  permissions: ['student.read'],
};

function renderCertificates(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <CertificatesPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Certificates Dashboard Page (/dashboard/certificates)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('denies access when user lacks certificate permissions and makes zero API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderCertificates(GUARDIAN_USER);

    expect(screen.getByText('Certificates Access Restricted')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('renders live certificate KPIs, enforces maker-checker UI lock on own request, and supports approve/issue/revoke', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/certificates?')) {
        return {
          data: [
            {
              id: 'cert-own',
              typeCode: 'BONAFIDE',
              status: 'REQUESTED',
              requestedById: 'usr-principal-1',
              reason: 'Passport verification',
              createdAt: '2026-12-10T08:00:00.000Z',
              student: { nameEn: 'Ayesha Rahman', studentCode: 'STD-101' },
            },
            {
              id: 'cert-other',
              typeCode: 'TESTIMONIAL',
              status: 'REQUESTED',
              requestedById: 'usr-teacher-2',
              reason: 'Scholarship',
              createdAt: '2026-12-10T09:00:00.000Z',
              student: { nameEn: 'Tanvir Ahmed', studentCode: 'STD-102' },
            },
            {
              id: 'cert-app',
              typeCode: 'CHARACTER_CERTIFICATE',
              status: 'APPROVED',
              requestedById: 'usr-teacher-2',
              createdAt: '2026-12-09T09:00:00.000Z',
              student: { nameEn: 'Nusrat Jahan', studentCode: 'STD-103' },
            },
            {
              id: 'cert-iss',
              certificateNumber: 'TC-2026-00007',
              verificationCode: 'AABBCCDDEEFF001122334455',
              typeCode: 'TRANSFER_CERTIFICATE',
              status: 'ISSUED',
              issuedAt: '2026-12-08T10:00:00.000Z',
              student: { nameEn: 'Karim Hasan', studentCode: 'STD-104' },
            },
          ],
        };
      }
      if (url.startsWith('/api/v1/students')) {
        return [{ id: 'stu-1', nameEn: 'Ayesha Rahman', studentCode: 'STD-101' }];
      }
      if (url.startsWith('/api/v1/certificates/templates/')) {
        return {
          typeCode: 'TESTIMONIAL',
          titleBn: 'প্রশংসাপত্র',
          titleEn: 'Testimonial',
          bodyTemplateBn: 'বাংলা বয়ান কমপক্ষে দশ অক্ষরের।',
          bodyTemplateEn: 'English body at least ten chars.',
          requireDuesCleared: false,
          isDefault: true,
        };
      }
      return [];
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });

    renderCertificates(PRINCIPAL_USER);

    await waitFor(() => {
      expect(screen.getByTestId('cert-pending-count').textContent).toBe('2');
    });
    expect(screen.getByTestId('cert-approved-count').textContent).toBe('1');
    expect(screen.getByTestId('cert-issued-count').textContent).toBe('1');
    expect(screen.getByTestId('cert-revoked-count').textContent).toBe('0');

    // Submit button uses PeopleDesk green
    const submitBtn = screen.getByRole('button', { name: /\+ Submit Request/i });
    expect(submitBtn.className).toContain('bg-[#2E7D32]');
    expect(submitBtn.className).toContain('rounded-none');

    // Maker-checker: Approve disabled for own request (index 0), enabled for other (index 1)
    const approveButtons = screen.getAllByRole('button', {
      name: /Approve/i,
    }) as HTMLButtonElement[];
    expect(approveButtons[0]!.disabled).toBe(true);
    expect(approveButtons[1]!.disabled).toBe(false);

    fireEvent.click(approveButtons[1]!);
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/certificates/cert-other/approve', {});
    });

    // Issue approved certificate
    fireEvent.click(screen.getByRole('button', { name: /Issue & Print/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/certificates/cert-app/issue', {
        isDuplicate: false,
      });
    });

    // Switch to Issued Registry tab, verify Duplicate Copy & revoke TC-2026-00007
    fireEvent.click(screen.getByRole('button', { name: /Issued Registry/i }));
    expect(screen.getByText('TC-2026-00007')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate Copy' }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/certificates/cert-iss/issue', {
        isDuplicate: true,
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    fireEvent.change(screen.getByPlaceholderText(/Minimum 5 characters/i), {
      target: { value: 'Issued with incorrect admission number' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Revoke' }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/certificates/cert-iss/revoke', {
        reason: 'Issued with incorrect admission number',
      });
    });

    // Switch to Templates tab & save template
    fireEvent.click(screen.getByRole('button', { name: /Bilingual Templates/i }));
    await waitFor(() => {
      expect(screen.getByDisplayValue('প্রশংসাপত্র')).toBeTruthy();
      expect(screen.getByDisplayValue('English body at least ten chars.')).toBeTruthy();
      expect(
        (screen.getByRole('button', { name: 'Save Template' }) as HTMLButtonElement).disabled,
      ).toBe(false);
    });

    const saveBtn = screen.getByRole('button', { name: 'Save Template' });
    fireEvent.submit(saveBtn.closest('form')!);
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/certificates/templates', {
        typeCode: 'TESTIMONIAL',
        titleBn: 'প্রশংসাপত্র',
        titleEn: 'Testimonial',
        bodyTemplateBn: 'বাংলা বয়ান কমপক্ষে দশ অক্ষরের।',
        bodyTemplateEn: 'English body at least ten chars.',
        requireDuesCleared: false,
        isDefault: true,
      });
    });
  });
});

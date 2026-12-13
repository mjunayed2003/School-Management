import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CounselingPage from '../app/(dashboard)/dashboard/welfare/counseling/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/welfare/counseling',
  useSearchParams: () => new URLSearchParams(),
}));

const COUNSELOR_USER: CurrentUser = {
  id: 'usr-counselor-1',
  name: 'Counselor Fahmida',
  role: 'COUNSELOR',
  permissions: ['counseling.read', 'counseling.write'],
};

const TEACHER_USER: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Regular Teacher',
  role: 'TEACHER',
  permissions: ['student.read'],
};

function renderCounseling(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <CounselingPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Counseling Dashboard Page (/dashboard/welfare/counseling)', () => {
  afterEach(() => {
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('keeps vault locked for regular teachers with zero API calls and hides break-glass button', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderCounseling(TEACHER_USER);

    expect(screen.getByText(/Protected Counseling Vault/i)).toBeTruthy();
    expect(screen.queryByText(/Request Emergency Break-Glass/i)).toBeNull();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('supports counselor session listing, decrypted read, update, archive, and creation with PeopleDesk UI', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/students?')) {
        return {
          data: [{ id: 'stu-1', studentCode: 'STD-101', nameEn: 'Ayesha Rahman' }],
        };
      }
      if (url.startsWith('/api/v1/counseling/sessions?')) {
        return {
          data: [
            {
              id: 'cs-1',
              sessionNumber: 'CS-2026-0001',
              studentId: 'stu-1',
              studentName: 'Ayesha Rahman',
              counselorName: 'Counselor Fahmida',
              sessionDate: '2026-12-10',
              sessionType: 'INDIVIDUAL',
              sharedSummary: 'Recommended regular sleep cycle.',
              isSharedWithGuardian: true,
              isSharedWithStudent: false,
            },
          ],
          total: 1,
          meta: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
        };
      }
      if (url.startsWith('/api/v1/counseling/sessions/cs-1')) {
        return {
          id: 'cs-1',
          sessionNumber: 'CS-2026-0001',
          studentId: 'stu-1',
          studentName: 'Ayesha Rahman',
          counselorName: 'Counselor Fahmida',
          sessionDate: '2026-12-10',
          sessionType: 'INDIVIDUAL',
          notes: 'Decrypted confidential clinical notes.',
          actionPlan: 'Weekly counseling check-in.',
          sharedSummary: 'Recommended regular sleep cycle.',
          isSharedWithGuardian: true,
          isSharedWithStudent: false,
        };
      }
      return [];
    });

    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ sessionNumber: 'CS-2026-0002' });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({ success: true });
    const delSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ success: true });

    renderCounseling(COUNSELOR_USER);

    await waitFor(() => {
      expect(screen.getByTestId('counseling-total-count').textContent).toBe('1');
      expect(screen.getByText('CS-2026-0001')).toBeTruthy();
    });

    expect(screen.getByRole('note')).toBeTruthy();
    expect(screen.getByText('New Counseling Session').className).toContain('bg-[#2E7D32]');
    expect(screen.getByText('New Counseling Session').className).toContain('rounded-none');

    // Open decrypted notes
    fireEvent.click(screen.getByText('Read Notes 🔓'));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        '/api/v1/counseling/sessions/cs-1?reasonCode=CARE',
        expect.objectContaining({ bypassCache: true }),
      );
      expect(screen.getByText('Decrypted confidential clinical notes.')).toBeTruthy();
    });

    // Edit session notes
    fireEvent.click(screen.getByText('Edit Session'));
    fireEvent.change(screen.getByLabelText(/Guardian-Safe Summary/i), {
      target: { value: 'Updated guardian advice.' },
    });
    fireEvent.click(screen.getByText('Save Changes'));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        '/api/v1/counseling/sessions/cs-1',
        expect.objectContaining({
          sharedSummary: 'Updated guardian advice.',
          isSharedWithGuardian: true,
        }),
      );
    });

    // Archive session via two-step confirm
    fireEvent.click(screen.getByText('Read Notes 🔓'));
    await waitFor(() => expect(screen.getByText('Archive Session')).toBeTruthy());
    fireEvent.click(screen.getByText('Archive Session'));
    fireEvent.click(screen.getByText('Confirm Archive'));
    await waitFor(() => {
      expect(delSpy).toHaveBeenCalledWith('/api/v1/counseling/sessions/cs-1');
    });

    // Create new counseling session
    fireEvent.click(screen.getByText('New Counseling Session'));
    fireEvent.change(screen.getByLabelText(/Select Student/i), { target: { value: 'stu-1' } });
    fireEvent.change(screen.getByLabelText(/Confidential Session Notes/i), {
      target: { value: 'Student discussed exam preparation stress.' },
    });
    fireEvent.click(screen.getByText('Encrypt & Save Session'));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/counseling/sessions',
        expect.objectContaining({
          studentId: 'stu-1',
          notes: 'Student discussed exam preparation stress.',
          isSharedWithStudent: false,
        }),
      );
    });
  });

  it('never caches GET /api/v1/counseling/ endpoints in apiClient heap cache', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [], total: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await apiClient.get('/api/v1/counseling/sessions?page=1&limit=20');
    await apiClient.get('/api/v1/counseling/sessions?page=1&limit=20');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

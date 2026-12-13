import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DisciplinePage from '../app/(dashboard)/dashboard/welfare/discipline/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/welfare/discipline',
  useSearchParams: () => new URLSearchParams(),
}));

const PRINCIPAL_USER: CurrentUser = {
  id: 'usr-principal-1',
  name: 'Principal Rahman',
  role: 'PRINCIPAL',
  permissions: ['discipline.read', 'discipline.write'],
};

const ACCOUNTANT_USER: CurrentUser = {
  id: 'usr-acc-1',
  name: 'Accountant',
  role: 'ACCOUNTANT',
  permissions: ['finance.read'],
};

function renderDiscipline(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <DisciplinePage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Discipline Dashboard Page (/dashboard/welfare/discipline)', () => {
  afterEach(() => {
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('denies access when user lacks discipline.read and makes zero API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderDiscipline(ACCOUNTANT_USER);

    expect(screen.getByText('Discipline Access Restricted')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('loads live incidents, enforces bypassCache on encrypted detail decrypt, and supports update, archive, and entry creation', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/discipline?')) {
        return {
          data: [
            {
              id: 'disc-1',
              incidentNumber: 'DISC-2026-0001',
              studentId: 'stu-1',
              studentName: 'Ayesha Rahman',
              incidentDate: '2026-12-10',
              incidentType: 'DISRUPTION',
              severity: 'HIGH',
              title: 'Classroom disruption during science lab',
              actionTaken: 'Verbal warning & counselor check-in',
              followUp: 'Weekly review',
              reportedByName: 'Class Teacher',
              notifyGuardian: true,
            },
          ],
          total: 1,
          meta: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
        };
      }
      if (url.startsWith('/api/v1/discipline/disc-1')) {
        return {
          id: 'disc-1',
          incidentNumber: 'DISC-2026-0001',
          studentId: 'stu-1',
          studentName: 'Ayesha Rahman',
          incidentDate: '2026-12-10',
          incidentType: 'DISRUPTION',
          severity: 'HIGH',
          title: 'Classroom disruption during science lab',
          description: 'Decrypted confidential incident narrative.',
          actionTaken: 'Verbal warning & counselor check-in',
          followUp: 'Weekly review',
          internalNotes: 'Staff confidential note.',
          reportedByName: 'Class Teacher',
          notifyGuardian: true,
        };
      }
      if (url.startsWith('/api/v1/students?')) {
        return {
          data: [
            {
              id: 'stu-1',
              studentCode: 'STD-101',
              nameEn: 'Ayesha Rahman',
              nameBn: 'আয়েশা রহমান',
            },
          ],
        };
      }
      return [];
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      incidentNumber: 'DISC-2026-0002',
    });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({ id: 'disc-1' });
    const delSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ success: true });

    renderDiscipline(PRINCIPAL_USER);

    await waitFor(() => {
      expect(screen.getByTestId('discipline-total-count').textContent).toBe('1');
      expect(screen.getByTestId('discipline-high-count').textContent).toBe('1');
      expect(screen.getByText('DISC-2026-0001')).toBeTruthy();
    });

    // PeopleDesk sharp green styling & mandatory SensitiveAccessNotice
    expect(screen.getByRole('note')).toBeTruthy();
    expect(screen.getByText('Refresh').className).toContain('rounded-none');
    expect(screen.getByText('Incident Register (1)').className).toContain('border-[#2E7D32]');

    // Open decrypted detail modal with bypassCache: true
    fireEvent.click(screen.getByText('Inspect'));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        '/api/v1/discipline/disc-1?reasonCode=CARE',
        expect.objectContaining({ bypassCache: true }),
      );
      expect(screen.getByText('Decrypted confidential incident narrative.')).toBeTruthy();
    });

    // Update incident
    fireEvent.click(screen.getByText('Save Updates'));
    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        '/api/v1/discipline/disc-1',
        expect.objectContaining({
          actionTaken: 'Verbal warning & counselor check-in',
          notifyGuardian: true,
        }),
      );
    });

    // Re-open detail and confirm two-step Archive (soft-delete)
    fireEvent.click(screen.getByText('Inspect'));
    await waitFor(() => {
      expect(screen.getByText('Archive Incident')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Archive Incident'));
    fireEvent.click(screen.getByText('Confirm Archive'));
    await waitFor(() => {
      expect(delSpy).toHaveBeenCalledWith('/api/v1/discipline/disc-1');
    });

    // Switch to New Incident Entry tab and create a new incident
    fireEvent.click(screen.getByText('New Incident Entry'));
    fireEvent.change(screen.getByLabelText(/Select Student/i), { target: { value: 'stu-1' } });
    fireEvent.change(screen.getByLabelText(/Incident Subject/i), {
      target: { value: 'Repeated disruption in hallway' },
    });
    fireEvent.change(screen.getByLabelText(/Detailed Incident Description/i), {
      target: { value: 'Loud argument during class change period.' },
    });
    fireEvent.change(screen.getByLabelText(/Action Taken/i), {
      target: { value: 'Called parent for meeting' },
    });
    fireEvent.click(screen.getByText('Encrypt & Save'));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/discipline',
        expect.objectContaining({
          studentId: 'stu-1',
          title: 'Repeated disruption in hallway',
        }),
      );
    });
  });

  it('never caches GET /api/v1/discipline/:id?reasonCode=CARE decrypted reads in apiClient heap cache', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 'disc-9', description: 'Secret' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await apiClient.get('/api/v1/discipline/disc-9?reasonCode=CARE');
    await apiClient.get('/api/v1/discipline/disc-9?reasonCode=CARE');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

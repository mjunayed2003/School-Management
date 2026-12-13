import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import HealthRecordsPage from '../app/(dashboard)/dashboard/welfare/health/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/welfare/health',
  useSearchParams: () => new URLSearchParams(),
}));

const NURSE_USER: CurrentUser = {
  id: 'usr-nurse-1',
  name: 'Nurse Farhana',
  role: 'NURSE',
  permissions: ['health.read', 'health.write', 'health.emergency', 'student.read'],
};

const CLASS_TEACHER_USER: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Class Teacher',
  role: 'CLASS_TEACHER',
  permissions: ['health.emergency', 'student.read'],
};

const ACCOUNTANT_USER: CurrentUser = {
  id: 'usr-acc-1',
  name: 'Accountant',
  role: 'ACCOUNTANT',
  permissions: ['finance.read'],
};

function renderHealth(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <HealthRecordsPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Health Records Dashboard Page (/dashboard/welfare/health)', () => {
  afterEach(() => {
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('denies access when user lacks health and student permissions and makes zero API calls', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderHealth(ACCOUNTANT_USER);

    expect(screen.getByText('Health Records Access Restricted')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('skips guardian requests endpoint for emergency-only roles and bypasses cache on emergency card loads', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/students?')) {
        return {
          data: [
            {
              id: 'stu-1',
              studentCode: 'STD-101',
              nameEn: 'Ayesha Rahman',
              bloodGroup: 'O+',
            },
          ],
        };
      }
      if (url === '/api/v1/health/students/stu-1/emergency-summary') {
        return {
          studentId: 'stu-1',
          studentName: 'Ayesha Rahman',
          allergies: 'Peanut Allergy',
          bloodGroup: 'O+',
          emergencyContactName: 'Karim Rahman',
          emergencyContactPhone: '01711000001',
          emergencyContactRelation: 'Father',
        };
      }
      return [];
    });

    renderHealth(CLASS_TEACHER_USER);

    await waitFor(() => {
      expect(screen.getByText('Ayesha Rahman')).toBeTruthy();
    });

    expect(getSpy).not.toHaveBeenCalledWith('/api/v1/health/requests?limit=50');
    expect(screen.queryByText('Full Record Editor')).toBeNull();

    fireEvent.click(screen.getByText('Load Emergency Card (Audited)'));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        '/api/v1/health/students/stu-1/emergency-summary',
        expect.objectContaining({ bypassCache: true }),
      );
      expect(screen.getByText('Peanut Allergy')).toBeTruthy();
    });
  });

  it('supports PeopleDesk UI, clinical edit including field clearing, and guardian request approval for health staff', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/students?')) {
        return {
          data: [
            {
              id: 'stu-1',
              studentCode: 'STD-101',
              nameEn: 'Ayesha Rahman',
              bloodGroup: 'O+',
            },
          ],
        };
      }
      if (url === '/api/v1/health/requests?limit=50') {
        return [
          {
            id: 'hreq-1',
            studentId: 'stu-1',
            studentName: 'Ayesha Rahman',
            requestedByName: 'Karim Rahman',
            proposedChanges: { allergies: 'Shellfish' },
            status: 'PENDING',
            createdAt: '2026-12-10T09:00:00.000Z',
          },
        ];
      }
      if (url.startsWith('/api/v1/health/students/stu-1?reasonCode=CARE')) {
        return {
          bloodGroup: 'O+',
          allergies: 'Old Allergy',
          chronicConditions: '',
          medications: '',
          vaccinationRecords: '',
          disabilitiesSpecialNeeds: '',
          doctorInfo: 'Dr. Khan',
          emergencyContactName: 'Karim Rahman',
          emergencyContactPhone: '01711000001',
          emergencyContactRelation: 'Father',
        };
      }
      return [];
    });

    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({ id: 'health-1' });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ status: 'APPROVED' });

    renderHealth(NURSE_USER);

    await waitFor(() => {
      expect(screen.getByTestId('health-students-count').textContent).toBe('1');
      expect(screen.getByTestId('health-requests-count').textContent).toBe('1');
    });

    expect(screen.getByRole('note')).toBeTruthy();
    expect(screen.getByText('Refresh').className).toContain('rounded-none');
    expect(screen.getByText('Emergency Summary Cards').className).toContain('border-[#2E7D32]');

    // Open Full Record Editor and clear allergies
    fireEvent.click(screen.getByText('Full Record Editor'));
    fireEvent.click(screen.getByText('Open & Edit Record'));

    await waitFor(() => {
      expect(screen.getByLabelText(/Allergy Information/i)).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/Allergy Information/i), { target: { value: '' } });
    fireEvent.click(screen.getByText('Encrypt & Save'));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        '/api/v1/health/students/stu-1',
        expect.objectContaining({ allergies: '', bloodGroup: 'O+' }),
      );
    });

    // Review guardian update request
    fireEvent.click(screen.getByText('Guardian Requests (1)'));
    fireEvent.click(screen.getByText('Approve & Merge'));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/health/requests/hreq-1/review', {
        status: 'APPROVED',
      });
    });
  });

  it('never caches GET /api/v1/health/students/:id endpoints in apiClient heap cache', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ studentId: 'stu-9', allergies: 'Pollen' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await apiClient.get('/api/v1/health/students/stu-9/emergency-summary');
    await apiClient.get('/api/v1/health/students/stu-9/emergency-summary');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

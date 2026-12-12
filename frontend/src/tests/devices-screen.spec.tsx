import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DevicesDashboardPage from '../app/(dashboard)/dashboard/devices/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/devices',
  useSearchParams: () => new URLSearchParams(),
}));

function renderDevices(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <DevicesDashboardPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Devices Dashboard Page (/dashboard/devices)', () => {
  const managerUser: CurrentUser = {
    id: 'dev-mgr-1',
    name: 'Device Admin',
    role: 'ADMIN',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['device.read', 'device.manage', 'device.events.review'],
  };

  const readOnlyUser: CurrentUser = {
    id: 'dev-reader-1',
    name: 'Device Viewer',
    role: 'STAFF',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['device.read'],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockDevicesApi(overrides?: { empty?: boolean }) {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/devices/cards/list')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'card-1',
                  targetType: 'STUDENT',
                  cardLastFour: 'C1D4',
                  status: 'ACTIVE',
                  student: { id: 'stu-1', nameEn: 'Nadia Rahman', studentCode: 'STU-2026-011' },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/devices/mappings')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'map-1',
                  personId: '10042',
                  targetType: 'STUDENT',
                  student: { id: 'stu-1', nameEn: 'Nadia Rahman' },
                  device: { id: 'dev-1', name: 'Main Gate ZKTeco' },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/devices/anomalies')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'anom-1',
                  anomalyType: 'IMPOSSIBLE_TRAVEL',
                  severity: 'HIGH',
                  status: 'PENDING_REVIEW',
                  personId: '10042',
                  eventTime: '2026-12-11T03:00:00.000Z',
                  details: {
                    reason: 'Punched at "Main Gate" and "Hostel Gate" within 5 minutes',
                  },
                  device: { id: 'dev-1', name: 'Main Gate ZKTeco', location: 'Main Gate' },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/students')) {
        return overrides?.empty
          ? { data: [] }
          : { data: [{ id: 'stu-1', nameEn: 'Nadia Rahman', studentCode: 'STU-2026-011' }] };
      }
      if (url.startsWith('/api/v1/teachers')) {
        return overrides?.empty ? { data: [] } : { data: [{ id: 'tch-1', nameEn: 'Karim Uddin' }] };
      }
      if (url.startsWith('/api/v1/devices')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'dev-1',
                  name: 'Main Gate ZKTeco',
                  deviceType: 'BIOMETRIC',
                  location: 'Main Gate',
                  serialNumber: 'ZK-2026-001',
                  secretLastFour: '9f8e',
                  status: 'ACTIVE',
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      return [];
    });
  }

  it('renders live terminals, rotated HMAC secret banner, cards, mappings, and anomalies', async () => {
    mockDevicesApi();
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      deviceId: 'dev-1',
      secret: 'new-hmac-secret-once',
      secretLastFour: 'once',
    });
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({
      id: 'anom-1',
      status: 'RESOLVED',
    });

    renderDevices(managerUser);

    await waitFor(() => {
      expect(screen.getByText('Main Gate ZKTeco')).toBeTruthy();
    });
    expect(screen.getByText('HMAC: ****9f8e')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Rotate Secret' }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/devices/dev-1/rotate-secret',
        expect.any(Object),
      );
      expect(screen.getByText('new-hmac-secret-once')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'RFID Smart Cards' }));
    await waitFor(() => {
      expect(screen.getByText('Nadia Rahman')).toBeTruthy();
      expect(screen.getByText('****C1D4')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Biometric PIN Mappings' }));
    await waitFor(() => {
      expect(screen.getByText('10042')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Punch Anomalies' }));
    await waitFor(() => {
      expect(
        screen.getByText('Punched at "Main Gate" and "Hostel Gate" within 5 minutes'),
      ).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));
    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/api/v1/devices/anomalies/anom-1/review', {
        status: 'RESOLVED',
      });
    });
  });

  it('renders honest empty state when DB returns zero rows', async () => {
    mockDevicesApi({ empty: true });
    renderDevices(managerUser);

    await waitFor(() => {
      expect(screen.getByText('No attendance devices registered yet.')).toBeTruthy();
    });
  });

  it('enforces negative RBAC: hides admin write/review controls from read-only user and blocks unauthorized roles', async () => {
    mockDevicesApi();
    renderDevices(readOnlyUser);

    await waitFor(() => expect(screen.getByText('Main Gate ZKTeco')).toBeTruthy());
    expect(screen.queryByText('Register New Attendance Terminal')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Rotate Secret' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Revoke' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Punch Anomalies' }));
    await waitFor(() => expect(screen.getByText('IMPOSSIBLE_TRAVEL')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Resolve' })).toBeNull();

    const teacherUser: CurrentUser = {
      id: 'teacher-1',
      name: 'Teacher',
      role: 'TEACHER',
      tenantId: 'tenant-1',
      tenantStatus: 'ACTIVE',
      subscriptionStatus: 'active',
      permissions: [],
    };
    const getSpy = vi.spyOn(apiClient, 'get');
    getSpy.mockClear();

    renderDevices(teacherUser);
    expect(screen.getByText('You do not have permission to view Devices.')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });
});

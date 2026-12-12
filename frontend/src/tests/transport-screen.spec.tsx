import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import TransportDashboardPage from '../app/(dashboard)/dashboard/transport/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/transport',
  useSearchParams: () => new URLSearchParams(),
}));

function renderTransport(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <TransportDashboardPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Transport Dashboard Page (/dashboard/transport)', () => {
  const managerUser: CurrentUser = {
    id: 'trans-mgr-1',
    name: 'Fleet Supervisor',
    role: 'ADMIN',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['transport.read', 'transport.manage', 'transport.trip', 'transport.track.fleet'],
  };

  const readOnlyUser: CurrentUser = {
    id: 'trans-reader-1',
    name: 'Read Only User',
    role: 'GUARDIAN',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['transport.read'],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockTransportApi(overrides?: { empty?: boolean }) {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/transport/routes/rt-1')) {
        return {
          id: 'rt-1',
          code: 'RT-01',
          name: 'Uttara Express',
          stops: [{ id: 'stop-1', name: 'House Building', sequence: 1, pickupTime: '07:15' }],
        };
      }
      if (url.startsWith('/api/v1/transport/routes')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'rt-1',
                  code: 'RT-01',
                  name: 'Uttara Express',
                  startLocation: 'Uttara 10',
                  endLocation: 'Campus',
                  monthlyFeeMinorUnits: 150000,
                  stops: [
                    { id: 'stop-1', name: 'House Building', sequence: 1, pickupTime: '07:15' },
                  ],
                  _count: { studentAssignments: 1, assignedVehicles: 1 },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/transport/vehicles/alerts/documents')) {
        return overrides?.empty
          ? []
          : [
              {
                vehicleId: 'veh-1',
                registrationNumber: 'DHAKA-BA-11-2233',
                alertType: 'FITNESS_EXPIRING_SOON',
                expiryDate: '2026-12-25',
                daysRemaining: 13,
              },
            ];
      }
      if (url.startsWith('/api/v1/transport/vehicles')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'veh-1',
                  registrationNumber: 'DHAKA-BA-11-2233',
                  vehicleType: 'BUS',
                  capacity: 40,
                  status: 'ACTIVE',
                  fitnessExpiryDate: '2026-12-25T00:00:00.000Z',
                  assignedRoute: { id: 'rt-1', name: 'Uttara Express' },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/transport/staff')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'st-1',
                  type: 'DRIVER',
                  name: 'Md. Rafiq Mia',
                  phone: '01700000000',
                  licenseNumber: 'DL-1234',
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/transport/assignments')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'asg-1',
                  direction: 'ROUND_TRIP',
                  monthlyFeeMinorUnits: 150000,
                  student: { id: 'stu-1', nameEn: 'Tanvir Hasan', studentCode: '101' },
                  route: { id: 'rt-1', name: 'Uttara Express', code: 'RT-01' },
                  pickupStop: { id: 'stop-1', name: 'House Building' },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/transport/trips')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'trip-1',
                  tripType: 'MORNING_PICKUP',
                  status: 'SCHEDULED',
                  tripDate: '2026-12-12T00:00:00.000Z',
                  route: { id: 'rt-1', code: 'RT-01', name: 'Uttara Express' },
                  vehicle: { id: 'veh-1', registrationNumber: 'DHAKA-BA-11-2233' },
                  driver: { id: 'st-1', name: 'Md. Rafiq Mia' },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/transport/tracking/fleet')) {
        return [];
      }
      if (url.startsWith('/api/v1/transport/config')) {
        return {
          maxSpeedKmh: 60,
          lateArrivalThresholdMinutes: 15,
          trailRetentionDays: 7,
          notifyGuardiansOnBoarding: true,
          notifyGuardiansOnAlighting: true,
          notifyGuardiansOnAlerts: false,
        };
      }
      if (url.startsWith('/api/v1/students')) {
        return { data: [{ id: 'stu-1', nameEn: 'Tanvir Hasan', studentCode: '101' }] };
      }
      return null;
    });
  }

  it('renders live routes, stops, fees, and document expiry alerts without mock data', async () => {
    mockTransportApi();
    renderTransport(managerUser);

    await waitFor(() => {
      expect(screen.getByText('Uttara Express')).toBeTruthy();
    });

    expect(screen.getByText('House Building')).toBeTruthy();
    expect(screen.getByText(/BDT 1,500\.00/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Vehicles, Drivers & Expiry Alerts/i }));
    await waitFor(() => {
      expect(screen.getByText('FITNESS_EXPIRING_SOON')).toBeTruthy();
      expect(screen.getByText('Md. Rafiq Mia')).toBeTruthy();
    });
  });

  it('renders honest empty state when database has no routes', async () => {
    mockTransportApi({ empty: true });
    renderTransport(managerUser);

    await waitFor(() => {
      expect(screen.getByText('No transport routes configured yet.')).toBeTruthy();
    });
  });

  it('handles deleting a stop and starting a scheduled trip', async () => {
    mockTransportApi();
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ success: true });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ ok: true });

    renderTransport(managerUser);
    await waitFor(() => expect(screen.getByText('House Building')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Remove stop House Building' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('/api/v1/transport/stops/stop-1');
    });

    fireEvent.click(screen.getByRole('button', { name: /Trips, Attendance & Assignments/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Start Trip/i })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Start Trip/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/transport/trips/trip-1/start', {});
    });
  });

  it('hides management controls for read-only users (RBAC negative check)', async () => {
    mockTransportApi();
    renderTransport(readOnlyUser);

    await waitFor(() => expect(screen.getByText('Uttara Express')).toBeTruthy());
    expect(screen.queryByRole('button', { name: /Save Route/i })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove stop House Building' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Trips, Attendance & Assignments/i }));
    expect(screen.queryByRole('button', { name: /Start Trip/i })).toBeNull();
  });

  it('denies access when user lacks transport permissions', () => {
    renderTransport({
      ...readOnlyUser,
      permissions: [],
    });

    expect(screen.getByText('You do not have permission to view Transport.')).toBeTruthy();
  });
});

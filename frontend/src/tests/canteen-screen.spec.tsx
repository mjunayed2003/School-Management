import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CanteenDashboardPage from '../app/(dashboard)/dashboard/canteen/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/canteen',
  useSearchParams: () => new URLSearchParams(),
}));

function renderCanteen(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <CanteenDashboardPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Canteen Dashboard Page (/dashboard/canteen)', () => {
  const managerUser: CurrentUser = {
    id: 'canteen-mgr-1',
    name: 'Canteen Supervisor',
    role: 'ADMIN',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: [
      'canteen.read',
      'canteen.manage',
      'canteen.sell',
      'wallet.topup',
      'wallet.limits',
    ],
  };

  const readOnlyUser: CurrentUser = {
    id: 'canteen-reader-1',
    name: 'Read Only Viewer',
    role: 'STAFF',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['canteen.read'],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockCanteenApi(overrides?: { empty?: boolean }) {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/canteen/menu')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'menu-1',
                  code: 'SNK-01',
                  name: 'Chicken Samosa',
                  nameBn: 'চিকেন সমুচা',
                  category: 'SNACK',
                  priceMinorUnits: 3500,
                  isAvailable: true,
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/students')) {
        return overrides?.empty
          ? { data: [], total: 0 }
          : {
              data: [
                {
                  id: 'stu-1',
                  nameEn: 'Ayaan Karim',
                  studentCode: 'STU-2026-001',
                },
              ],
            };
      }
      if (url.startsWith('/api/v1/canteen/register/today')) {
        return overrides?.empty
          ? null
          : {
              id: 'reg-1',
              status: 'OPEN',
              openingCashMinorUnits: 100000,
              totalCashSalesMinorUnits: 7000,
              totalWalletSalesMinorUnits: 3500,
              netRevenueMinorUnits: 10500,
              expectedCashMinorUnits: 107000,
            };
      }
      if (url.startsWith('/api/v1/canteen/sales')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'sale-1',
                  receiptNumber: 'POS-2026-0001',
                  paymentMethod: 'CASH',
                  totalAmountMinorUnits: 7000,
                  status: 'COMPLETED',
                  student: null,
                  items: [{ id: 'si-1', itemName: 'Chicken Samosa', quantity: 2 }],
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/canteen/wallets/student/stu-1')) {
        return overrides?.empty
          ? null
          : {
              walletId: 'wal-1',
              id: 'wal-1',
              studentId: 'stu-1',
              studentName: 'Ayaan Karim',
              status: 'ACTIVE',
              currentBalanceMinorUnits: 50000,
              dailySpendingLimitMinorUnits: 20000,
              todaySpentMinorUnits: 3500,
              remainingDailyLimitMinorUnits: 16500,
            };
      }
      return [];
    });
  }

  it('renders live DB menu items, prices, and register totals', async () => {
    mockCanteenApi();
    renderCanteen(managerUser);

    await waitFor(() => {
      expect(screen.getByText('Chicken Samosa')).toBeTruthy();
    });

    expect(screen.getByText('SNK-01')).toBeTruthy();
    expect(screen.getByText('BDT 35.00')).toBeTruthy();
    expect(screen.getByText('BDT 105.00')).toBeTruthy();
    expect(screen.getByText('OPEN')).toBeTruthy();
  });

  it('shows empty database state with zero hardcoded demo rows', async () => {
    mockCanteenApi({ empty: true });
    renderCanteen(managerUser);

    await waitFor(() => {
      expect(screen.getByText('No canteen menu items configured yet.')).toBeTruthy();
    });
    expect(screen.getByText('NOT OPENED')).toBeTruthy();
  });

  it('loads student wallet balance using walletId and submits top-up + daily limit update', async () => {
    mockCanteenApi();
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ ok: true });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({ ok: true });

    renderCanteen(managerUser);
    await waitFor(() => expect(screen.getByText('Chicken Samosa')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Student Wallets' }));

    await waitFor(() => {
      expect(screen.getByText('BDT 500.00')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Recharge Wallet' }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/canteen/wallets/topup',
        expect.objectContaining({
          walletId: 'wal-1',
          amountMinorUnits: 50000,
        }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Update Limit' }));
    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith('/api/v1/canteen/wallets/wal-1/limits', {
        dailySpendingLimitMinorUnits: 20000,
      });
    });
  });

  it('completes POS sale and triggers supervisor refund on live receipts', async () => {
    mockCanteenApi();
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'sale-2' });

    renderCanteen(managerUser);
    await waitFor(() => expect(screen.getByText('Chicken Samosa')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'POS Counter & Receipts' }));

    await waitFor(() => {
      expect(screen.getByText('POS-2026-0001')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Complete Sale' }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/canteen/sales',
        expect.objectContaining({
          paymentMethod: 'CASH',
          items: [{ menuItemId: 'menu-1', quantity: 1 }],
          dailyRegisterId: 'reg-1',
        }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Refund Sale' }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/canteen/sales/refund', {
        saleId: 'sale-1',
        reason: 'Counter refund requested by supervisor',
      });
    });
  });

  it('enforces negative RBAC: hides write/refund actions from read-only user and blocks unauthorized roles', async () => {
    mockCanteenApi();
    renderCanteen(readOnlyUser);

    await waitFor(() => expect(screen.getByText('Chicken Samosa')).toBeTruthy());
    expect(screen.queryByText('Add Canteen Menu Item')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mark Out of Stock' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'POS Counter & Receipts' }));
    await waitFor(() => expect(screen.getByText('POS-2026-0001')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Refund Sale' })).toBeNull();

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

    renderCanteen(teacherUser);
    expect(screen.getByText('You do not have permission to view Canteen.')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });
});

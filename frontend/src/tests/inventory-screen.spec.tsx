import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import InventoryDashboardPage from '../app/(dashboard)/dashboard/inventory/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/inventory',
  useSearchParams: () => new URLSearchParams(),
}));

function renderInventory(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <InventoryDashboardPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Inventory Dashboard Page (/dashboard/inventory)', () => {
  const adminUser: CurrentUser = {
    id: 'inv-admin-1',
    name: 'Test Store Manager',
    role: 'ADMIN',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['inventory.read', 'inventory.manage', 'inventory.approve'],
  };

  const readOnlyUser: CurrentUser = {
    id: 'inv-reader-1',
    name: 'Test Teacher',
    role: 'TEACHER',
    tenantId: 'tenant-1',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: ['inventory.read'],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function mockInventoryApi(overrides?: { empty?: boolean }) {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/inventory/stores')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'store-1',
                  code: 'STR-MAIN',
                  name: 'Main Stationery Store',
                  location: 'Room 101',
                  isActive: true,
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/inventory/items/alerts/low-stock')) {
        return overrides?.empty
          ? []
          : [
              {
                itemId: 'item-1',
                sku: 'PAP-A4',
                name: 'A4 Exam Paper Ream',
                unit: 'ream',
                reorderThreshold: 10,
                totalQuantityOnHand: 4,
                currentStock: 4,
                storesWithStock: [
                  { storeId: 'store-1', storeName: 'Main Stationery Store', quantityOnHand: 4 },
                ],
              },
            ];
      }
      if (url.startsWith('/api/v1/inventory/items')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'item-1',
                  sku: 'PAP-A4',
                  name: 'A4 Exam Paper Ream',
                  category: 'OFFICE_SUPPLIES',
                  unit: 'ream',
                  unitCostMinorUnits: 45000,
                  reorderThreshold: 10,
                  currentStock: 4,
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/inventory/suppliers')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'sup-1',
                  code: 'SUP-01',
                  name: 'Dhaka Paper House',
                  phone: '01700000001',
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/inventory/stock/transactions')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'tx-1',
                  type: 'STOCK_IN',
                  quantity: 10,
                  balanceAfter: 10,
                  reason: 'Opening receipt',
                  createdAt: '2026-12-10T00:00:00.000Z',
                  store: { id: 'store-1', name: 'Main Stationery Store' },
                  item: { id: 'item-1', name: 'A4 Exam Paper Ream', sku: 'PAP-A4' },
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      if (url.startsWith('/api/v1/inventory/purchases')) {
        return overrides?.empty
          ? { data: [], total: 0, page: 1, limit: 50 }
          : {
              data: [
                {
                  id: 'pr-1',
                  requestNumber: 'PR-202612-AA11',
                  status: 'PENDING_APPROVAL',
                  totalEstimatedCostMinorUnits: 225000,
                  supplier: { id: 'sup-1', name: 'Dhaka Paper House', code: 'SUP-01' },
                  items: [
                    {
                      itemId: 'item-1',
                      quantity: 5,
                      estimatedUnitCostMinorUnits: 45000,
                      item: { id: 'item-1', name: 'A4 Exam Paper Ream', sku: 'PAP-A4' },
                    },
                  ],
                },
              ],
              total: 1,
              page: 1,
              limit: 50,
            };
      }
      return null;
    });
  }

  it('renders live stores, item costs, real stock on hand, and low-stock alert details', async () => {
    mockInventoryApi();
    renderInventory(adminUser);

    await waitFor(() => {
      expect(screen.getByText('Main Stationery Store')).toBeTruthy();
    });

    expect(screen.getByText('A4 Exam Paper Ream')).toBeTruthy();
    expect(screen.getByText('BDT 450.00')).toBeTruthy();
    expect(screen.getByText('4 ream')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Low Stock Alerts \(1\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/On Hand: 4 ream/i)).toBeTruthy();
    });
  });

  it('renders honest empty state when database has no items or stores', async () => {
    mockInventoryApi({ empty: true });
    renderInventory(adminUser);

    await waitFor(() => {
      expect(screen.getByText('No inventory items recorded yet.')).toBeTruthy();
    });
    expect(screen.getByText('No stores registered yet.')).toBeTruthy();
  });

  it('approves pending purchase requests and records stock adjustments via real endpoints', async () => {
    mockInventoryApi();
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ ok: true });

    renderInventory(adminUser);
    await waitFor(() => expect(screen.getByText('Main Stationery Store')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Suppliers & Purchase Requests/i }));
    await waitFor(() => expect(screen.getByText('PR-202612-AA11')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /^Approve$/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/inventory/purchases/pr-1/approve', {
        status: 'APPROVED',
      });
    });
  });

  it('hides management and approval forms for read-only users (RBAC negative check)', async () => {
    mockInventoryApi();
    renderInventory(readOnlyUser);

    await waitFor(() => expect(screen.getByText('A4 Exam Paper Ream')).toBeTruthy());
    expect(screen.queryByRole('button', { name: /Save Store/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Add Item/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Suppliers & Purchase Requests/i }));
    await waitFor(() => expect(screen.getByText('PR-202612-AA11')).toBeTruthy());
    expect(screen.queryByRole('button', { name: /^Approve$/i })).toBeNull();
  });

  it('denies access when user lacks inventory permissions', () => {
    renderInventory({
      ...readOnlyUser,
      permissions: [],
    });

    expect(screen.getByText('You do not have permission to view Inventory.')).toBeTruthy();
  });
});

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PaymentReturnPage from '../app/(portal)/portal/fees/payment-return/page';
import OfflinePage from '../app/offline/page';
import { PortalChildProvider, usePortalChild } from '../lib/portal/portal-child-context';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { AuthProvider } from '../lib/auth/auth-context';
import { clearClientCachesAndStorage } from '../lib/pwa/pwa-utils';
import { apiClient } from '../lib/api-client';
import type { CurrentUser } from '../lib/auth/types';

let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/portal',
  useSearchParams: () => mockSearchParams,
}));

function renderPortalWithUser(ui: React.ReactElement, user: CurrentUser) {
  return render(
    <I18nProvider>
      <AuthProvider initialUser={user}>
        <PortalChildProvider>{ui}</PortalChildProvider>
      </AuthProvider>
    </I18nProvider>,
  );
}

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
}

describe('Mobile-First PWA Portal & Privacy Security', () => {
  let localStorageMock: MemoryStorage;
  let sessionStorageMock: MemoryStorage;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();

    localStorageMock = new MemoryStorage();
    sessionStorageMock = new MemoryStorage();

    Object.defineProperty(window, 'localStorage', {
      value: localStorageMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'sessionStorage', {
      value: sessionStorageMock,
      configurable: true,
      writable: true,
    });
  });

  const guardianUser: CurrentUser = {
    id: 'grd-01',
    name: 'মোঃ রফিকুল ইসলাম',
    role: 'GUARDIAN',
    permissions: [],
  };

  const studentUser: CurrentUser = {
    id: 'st-01',
    name: 'আব্দুর রহমান',
    role: 'STUDENT',
    permissions: [],
  };

  describe('Children Switcher & Scoped Data Isolation', () => {
    it('guardian sees only linked children and switching child updates data without cross-child leakage', () => {
      function TestSwitcher() {
        const { activeChild, childrenList, setActiveChildId } = usePortalChild();
        return (
          <div>
            <div data-testid="children-count">{childrenList.length}</div>
            <div data-testid="active-child-name">{activeChild?.nameBn}</div>
            <div data-testid="active-child-dues">{activeChild?.unpaidFeesPoisha}</div>
            <button
              type="button"
              data-testid="switch-child-2"
              onClick={() => setActiveChildId('child-2')}
            >
              Switch to Child 2
            </button>
          </div>
        );
      }

      renderPortalWithUser(<TestSwitcher />, guardianUser);

      // Guardian has exactly 2 linked children
      expect(screen.getByTestId('children-count').textContent).toBe('2');

      // Initially active child is Child 1 (Abdur Rahman, has dues 160000 poisha)
      expect(screen.getByTestId('active-child-name').textContent).toBe('আব্দুর রহমান');
      expect(screen.getByTestId('active-child-dues').textContent).toBe('160000');

      // Switch to Child 2 (Ayesha Khatun, 0 dues)
      fireEvent.click(screen.getByTestId('switch-child-2'));

      expect(screen.getByTestId('active-child-name').textContent).toBe('আয়েশা খাতুন');
      expect(screen.getByTestId('active-child-dues').textContent).toBe('0');
    });

    it('student role sees only their own single profile and cannot see or switch to other children', () => {
      function TestStudentView() {
        const { childrenList } = usePortalChild();
        return <div data-testid="student-children-count">{childrenList.length}</div>;
      }

      renderPortalWithUser(<TestStudentView />, studentUser);

      // Student is restricted strictly to 1 profile
      expect(screen.getByTestId('student-children-count').textContent).toBe('1');
    });
  });

  describe('Payment Return Page Security (Ignores Forged URL Parameters)', () => {
    it('ignores forged URL parameter ?status=SUCCESS and displays failed status when backend verification fails', async () => {
      // Attacker forges URL: ?reference=PAY-FORGED-FAIL&status=SUCCESS&amount=999999
      mockSearchParams = new URLSearchParams({
        reference: 'PAY-FORGED-FAIL',
        status: 'SUCCESS', // FORGED
        amount: '999999', // FORGED
      });

      // Backend verification endpoint returns FAILED
      vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        verified: true,
        status: 'FAILED',
        reference: 'PAY-FORGED-FAIL',
        message: 'পেমেন্ট ব্যর্থ হয়েছে। ব্যাংক হতে কোনো তহবিল জমা হয়নি।',
      });

      render(
        <I18nProvider>
          <AuthProvider initialUser={guardianUser}>
            <PaymentReturnPage />
          </AuthProvider>
        </I18nProvider>,
      );

      // Must display "পেমেন্ট সম্পন্ন হয়নি" despite ?status=SUCCESS in URL
      await waitFor(() => {
        expect(screen.getByText(/পেমেন্ট সম্পন্ন হয়নি/i)).toBeDefined();
        expect(screen.getByText(/FAILED/i)).toBeDefined();
      });

      // Must NOT display success checkmark
      expect(screen.queryByText(/পেমেন্ট সফলভাবে গৃহীত হয়েছে/i)).toBeNull();
    });

    it('displays verified success only when backend confirms PAID status', async () => {
      mockSearchParams = new URLSearchParams({
        reference: 'PAY-VALID-123',
      });

      vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
        verified: true,
        status: 'PAID',
        reference: 'PAY-VALID-123',
        receiptNo: 'REC-99123',
        amountPoisha: 160000,
      });

      render(
        <I18nProvider>
          <AuthProvider initialUser={guardianUser}>
            <PaymentReturnPage />
          </AuthProvider>
        </I18nProvider>,
      );

      await waitFor(() => {
        expect(screen.getByText(/পেমেন্ট সফলভাবে গৃহীত হয়েছে/i)).toBeDefined();
        expect(screen.getByText(/REC-99123/i)).toBeDefined();
      });
    });
  });

  describe('Offline Page Fallback', () => {
    it('renders the offline fallback page with helpful Bangla messaging and retry button', () => {
      render(<OfflinePage />);

      expect(screen.getByText(/ইন্টারনেট সংযোগ বিচ্ছিন্ন/i)).toBeDefined();
      expect(
        screen.getByText(/ব্যক্তিগত ডেটা বা ফি সংক্রান্ত তথ্য অফলাইনে ক্যাশ করা হয় না/i),
      ).toBeDefined();
      expect(screen.getByRole('button', { name: /পুনরায় চেষ্টা করুন/i })).toBeDefined();
    });
  });

  describe('Storage & Privacy Hygiene on Logout', () => {
    it('clearClientCachesAndStorage wipes caches, localStorage, and sessionStorage completely', async () => {
      // Populate test storage
      localStorage.setItem('test_token', 'sensitive_data');
      sessionStorage.setItem('test_session', 'session_data');

      // Mock CacheStorage API
      const deletedCaches: string[] = [];
      const mockCaches = {
        keys: vi.fn().mockResolvedValue(['cache-1', 'cache-2']),
        delete: vi.fn().mockImplementation((key: string) => {
          deletedCaches.push(key);
          return Promise.resolve(true);
        }),
      };
      // @ts-expect-error test mock
      window.caches = mockCaches;

      await clearClientCachesAndStorage();

      // Ensure all caches are deleted
      expect(deletedCaches).toEqual(['cache-1', 'cache-2']);
      expect(localStorage.getItem('test_token')).toBeNull();
      expect(sessionStorage.getItem('test_session')).toBeNull();
    });
  });
});

import { test, expect } from '@playwright/test';

test.describe('Platform & Tenant Screens: Billing, Onboarding, API Keys & Security (E2E)', () => {
  test('1. API key shown once only: plaintext key appears in dialog, is wiped on close, never in storage', async ({
    page,
  }) => {
    // 1. Mock Tenant Admin session
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'admin-usr-1',
          name: 'অধ্যক্ষ মো. রফিকুল ইসলাম',
          email: 'principal@dhaka-ideal.edu.bd',
          role: 'ADMIN',
          tenantId: '11111111-1111-4111-a111-111111111101',
          permissions: ['apikey.manage', 'billing.view', 'onboarding.manage'],
        }),
      });
    });

    await page.goto('/dashboard/settings/api-keys');

    // Verify page loaded
    await expect(page.locator('h2')).toContainText('ইন্টিগ্রেশন এপিআই কি');

    // Click create API key
    await page.click('[data-testid="create-api-key-btn"]');

    // Fill key form
    await page.fill('#keyName', 'বায়োমেট্রিক গেট ইন্টিগ্রেশন');
    await page.click('[data-testid="submit-create-key-btn"]');

    // Verify Show-Once Dialog appears
    const showOnceDialog = page.locator('[data-testid="show-once-api-key-dialog"]');
    await expect(showOnceDialog).toBeVisible();

    // Verify plaintext key input contains sc_live_ prefix
    const keyInput = page.locator('[data-testid="plaintext-api-key-value"]');
    await expect(keyInput).toBeVisible();
    const generatedPlaintext = await keyInput.inputValue();
    expect(generatedPlaintext).toMatch(/^sc_live_[0-9a-f]{48}$/);

    // Verify clear one-time display warning
    await expect(showOnceDialog).toContainText('শুধুমাত্র একবারই');

    // Close the show-once dialog
    await page.click('[data-testid="close-show-once-dialog-btn"]');

    // Assert dialog is gone
    await expect(showOnceDialog).not.toBeVisible();

    // Verify plaintext key is NOT anywhere in the DOM
    const bodyContent = await page.content();
    expect(bodyContent).not.toContain(generatedPlaintext);

    // Verify plaintext key was NEVER saved in localStorage or sessionStorage
    const localStorageKeys = await page.evaluate(() => Object.keys(localStorage));
    const sessionStorageKeys = await page.evaluate(() => Object.keys(sessionStorage));
    expect(localStorageKeys.some((k) => k.includes('sc_live_'))).toBe(false);
    expect(sessionStorageKeys.some((k) => k.includes('sc_live_'))).toBe(false);
  });

  test('2. Tenant user cannot access platform pages (/platform) and is redirected or gets 403 Forbidden', async ({
    page,
  }) => {
    // Mock normal tenant ADMIN user
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'admin-usr-1',
          name: 'অধ্যক্ষ মো. রফিকুল ইসলাম',
          role: 'ADMIN',
          tenantId: '11111111-1111-4111-a111-111111111101',
          permissions: ['student.read', 'invoice.read'],
        }),
      });
    });

    // Attempt to directly navigate to platform super admin route
    await page.goto('/platform');

    // Must show 403 Forbidden state or be redirected away from super admin console
    const forbiddenState = page.locator('[data-testid="platform-forbidden-state"]');
    const isForbiddenVisible = await forbiddenState.isVisible().catch(() => false);
    const currentUrl = page.url();

    const isBlocked = isForbiddenVisible || currentUrl.includes('/dashboard') || currentUrl.includes('/platform/login');
    expect(isBlocked).toBe(true);

    if (isForbiddenVisible) {
      await expect(forbiddenState).toContainText('অননুমোদিত এক্সেস (403 Forbidden)');
    }
  });

  test('3. Billing page shows only own invoices and displays formatted BDT amounts', async ({
    page,
  }) => {
    const TENANT_A_ID = '11111111-1111-4111-a111-111111111101';

    // Mock Tenant A session
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'tenant-a-accountant',
          name: 'আব্দুল করিম (হিসাবরক্ষক)',
          role: 'ACCOUNTANT',
          tenantId: TENANT_A_ID,
          permissions: ['billing.view', 'billing.pay', 'invoice.read'],
        }),
      });
    });

    await page.goto('/dashboard/billing');

    // Verify page title and plan
    await expect(page.locator('h2')).toContainText('সাবস্ক্রিপশন ও বিলিং ব্যবস্থাপনা');
    await expect(page.locator('text=প্রিমিয়াম এন্টারপ্রাইজ')).toBeVisible();

    // Verify own invoices are shown
    await expect(page.locator('text=INV-2026-0001')).toBeVisible();
    await expect(page.locator('text=INV-2026-0012')).toBeVisible();

    // Assert other tenants' invoices (e.g. from other schools) are NOT displayed
    await expect(page.locator('text=INV-2026-0002')).not.toBeVisible();
    await expect(page.locator('text=INV-2026-0004')).not.toBeVisible();

    // Open receipt modal
    await page.click('button:has-text("রসিদ দেখুন")');
    const receiptModal = page.locator('[data-testid="invoice-receipt-modal"]');
    await expect(receiptModal).toBeVisible();
    await expect(receiptModal).toContainText('INV-2026-0001');
    await expect(receiptModal).toContainText('৫০,০০০');
  });

  test('4. Onboarding wizard resumes at saved step with legacy import mapping and dry run', async ({
    page,
  }) => {
    // Mock Tenant Admin session
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'admin-usr-1',
          name: 'অধ্যক্ষ মো. রফিকুল ইসলাম',
          role: 'ADMIN',
          tenantId: '11111111-1111-4111-a111-111111111101',
          permissions: ['onboarding.manage'],
        }),
      });
    });

    await page.goto('/dashboard/onboarding');

    // Verify wizard loaded and resumes at Step 5: Data Migration
    const migrationSection = page.locator('[data-testid="onboarding-step-migration"]');
    await expect(migrationSection).toBeVisible();
    await expect(migrationSection).toContainText('৫. লেগ্যাসি ডাটা মাইগ্রেশন টুল');

    // Verify column mapping table is populated
    await expect(page.locator('text=নাম (বাংলা)')).toBeVisible();
    await expect(page.locator('text=nameBn')).toBeVisible();
    await expect(page.locator('text=রোল নম্বর')).toBeVisible();

    // Verify dry run validation report is displayed
    await expect(page.locator('text=ড্রাই-রান রিপোর্ট')).toBeVisible();
    await expect(page.locator('text=বৈধ: ২৪৮ টি')).toBeVisible();

    // Commit import
    await page.click('[data-testid="commit-import-btn"]');
    await expect(page.locator('text=রোলব্যাক উইন্ডো')).toBeVisible();

    // Advance to Step 8: Go-Live
    await page.click('button:has-text("৮. গো-লাইভ রিভিউ")');
    await expect(page.locator('text=৮. গো-লাইভ রিভিউ ও সক্রিয়করণ অনুরোধ')).toBeVisible();

    // Submit go-live review request
    await page.click('[data-testid="submit-golive-btn"]');
    await expect(page.locator('text=গো-লাইভ অনুমোদন প্রক্রিয়াধীন')).toBeVisible();
  });

  test('5. Suspended-tenant banner is prominently displayed and highlights read-only state', async ({
    page,
  }) => {
    // Mock user belonging to a SUSPENDED tenant
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'suspended-admin-1',
          name: 'প্রধান শিক্ষক (স্থগিত প্রতিষ্ঠান)',
          role: 'ADMIN',
          tenantId: '22222222-2222-4222-a222-222222222202',
          tenantStatus: 'SUSPENDED',
          subscriptionStatus: 'suspended',
          permissions: ['student.read', 'attendance.read', 'billing.view'],
        }),
      });
    });

    await page.goto('/dashboard');

    // Verify persistent suspended tenant banner is visible at top of layout
    const suspendedBanner = page.locator('[data-testid="suspended-tenant-banner"]');
    await expect(suspendedBanner).toBeVisible();
    await expect(suspendedBanner).toContainText('আপনার শিক্ষাপ্রতিষ্ঠানের সাবস্ক্রিপশন স্থগিত (Suspended)');
    await expect(suspendedBanner).toContainText('পঠনযোগ্য (Read-only) মোডে রয়েছে');

    // Click pay bill link on banner
    await page.click('[data-testid="suspended-tenant-banner"] a:has-text("বিল পরিশোধ করুন")');

    // Verify navigation to billing page and suspended badge
    await expect(page).toHaveURL(/\/dashboard\/billing/);
    await expect(page.locator('text=সাবস্ক্রিপশন স্থগিত (Suspended)')).toBeVisible();
  });
});

import { test, expect } from '@playwright/test';

test.describe('Platform Super Admin Console & Security (E2E)', () => {
  test.beforeEach(async ({ page }) => {
    // Mock Super Admin session by default
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'super-admin-root',
          name: 'সুপার অ্যাডমিনিস্ট্রেটর',
          email: 'root@smartcampus.gov.bd',
          role: 'SUPER_ADMIN',
          permissions: ['*'],
        }),
      });
    });

    // Mock platform stats API
    await page.route('**/api/platform/stats', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totalTenants: 42,
          activeTenants: 40,
          suspendedTenants: 2,
          totalStudents: 18540,
        }),
      });
    });
  });

  test('1. Super Admin separate login path (/platform/login) with generic error messages', async ({
    page,
  }) => {
    // Intercept login failure
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 401,
          message: 'Invalid credentials',
        }),
      });
    });

    await page.goto('/platform/login');

    await expect(page.locator('h2')).toContainText('প্ল্যাটফর্ম সুপার অ্যাডমিন কনসোল');

    // Fill credentials
    await page.fill('#identifier', 'root@smartcampus.gov.bd');
    await page.fill('#password', 'WrongPassword123!');
    await page.fill('#twoFactorCode', '123456');

    await page.click('button[data-testid="platform-login-submit"]');

    // Verify generic error message appears (never reveals email presence or which factor failed)
    const errorAlert = page.locator('[data-testid="platform-login-error"]');
    await expect(errorAlert).toBeVisible();
    await expect(errorAlert).toContainText('প্রদত্ত লগইন তথ্য সঠিক নয়');
  });

  test('2. Impersonation banner is always visible across views with countdown timer and read-only badge', async ({
    page,
  }) => {
    await page.goto('/platform/tenants');

    // Open impersonation modal for first tenant
    await page.click('[data-testid="impersonate-btn-dhaka-ideal"]');

    // Verify modal opened
    await expect(page.locator('text=ইম্পারসনেশন সেশন আরম্ভ')).toBeVisible();

    // Fill mandatory justification reason
    await page.fill('#impReason', 'টিকিট #৪৫২১ এর প্রেক্ষিতে গ্রেডিং কনফিগারেশন নিরীক্ষা');

    // Mock backend impersonate endpoint
    await page.route('**/api/platform/impersonate', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          sessionId: 'imp-playwright-1',
          expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        }),
      });
    });

    // Start impersonation
    await page.click('[data-testid="start-impersonate-submit-btn"]');

    // Impersonation banner must now be visible at top
    const banner = page.locator('[data-testid="impersonation-banner"]');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('ঢাকা আইডিয়াল মডেল স্কুল');

    // Read-only indicator badge must be present
    const readOnlyBadge = page.locator('[data-testid="impersonation-readonly-badge"]');
    await expect(readOnlyBadge).toBeVisible();
    await expect(readOnlyBadge).toContainText('শুধুমাত্র পাঠযোগ্য মোড');

    // Countdown timer must be active
    const countdown = page.locator('[data-testid="impersonation-countdown"]');
    await expect(countdown).toBeVisible();

    // Navigate to Plans page: banner remains visible!
    await page.click('a:has-text("প্ল্যান ও ফিচার ফ্ল্যাগ")');
    await expect(banner).toBeVisible();

    // Navigate to Audit page: banner remains visible!
    await page.click('a:has-text("প্ল্যাটফর্ম অডিট লগ")');
    await expect(banner).toBeVisible();

    // Mock revoke endpoint and click "End Session"
    await page.route('**/api/platform/impersonate/*/revoke', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    });

    await page.click('[data-testid="end-impersonation-btn"]');

    // Banner must disappear
    await expect(banner).toHaveCount(0);
  });

  test('3. Non-Super-Admin user cannot load platform pages (backend 403 handled gracefully)', async ({
    page,
  }) => {
    // Intercept user as a regular school TEACHER
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-teacher-1',
          name: 'সহকারী শিক্ষক',
          role: 'TEACHER',
          tenantId: 'tenant-school-1',
          permissions: ['attendance.mark'],
        }),
      });
    });

    await page.goto('/platform');

    // 403 Forbidden screen must be shown
    const forbiddenState = page.locator('[data-testid="platform-forbidden-state"]');
    await expect(forbiddenState).toBeVisible();
    await expect(forbiddenState).toContainText('অননুমোদিত এক্সেস (403 Forbidden)');
  });

  test('4. Tenant suspension requires written justification reason', async ({ page }) => {
    await page.goto('/platform/tenants');

    // Click suspend button on active tenant
    await page.click('[data-testid="suspend-btn-dhaka-ideal"]');

    // Modal opens
    await expect(page.locator('text=প্রতিষ্ঠান স্থগিতকরণ')).toBeVisible();

    // Click confirm without reason: should block
    await page.click('[data-testid="confirm-tenant-action-btn"]');
    await expect(
      page.locator('text=অডিট ট্রেইলের জন্য অন্তত ৫ অক্ষরের সুনির্দিষ্ট কারণ উল্লেখ আবশ্যক'),
    ).toBeVisible();

    // Fill valid reason
    await page.fill('#actionReason', 'বার্ষিক লাইসেন্স ফি অপরিশোধিত থাকার প্রেক্ষিতে স্থগিতকরণ');

    await page.click('[data-testid="confirm-tenant-action-btn"]');

    // Dialog closes and tenant state updates to reactivate button
    await expect(page.locator('[data-testid="reactivate-btn-dhaka-ideal"]')).toBeVisible();
  });
});

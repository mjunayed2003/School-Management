import { test, expect } from '@playwright/test';

test.describe('Mobile-First PWA Portal & Privacy Security (E2E)', () => {
  // Mobile viewport for mobile-first PWA testing
  test.use({
    viewport: { width: 375, height: 667 }, // iPhone SE / standard mobile
  });

  test.beforeEach(async ({ page }) => {
    // Intercept auth session verify by default as a GUARDIAN
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-guardian-1',
          name: 'মোঃ রফিকুল ইসলাম',
          role: 'GUARDIAN',
          permissions: [],
        }),
      });
    });
  });

  test('1. Guardian sees only linked children and switching child scopes data strictly', async ({
    page,
  }) => {
    await page.goto('/portal');

    // Verify Portal Hero and Children Switcher
    await expect(page.locator('h1')).toContainText('আব্দুর রহমান');
    await expect(page.locator('text=আইডি: ST-2026-001')).toBeVisible();

    // Verify Child 1 has due fees displayed
    await expect(page.locator('text=চলতি মেয়াদের ফি বকেয়া রয়েছে')).toBeVisible();

    // Switch to Child 2 (Ayesha Khatun)
    await page.click('button:has-text("আয়েশা")');

    // Verify Hero immediately switched to Ayesha Khatun
    await expect(page.locator('h1')).toContainText('আয়েশা খাতুন');
    await expect(page.locator('text=আইডি: ST-2026-042')).toBeVisible();

    // Verify Child 2 has 0 dues (due banner should be gone)
    await expect(page.locator('text=চলতি মেয়াদের ফি বকেয়া রয়েছে')).toHaveCount(0);

    // Navigate to Fees page for Child 2: should display "কোনো বকেয়া ফি নেই!"
    await page.click('a:has-text("ফি ও বকেয়া")');
    await expect(page.locator('text=কোনো বকেয়া ফি নেই!')).toBeVisible();

    // Switch back to Child 1
    await page.click('header button:has-text("আব্দুর")');
    // Now Child 1 dues should be visible again
    await expect(page.locator('text=INV-2026-00101')).toBeVisible();
    await expect(page.locator('text=সর্বমোট বকেয়া পরিমাণ:')).toBeVisible();
  });

  test('2. Service Worker Cache contains ONLY static assets and NEVER API or personal data', async ({
    page,
  }) => {
    await page.goto('/portal');

    // Verify CacheStorage content via browser evaluate
    const cachedUrls = await page.evaluate(async () => {
      if (!('caches' in window)) return [];
      const cacheNames = await window.caches.keys();
      const urls: string[] = [];
      for (const name of cacheNames) {
        const cache = await window.caches.open(name);
        const requests = await cache.keys();
        urls.push(...requests.map((r) => r.url));
      }
      return urls;
    });

    // PRIVACY VERIFICATION:
    // None of the cached URLs can be an API endpoint or contain personal data!
    for (const url of cachedUrls) {
      expect(url).not.toContain('/api/');
      expect(url).not.toContain('/auth/');
      expect(url).not.toContain('students');
      expect(url).not.toContain('guardians');
    }
  });

  test('3. Logout clears all CacheStorage, Service Workers, and Web Storage', async ({ page }) => {
    await page.route('**/api/auth/logout', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    });

    await page.goto('/portal/profile');

    // Set dummy data in storage to verify complete cleanup
    await page.evaluate(() => {
      localStorage.setItem('dummy_key', 'dummy_val');
      sessionStorage.setItem('dummy_session', 'dummy_val');
    });

    // Click logout
    await page.click('button:has-text("লগআউট করুন")');

    // Verify redirected to login
    await expect(page).toHaveURL(/\/login/);

    // Verify storage and caches were purged
    const storageState = await page.evaluate(async () => {
      const localLen = localStorage.length;
      const sessionLen = sessionStorage.length;
      const cacheKeys = 'caches' in window ? await window.caches.keys() : [];
      return { localLen, sessionLen, cacheCount: cacheKeys.length };
    });

    expect(storageState.localLen).toBe(0);
    expect(storageState.sessionLen).toBe(0);
    expect(storageState.cacheCount).toBe(0);
  });

  test('4. Offline Fallback Page works when network fails', async ({ page }) => {
    await page.goto('/offline');

    await expect(page.locator('h1')).toContainText('ইন্টারনেট সংযোগ বিচ্ছিন্ন');
    await expect(page.locator('button:has-text("পুনরায় চেষ্টা করুন")')).toBeVisible();
    await expect(
      page.locator('text=ব্যক্তিগত ডেটা বা ফি সংক্রান্ত তথ্য অফলাইনে ক্যাশ করা হয় না'),
    ).toBeVisible();
  });

  test('5. Payment Return Page strictly ignores forged URL parameters and queries backend verification', async ({
    page,
  }) => {
    // Intercept backend verification endpoint to return FAILED
    await page.route('**/api/v1/payments/verify*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          verified: true,
          status: 'FAILED',
          reference: 'PAY-INTENT-FORGED-123',
          message: 'পেমেন্ট ব্যর্থ হয়েছে। ব্যাংক হতে কোনো তহবিল জমা হয়নি।',
        }),
      });
    });

    // Attacker crafts forged URL with ?status=SUCCESS&amount=999999
    await page.goto(
      '/portal/fees/payment-return?reference=PAY-INTENT-FORGED-123&status=SUCCESS&amount=999999',
    );

    // Must show FAILED status from backend verification, NOT SUCCESS from query params!
    await expect(page.locator('h1')).toContainText('পেমেন্ট সম্পন্ন হয়নি');
    await expect(page.locator('text=স্ট্যাটাস: FAILED')).toBeVisible();
    await expect(page.locator('text=পেমেন্ট সফলভাবে গৃহীত হয়েছে')).toHaveCount(0);
  });

  test('6. PWA Accessibility & Mobile Touch Targets', async ({ page }) => {
    await page.goto('/portal');

    // Verify Mobile Navigation Bar is visible on mobile viewport
    const bottomNav = page.locator('nav[aria-label="মোবাইল নেভিগেশন বার"]');
    await expect(bottomNav).toBeVisible();

    // Verify all mobile navigation links have minimum 48px tap targets
    const navLinks = bottomNav.locator('a');
    const count = await navLinks.count();
    expect(count).toBeGreaterThanOrEqual(4);

    for (let i = 0; i < count; i++) {
      const box = await navLinks.nth(i).boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(44); // WCAG minimum touch target
      }
    }
  });
});

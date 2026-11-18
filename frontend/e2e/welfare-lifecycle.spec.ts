import { test, expect } from '@playwright/test';

test.describe('Welfare & Lifecycle Critical Workflows (E2E)', () => {
  // Test 1: Wizard Flow (Promotion)
  test('1. Promotion Wizard Flow: candidate preview, manual override with reason, and commit', async ({
    page,
  }) => {
    // Intercept auth session verify as PRINCIPAL
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-principal-1',
          name: 'অধ্যক্ষ মহোদয়',
          role: 'PRINCIPAL',
          permissions: ['promotion.run', 'promotion.rollback', 'academic.manage'],
        }),
      });
    });

    await page.goto('/dashboard/promotion');

    // Verify Title and Candidates Table
    await expect(page.locator('h1')).toContainText('শিক্ষার্থী প্রমোশন ও পরবর্তী বর্ষে স্থানান্তর');
    await expect(page.locator('text=তানভীর আহমেদ')).toBeVisible();

    // Trigger Manual Override
    const overrideBtn = page.locator('button:has-text("ওভাররাইড")').first();
    await overrideBtn.click();

    await expect(page.locator('text=সিদ্ধান্ত ওভাররাইড করুন')).toBeVisible();
    await page.fill(
      'input[placeholder*="বিশেষ বিবেচনায়"]',
      'অভিভাবকের বিশেষ লিখিত আবেদনের প্রেক্ষিতে',
    );
    await page.click('button:has-text("সংরক্ষণ করুন")');

    // Trigger Batch Commit
    await page.click('button:has-text("ব্যাচ প্রমোশন চূড়ান্ত করুন")');
    await expect(page.locator('text=প্রমোশন ব্যাচ চূড়ান্ত নিশ্চিতকরণ')).toBeVisible();

    await page.click('button:has-text("হ্যাঁ, প্রমোশন কার্যকর করুন")');
    await expect(page.locator('text=প্রমোশন সফলভাবে সম্পন্ন হয়েছে')).toBeVisible();
  });

  // Test 2: Teacher Cannot See Welfare Screens
  test('2. Teacher Access Scoping: Teacher cannot access counseling notes or break-glass', async ({
    page,
  }) => {
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-teacher-1',
          name: 'সহকারী শিক্ষক',
          role: 'TEACHER',
          permissions: ['attendance.read', 'marks.enter'],
        }),
      });
    });

    await page.goto('/dashboard/welfare/counseling');

    // Notes must show locked status
    await expect(page.locator('text=🔒 সুরক্ষিত').first()).toBeVisible();

    // Teacher must NOT have break-glass button
    await expect(page.locator('button:has-text("জরুরি ব্রেক-গ্লাস অনুরোধ")')).toHaveCount(0);
  });

  // Test 3: Counseling Break-Glass Flow
  test('3. Counseling Break-Glass Flow: written reason required, active countdown, notes revealed, and early revoke', async ({
    page,
  }) => {
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-principal-1',
          name: 'ড. মোজাম্মেল হক',
          role: 'PRINCIPAL',
          permissions: ['counseling.read', 'counseling.breakglass'],
        }),
      });
    });

    await page.goto('/dashboard/welfare/counseling');

    // Initially locked
    await expect(page.locator('text=🔒 সুরক্ষিত').first()).toBeVisible();

    // Principal clicks Break-Glass
    await page.click('button:has-text("জরুরি ব্রেক-গ্লাস অনুরোধ")');
    await expect(page.locator('text=জরুরি ব্রেক-গ্লাস এক্সেস অনুমোদন ফরম')).toBeVisible();

    // Submit written reason
    await page.fill(
      'textarea[placeholder*="তাৎক্ষণিক শারীরিক বা মানসিক নিরাপত্তার জরুরি ঝুঁকি"]',
      'শিক্ষার্থীর আকস্মিক ট্রমা ও মানসিক বিপর্যয়ের জরুরি পর্যালোচনা প্রয়োজন',
    );
    await page.click('button:has-text("ব্রেক-গ্লাস অনুমোদন ও নোট প্রকাশ করুন")');

    // Active countdown banner appears
    await expect(page.locator('div[role="alert"]')).toBeVisible();
    await expect(page.locator('text=জরুরি ব্রেক-গ্লাস মোড সক্রিয়')).toBeVisible();

    // Notes button is now revealed and readable
    await page.click('button:has-text("নোট পড়ুন 🔓")');
    await expect(page.locator('text=🔒 সেশন নোটস (AES-256-GCM Decrypted)')).toBeVisible();

    // Close detail modal
    await page.click('button:has-text("বন্ধ করুন")');

    // Principal revokes early
    await page.click('button:has-text("অ্যাক্সেস সমাপ্ত করুন (Revoke)")');
    await expect(page.locator('text=জরুরি ব্রেক-গ্লাস এক্সেস অবিলম্বে প্রত্যাহার')).toBeVisible();
  });

  // Test 4: Privacy Boundaries: No sensitive data in URL or browser storage
  test('4. Privacy Boundaries: No sensitive PII or medical data in URLs or storage', async ({
    page,
  }) => {
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-principal-1',
          name: 'অধ্যক্ষ',
          role: 'PRINCIPAL',
          permissions: ['health.read', 'discipline.read', 'counseling.read'],
        }),
      });
    });

    // Browse to health page
    await page.goto('/dashboard/welfare/health');
    const url = page.url();

    // Verify URL does not contain sensitive diagnostic queries
    expect(url).not.toContain('asthma');
    expect(url).not.toContain('allergy');
    expect(url).not.toContain('peanut');

    // Verify localStorage & sessionStorage are free of sensitive text
    const storageData = await page.evaluate(() => {
      return {
        local: JSON.stringify(window.localStorage),
        session: JSON.stringify(window.sessionStorage),
      };
    });

    expect(storageData.local).not.toContain('Peanut Allergy');
    expect(storageData.session).not.toContain('Peanut Allergy');
  });
});

import { test, expect } from '@playwright/test';

test.describe('HR, Accounting, Assets & Employee Self-Service (E2E)', () => {
  test.beforeEach(async ({ page }) => {
    // Intercept auth session verify by default as an ADMIN with full permissions
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-admin-1',
          name: 'এডমিন ইউজার',
          role: 'ADMIN',
          permissions: [
            'hr.staff.read',
            'hr.staff.manage',
            'hr.leave.approve',
            'hr.review.manage',
            'recruitment.manage',
            'accounting.coa.read',
            'accounting.voucher.create',
            'accounting.voucher.approve',
            'accounting.budget.manage',
            'accounting.bank.reconcile',
            'accounting.period.manage',
            'accounting.report.read',
            'accounting.fund.manage',
            'donation.manage',
            'scholarship.manage',
            'asset.read',
            'asset.manage',
            'maintenance.request',
            'maintenance.manage',
            'booking.request',
            'booking.approve',
          ],
        }),
      });
    });
  });

  test('1. Unbalanced voucher is blocked from submission with live debit/credit indicator', async ({
    page,
  }) => {
    await page.goto('/dashboard/accounting');

    // Verify accounting header is loaded
    await expect(page.locator('h1')).toContainText('সাধারণ খতিয়ান ও তহবিল অ্যাকাউন্টিং');

    // Modify debit of first line to make it unbalanced (Debit: 7000, Credit: 5000)
    const debitInputs = page.locator('table input[type="number"]');
    // First line has debit input
    await debitInputs.first().fill('7000');

    // Balance indicator should show imbalance
    const balanceBar = page.locator('[data-testid="voucher-balance-bar"]');
    await expect(balanceBar).toContainText('ভারসাম্যহীন! অমিল: ৳ 2,000');

    // Post button should be disabled
    const postButton = page.locator('button:has-text("ভাউচার পোস্ট করুন")');
    await expect(postButton).toBeDisabled();

    // Now balance it: change Credit to 7000
    await debitInputs.nth(3).fill('7000'); // 4th number input is line 2 credit
    await expect(balanceBar).toContainText('ভাউচার সম্পূর্ণ ভারসাম্যপূর্ণ');
    await expect(postButton).toBeEnabled();
  });

  test('2. Approval Separation of Duties: Preparer cannot approve their own voucher', async ({
    page,
  }) => {
    await page.goto('/dashboard/accounting');

    // Click on Approval Queue tab
    await page.click('button:has-text("অনুমোদন কিউ (Maker-Checker)")');

    // Look for voucher created by current admin user ('usr-admin-1')
    await expect(page.locator('text=VCH-2026-0045')).toBeVisible();
    await expect(page.locator('text=(আপনি প্রস্তুত করেছেন)')).toBeVisible();

    // The approval button for self-prepared voucher must be disabled
    const selfApproveBtn = page.locator('button:has-text("স্ব-অনুমোদন নিষিদ্ধ")');
    await expect(selfApproveBtn).toBeVisible();
    await expect(selfApproveBtn).toBeDisabled();

    // The other voucher created by 'সহকারী হিসাবরক্ষক' should have active approval button
    const validApproveBtn = page.locator('button:has-text("অনুমোদন করুন")');
    await expect(validApproveBtn).toBeVisible();
    await expect(validApproveBtn).toBeEnabled();
  });

  test('3. Closed period message: Posting to a locked period is blocked', async ({ page }) => {
    await page.goto('/dashboard/accounting');

    // Go to period tab and lock it
    await page.click('button:has-text("পিরিয়ড ক্লোজ ও লক")');
    await page.click('button:has-text("পিরিয়ড লক ও বন্ধ করুন")');

    // Go back to voucher tab
    await page.click('button:has-text("ভাউচার এন্ট্রি")');

    // Verify closed period banner is displayed
    const closedAlert = page.locator('div[role="alert"]');
    await expect(closedAlert).toBeVisible();
    await expect(closedAlert).toContainText(
      'অ্যাকাউন্টিং পিরিয়ড বন্ধ রয়েছে - লেনদেন পোস্টিং নিষিদ্ধ',
    );

    // Post button must remain disabled
    const postButton = page.locator('button:has-text("ভাউচার পোস্ট করুন")');
    await expect(postButton).toBeDisabled();
  });

  test('4. Employee self-service: Employee cannot see colleagues data', async ({ page }) => {
    // Intercept as a regular teacher
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-teacher-10',
          name: 'সহকারী শিক্ষক মো: জাহিদ',
          role: 'TEACHER',
          permissions: ['attendance.mark'],
        }),
      });
    });

    await page.goto('/portal/employee');

    // Verify self-service welcome banner
    await expect(page.locator('h1')).toContainText('এমপ্লয়ি সেলফ-সার্ভিস পোর্টাল');
    await expect(page.locator('text=সহকারী শিক্ষক মো: জাহিদ')).toBeVisible();

    // Check payslips tab
    await page.click('button:has-text("আমার পে-স্লিপ ও বেতন বিবরণী")');
    await expect(page.locator('text=কেবল আপনার নিজস্ব পে-স্লিপ দৃশ্যমান')).toBeVisible();

    // Ensure colleague names or admin salaries do not exist anywhere on this page
    const pageContent = await page.content();
    expect(pageContent).not.toContain('অধ্যক্ষ ড. মোস্তাফিজুর রহমান বেতন');
    expect(pageContent).not.toContain('EMP-9999');
  });

  test('5. No sensitive HR or financial data in localStorage, sessionStorage, or cache', async ({
    page,
  }) => {
    await page.goto('/portal/employee');

    // Evaluate storage contents in browser context
    const storageAudit = await page.evaluate(async () => {
      const sensitiveKeywords = [
        'salary',
        'basicSalary',
        'netSalary',
        'nid',
        'birthCertificate',
        'voucher',
        'debit',
        'credit',
        'zakat',
        'donations',
      ];

      const localKeys = Object.keys(localStorage);
      const sessionKeys = Object.keys(sessionStorage);

      const leaks: string[] = [];

      for (const k of localKeys) {
        const val = localStorage.getItem(k) || '';
        for (const kw of sensitiveKeywords) {
          if (k.toLowerCase().includes(kw) || val.toLowerCase().includes(kw)) {
            leaks.push(`localStorage key: ${k}`);
          }
        }
      }

      for (const k of sessionKeys) {
        const val = sessionStorage.getItem(k) || '';
        for (const kw of sensitiveKeywords) {
          if (k.toLowerCase().includes(kw) || val.toLowerCase().includes(kw)) {
            leaks.push(`sessionStorage key: ${k}`);
          }
        }
      }

      // Check CacheStorage
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        for (const cName of cacheNames) {
          if (
            cName.includes('salary') ||
            cName.includes('payroll') ||
            cName.includes('hr') ||
            cName.includes('accounting')
          ) {
            leaks.push(`CacheStorage name: ${cName}`);
          }
        }
      }

      return leaks;
    });

    expect(storageAudit).toHaveLength(0);
  });
});

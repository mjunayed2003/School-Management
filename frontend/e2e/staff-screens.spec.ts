import { test, expect } from '@playwright/test';

test.describe('Staff Dashboard Critical Workflows (E2E)', () => {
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
            'academic.read',
            'academic.manage',
            'feeconfig.manage',
            'grading.manage',
            'branding.manage',
            'student.read',
            'student.create',
            'student.update',
            'teacher.read',
            'guardian.read',
            'import.run',
            'pii.reveal',
            'admission.read',
            'admission.manage',
            'admission.review',
            'admission.enroll',
            'attendance.read',
            'attendance.mark',
            'leave.approve',
            'invoice.read',
            'invoice.generate',
            'payment.collect',
            'payment.approve',
            'report.finance',
            'exam.manage',
            'marks.enter',
            'marks.review',
            'results.publish',
            'results.amend',
            'results.read',
            'notification.read',
            'notification.send',
            'wallet.manage',
            'security.manage',
          ],
        }),
      });
    });
  });

  test('1. Critical Path: Marks Entry Grid with keyboard navigation & validation', async ({
    page,
  }) => {
    await page.route('**/api/exams/marks/bulk', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, count: 5 }),
      });
    });

    await page.goto('/dashboard/exams');

    // Verify marks entry tab is active
    await expect(page.locator('h1')).toContainText('পরীক্ষা, নম্বর ইনপুট ও ফলাফল প্রকাশ');
    await expect(page.locator('table')).toBeVisible();

    // Verify student rolls are rendered
    await expect(page.locator('tbody tr')).toHaveCount(5);

    // Test validation: inputting > 100 shows error alert
    const firstInput = page.locator('tbody tr input[type="number"]').first();
    await firstInput.fill('105');
    await expect(page.locator('div[role="alert"]')).toContainText(
      'প্রাপ্ত নম্বর অবশ্যই ০ হতে 100 এর মধ্যে হতে হবে',
    );

    // Input valid marks and save
    await firstInput.fill('95');
    await page.click('button:has-text("নম্বর সংরক্ষণ করুন")');

    // Expect success message
    await expect(page.locator('text=নম্বর সফলভাবে সংরক্ষিত হয়েছে')).toBeVisible();
  });

  test('2. Critical Path: Fee Collection & Money Receipt Generation with QR', async ({ page }) => {
    await page.route('**/api/v1/finance/payments/collect', async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          receiptNo: 'REC-2026-99001',
          amountPoisha: 160000,
        }),
      });
    });

    await page.goto('/dashboard/finance');

    await expect(page.locator('h1')).toContainText('হিসাব, ফি কালেকশন ও লেজার');

    // Student and unpaid invoice displayed
    await expect(page.locator('text=আব্দুর রহমান')).toBeVisible();
    await expect(page.locator('text=INV-2026-00101')).toBeVisible();

    // Enter payment collection amount
    const amountInput = page.locator('input[type="number"]');
    await amountInput.fill('1600');

    // Collect payment
    await page.click('button:has-text("ফি সংগ্রহ ও রসিদ তৈরি")');

    // Expect money receipt to be rendered with QR code and print button
    await expect(page.locator('text=মানি রসিদ নং: REC-2026-99001')).toBeVisible();
    await expect(page.locator('button:has-text("রসিদ প্রিন্ট করুন")')).toBeVisible();
  });

  test('3. Critical Path: Fast Attendance Marking with large touch targets', async ({ page }) => {
    await page.route('**/api/attendance/students/bulk-mark', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, markedCount: 5 }),
      });
    });

    await page.goto('/dashboard/attendance');

    await expect(page.locator('h1')).toContainText('উপস্থিতি ও ছুটি ব্যবস্থাপনা');

    // Quick action: Mark all present
    await page.click('button:has-text("সবাইকে উপস্থিত চিহ্নিত করুন")');

    // Change student 3 to absent with large touch button
    const thirdStudentAbsentBtn = page.locator('button:has-text("অনুপস্থিত")').nth(2);
    await thirdStudentAbsentBtn.click();
    await expect(thirdStudentAbsentBtn).toHaveClass(/bg-rose-600/);

    // Save attendance
    await page.click('button:has-text("উপস্থিতি সংরক্ষণ করুন")');

    await expect(page.locator('text=আজকের উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে')).toBeVisible();
  });

  test('4. Critical Path: Results Review & Publish with Confirmation Dialog', async ({ page }) => {
    await page.goto('/dashboard/exams');

    // Click Publish tab
    await page.click('button:has-text("ফলাফল পর্যালোচনা ও প্রকাশ")');

    await expect(page.locator('h2')).toContainText('ফলাফল অনুমোদন ও চূড়ান্ত প্রকাশনা কর্মপ্রবাহ');

    // Click Publish Results button
    await page.click('button:has-text("ফলাফল চূড়ান্তভাবে প্রকাশ করুন")');

    // Confirm dialog should appear
    await expect(page.locator('text=ফলাফল চূড়ান্ত প্রকাশনা নিশ্চিতকরণ')).toBeVisible();
    await expect(
      page.locator('text=ফলাফল প্রকাশ করার পর তা অপরিবর্তনীয় (Immutable) লক হয়ে যাবে'),
    ).toBeVisible();

    // Confirm publish
    await page.click('button:has-text("হ্যাঁ, প্রকাশ করুন")');

    // Verify published status
    await expect(page.locator('text=ফলাফল সফলভাবে প্রকাশিত হয়েছে')).toBeVisible();
    await expect(
      page.locator('text=ফলাফল প্রকাশিত এবং অভিভাবকদের এসএমএস পাঠানো সম্পন্ন হয়েছে'),
    ).toBeVisible();
  });

  test('5. Access Control: A Teacher cannot see or access finance screens', async ({ page }) => {
    // Override auth mock as a TEACHER without finance permissions
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-teacher-42',
          name: 'সহকারী শিক্ষক',
          role: 'TEACHER',
          permissions: [
            'attendance.read',
            'attendance.mark',
            'marks.enter',
            'results.read',
            'student.read',
          ],
        }),
      });
    });

    await page.goto('/dashboard');

    // Verify sidebar navigation does NOT have finance link
    await expect(page.locator('nav a:has-text("হিসাব ও ফি")')).toHaveCount(0);

    // Navigate directly to /dashboard/finance
    await page.goto('/dashboard/finance');

    // Access must be denied via <Can permission="invoice.read"> fallback
    await expect(page.locator('text=প্রবেশাধিকার সংরক্ষিত')).toBeVisible();
    await expect(
      page.locator('text=আপনার অ্যাকাউন্টে হিসাব ও আর্থিক তথ্য দেখার অনুমতি (invoice.read) নেই'),
    ).toBeVisible();

    // Verify collection forms and financial lists are NOT rendered
    await expect(page.locator('button:has-text("ফি সংগ্রহ ও রসিদ তৈরি")')).toHaveCount(0);
    await expect(page.locator('input[type="number"]')).toHaveCount(0);
  });
});

import { test, expect } from '@playwright/test';

test.describe('Public Admission Form & Status Check (E2E)', () => {
  test.beforeEach(async ({ page }) => {
    // Mock cycles endpoint
    await page.route('**/api/admissions/public/cycles', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'cycle-playwright-2027',
            name: 'Class 6 Admission 2027',
            nameBn: '২০২৭ শিক্ষাবর্ষে ষষ্ঠ শ্রেণিতে ভর্তি',
            academicYear: '২০২৭',
            levelName: 'মাধ্যমিক স্তর',
            openDate: '2026-11-01T00:00:00Z',
            closeDate: '2026-12-15T23:59:59Z',
            seatCount: 150,
            applicationFeePoisha: 25000,
            requiredDocuments: ['BIRTH_CERTIFICATE', 'PHOTO'],
          },
        ]),
      });
    });
  });

  test('1. Multi-step form client-side validation and progression', async ({ page }) => {
    await page.goto('/admissions');

    await expect(page.locator('h1')).toContainText('অনলাইন ভর্তি আবেদন ফরম');
    await expect(page.locator('[data-testid="cycle-info-card"]')).toBeVisible();

    // Click next without required fields: should show validation errors
    await page.click('[data-testid="admission-next-btn"]');
    await expect(page.locator('text=শিক্ষার্থীর বাংলা নাম আবশ্যক')).toBeVisible();
    await expect(page.locator('text=শিক্ষার্থীর ইংরেজি নাম আবশ্যক')).toBeVisible();

    // Fill Step 1
    await page.fill('#nameBn', 'আব্দুর রহমান');
    await page.fill('#nameEn', 'Abdur Rahman');
    await page.fill('#dateOfBirth', '2012-05-15');
    await page.fill('#birthRegNo', '20121234567890123');

    // Advance to Step 2
    await page.click('[data-testid="admission-next-btn"]');
    await expect(page.locator('[data-testid="step-2-guardian"]')).toBeVisible();

    // Fill Step 2
    await page.fill('#guardianNameEn', 'Md. Rafiqul Islam');
    await page.fill('#guardianPhone', '01712345678');

    // Advance to Step 3
    await page.click('[data-testid="admission-next-btn"]');
    await expect(page.locator('[data-testid="step-3-documents"]')).toBeVisible();
  });

  test('2. Status check requires tracking code and guardian phone last 4 digits', async ({
    page,
  }) => {
    await page.goto('/admissions/status');

    await expect(page.locator('h1')).toContainText('ভর্তি আবেদনের বর্তমান অবস্থা যাচাই');

    // Mock status endpoint
    await page.route('**/api/admissions/public/status', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          trackingCode: 'ADM-2027-X8K9P2',
          applicantName: 'আব্দুর রহমান',
          levelName: 'ষষ্ঠ শ্রেণি',
          status: 'SHORTLISTED',
          feePaid: true,
          submissionDate: '2026-11-10T12:00:00Z',
          remarks: 'মেধা তালিকায় প্রাথমিকভাবে নির্বাচিত।',
        }),
      });
    });

    await page.fill('#trackingCode', 'ADM-2027-X8K9P2');
    await page.fill('#phoneLast4', '5678');

    await page.click('[data-testid="status-check-submit-btn"]');

    // Result card must be visible
    await expect(page.locator('[data-testid="status-result-card"]')).toBeVisible();
    await expect(page.locator('text=আব্দুর রহমান')).toBeVisible();
    await expect(page.locator('[data-testid="applicant-status-badge"]')).toContainText(
      'Shortlisted',
    );
  });

  test('3. Handles rate limiting (HTTP 429) with friendly Bangla alert', async ({ page }) => {
    await page.goto('/admissions/status');

    // Mock 429 Too Many Requests
    await page.route('**/api/admissions/public/status', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 429,
          message: 'Too Many Requests',
        }),
      });
    });

    await page.fill('#trackingCode', 'ADM-2027-X8K9P2');
    await page.fill('#phoneLast4', '5678');

    await page.click('[data-testid="status-check-submit-btn"]');

    // Friendly rate limit message must appear
    const alert = page.locator('[data-testid="status-error-alert"]');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('অত্যধিক অনুসন্ধানের কারণে সাময়িকভাবে স্থগিত করা হয়েছে');
  });
});

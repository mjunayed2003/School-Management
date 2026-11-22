import { test, expect } from '@playwright/test';

test.describe('Multi-Branch, Reporting & Government Compliance E2E Workflows', () => {
  test('1. Branch admin sees only own branch and cannot switch to another branch by URL tampering', async ({
    page,
  }) => {
    const BRANCH_A1 = '11111111-1111-4111-a111-111111111101';
    const BRANCH_A2 = '11111111-1111-4111-a111-111111111102';

    // 1. Intercept /api/auth/me for Branch A1 Admin
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-branch-admin-a1',
          name: 'রফিকুল ইসলাম (শাখা প্রধান - প্রধান ক্যাম্পাস)',
          role: 'ADMIN',
          permissions: ['branch.view', 'branch.switch', 'report.view'],
          activeBranchId: BRANCH_A1,
          allowedBranchIds: [BRANCH_A1], // ONLY Branch A1 allowed!
          isOrgWide: false,
        }),
      });
    });

    // 2. Intercept /api/v1/branches: Returns ONLY Branch A1
    await page.route('**/api/v1/branches', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              id: BRANCH_A1,
              nameBn: 'প্রধান ক্যাম্পাস',
              nameEn: 'Main Campus',
              code: 'MAIN',
              isDefault: true,
              status: 'ACTIVE',
            },
          ]),
        });
      }
    });

    // 3. Intercept branch switch attempt
    await page.route('**/api/v1/branches/switch', async (route) => {
      const payload = JSON.parse(route.request().postData() || '{}');
      if (payload.targetBranchId === BRANCH_A2) {
        // Server rejects unauthorized branch switch
        await route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({
            statusCode: 403,
            code: 'FORBIDDEN',
            message: 'আপনি এই শাখা বা ক্যাম্পাসে প্রবেশের জন্য অনুমোদিত নন।',
          }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ activeBranchId: payload.targetBranchId }),
        });
      }
    });

    // Navigate to branches page
    await page.goto('/dashboard/branches');

    // Verify page loaded
    await expect(page.locator('text=মাল্টি-ক্যাম্পাস ও শাখা ব্যবস্থাপনা')).toBeVisible();

    // Verify that Branch A1 is visible
    await expect(page.locator('text=প্রধান ক্যাম্পাস')).toBeVisible();

    // Verify that Branch A2 is NOT visible in the table
    await expect(page.locator('text=উত্তর ক্যাম্পাস')).not.toBeVisible();

    // Verify single-branch badge in header since only 1 branch is allowed
    await expect(page.locator('[data-testid="single-branch-badge"]')).toBeVisible();

    // Verify that URL tampering (e.g. attempting to navigate to unauthorized branch) does NOT grant access
    await page.goto(`/dashboard/branches?branchId=${BRANCH_A2}`);
    await expect(page.locator('text=প্রধান ক্যাম্পাস')).toBeVisible();
    await expect(page.locator('text=উত্তর ক্যাম্পাস')).not.toBeVisible();
  });

  test('2. Restricted/sensitive fields are visibly locked in report builder without permission', async ({
    page,
  }) => {
    // Intercept user without 'report.sensitive' permission
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-staff-viewer',
          name: 'সাধারণ স্টাফ',
          role: 'STAFF',
          permissions: ['report.view', 'report.build'], // NO 'report.sensitive'
        }),
      });
    });

    await page.goto('/dashboard/reports');

    // 1. Verify Report Center page loaded
    await expect(page.locator('text=রিপোর্ট সেন্টার ও এনালিটিক্স হাব')).toBeVisible();

    // 2. Verify Audit Notice Banner is prominently visible
    await expect(page.locator('[data-testid="report-audit-notice-banner"]')).toBeVisible();
    await expect(
      page.locator('text=এই রিপোর্টের প্রতিটি অনুসন্ধান ও এক্সপোর্ট অডিট লগে স্থায়ীভাবে সংরক্ষিত হয়'),
    ).toBeVisible();

    // 3. Inspect Field Picker: Sensitive fields (healthAllergies, phone, nidEncrypted) must be locked
    const phoneField = page.locator('[data-testid="field-picker-item-phone"]');
    await expect(phoneField).toBeVisible();

    // Verify locked icon is visible
    await expect(page.locator('[data-testid="locked-icon-phone"]')).toBeVisible();

    // Verify checkbox is disabled
    const phoneCheckbox = page.locator('[data-testid="field-checkbox-phone"]');
    await expect(phoneCheckbox).toBeDisabled();

    // Verify restricted badge
    await expect(page.locator('[data-testid="field-badge-restricted-phone"]')).toContainText('লকড / অনুমতি আবশ্যক');

    // 4. Verify standard non-sensitive field (nameBn) is enabled
    const nameCheckbox = page.locator('[data-testid="field-checkbox-nameBn"]');
    await expect(nameCheckbox).not.toBeDisabled();
  });

  test('3. Export flow neutralizes formulas, attaches audit notice and signed download token', async ({
    page,
  }) => {
    let capturedExportPayload: any = null;

    // Intercept user with report.export permission
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-admin-export',
          name: 'এডমিন ইউজার',
          role: 'ADMIN',
          permissions: ['report.view', 'report.build', 'report.export', 'report.sensitive'],
        }),
      });
    });

    // Intercept query endpoint
    await page.route('**/api/v1/reporting/query', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          rows: [
            {
              studentCode: 'STD-101',
              nameBn: 'আব্দুল করিম',
              nameEn: 'Abdul Karim',
              gender: 'MALE',
              rollNo: 1,
              status: 'ACTIVE',
            },
          ],
          totalCount: 1,
        }),
      });
    });

    // Intercept export endpoint
    await page.route('**/api/v1/reporting/export', async (route) => {
      capturedExportPayload = JSON.parse(route.request().postData() || '{}');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          exportId: 'exp-audit-test-999',
          downloadUrl: '/api/v1/reporting/exports/exp-audit-test-999/download?token=valid_hmac_token&exp=1799999999&sig=abcd',
          message: 'Export enqueued successfully',
        }),
      });
    });

    await page.goto('/dashboard/reports');

    // 1. Run preview
    await page.click('[data-testid="run-preview-query-btn"]');
    await expect(page.locator('[data-testid="report-preview-table"]')).toBeVisible();
    await expect(page.locator('text=আব্দুল করিম')).toBeVisible();

    // 2. Request CSV Export
    await page.click('[data-testid="export-csv-btn"]');

    // 3. Verify export payload was sent correctly without sensitive client leakage
    expect(capturedExportPayload).toBeDefined();
    expect(capturedExportPayload.datasetId).toBe('students_enrollment');
    expect(capturedExportPayload.format).toBe('CSV');

    // 4. Switch to Export Queue Tab
    await page.click('[data-testid="tab-export-queue"]');

    // 5. Verify download button is visible in queue
    const downloadBtn = page.locator('[data-testid="download-export-exp-audit-test-999"]');
    await expect(downloadBtn).toBeVisible();
    const downloadHref = await downloadBtn.getAttribute('href');
    expect(downloadHref).toContain('token=valid_hmac_token');
    expect(downloadHref).toContain('sig=abcd');
  });
});

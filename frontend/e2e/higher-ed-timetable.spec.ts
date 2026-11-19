import { test, expect } from '@playwright/test';

test.describe('Higher Education, Form Fill-Up & Timetable Screens (E2E)', () => {
  test.describe('Student Portal: Course Registration & Prerequisite Enforcement', () => {
    test.beforeEach(async ({ page }) => {
      // Authenticate as a student
      await page.route('**/api/auth/me', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'usr-student-tanvir',
            name: 'তানভীর আহমেদ (Student)',
            role: 'STUDENT',
            permissions: ['student.read'],
          }),
        });
      });
    });

    test('1. Registration displays prerequisite failure message and blocks unfulfilled course', async ({
      page,
    }) => {
      await page.goto('/portal/semester');

      // Verify page loaded and student identity is displayed
      await expect(page.locator('h1')).toContainText('কোর্স রেজিস্ট্রেশন ও অ্যাকাডেমিক ফলাফল');
      await expect(page.locator('text=তানভীর আহমেদ (Student)')).toBeVisible();

      // Check course with unsatisfied prerequisite (CSE-211)
      const prereqError = page.locator('text=পূর্বশর্ত পূর্ণ হয়নি (CSE-111 উত্তীর্ণ হওয়া আবশ্যক)');
      await expect(prereqError).toBeVisible();

      // Check that the course has locked badge instead of Add button
      const lockedBadge = page.locator('text=লকড (পূর্বশর্ত অপূর্ণ)');
      await expect(lockedBadge).toBeVisible();

      // Ensure eligible course (MAT-101) can be selected and credit updates
      const addMatBtn = page.locator('button:has-text("যোগ করুন (Add)")').first();
      await expect(addMatBtn).toBeVisible();
      await addMatBtn.click();

      // Credits updated from 4.5 to 7.5
      await expect(page.locator('text=নির্বাচিত ক্রেডিট: 7.5')).toBeVisible();
    });

    test('2. Student cannot see others results and URL tampering does not expose victim data', async ({
      page,
    }) => {
      // Attempt URL tampering with an arbitrary victim student ID query
      await page.goto('/portal/semester?studentId=victim-student-999');

      // Switch to results tab
      await page.click('button:has-text("সেমিস্টার ফলাফল ও সিজিপিএ")');

      // Verify authenticated student name is strictly maintained
      await expect(page.locator('text=তানভীর আহমেদ (Student)')).toBeVisible();

      // Verify victim name is NEVER leaked
      const victimName = page.locator('text=ফারজানা আক্তার (Victim)');
      await expect(victimName).toHaveCount(0);

      // Verify academic summary reflects only the authenticated student
      await expect(page.locator('text=ক্রমযোজিত CGPA')).toBeVisible();
      await expect(page.locator('text=3.75')).toBeVisible();
      await expect(page.locator('text=English Communication')).toBeVisible();
    });
  });

  test.describe('Staff Timetable: Conflict Highlighting & Resolution', () => {
    test.beforeEach(async ({ page }) => {
      // Authenticate as Academic Staff
      await page.route('**/api/auth/me', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'usr-staff-academic',
            name: 'মোঃ সাইদুল ইসলাম (Academic Staff)',
            role: 'STAFF',
            permissions: ['timetable.manage', 'timetable.publish', 'substitute.assign'],
          }),
        });
      });
    });

    test('3. Timetable grid highlights double-booking conflict and blocks publishing until resolved', async ({
      page,
    }) => {
      await page.goto('/dashboard/timetable');

      // Verify page title
      await expect(page.locator('h1')).toContainText('ক্লাস রুটিন ও সময়সূচি ব্যবস্থাপনা');

      // Verify conflict counter in tab
      await expect(page.locator('button:has-text("টি কনফ্লিক্ট")')).toBeVisible();

      // Verify visual conflict alert in matrix
      const conflictBadge = page.locator('text=⚠️ ডবল বুকিং কনফ্লিক্ট!');
      await expect(conflictBadge).toBeVisible();

      // Verify official publish button is disabled
      const publishBtn = page.locator('button:has-text("রুটিন অফিসিয়াল প্রকাশ করুন")');
      await expect(publishBtn).toBeDisabled();

      // Resolve conflict by clicking change teacher button
      const changeBtn = page.locator('button:has-text("পরিবর্তন")');
      await changeBtn.click();

      // Conflict badge should disappear
      await expect(conflictBadge).toHaveCount(0);

      // Official publish button should now be enabled
      await expect(publishBtn).toBeEnabled();
    });
  });

  test.describe('Student Portal: Form Fill-Up Eligibility & Blocking', () => {
    test.beforeEach(async ({ page }) => {
      await page.route('**/api/auth/me', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'usr-student-ineligible',
            name: 'আশরাফুল ইসলাম (Student)',
            role: 'STUDENT',
            permissions: ['student.read'],
          }),
        });
      });
    });

    test('4. Form fill-up is blocked for ineligible student with clear reason banner', async ({
      page,
    }) => {
      // Navigate with ineligible dues parameter
      await page.goto('/portal/form-fillup?ineligible=true');

      // Verify ineligible banner
      const ineligibleBanner = page.locator('text=ফরম ফিলাপের অযোগ্যতা নোটিশ (Not Eligible)');
      await expect(ineligibleBanner).toBeVisible();

      // Check dues failure notice
      await expect(
        page.locator('text=বকেয়া রয়েছে (ফি পরিশোধ সাপেক্ষে ফরম ফিলাপ উন্মুক্ত হবে)'),
      ).toBeVisible();

      // Verify submission button is disabled
      const blockedBtn = page.locator('button:has-text("শর্ত অপূর্ণ থাকায় ফরম ফিলাপ বন্ধ")');
      await expect(blockedBtn).toBeVisible();
      await expect(blockedBtn).toBeDisabled();
    });

    test('5. Eligible student can submit form and generate admit card', async ({ page }) => {
      // Normal eligible state
      await page.goto('/portal/form-fillup');

      // Verify eligible banner
      await expect(page.locator('text=ফরম ফিলাপের যোগ্যতা যাচাই সম্পন্ন (Eligible)')).toBeVisible();

      // Submit form
      const submitBtn = page.locator('button:has-text("ফরম ফিলাপ আবেদন জমা দিন")');
      await expect(submitBtn).toBeEnabled();
      await submitBtn.click();

      // Verify payment prompt
      await expect(
        page.locator('text=✓ আপনার আবেদন জমা হয়েছে। ফি পরিশোধের মাধ্যমে নিশ্চিত করুন।'),
      ).toBeVisible();
    });
  });
});

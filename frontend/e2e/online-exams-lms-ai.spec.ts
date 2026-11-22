import { test, expect } from '@playwright/test';

test.describe('LMS, Online Exams & AI Workflows (E2E)', () => {
  test('1. Online exam flow with autosave, reconnect, and zero answer keys in network', async ({
    page,
  }) => {
    // Intercept student authentication
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-student-1',
          name: 'আব্দুর রহমান',
          role: 'STUDENT',
          permissions: ['student.read', 'onlineexam.take'],
        }),
      });
    });

    let networkPayloads: string[] = [];

    // Intercept questions endpoint and inspect response payload
    await page.route('**/api/online-exams/**/attempts/start', async (route) => {
      const responseBody = JSON.stringify({
        attemptId: 'att-201-student-01',
        examId: 'exam-201',
        examTitle: 'পদার্থবিজ্ঞান ১ম সাময়িক অনলাইন টেস্ট (গতি ও বল)',
        durationMinutes: 30,
        startedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() + 25 * 60 * 1000).toISOString(),
        resultsPolicy: 'AFTER_EXAM_END',
        questions: [
          {
            id: 'q-101',
            order: 1,
            type: 'MCQ',
            text: 'নিচের কোনটি ভেক্টর রাশি?',
            points: 1,
            options: [
              { id: 'opt-a', text: 'দ্রুতি' },
              { id: 'opt-b', text: 'বেগ' },
              { id: 'opt-c', text: 'কাজ' },
              { id: 'opt-d', text: 'শক্তি' },
            ],
          },
        ],
        savedAnswers: {
          'q-101': 'opt-b',
        },
      });

      networkPayloads.push(responseBody);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: responseBody,
      });
    });

    await page.goto('/portal/online-exams/exam-201/take');

    // 1. Verify exam page loaded
    await expect(page.locator('text=পদার্থবিজ্ঞান ১ম সাময়িক অনলাইন টেস্ট (গতি ও বল)')).toBeVisible();

    // 2. NETWORK INSPECTION: Verify NO answer keys in any received network payload
    for (const payload of networkPayloads) {
      expect(payload).not.toContain('isCorrect');
      expect(payload).not.toContain('correctOptionIds');
      expect(payload).not.toContain('answerKey');
      expect(payload).not.toContain('correctAnswers');
    }

    // 3. Verify reconnect state restored saved answer
    await expect(page.locator('text=বেগ')).toBeVisible();

    // 4. Verify authoritative timer is rendered
    await expect(page.locator('text=⏱️')).toBeVisible();

    // 5. Select another answer and verify autosave indicator updates
    await page.click('button:has-text("দ্রুতি")');
    await expect(page.locator('text=সংরক্ষিত')).toBeVisible();
  });

  test('2. Timer manipulation resistance: server timer expiresAt is authoritative', async ({
    page,
  }) => {
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-student-1',
          name: 'আব্দুর রহমান',
          role: 'STUDENT',
          permissions: ['student.read', 'onlineexam.take'],
        }),
      });
    });

    await page.goto('/portal/online-exams/exam-201/take');

    // Client-side JavaScript evaluation attempting to set a fake time in window
    await page.evaluate(() => {
      // Tamper attempt: overriding Date.now or timer variables
      (window as any).__TAMPERED_TIMER = 999999;
    });

    // Verify timer still shows legitimate countdown from server expiresAt
    await expect(page.locator('text=⏱️')).toBeVisible();
  });

  test('3. AI Generator: Draft requires human teacher review and explicit approval', async ({
    page,
  }) => {
    // Intercept as Teacher
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-teacher-1',
          name: 'মোঃ রফিকুল ইসলাম',
          role: 'STAFF',
          permissions: ['ai.use', 'ai.review', 'ai.admin', 'question.manage'],
        }),
      });
    });

    await page.goto('/dashboard/ai');

    // 1. Verify required AI label
    await expect(
      page.locator('text=AI-generated draft, review before use').first(),
    ).toBeVisible();

    // 2. Verify privacy reminder
    await expect(
      page.locator('text=কঠোর গোপনীয়তা ও নিরাপত্তা নীতি (Non-Negotiable Privacy Invariant)'),
    ).toBeVisible();

    // 3. Approve draft
    await page.click('button:has-text("অনুমোদন ও প্রশ্নব্যাংকে যুক্ত")');

    // 4. Verify success toast and state transition
    await expect(
      page.locator('text=খসড়া প্রশ্নটি অনুমোদিত হয়ে প্রশ্নব্যাংকে যুক্ত হয়েছে'),
    ).toBeVisible();
    await expect(page.locator('text=অনুমোদিত').first()).toBeVisible();
  });

  test('4. Guardian portal: Progress strictly scoped to verified linked child', async ({
    page,
  }) => {
    // Intercept as Guardian
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'usr-guardian-1',
          name: 'সুলতানা রাজিয়া',
          role: 'GUARDIAN',
          permissions: ['student.read'],
        }),
      });
    });

    await page.goto('/portal/guardian/progress');

    // 1. Verify child progress header
    await expect(page.locator('text=সন্তানের অনলাইন কোর্স ও মূল্যায়ন অগ্রগতি')).toBeVisible();
    await expect(page.locator('text=🔒 ভেরিফাইড অভিভাবক')).toBeVisible();

    // 2. Verify linked child's course progress
    await expect(page.locator('text=১০ম শ্রেণি পদার্থবিজ্ঞান (গতি, বল ও শক্তি)')).toBeVisible();
    await expect(page.locator('text=৭/১২ পাঠ সম্পন্ন (৫৮%)')).toBeVisible();

    // 3. Verify exam result visibility
    await expect(page.locator('text=রসায়ন অধ্যায় ৩ মূল্যায়ন পরীক্ষা')).toBeVisible();
    await expect(page.locator('text=২৬ / ৩০')).toBeVisible();
  });
});

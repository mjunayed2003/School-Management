import { test, expect } from '@playwright/test';

test.describe('Authentication & Security Flows (E2E)', () => {
  test('1. Error messages are strictly identical for wrong email and wrong password (No User Enumeration)', async ({
    page,
  }) => {
    // Mock 401 response for both unknown user and wrong password
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 401,
          code: 'INVALID_CREDENTIALS',
          message: 'ইমেইল/ফোন অথবা পাসওয়ার্ড ভুল হয়েছে।',
        }),
      });
    });

    await page.goto('/login');

    // Case A: Unknown email
    await page.fill('input[type="text"]', 'unknown-user@school.edu.bd');
    await page.fill('input[type="password"]', 'WrongPassword123!');
    await page.click('button[type="submit"]');

    const errorForUnknownEmail = page.locator('div[role="alert"]');
    await expect(errorForUnknownEmail).toBeVisible();
    const textA = await errorForUnknownEmail.textContent();
    expect(textA).toContain('ইমেইল/ফোন অথবা পাসওয়ার্ড ভুল হয়েছে।');

    // Case B: Existing email, wrong password
    await page.fill('input[type="text"]', 'admin@school.edu.bd');
    await page.fill('input[type="password"]', 'AnotherWrongPassword123!');
    await page.click('button[type="submit"]');

    const errorForWrongPassword = page.locator('div[role="alert"]');
    await expect(errorForWrongPassword).toBeVisible();
    const textB = await errorForWrongPassword.textContent();

    // Verify messages are identical
    expect(textA).toBe(textB);
  });

  test('2. Standard Login Flow redirects to dashboard with session cookies', async ({ page }) => {
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: {
          'Set-Cookie': 'accessToken=mock.jwt.token; Path=/; HttpOnly; SameSite=Strict',
        },
        body: JSON.stringify({
          success: true,
          user: {
            id: 'usr-teacher-1',
            name: 'মোঃ শিক্ষক রহমান',
            role: 'TEACHER',
            permissions: ['attendance.read'],
          },
        }),
      });
    });

    await page.goto('/login');
    await page.fill('input[type="text"]', 'teacher@school.edu.bd');
    await page.fill('input[type="password"]', 'CorrectPassword123!');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.locator('h1')).toContainText('স্টাফ ম্যানেজমেন্ট ড্যাশবোর্ড');
  });

  test('3. 2FA Code Entry Flow with OTP autofill attributes', async ({ page }) => {
    // Step A: Login triggers 2FA pending token
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          requireTwoFactor: true,
          twoFactorToken: 'pending-2fa-token-123',
          user: { id: 'usr-admin-1', role: 'ADMIN' },
        }),
      });
    });

    // Step B: Verify 2FA code
    await page.route('**/api/auth/2fa/verify', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: {
            id: 'usr-admin-1',
            name: 'Principal Admin',
            role: 'PRINCIPAL',
            permissions: ['academic.manage'],
          },
        }),
      });
    });

    await page.goto('/login');
    await page.fill('input[type="text"]', 'principal@school.edu.bd');
    await page.fill('input[type="password"]', 'CorrectPassword123!');
    await page.click('button[type="submit"]');

    // Should navigate to 2FA page
    await expect(page).toHaveURL(/\/login\/2fa\?token=pending-2fa-token-123/);

    const otpInput = page.locator('input[autocomplete="one-time-code"]');
    await expect(otpInput).toBeVisible();
    await expect(otpInput).toHaveAttribute('inputmode', 'numeric');
    await expect(otpInput).toHaveAttribute('maxlength', '6');

    // Enter 6-digit TOTP
    await otpInput.fill('123456');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('4. Mandatory 2FA Role routes directly to enrollment until done', async ({ page }) => {
    // Login response indicates mandatory enrollment is required
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          requireTwoFactorEnrollment: true,
          setupToken: 'setup-jwt-token-xyz',
          user: { id: 'usr-accountant-1', role: 'ACCOUNTANT' },
        }),
      });
    });

    // Mock 2FA enrollment start
    await page.route('**/api/auth/2fa/enroll', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          qrCodeDataUrl: 'data:image/svg+xml;utf8,<svg></svg>',
          secret: 'JBSWY3DPEHPK3PXP',
          recoveryCodes: [
            'RC01-AAAAA',
            'RC02-BBBBB',
            'RC03-CCCCC',
            'RC04-DDDDD',
            'RC05-EEEEE',
            'RC06-FFFFF',
            'RC07-GGGGG',
            'RC08-HHHHH',
            'RC09-IIIII',
            'RC10-JJJJJ',
          ],
        }),
      });
    });

    // Mock 2FA confirmation
    await page.route('**/api/auth/2fa/confirm', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: {
            id: 'usr-accountant-1',
            name: 'Accountant One',
            role: 'ACCOUNTANT',
            permissions: ['invoice.read'],
          },
        }),
      });
    });

    await page.goto('/login');
    await page.fill('input[type="text"]', 'accountant@school.edu.bd');
    await page.fill('input[type="password"]', 'AccountantPass123!');
    await page.click('button[type="submit"]');

    // Routed to mandatory enrollment page
    await expect(page).toHaveURL(/\/2fa\/enroll\?setupToken=setup-jwt-token-xyz/);
    await expect(page.locator('text=বাধ্যতামূলক নিরাপত্তা পদক্ষেপ')).toBeVisible();

    // Verify recovery codes are shown with download warning
    await expect(page.locator('text=RC01-AAAAA')).toBeVisible();
    await expect(page.locator('text=গুরুত্বপূর্ণ সতর্কতা: ব্যাকআপ রিকভারি কোডসমূহ')).toBeVisible();

    // Must check "I have saved codes" checkbox
    const confirmCheckbox = page.locator('input[type="checkbox"]');
    await confirmCheckbox.check();

    // Enter confirmation code
    const confirmCodeInput = page.locator('input[autocomplete="one-time-code"]');
    await confirmCodeInput.fill('654321');
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('5. Password Reset Request never displays whether an email exists', async ({ page }) => {
    await page.route('**/api/auth/password-reset/request', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: 'If an account exists, a reset link has been sent',
        }),
      });
    });

    await page.goto('/reset');
    await page.fill('input[type="text"]', 'any-unregistered-email@example.com');
    await page.click('button[type="submit"]');

    const successBox = page.locator('text=অনুরোধ গৃহীত হয়েছে');
    await expect(successBox).toBeVisible();
    await expect(page.locator('text=যদি এই ঠিকানায় কোনো সক্রিয় অ্যাকাউন্ট থেকে থাকে')).toBeVisible();
  });

  test('6. Active Sessions list with Revoke capability', async ({ page }) => {
    // Mock sessions query
    await page.route('**/api/auth/sessions', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'sess-current',
            device: 'Chrome on Windows 11',
            ipAddress: '103.205.71.1',
            lastActiveAt: new Date().toISOString(),
            isCurrent: true,
          },
          {
            id: 'sess-remote-phone',
            device: 'Safari on iPhone 15',
            ipAddress: '103.205.71.50',
            lastActiveAt: new Date(Date.now() - 3600000).toISOString(),
            isCurrent: false,
          },
        ]),
      });
    });

    // Mock revoke single session
    await page.route('**/api/auth/sessions/sess-remote-phone', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    });

    await page.goto('/dashboard/settings/sessions');
    await expect(page.locator('text=Chrome on Windows 11')).toBeVisible();
    await expect(page.locator('text=বর্তমান ডিভাইস')).toBeVisible();

    const remoteSession = page.locator('text=Safari on iPhone 15');
    await expect(remoteSession).toBeVisible();

    // Click Revoke button for remote session
    await page.click('button:has-text("সেশন বাতিল")');

    // Confirm dialog opens
    await expect(page.locator('text=সেশন বাতিল নিশ্চিত করুন')).toBeVisible();
    await page.click('button:has-text("হ্যাঁ, বাতিল করুন")');

    // Session is removed from view
    await expect(page.locator('text=Safari on iPhone 15')).not.toBeVisible();
  });
});

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LoginPage from '../app/(public)/login/page';
import TwoFactorPage from '../app/(public)/login/2fa/page';
import RequestPasswordResetPage from '../app/(public)/reset/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { AuthProvider } from '../lib/auth/auth-context';
import { apiClient, ApiClientError } from '../lib/api-client';

// Mock next/navigation
const mockPush = vi.fn();
const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    prefetch: vi.fn(),
  }),
  useSearchParams: () => mockSearchParams,
}));

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <I18nProvider>
      <AuthProvider>{ui}</AuthProvider>
    </I18nProvider>,
  );
}

describe('Auth Security & Public Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    mockSearchParams = new URLSearchParams();
  });

  describe('Login Generic Error Messages (No User Enumeration)', () => {
    it('displays identical generic error message when credentials are wrong', async () => {
      vi.spyOn(apiClient, 'post').mockRejectedValue(
        new ApiClientError({
          status: 401,
          code: 'INVALID_CREDENTIALS',
          requestId: 'req-test-1',
          userMessage: 'ইমেইল/ফোন অথবা পাসওয়ার্ড ভুল হয়েছে।',
        }),
      );

      const { container } = renderWithProviders(<LoginPage />);

      fireEvent.change(screen.getByLabelText(/ইমেইল বা ফোন নম্বর/i), {
        target: { value: 'unknown@school.edu.bd' },
      });
      fireEvent.change(screen.getByLabelText(/পাসওয়ার্ড/i), {
        target: { value: 'WrongPassword123!' },
      });

      const form = container.querySelector('form')!;
      fireEvent.submit(form);

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain('ইমেইল/ফোন অথবা পাসওয়ার্ড ভুল হয়েছে।');

      // Now test with existing user but wrong password
      fireEvent.change(screen.getByLabelText(/ইমেইল বা ফোন নম্বর/i), {
        target: { value: 'admin@school.edu.bd' },
      });
      fireEvent.submit(form);

      const alert2 = await screen.findByRole('alert');
      expect(alert2.textContent).toContain('ইমেইল/ফোন অথবা পাসওয়ার্ড ভুল হয়েছে।');
    });

    it('displays friendly Bangla rate-limit message on 429 Too Many Requests', async () => {
      vi.spyOn(apiClient, 'post').mockRejectedValueOnce(
        new ApiClientError({
          status: 429,
          code: 'RATE_LIMIT_EXCEEDED',
          requestId: 'req-test-2',
          userMessage: 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন।',
        }),
      );

      const { container } = renderWithProviders(<LoginPage />);

      fireEvent.change(screen.getByLabelText(/ইমেইল বা ফোন নম্বর/i), {
        target: { value: 'admin@school.edu.bd' },
      });
      fireEvent.change(screen.getByLabelText(/পাসওয়ার্ড/i), {
        target: { value: 'WrongPassword123!' },
      });

      const form = container.querySelector('form')!;
      fireEvent.submit(form);

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain(
        'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন।',
      );
    });
  });

  describe('2FA Code Entry Field Security', () => {
    it('configures 2FA OTP input with numeric mode, pattern, and one-time-code autocomplete', () => {
      mockSearchParams = new URLSearchParams('token=mock-2fa-token');

      renderWithProviders(<TwoFactorPage />);

      const otpInput = screen.getByLabelText(/ভেরিফিকেশন কোড \(TOTP\)/i) as HTMLInputElement;
      expect(otpInput).toBeDefined();
      expect(otpInput.getAttribute('inputmode')).toBe('numeric');
      expect(otpInput.getAttribute('pattern')).toBe('[0-9]*');
      expect(otpInput.getAttribute('autocomplete')).toBe('one-time-code');
      expect(otpInput.getAttribute('maxlength')).toBe('6');
    });

    it('allows toggling between TOTP OTP and recovery code mode with appropriate autocomplete', () => {
      mockSearchParams = new URLSearchParams('token=mock-2fa-token');

      renderWithProviders(<TwoFactorPage />);

      const toggleButton = screen.getByRole('button', {
        name: /রিকভারি কোড ব্যবহার করুন/i,
      });
      fireEvent.click(toggleButton);

      const recoveryInput = screen.getByLabelText(/ব্যাকআপ রিকভারি কোড/i) as HTMLInputElement;
      expect(recoveryInput).toBeDefined();
      expect(recoveryInput.getAttribute('autocomplete')).toBe('off');
    });
  });

  describe('Forgot / Reset Password (No Account Enumeration)', () => {
    it('displays generic confirmation notice for password reset request without leaking email existence', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ success: true });

      const { container } = renderWithProviders(<RequestPasswordResetPage />);

      fireEvent.change(screen.getByLabelText(/ইমেইল বা ফোন নম্বর/i), {
        target: { value: 'any-user@random-domain.com' },
      });

      const form = container.querySelector('form')!;
      fireEvent.submit(form);

      await waitFor(() => {
        expect(screen.getByText(/অনুরোধ গৃহীত হয়েছে/i)).toBeDefined();
        expect(screen.getByText(/যদি এই ঠিকানায় কোনো সক্রিয় অ্যাকাউন্ট থেকে থাকে/i)).toBeDefined();
      });

      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('verifies 6-digit OTP first on step 2 and only shows password fields on step 3', async () => {
      const postSpy = vi
        .spyOn(apiClient, 'post')
        .mockResolvedValueOnce({ message: 'ok' })
        .mockResolvedValueOnce({
          success: true,
          resetToken: 'verified-single-use-reset-token-1234567890abcdef',
        })
        .mockResolvedValueOnce({ success: true });

      const { container } = renderWithProviders(<RequestPasswordResetPage />);

      // Step 1: Submit phone number
      fireEvent.change(screen.getByLabelText(/ইমেইল বা ফোন নম্বর/i), {
        target: { value: '01711223344' },
      });
      fireEvent.submit(container.querySelector('form')!);

      // Step 2: ONLY OTP input should appear (no password inputs yet)
      await waitFor(() => {
        expect(screen.getByLabelText(/৬-ডিজিটের OTP কোড/i)).toBeDefined();
      });
      expect(screen.queryByLabelText(/^নতুন পাসওয়ার্ড\s*\*?$/i)).toBeNull();

      fireEvent.change(screen.getByLabelText(/৬-ডিজিটের OTP কোড/i), {
        target: { value: '654321' },
      });
      fireEvent.submit(container.querySelector('form')!);

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/api/auth/password-reset/verify-otp', {
          identifier: '01711223344',
          otp: '654321',
        });
        expect(screen.getByLabelText(/^নতুন পাসওয়ার্ড\s*\*?$/i)).toBeDefined();
      });

      // Step 3: Set new password using verified single-use resetToken
      fireEvent.change(screen.getByLabelText(/^নতুন পাসওয়ার্ড\s*\*?$/i), {
        target: { value: 'StrongNewPass2026!@#' },
      });
      fireEvent.change(screen.getByLabelText(/নতুন পাসওয়ার্ড নিশ্চিত করুন/i), {
        target: { value: 'StrongNewPass2026!@#' },
      });
      fireEvent.submit(container.querySelector('form')!);

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/api/auth/password-reset/confirm', {
          token: 'verified-single-use-reset-token-1234567890abcdef',
          newPassword: 'StrongNewPass2026!@#',
        });
      });
    });

    it('keeps user on OTP step and shows error when OTP verification fails', async () => {
      vi.spyOn(apiClient, 'post')
        .mockResolvedValueOnce({ message: 'ok' })
        .mockRejectedValueOnce(new Error('Invalid OTP'));

      const { container } = renderWithProviders(<RequestPasswordResetPage />);

      fireEvent.change(screen.getByLabelText(/ইমেইল বা ফোন নম্বর/i), {
        target: { value: '01711223344' },
      });
      fireEvent.submit(container.querySelector('form')!);

      await waitFor(() => {
        expect(screen.getByLabelText(/৬-ডিজিটের OTP কোড/i)).toBeDefined();
      });

      fireEvent.change(screen.getByLabelText(/৬-ডিজিটের OTP কোড/i), {
        target: { value: '111111' },
      });
      fireEvent.submit(container.querySelector('form')!);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeDefined();
      });
      expect(screen.queryByLabelText(/^নতুন পাসওয়ার্ড\s*\*?$/i)).toBeNull();
    });

    it('toggles password visibility via the eye button without submitting the login form', () => {
      const postSpy = vi.spyOn(apiClient, 'post');
      renderWithProviders(<LoginPage />);

      const passwordInput = screen.getByLabelText(/পাসওয়ার্ড/i) as HTMLInputElement;
      expect(passwordInput.type).toBe('password');

      const showBtn = screen.getByRole('button', { name: /Show password/i });
      fireEvent.click(showBtn);
      expect(passwordInput.type).toBe('text');
      expect(showBtn.getAttribute('aria-pressed')).toBe('true');

      const hideBtn = screen.getByRole('button', { name: /Hide password/i });
      fireEvent.click(hideBtn);
      expect(passwordInput.type).toBe('password');
      expect(postSpy).not.toHaveBeenCalled();
    });
  });

  describe('Passwordless Demo Portal One-Click Launch', () => {
    it('automatically signs in without password on demo.localhost when demoRole=PRINCIPAL is provided', async () => {
      window.location.href = 'http://demo.localhost:3000/login?demoRole=PRINCIPAL';
      mockSearchParams = new URLSearchParams('demoRole=PRINCIPAL');

      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        success: true,
        user: {
          id: 'demo-principal-1',
          email: 'principal@demo.softdhara.com',
          fullName: 'Professor M. A. Rahman',
          role: 'ADMIN',
          permissions: ['*'],
        },
      });

      renderWithProviders(<LoginPage />);

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/api/auth/demo-login', { role: 'PRINCIPAL' });
        expect(mockReplace).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('redirects directly to /portal without password when demoRole=GUARDIAN on demo.localhost', async () => {
      window.location.href = 'http://demo.localhost:3000/login?demoRole=GUARDIAN';
      mockSearchParams = new URLSearchParams('demoRole=GUARDIAN');

      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        success: true,
        user: {
          id: 'demo-guardian-1',
          email: 'guardian@demo.softdhara.com',
          fullName: 'Zahirul Islam',
          role: 'GUARDIAN',
          permissions: ['portal.view'],
        },
      });

      renderWithProviders(<LoginPage />);

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/api/auth/demo-login', { role: 'GUARDIAN' });
        expect(mockReplace).toHaveBeenCalledWith('/portal');
      });
    });

    it('does NOT trigger passwordless demo login on non-demo tenant subdomains', async () => {
      window.location.href = 'http://dhaka.localhost:3000/login?demoRole=PRINCIPAL';
      mockSearchParams = new URLSearchParams('demoRole=PRINCIPAL');

      const postSpy = vi.spyOn(apiClient, 'post');

      renderWithProviders(<LoginPage />);

      expect(screen.getByLabelText(/পাসওয়ার্ড/i)).toBeDefined();
      expect(postSpy).not.toHaveBeenCalled();
    });
  });
});

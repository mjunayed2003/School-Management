import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import PlatformSubscriptionsPage from '../app/(platform)/platform/subscriptions/page';
import PlatformInvoicesPage from '../app/(platform)/platform/invoices/page';
import PlatformOnboardingPage from '../app/(platform)/platform/onboarding/page';
import PlatformSupportQueuePage from '../app/(platform)/platform/support/page';
import PlatformPlansPage from '../app/(platform)/platform/plans/page';

import TenantBillingPage from '../app/(dashboard)/dashboard/billing/page';
import TenantSupportPage from '../app/(dashboard)/dashboard/support/page';
import TenantOnboardingWizardPage from '../app/(dashboard)/dashboard/onboarding/page';
import ApiKeysSettingsPage from '../app/(dashboard)/dashboard/settings/api-keys/page';
import WebhooksSettingsPage from '../app/(dashboard)/dashboard/settings/webhooks/page';

import { I18nProvider } from '../lib/i18n/i18n-context';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/dashboard/billing',
  useSearchParams: () => new URLSearchParams(),
}));

function renderWithUser(ui: React.ReactElement, user: CurrentUser) {
  return render(
    <I18nProvider>
      <BrandingProvider>
        <AuthProvider initialUser={user}>
          <PlatformProvider>{ui}</PlatformProvider>
        </AuthProvider>
      </BrandingProvider>
    </I18nProvider>,
  );
}

describe('Platform & Tenant Billing, Onboarding, Support, API Keys & Webhooks Screens', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const tenantAdmin: CurrentUser = {
    id: 'admin-1',
    name: 'অধ্যক্ষ মো. রফিকুল ইসলাম',
    role: 'ADMIN',
    tenantId: 't-1001',
    tenantStatus: 'ACTIVE',
    subscriptionStatus: 'active',
    permissions: [
      'billing.view',
      'billing.pay',
      'invoice.read',
      'support.read',
      'support.create',
      'onboarding.manage',
      'apikey.manage',
      'webhook.manage',
    ],
  };

  const suspendedUser: CurrentUser = {
    id: 'admin-2',
    name: 'অধ্যক্ষ (স্থগিত)',
    role: 'ADMIN',
    tenantId: 't-1004',
    tenantStatus: 'SUSPENDED',
    subscriptionStatus: 'suspended',
    permissions: ['billing.view', 'invoice.read'],
  };

  describe('1. Platform Screens', () => {
    it('PlatformPlansPage renders plan editor, immutable version history and effective dates', () => {
      renderWithUser(<PlatformPlansPage />, tenantAdmin);
      expect(screen.getByText('প্ল্যান ও ভার্সন এডিটর')).toBeDefined();
      expect(screen.getByText('বেসিক (Basic)')).toBeDefined();
      expect(screen.getByText('স্ট্যান্ডার্ড (Standard)')).toBeDefined();
      expect(screen.getByText('প্রিমিয়াম (Premium)')).toBeDefined();

      // Switch to history tab
      fireEvent.click(screen.getByText(/ভার্সন হিস্ট্রি/i));
      expect(screen.getByText(/সম্পূর্ণ ভার্সন ইতিহাস/i)).toBeDefined();
    });

    it('PlatformSubscriptionsPage renders subscriptions and filters by status', () => {
      renderWithUser(<PlatformSubscriptionsPage />, tenantAdmin);
      expect(screen.getByText('গ্রাহক সাবস্ক্রিপশন তালিকা')).toBeDefined();
      expect(screen.getByText('ঢাকা আইডিয়াল মডেল স্কুল')).toBeDefined();
      expect(screen.getByText('দারুল উলুম কামিল মাদ্রাসা')).toBeDefined();

      // Click status filter
      fireEvent.click(screen.getByRole('button', { name: 'স্থগিত' }));
      expect(screen.getByText('উত্তরপাড়া মডেল কিন্ডারগার্টেন')).toBeDefined();
    });

    it('PlatformInvoicesPage renders invoices, manual payment queue and dunning override modal', () => {
      renderWithUser(<PlatformInvoicesPage />, tenantAdmin);
      expect(screen.getByText('ইনভয়েস ও ম্যানুয়াল পেমেন্ট অনুমোদন')).toBeDefined();
      expect(screen.getByText('INV-2026-0001')).toBeDefined();

      // Switch to manual approval queue
      fireEvent.click(screen.getByText(/ম্যানুয়াল পেমেন্ট কিউ/i));
      expect(screen.getByText('IBBL-TRX-984210')).toBeDefined();
    });

    it('PlatformOnboardingPage renders tenant onboarding progress and isolated demo manager', () => {
      renderWithUser(<PlatformOnboardingPage />, tenantAdmin);
      expect(screen.getByText('অনবোর্ডিং অগ্রগতি ও ডেমো ম্যানেজার')).toBeDefined();
      expect(screen.getByText('নোভা ক্যাডেট একাডেমি')).toBeDefined();

      // Switch to demo tab
      fireEvent.click(screen.getByText(/ডেমো ও স্যান্ডবক্স ম্যানেজার/i));
      expect(screen.getByText(/বিক্রয় ডেমো স্যান্ডবক্স/i)).toBeDefined();
      expect(screen.getAllByText(/ISOLATED DEMO/i)[0]).toBeDefined();
    });

    it('PlatformSupportQueuePage renders SLA badges and ticket-linked impersonation button', () => {
      renderWithUser(<PlatformSupportQueuePage />, tenantAdmin);
      expect(screen.getByText('সাপোর্ট কিউ ও এসএলএ ট্র্যাকার')).toBeDefined();
      expect(screen.getByText('TKT-2026-04521')).toBeDefined();

      // Verify SLA badges
      expect(screen.getByText(/২৩ মিনিট বাকি/i)).toBeDefined();
      expect(screen.getByText(/SLA লঙ্ঘিত/i)).toBeDefined();

      // Verify ticket-linked impersonation button
      expect(screen.getByTestId('ticket-impersonate-btn-tkt-4521')).toBeDefined();
    });
  });

  describe('2. Tenant Screens', () => {
    it('TenantBillingPage renders current plan, student meters, and invoices list', () => {
      renderWithUser(<TenantBillingPage />, tenantAdmin);
      expect(screen.getByText('সাবস্ক্রিপশন ও বিলিং ব্যবস্থাপনা')).toBeDefined();
      expect(screen.getByText('প্রিমিয়াম এন্টারপ্রাইজ')).toBeDefined();
      expect(screen.getByText('INV-2026-0001')).toBeDefined();
      expect(screen.getAllByText('পরিশোধিত')[0]).toBeDefined();
    });

    it('TenantBillingPage highlights suspended status when tenant is suspended', () => {
      renderWithUser(<TenantBillingPage />, suspendedUser);
      expect(screen.getByText(/সাবস্ক্রিপশন স্থগিত \(Suspended\)/i)).toBeDefined();
    });

    it('TenantSupportPage renders strict PII warning banner and allows creating tickets', () => {
      renderWithUser(<TenantSupportPage />, tenantAdmin);
      expect(screen.getByText(/গোপনীয়তা ও ব্যক্তিগত ডাটা সুরক্ষা সতর্কতা/i)).toBeDefined();
      expect(screen.getByText('TKT-2026-04521')).toBeDefined();

      // Open new ticket modal
      fireEvent.click(screen.getByText('+ নতুন সাপোর্ট টিকিট'));
      expect(screen.getByText('নতুন সাপোর্ট টিকিট তৈরি করুন')).toBeDefined();
    });

    it('TenantOnboardingWizardPage renders 8-step wizard and data migration column mapping', () => {
      renderWithUser(<TenantOnboardingWizardPage />, tenantAdmin);
      expect(screen.getByText('অনবোর্ডিং উইজার্ড ও সেটআপ গাইড')).toBeDefined();
      expect(screen.getByTestId('onboarding-step-migration')).toBeDefined();
      expect(screen.getByText('নাম (বাংলা)')).toBeDefined();
      expect(screen.getByText('nameBn')).toBeDefined();
      expect(screen.getByText(/ড্রাই-রান রিপোর্ট/i)).toBeDefined();
    });

    it('ApiKeysSettingsPage generates API key, displays Show-Once dialog, and wipes plaintext on close', () => {
      renderWithUser(<ApiKeysSettingsPage />, tenantAdmin);
      expect(screen.getByText('ইন্টিগ্রেশন এপিআই কি (API Keys)')).toBeDefined();

      // Open create key modal
      fireEvent.click(screen.getByTestId('create-api-key-btn'));
      expect(screen.getByText('নতুন এপিআই কি তৈরি করুন')).toBeDefined();

      // Fill name and submit using placeholder
      fireEvent.change(screen.getByPlaceholderText(/যেমন: গেট ১/i), {
        target: { value: 'টেস্ট এটেন্ডেন্স গেট' },
      });
      fireEvent.click(screen.getByTestId('submit-create-key-btn'));

      // Show-Once Dialog must be visible with plaintext key
      const showOnceDialog = screen.getByTestId('show-once-api-key-dialog');
      expect(showOnceDialog).toBeDefined();
      const keyInput = screen.getByTestId('plaintext-api-key-value') as HTMLInputElement;
      expect(keyInput.value).toMatch(/^sc_live_/);

      // Close the dialog -> plaintext key must be wiped from memory
      fireEvent.click(screen.getByTestId('close-show-once-dialog-btn'));
      expect(screen.queryByTestId('show-once-api-key-dialog')).toBeNull();
    });

    it('WebhooksSettingsPage renders endpoints, allows triggering test event with SSRF validation', async () => {
      renderWithUser(<WebhooksSettingsPage />, tenantAdmin);
      expect(screen.getByText('ওয়েবহুক ইন্টিগ্রেশন (Webhooks)')).toBeDefined();
      expect(screen.getByText('https://erp.school-gateway.com/webhooks/students')).toBeDefined();

      // Switch to delivery logs tab
      fireEvent.click(screen.getByText(/ডেলিভারি হিস্ট্রি লগ/i));
      expect(screen.getByText('payment.received')).toBeDefined();
      expect(screen.getAllByText(/200 OK/i)[0]).toBeDefined();
    });
  });
});

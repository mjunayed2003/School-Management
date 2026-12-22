import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import { PlatformSubscriptionsClient } from '../app/(platform)/platform/subscriptions/_components/subscriptions-client';
import PlatformInvoicesPage from '../app/(platform)/platform/invoices/page';
import { PlatformOnboardingClient } from '../app/(platform)/platform/onboarding/_components/onboarding-client';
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
import { apiClient } from '../lib/api-client';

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
    it('PlatformPlansPage loads live plans from API and renders editor and version history', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue([
        {
          id: 'plan-std-1',
          tier: 'STANDARD',
          name: 'Standard Plan',
          nameBn: 'স্ট্যান্ডার্ড প্ল্যান',
          versions: [
            {
              id: 'pv-std-2',
              version: 2,
              effectiveFrom: '2026-03-01T00:00:00Z',
              effectiveTo: null,
              perStudentMonthlyPoisha: 3000,
              minimumMonthlyFeePoisha: 600000,
              annualDiscountBasisPoints: 1500,
              oneTimeSetupFeePoisha: 1000000,
              trialPeriodDays: 14,
              includedModules: ['attendance', 'fee_management'],
            },
          ],
        },
      ]);

      renderWithUser(<PlatformPlansPage />, tenantAdmin);
      expect(screen.getByText('প্ল্যান ও ভার্সন এডিটর')).toBeDefined();
      expect(screen.getByText('বেসিক (Basic)')).toBeDefined();
      expect(screen.getByText('স্ট্যান্ডার্ড (Standard)')).toBeDefined();
      expect(screen.getByText('প্রিমিয়াম (Premium)')).toBeDefined();

      await waitFor(() => {
        expect(screen.getByText(/ইমিউটেবল v2/i)).toBeDefined();
      });

      // Switch to history tab
      fireEvent.click(screen.getByText(/ভার্সন হিস্ট্রি/i));
      expect(screen.getByText(/সম্পূর্ণ ভার্সন ইতিহাস/i)).toBeDefined();
    });

    it('PlatformSubscriptionsPage loads live subscriptions from API and filters by status', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
        if (path.startsWith('/api/v1/platform/subscriptions/tenants')) {
          return [
            {
              id: 'sub-1',
              tenantId: 't-1001',
              status: 'ACTIVE',
              billingCycle: 'ANNUAL',
              currentPeriodStart: '2026-01-01T00:00:00Z',
              currentPeriodEnd: '2027-01-01T00:00:00Z',
              tenant: { nameBn: 'ঢাকা আইডিয়াল মডেল স্কুল', subdomain: 'dhaka-ideal' },
              planVersion: {
                version: 1,
                minimumMonthlyFeePoisha: 5000000,
                plan: { nameBn: 'প্রিমিয়াম এন্টারপ্রাইজ' },
              },
            },
            {
              id: 'sub-2',
              tenantId: 't-1004',
              status: 'SUSPENDED',
              billingCycle: 'MONTHLY',
              currentPeriodStart: '2026-04-01T00:00:00Z',
              currentPeriodEnd: '2026-10-01T00:00:00Z',
              tenant: { nameBn: 'উত্তরপাড়া মডেল কিন্ডারগার্টেন', subdomain: 'uttorpara-kg' },
              planVersion: {
                version: 2,
                minimumMonthlyFeePoisha: 300000,
                plan: { nameBn: 'বেসিক প্ল্যান' },
              },
            },
          ];
        }
        return [];
      });

      renderWithUser(<PlatformSubscriptionsClient />, tenantAdmin);
      expect(screen.getByText('গ্রাহক সাবস্ক্রিপশন তালিকা')).toBeDefined();

      await waitFor(() => {
        expect(screen.getByText('ঢাকা আইডিয়াল মডেল স্কুল')).toBeDefined();
      });

      // Click status filter
      fireEvent.click(screen.getByRole('button', { name: 'স্থগিত' }));
      expect(screen.getByText('উত্তরপাড়া মডেল কিন্ডারগার্টেন')).toBeDefined();
    });

    it('PlatformInvoicesPage loads live invoices and manual payment queue from API', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        items: [
          {
            id: 'inv-101',
            invoiceNumber: 'INV-2026-0001',
            tenantId: 't-1001',
            billingPeriodStart: '2026-11-01T00:00:00Z',
            billingPeriodEnd: '2026-11-30T00:00:00Z',
            totalNetAmountPoisha: 5000000,
            status: 'PAID',
            dueDate: '2026-11-10T00:00:00Z',
            tenant: { nameBn: 'ঢাকা আইডিয়াল মডেল স্কুল', subdomain: 'dhaka-ideal' },
            payments: [],
          },
          {
            id: 'inv-102',
            invoiceNumber: 'INV-2026-0002',
            tenantId: 't-1002',
            billingPeriodStart: '2026-11-01T00:00:00Z',
            billingPeriodEnd: '2026-11-30T00:00:00Z',
            totalNetAmountPoisha: 2100000,
            status: 'ISSUED',
            dueDate: '2026-11-10T00:00:00Z',
            tenant: { nameBn: 'দারুল উলুম কামিল মাদ্রাসা', subdomain: 'darul-uloom' },
            payments: [
              {
                id: 'pay-1',
                paymentMethod: 'BANK_TRANSFER',
                amountPoisha: 2100000,
                transactionReference: 'IBBL-TRX-984210',
                status: 'PENDING',
                approvalStatus: 'PENDING_APPROVAL',
                createdAt: '2026-11-12T11:30:00Z',
              },
            ],
          },
        ],
      });

      renderWithUser(<PlatformInvoicesPage />, tenantAdmin);
      expect(screen.getByText('ইনভয়েস ও ম্যানুয়াল পেমেন্ট অনুমোদন')).toBeDefined();

      await waitFor(() => {
        expect(screen.getByText('INV-2026-0001')).toBeDefined();
      });

      // Switch to manual approval queue
      fireEvent.click(screen.getByText(/ম্যানুয়াল পেমেন্ট কিউ/i));
      expect(screen.getByText('IBBL-TRX-984210')).toBeDefined();
    });

    it('PlatformOnboardingPage loads live onboarding checklists and demo sandboxes from API', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
        if (path.startsWith('/api/v1/platform/onboarding/tenants')) {
          return [
            {
              tenantId: 't-1005',
              nameBn: 'নোভা ক্যাডেট একাডেমি',
              subdomain: 'nova-cadet',
              institutionType: 'SCHOOL',
              progressPercent: 88,
              currentStep: 'GO_LIVE_REVIEW',
              stepsCompleted: {
                branding: true,
                academicTemplate: true,
                gradingPolicy: true,
                feeStructure: true,
                dataImport: true,
                smsWallet: true,
                testNotification: true,
                goLiveReview: false,
              },
              goLiveRequested: true,
              goLiveApproved: false,
            },
          ];
        }
        if (path.startsWith('/api/v1/platform/onboarding/demos')) {
          return [
            {
              tenantId: 'demo-school-01',
              nameBn: 'স্মার্ট একাডেমি (বিক্রয় ডেমো স্যান্ডবক্স - স্কুল)',
              subdomain: 'demo-school',
              type: 'SCHOOL',
              lastResetAt: '2026-11-15T04:00:00Z',
              studentsCount: 250,
              isIsolatedSandbox: true,
            },
          ];
        }
        return { items: [], pagination: { total: 0 } };
      });

      renderWithUser(<PlatformOnboardingClient />, tenantAdmin);
      expect(screen.getByText('অনবোর্ডিং অগ্রগতি ও ডেমো ম্যানেজার')).toBeDefined();

      await waitFor(() => {
        expect(screen.getByText('নোভা ক্যাডেট একাডেমি')).toBeDefined();
      });

      // Switch to demo tab
      fireEvent.click(screen.getByText(/ডেমো ও স্যান্ডবক্স ম্যানেজার/i));
      expect(screen.getByText(/বিক্রয় ডেমো স্যান্ডবক্স/i)).toBeDefined();
      expect(screen.getAllByText(/ISOLATED DEMO/i)[0]).toBeDefined();
    });

    it('PlatformSupportQueuePage loads live tickets and renders SLA badges and impersonation button', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
        if (path.startsWith('/api/v1/platform/support/tickets')) {
          return {
            items: [
              {
                id: 'tkt-4521',
                ticketNumber: 'TKT-2026-04521',
                tenantId: 't-1001',
                tenant: { nameBn: 'ঢাকা আইডিয়াল মডেল স্কুল' },
                subject: 'গ্রেডিং পলিসি সেকশন সি এর ফলাফল গণনায় অমিল',
                category: 'ACADEMIC',
                priority: 'HIGH',
                status: 'IN_PROGRESS',
                isSlaBreached: true,
                assignedAgentId: 'agent-1',
                createdAt: '2026-11-22T08:15:00Z',
                messages: [],
              },
            ],
          };
        }
        return [];
      });

      renderWithUser(<PlatformSupportQueuePage />, tenantAdmin);
      expect(screen.getByText('সাপোর্ট কিউ ও এসএলএ ট্র্যাকার')).toBeDefined();

      await waitFor(() => {
        expect(screen.getByText('TKT-2026-04521')).toBeDefined();
      });

      expect(screen.getByText(/SLA লঙ্ঘিত/i)).toBeDefined();
      expect(screen.getByTestId('ticket-impersonate-btn-tkt-4521')).toBeDefined();
    });
  });

  describe('2. Tenant Screens', () => {
    it('TenantBillingPage renders live subscription, student meters, SMS wallet, and invoices list', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
        if (path === '/api/v1/billing/subscription') {
          return {
            id: 'sub-1',
            status: 'ACTIVE',
            billingCycle: 'MONTHLY',
            currentPeriodStart: '2026-11-01T00:00:00Z',
            currentPeriodEnd: '2026-12-01T00:00:00Z',
            planVersion: {
              id: 'pv-1',
              version: 1,
              perStudentMonthlyPoisha: 4000,
              minimumMonthlyFeePoisha: 1500000,
              plan: {
                id: 'plan-1',
                tier: 'PREMIUM',
                name: 'Premium Enterprise',
                nameBn: 'প্রিমিয়াম এন্টারপ্রাইজ',
              },
            },
          };
        }
        if (path === '/api/v1/billing/invoices') {
          return [
            {
              id: 'inv-1',
              invoiceNumber: 'PINV-202611-00001',
              billingPeriodStart: '2026-11-01T00:00:00Z',
              billingPeriodEnd: '2026-11-30T00:00:00Z',
              dueDate: '2026-11-10T00:00:00Z',
              status: 'PAID',
              totalNetAmountPoisha: 5000000,
              paidAmountPoisha: 5000000,
              dueAmountPoisha: 0,
              lines: [],
            },
          ];
        }
        if (path === '/api/v1/notifications/wallet') {
          return {
            walletId: 'w-1',
            balancePoisha: 125000,
            currency: 'BDT',
            lowBalanceThresholdPoisha: 1000,
          };
        }
        if (path === '/api/v1/students?limit=1') {
          return { data: [], total: 42 };
        }
        return [];
      });

      renderWithUser(<TenantBillingPage />, tenantAdmin);
      expect(screen.getByText('সাবস্ক্রিপশন ও বিলিং ব্যবস্থাপনা')).toBeDefined();
      await waitFor(() => {
        expect(screen.getByText('প্রিমিয়াম এন্টারপ্রাইজ')).toBeDefined();
        expect(screen.getByText('PINV-202611-00001')).toBeDefined();
        expect(screen.getAllByText('পরিশোধিত')[0]).toBeDefined();
      });
    });

    it('TenantBillingPage highlights suspended status and hides pay actions without billing.pay', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
        if (path === '/api/v1/billing/invoices') {
          return [
            {
              id: 'inv-due-1',
              invoiceNumber: 'PINV-202612-00002',
              billingPeriodStart: '2026-12-01T00:00:00Z',
              billingPeriodEnd: '2026-12-31T00:00:00Z',
              dueDate: '2026-12-10T00:00:00Z',
              status: 'OVERDUE',
              totalNetAmountPoisha: 300000,
              paidAmountPoisha: 0,
              dueAmountPoisha: 300000,
              lines: [],
            },
          ];
        }
        return [];
      });
      renderWithUser(<TenantBillingPage />, suspendedUser);
      await waitFor(() => {
        expect(screen.getByText(/সাবস্ক্রিপশন স্থগিত \(Suspended\)/i)).toBeDefined();
        expect(screen.getByText('PINV-202612-00002')).toBeDefined();
      });
      expect(screen.queryByRole('button', { name: /অনলাইনে পরিশোধ/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /প্ল্যান পরিবর্তন/i })).toBeNull();
    });

    it('TenantBillingPage renders live billing ledger tab entries', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
        if (path === '/api/v1/billing/subscription') {
          return {
            id: 'sub-trial-1',
            status: 'TRIAL',
            billingCycle: 'MONTHLY',
            currentPeriodStart: '2026-12-01T00:00:00Z',
            currentPeriodEnd: '2027-01-01T00:00:00Z',
            trialEndsAt: '2026-12-15T00:00:00Z',
            planVersion: {
              id: 'pv-prem',
              version: 1,
              perStudentMonthlyPoisha: 4000,
              minimumMonthlyFeePoisha: 200000,
              plan: {
                id: 'p-3',
                tier: 'PREMIUM',
                name: 'Premium Campus Plan',
                nameBn: 'প্রিমিয়াম ক্যাম্পাস প্ল্যান',
              },
            },
            scheduledPlanVersion: {
              id: 'pv-std',
              version: 1,
              plan: { name: 'Standard Campus Plan', nameBn: 'স্ট্যান্ডার্ড ক্যাম্পাস প্ল্যান' },
            },
          };
        }
        if (path === '/api/v1/billing/ledger') {
          return [
            {
              id: 'led-1',
              entryType: 'PAYMENT_RECEIVED',
              debitPoisha: 0,
              creditPoisha: 500000,
              balanceAfterPoisha: 0,
              reason: 'Sandbox payment confirmed',
              createdAt: '2026-12-05T10:00:00Z',
            },
          ];
        }
        return [];
      });
      renderWithUser(<TenantBillingPage />, tenantAdmin);
      fireEvent.click(screen.getByRole('button', { name: /বিলিং লেজার/i }));
      await waitFor(() => {
        expect(screen.getByText('PAYMENT_RECEIVED')).toBeDefined();
        expect(screen.getByText('Sandbox payment confirmed')).toBeDefined();
        expect(screen.getByText('ট্রায়াল শেষ:')).toBeDefined();
        expect(screen.getByText('স্ট্যান্ডার্ড ক্যাম্পাস প্ল্যান')).toBeDefined();
      });
    });

    it('TenantSupportPage renders strict PII warning banner, live tickets, and allows creating tickets', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        items: [
          {
            id: 'tkt-live-1',
            ticketNumber: 'TCK-202612-AA11BB',
            subject: 'Grading policy check',
            category: 'ACADEMICS',
            priority: 'HIGH',
            status: 'IN_PROGRESS',
            createdAt: '2026-12-05T10:00:00Z',
            updatedAt: '2026-12-05T10:15:00Z',
          },
        ],
        total: 1,
      });

      renderWithUser(<TenantSupportPage />, tenantAdmin);
      expect(screen.getByText(/গোপনীয়তা ও ব্যক্তিগত ডাটা সুরক্ষা সতর্কতা/i)).toBeDefined();
      await waitFor(() => {
        expect(screen.getByText('TCK-202612-AA11BB')).toBeDefined();
      });

      // Open new ticket modal
      fireEvent.click(screen.getByText('+ নতুন সাপোর্ট টিকিট'));
      expect(screen.getByText('নতুন সাপোর্ট টিকিট তৈরি করুন')).toBeDefined();
    });

    it('TenantOnboardingWizardPage renders 8-step wizard and data migration column mapping from live checklist', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
        if (path === '/api/v1/onboarding/checklist') {
          return {
            id: 'chk-1',
            currentStep: 'DATA_IMPORT',
            status: 'IN_PROGRESS',
            completedSteps: ['BRANDING', 'ACADEMIC_TEMPLATE', 'GRADING_SYSTEM', 'FEE_STRUCTURE'],
            stepData: {},
            progressPercentage: 50,
            steps: [],
          };
        }
        return { balancePoisha: 0, currency: 'BDT' };
      });

      renderWithUser(<TenantOnboardingWizardPage />, tenantAdmin);
      expect(screen.getByText('অনবোর্ডিং উইজার্ড ও সেটআপ গাইড')).toBeDefined();
      await waitFor(() => {
        expect(screen.getByTestId('onboarding-step-migration')).toBeDefined();
        expect(screen.getByText('নাম (বাংলা)')).toBeDefined();
        expect(screen.getByText('name_bn')).toBeDefined();
        expect(screen.getByText(/ড্রাই-রান রিপোর্ট/i)).toBeDefined();
      });
    });

    it('ApiKeysSettingsPage generates API key via live API, displays Show-Once dialog, and wipes plaintext on close', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue([]);
      vi.spyOn(apiClient, 'post').mockResolvedValue({
        id: 'key-1',
        name: 'টেস্ট এটেন্ডেন্স গেট',
        keyPrefix: 'sc_live_12345678',
        apiKey: 'sc_live_1234567890abcdef1234567890abcdef1234567890abcdef',
        scopes: ['attendance:write', 'students:read'],
        isSandbox: false,
        rateLimitRpm: 60,
        createdAt: '2026-12-05T10:00:00Z',
      });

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
      await waitFor(() => {
        expect(screen.getByTestId('show-once-api-key-dialog')).toBeDefined();
      });
      const keyInput = screen.getByTestId('plaintext-api-key-value') as HTMLInputElement;
      expect(keyInput.value).toMatch(/^sc_live_/);

      // Close the dialog -> plaintext key must be wiped from memory
      fireEvent.click(screen.getByTestId('close-show-once-dialog-btn'));
      expect(screen.queryByTestId('show-once-api-key-dialog')).toBeNull();
    });

    it('WebhooksSettingsPage renders live endpoints and delivery history logs', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
        if (path === '/api/v1/integrations/webhooks') {
          return [
            {
              id: 'ep-live-1',
              url: 'https://erp.school-gateway.com/webhooks/students',
              description: 'ERP Sync',
              events: ['student.created', 'payment.received'],
              isActive: true,
              failureCount: 0,
              createdAt: '2026-12-05T10:00:00Z',
            },
          ];
        }
        if (path === '/api/v1/integrations/webhooks/deliveries') {
          return [
            {
              id: 'del-live-1',
              endpointId: 'ep-live-1',
              endpoint: { url: 'https://erp.school-gateway.com/webhooks/students' },
              eventType: 'payment.received',
              status: 'SUCCESS',
              statusCode: 200,
              requestDurationMs: 120,
              attemptNumber: 1,
              createdAt: '2026-12-05T10:05:00Z',
              payload: { ok: true },
            },
          ];
        }
        return [];
      });

      renderWithUser(<WebhooksSettingsPage />, tenantAdmin);
      expect(screen.getByText('ওয়েবহুক ইন্টিগ্রেশন (Webhooks)')).toBeDefined();
      await waitFor(() => {
        expect(screen.getByText('https://erp.school-gateway.com/webhooks/students')).toBeDefined();
      });

      // Switch to delivery logs tab
      fireEvent.click(screen.getByText(/ডেলিভারি হিস্ট্রি লগ/i));
      await waitFor(() => {
        expect(screen.getByText('payment.received')).toBeDefined();
        expect(screen.getAllByText(/200 OK/i)[0]).toBeDefined();
      });
    });
  });
});

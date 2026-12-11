'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { BillingSummaryCards } from './_components/BillingSummaryCards';
import { BillingTables } from './_components/BillingTables';
import { BillingModals } from './_components/BillingModals';
import {
  extractList,
  extractTotal,
  type AvailablePlan,
  type LedgerEntry,
  type ManualPaymentMethod,
  type SmsWalletData,
  type TenantInvoice,
  type TenantSubscriptionData,
} from './_components/types';

export type { TenantInvoice, TenantInvoiceLine, TenantSubscriptionData } from './_components/types';

export default function TenantBillingPage() {
  const { user } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const dateLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

  const [subscription, setSubscription] = useState<TenantSubscriptionData | null>(null);
  const [invoices, setInvoices] = useState<TenantInvoice[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [availablePlans, setAvailablePlans] = useState<AvailablePlan[]>([]);
  const [wallet, setWallet] = useState<SmsWalletData | null>(null);
  const [activeStudentCount, setActiveStudentCount] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const selectedInvoice = invoices.find((inv) => inv.id === selectedInvoiceId) ?? null;
  const [isInvoiceDetailsOpen, setIsInvoiceDetailsOpen] = useState(false);
  const [isManualPaymentOpen, setIsManualPaymentOpen] = useState(false);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const getErrMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError ? err.userMessage : fallback,
    [],
  );

  const loadBillingData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [subRes, invRes, ledgerRes, plansRes, walletRes, studentsRes] =
        await Promise.allSettled([
          apiClient.get<TenantSubscriptionData>('/api/v1/billing/subscription'),
          apiClient.get<TenantInvoice[] | { data: TenantInvoice[] }>('/api/v1/billing/invoices'),
          apiClient.get<LedgerEntry[]>('/api/v1/billing/ledger'),
          apiClient.get<AvailablePlan[]>('/api/v1/billing/plans'),
          apiClient.get<SmsWalletData>('/api/v1/notifications/wallet'),
          apiClient.get<unknown>('/api/v1/students?limit=1'),
        ]);

      if (subRes.status === 'fulfilled') {
        setSubscription(subRes.value);
      } else {
        setSubscription(null);
        const err = subRes.reason;
        if (err instanceof ApiClientError && err.status !== 404 && err.status !== 403) {
          setErrorMessage(err.userMessage);
        }
      }

      setInvoices(invRes.status === 'fulfilled' ? extractList<TenantInvoice>(invRes.value) : []);
      setLedgerEntries(
        ledgerRes.status === 'fulfilled' ? extractList<LedgerEntry>(ledgerRes.value) : [],
      );
      setAvailablePlans(
        plansRes.status === 'fulfilled' ? extractList<AvailablePlan>(plansRes.value) : [],
      );
      setWallet(walletRes.status === 'fulfilled' ? walletRes.value : null);
      setActiveStudentCount(
        studentsRes.status === 'fulfilled' ? extractTotal(studentsRes.value) : null,
      );
    } catch (err) {
      setErrorMessage(
        getErrMsg(err, bi('Failed to load billing details.', 'বিলিং তথ্য লোড করতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setIsLoading(false);
    }
  }, [bi, getErrMsg]);

  useEffect(() => {
    void loadBillingData();
  }, [loadBillingData]);

  const isSuspended =
    subscription?.status === 'SUSPENDED' ||
    user?.tenantStatus === 'SUSPENDED' ||
    user?.subscriptionStatus === 'suspended';

  const handleOnlinePayment = async (inv: TenantInvoice) => {
    const payablePoisha = inv.dueAmountPoisha > 0 ? inv.dueAmountPoisha : inv.totalNetAmountPoisha;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/billing/payments/sandbox', {
        invoiceId: inv.id,
        amountPoisha: payablePoisha,
      });
      setNotification(
        bi(
          `Payment recorded for invoice ${inv.invoiceNumber}.`,
          `ইনভয়েস ${inv.invoiceNumber}-এর পেমেন্ট সম্পন্ন হয়েছে।`,
        ),
      );
      await loadBillingData();
    } catch (err) {
      setErrorMessage(getErrMsg(err, bi('Online payment failed.', 'অনলাইন পেমেন্ট ব্যর্থ হয়েছে।')));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitManualPayment = async (payload: {
    method: ManualPaymentMethod;
    bankRef: string;
    notes: string;
  }): Promise<boolean> => {
    if (!selectedInvoice) return false;
    const payablePoisha =
      selectedInvoice.dueAmountPoisha > 0
        ? selectedInvoice.dueAmountPoisha
        : selectedInvoice.totalNetAmountPoisha;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/billing/payments/manual', {
        invoiceId: selectedInvoice.id,
        amountPoisha: payablePoisha,
        paymentMethod: payload.method,
        transactionReference: payload.bankRef,
        ...(payload.notes ? { notes: payload.notes } : {}),
      });
      setIsManualPaymentOpen(false);
      setNotification(
        bi(
          `Manual payment slip (#${payload.bankRef}) submitted for invoice ${selectedInvoice.invoiceNumber}.`,
          `ইনভয়েস ${selectedInvoice.invoiceNumber}-এর জন্য ম্যানুয়াল পেমেন্ট স্লিপ (#${payload.bankRef}) জমা দেওয়া হয়েছে।`,
        ),
      );
      await loadBillingData();
      return true;
    } catch (err) {
      setErrorMessage(
        getErrMsg(err, bi('Failed to submit payment receipt.', 'পেমেন্ট রসিদ জমা ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePlanChange = async (versionId: string, isUpgrade: boolean) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.post(
        isUpgrade ? '/api/v1/billing/upgrade' : '/api/v1/billing/downgrade',
        isUpgrade
          ? { targetPlanVersionId: versionId, immediate: true }
          : { targetPlanVersionId: versionId },
      );
      setIsPlanModalOpen(false);
      setNotification(
        isUpgrade
          ? bi('Subscription upgraded cleanly.', 'সাবস্ক্রিপশন প্ল্যান আপগ্রেড সম্পন্ন হয়েছে।')
          : bi(
              'Downgrade scheduled for end of current billing cycle.',
              'বর্তমান মেয়াদ শেষে ডাউনগ্রেড কার্যকর হবে।',
            ),
      );
      await loadBillingData();
    } catch (err) {
      setErrorMessage(getErrMsg(err, bi('Failed to update plan.', 'প্ল্যান পরিবর্তন ব্যর্থ হয়েছে।')));
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStatusBadge = () => {
    if (isSuspended) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-none text-xs font-bold bg-rose-50 text-rose-800 border border-rose-300">
          <AlertTriangleIcon className="w-3.5 h-3.5" />
          {bi('Subscription Suspended', 'সাবস্ক্রিপশন স্থগিত (Suspended)')}
        </span>
      );
    }
    if (!subscription) {
      return (
        <span className="px-3 py-1 rounded-none text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300">
          {bi('No Plan Assigned', 'প্ল্যান নির্ধারিত নেই')}
        </span>
      );
    }
    if (subscription.status === 'TRIAL') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-none text-xs font-bold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
          <CheckCircleIcon className="w-3.5 h-3.5" />
          {bi('Trial Period', 'ট্রায়াল পিরিয়ড')}
        </span>
      );
    }
    if (subscription.status === 'PAST_DUE') {
      return (
        <span className="px-3 py-1 rounded-none text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300">
          {bi('Past Due', 'মেয়াদোত্তীর্ণ বকেয়া')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-none text-xs font-bold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
        <CheckCircleIcon className="w-3.5 h-3.5" />
        {bi('Active Subscription', 'সক্রিয় সাবস্ক্রিপশন (Active)')}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="p-6 bg-white rounded-none border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bi('Subscription & Billing Management', 'সাবস্ক্রিপশন ও বিলিং ব্যবস্থাপনা')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {bi(
              "Your institution's active plan, metered student usage, invoices & billing ledger",
              'আপনার প্রতিষ্ঠানের বর্তমান প্ল্যান, রিসোর্স ব্যবহার, মাসিক ইনভয়েস ও লেজার',
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {renderStatusBadge()}
          {availablePlans.length > 0 && subscription && (
            <Can anyPermissions={['billing.pay']}>
              <Button
                type="button"
                size="sm"
                onClick={() => setIsPlanModalOpen(true)}
                className="bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none text-xs h-8 cursor-pointer"
              >
                {bi('Change Plan', 'প্ল্যান পরিবর্তন')}
              </Button>
            </Can>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadBillingData()}
            disabled={isLoading}
            className="text-xs h-8 border-slate-300 rounded-none cursor-pointer"
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 bg-rose-50 border border-rose-200 rounded-none text-rose-800 text-xs flex items-center justify-between"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 shrink-0" />
            {errorMessage}
          </span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label={bi('Dismiss error', 'ত্রুটি বার্তা বন্ধ করুন')}
            className="text-rose-600 hover:text-rose-900 ml-3 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {notification && (
        <div
          data-testid="billing-notification"
          className="p-4 bg-[#EDF7EE] border border-[#2E7D32]/30 rounded-none text-[#2E7D32] text-xs flex items-center justify-between"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircleIcon className="w-4 h-4 shrink-0" />
            {notification}
          </span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            aria-label={bi('Dismiss notification', 'বিজ্ঞপ্তি বন্ধ করুন')}
            className="text-[#2E7D32] hover:opacity-80 ml-3 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      <BillingSummaryCards
        subscription={subscription}
        wallet={wallet}
        activeStudentCount={activeStudentCount}
        locale={locale}
        dateLocale={dateLocale}
        bi={bi}
      />

      <BillingTables
        invoices={invoices}
        ledgerEntries={ledgerEntries}
        isLoading={isLoading}
        isSubmitting={isSubmitting}
        dateLocale={dateLocale}
        bi={bi}
        onViewReceipt={(inv) => {
          setSelectedInvoiceId(inv.id);
          setIsInvoiceDetailsOpen(true);
        }}
        onPayOnline={(inv) => void handleOnlinePayment(inv)}
        onOpenManualSlip={(inv) => {
          setSelectedInvoiceId(inv.id);
          setIsManualPaymentOpen(true);
        }}
      />

      <BillingModals
        selectedInvoice={selectedInvoice}
        subscription={subscription}
        availablePlans={availablePlans}
        isInvoiceDetailsOpen={isInvoiceDetailsOpen}
        isManualPaymentOpen={isManualPaymentOpen}
        isPlanModalOpen={isPlanModalOpen}
        isSubmitting={isSubmitting}
        locale={locale}
        dateLocale={dateLocale}
        bi={bi}
        onCloseInvoiceDetails={() => setIsInvoiceDetailsOpen(false)}
        onCloseManualPayment={() => setIsManualPaymentOpen(false)}
        onClosePlanModal={() => setIsPlanModalOpen(false)}
        onSubmitManualPayment={handleSubmitManualPayment}
        onSelectPlan={(versionId, isUpgrade) => void handlePlanChange(versionId, isUpgrade)}
      />
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { useAuth } from '@/lib/auth/auth-context';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface TenantInvoiceLine {
  id?: string;
  description: string;
  descriptionBn?: string | null;
  quantity: number;
  unitPricePoisha: number;
  totalAmountPoisha: number;
}

export interface TenantInvoice {
  id: string;
  invoiceNumber: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  issueDate?: string;
  dueDate: string;
  status: 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'VOID' | 'UNCOLLECTIBLE';
  currency?: string;
  totalNetAmountPoisha: number;
  paidAmountPoisha: number;
  dueAmountPoisha: number;
  lines: TenantInvoiceLine[];
}

export interface TenantSubscriptionData {
  id: string;
  status: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'SUSPENDED' | 'CANCELLED';
  billingCycle: 'MONTHLY' | 'ANNUAL';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  trialEndsAt?: string | null;
  dunningStage?: string;
  planVersion?: {
    id: string;
    version: number;
    perStudentMonthlyPoisha: number;
    minimumMonthlyFeePoisha: number;
    plan?: {
      id: string;
      tier: string;
      name: string;
      nameBn?: string | null;
    };
  };
}

interface SmsWalletData {
  walletId: string;
  balancePoisha: number;
  currency: string;
  lowBalanceThresholdPoisha: number;
}

type ManualPaymentMethod = 'MANUAL_BANK_TRANSFER' | 'MANUAL_BKASH';

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

function extractTotal(res: unknown): number | null {
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (typeof obj.total === 'number') return obj.total;
    if (obj.meta && typeof obj.meta === 'object') {
      const meta = obj.meta as Record<string, unknown>;
      if (typeof meta.total === 'number') return meta.total;
    }
    if (Array.isArray(obj.data)) return obj.data.length;
  }
  if (Array.isArray(res)) return res.length;
  return null;
}

export default function TenantBillingPage() {
  const { user } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const dateLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

  const [subscription, setSubscription] = useState<TenantSubscriptionData | null>(null);
  const [invoices, setInvoices] = useState<TenantInvoice[]>([]);
  const [wallet, setWallet] = useState<SmsWalletData | null>(null);
  const [activeStudentCount, setActiveStudentCount] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const selectedInvoice = invoices.find((inv) => inv.id === selectedInvoiceId) ?? null;
  const [isInvoiceDetailsOpen, setIsInvoiceDetailsOpen] = useState(false);
  const [isManualPaymentOpen, setIsManualPaymentOpen] = useState(false);

  const [manualPaymentMethod, setManualPaymentMethod] =
    useState<ManualPaymentMethod>('MANUAL_BANK_TRANSFER');
  const [manualBankRef, setManualBankRef] = useState('');
  const [manualNotes, setManualNotes] = useState('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const loadBillingData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [subRes, invRes, walletRes, studentsRes] = await Promise.allSettled([
        apiClient.get<TenantSubscriptionData>('/api/v1/billing/subscription'),
        apiClient.get<TenantInvoice[] | { data: TenantInvoice[] }>('/api/v1/billing/invoices'),
        apiClient.get<SmsWalletData>('/api/v1/notifications/wallet'),
        apiClient.get<unknown>('/api/v1/students?limit=1'),
      ]);

      if (subRes.status === 'fulfilled') {
        setSubscription(subRes.value);
      } else {
        setSubscription(null);
        const err = subRes.reason;
        if (!(err instanceof ApiClientError && err.status === 404)) {
          // Only show error if it is not a simple 404 (no subscription assigned yet)
          if (err instanceof ApiClientError && err.status !== 403) {
            setErrorMessage(err.message);
          }
        }
      }

      if (invRes.status === 'fulfilled') {
        setInvoices(extractList<TenantInvoice>(invRes.value));
      } else {
        setInvoices([]);
      }

      if (walletRes.status === 'fulfilled') {
        setWallet(walletRes.value);
      } else {
        setWallet(null);
      }

      if (studentsRes.status === 'fulfilled') {
        setActiveStudentCount(extractTotal(studentsRes.value));
      } else {
        setActiveStudentCount(null);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to load billing details.', 'বিলিং তথ্য লোড করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadBillingData();
  }, [loadBillingData]);

  const isSuspended =
    subscription?.status === 'SUSPENDED' ||
    user?.tenantStatus === 'SUSPENDED' ||
    user?.subscriptionStatus === 'suspended';

  const planDisplayName = subscription?.planVersion?.plan
    ? locale === 'bn' && subscription.planVersion.plan.nameBn
      ? subscription.planVersion.plan.nameBn
      : subscription.planVersion.plan.name
    : bi('No Active Plan Assigned', 'কোনো সক্রিয় প্ল্যান নির্ধারিত নেই');

  const billingCycleLabel = subscription
    ? subscription.billingCycle === 'ANNUAL'
      ? bi('Annual', 'বার্ষিক (Annual)')
      : bi('Monthly', 'মাসিক (Monthly)')
    : '—';

  const renewalDateLabel = subscription?.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd).toLocaleDateString(dateLocale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '—';

  const handleOnlinePayment = async (inv: TenantInvoice) => {
    const payablePoisha = inv.dueAmountPoisha > 0 ? inv.dueAmountPoisha : inv.totalNetAmountPoisha;
    setIsSubmittingPayment(true);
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
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Online payment failed.', 'অনলাইন পেমেন্ট ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const handleSubmitManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || manualBankRef.trim().length < 3) return;

    const payablePoisha =
      selectedInvoice.dueAmountPoisha > 0
        ? selectedInvoice.dueAmountPoisha
        : selectedInvoice.totalNetAmountPoisha;

    setIsSubmittingPayment(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/billing/payments/manual', {
        invoiceId: selectedInvoice.id,
        amountPoisha: payablePoisha,
        paymentMethod: manualPaymentMethod,
        transactionReference: manualBankRef.trim(),
        ...(manualNotes.trim() ? { notes: manualNotes.trim() } : {}),
      });
      setIsManualPaymentOpen(false);
      setManualBankRef('');
      setManualNotes('');
      setNotification(
        bi(
          `Manual payment slip (#${manualBankRef.trim()}) submitted for invoice ${selectedInvoice.invoiceNumber}. It will be marked as paid upon platform admin approval.`,
          `ইনভয়েস ${selectedInvoice.invoiceNumber}-এর জন্য ম্যানুয়াল পেমেন্ট স্লিপ (#${manualBankRef.trim()}) জমা দেওয়া হয়েছে। প্ল্যাটফর্ম অ্যাডমিন অনুমোদনের পর তা পরিশোধিত হবে।`,
        ),
      );
      await loadBillingData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to submit payment receipt.', 'পেমেন্ট রসিদ জমা দিতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const renderStatusBadge = () => {
    if (isSuspended) {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
          {bi('⚠️ Subscription Suspended', '⚠️ সাবস্ক্রিপশন স্থগিত (Suspended)')}
        </span>
      );
    }
    if (!subscription) {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300">
          {bi('No Plan Assigned', 'প্ল্যান নির্ধারিত নেই')}
        </span>
      );
    }
    if (subscription.status === 'TRIAL') {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-300">
          {bi('Trial Period', 'ট্রায়াল পিরিয়ড (Trial)')}
        </span>
      );
    }
    if (subscription.status === 'PAST_DUE') {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
          {bi('Past Due', 'মেয়াদোত্তীর্ণ বকেয়া (Past Due)')}
        </span>
      );
    }
    return (
      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
        {bi('✓ Active Subscription', '✓ সক্রিয় সাবস্ক্রিপশন (Active)')}
      </span>
    );
  };

  const renderInvoiceStatus = (status: TenantInvoice['status']) => {
    if (status === 'PAID') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          {bi('Paid', 'পরিশোধিত')}
        </span>
      );
    }
    if (status === 'PARTIALLY_PAID') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
          {bi('Partially Paid', 'আংশিক পরিশোধিত')}
        </span>
      );
    }
    if (status === 'OVERDUE') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          {bi('Overdue', 'মেয়াদোত্তীর্ণ')}
        </span>
      );
    }
    if (status === 'VOID' || status === 'UNCOLLECTIBLE') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
          {status}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
        {bi('Due', 'বকেয়া')}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint="/api/v1/billing/invoices"
        label="Subscription Billing & Invoices API"
      />

      {/* Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bi('Subscription & Billing Management', 'সাবস্ক্রিপশন ও বিলিং ব্যবস্থাপনা')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {bi(
              "Your institution's current plan, resource usage, monthly invoices & receipts",
              'আপনার প্রতিষ্ঠানের বর্তমান প্ল্যান, রিসোর্স ব্যবহার, মাসিক ইনভয়েস ও রসিদ',
            )}
          </p>
        </div>
        <div className="flex items-center space-x-2">
          {renderStatusBadge()}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadBillingData()}
            disabled={isLoading}
            className="text-xs h-8 border-slate-300"
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label={bi('Dismiss error', 'ত্রুটি বার্তা বন্ধ করুন')}
            className="text-rose-600 hover:text-rose-900 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {notification && (
        <div
          data-testid="billing-notification"
          className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center justify-between"
        >
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            aria-label={bi('Dismiss notification', 'বিজ্ঞপ্তি বন্ধ করুন')}
            className="text-emerald-600 hover:text-emerald-900 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Plan & Usage Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Current Plan */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">
              {bi('Current Subscription', 'বর্তমান সাবস্ক্রিপশন')}
            </span>
            <span className="text-base">👑</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900">
            {planDisplayName}{' '}
            {subscription?.planVersion?.version != null && (
              <span className="text-xs font-normal text-slate-500 font-mono">
                v{subscription.planVersion.version}
              </span>
            )}
          </h3>
          <div className="text-xs text-slate-600 space-y-1 pt-1 border-t border-slate-100">
            <div className="flex justify-between">
              <span className="text-slate-400">{bi('Billing Cycle:', 'বিলিং চক্র:')}</span>
              <span className="font-semibold text-slate-800">{billingCycleLabel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{bi('Next Renewal:', 'পরবর্তী নবায়ন:')}</span>
              <span className="font-semibold text-slate-800 font-mono">{renewalDateLabel}</span>
            </div>
            {subscription?.planVersion && (
              <div className="flex justify-between">
                <span className="text-slate-400">{bi('Minimum Monthly:', 'সর্বনিম্ন মাসিক:')}</span>
                <span className="font-semibold text-slate-800 font-mono">
                  ৳{' '}
                  {(subscription.planVersion.minimumMonthlyFeePoisha / 100).toLocaleString(
                    dateLocale,
                    { minimumFractionDigits: 2 },
                  )}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Student Metering Snapshot */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">
              {bi('Active Metered Students', 'সক্রিয় মিটারড শিক্ষার্থী')}
            </span>
            <span className="text-base">🎓</span>
          </div>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-2xl font-bold text-brand-primary font-mono">
              {activeStudentCount !== null ? activeStudentCount.toLocaleString(dateLocale) : '—'}
            </span>
            <span className="text-xs text-slate-400">
              {bi('enrolled students', 'নিবন্ধিত শিক্ষার্থী')}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
            {subscription?.planVersion ? (
              <span>
                {bi('Rate:', 'হার:')}{' '}
                <strong className="font-mono text-slate-700">
                  ৳{' '}
                  {(subscription.planVersion.perStudentMonthlyPoisha / 100).toLocaleString(
                    dateLocale,
                    { minimumFractionDigits: 2 },
                  )}
                </strong>{' '}
                {bi('/ student / month', '/ শিক্ষার্থী / মাস')}
              </span>
            ) : (
              bi(
                'Student count fetched live from institution directory',
                'প্রতিষ্ঠানের তালিকা থেকে সরাসরি শিক্ষার্থী সংখ্যা গণনা করা হয়েছে',
              )
            )}
          </div>
        </div>

        {/* Card 3: SMS Wallet Balance */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">
              {bi('SMS Wallet Balance', 'এসএমএস ওয়ালেট ব্যালেন্স')}
            </span>
            <span className="text-base">📱</span>
          </div>
          <p className="text-2xl font-bold text-emerald-600 font-mono">
            {wallet
              ? `৳ ${(wallet.balancePoisha / 100).toLocaleString(dateLocale, {
                  minimumFractionDigits: 2,
                })}`
              : '—'}
          </p>
          <div className="pt-1">
            <Can anyPermissions={['billing.pay', 'invoice.read']}>
              <Link
                href="/dashboard/notifications"
                className="inline-flex items-center justify-center w-full text-xs h-8 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium"
              >
                {bi('Manage SMS Wallet & Top-up →', 'এসএমএস ওয়ালেট ও রিচার্জ পরিচালনা →')}
              </Link>
            </Can>
          </div>
        </div>
      </div>

      {/* Invoices List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {bi('Invoices & Payment History', 'ইনভয়েস ও পেমেন্ট হিস্ট্রি')}
          </h3>
          <span className="text-xs text-slate-500 font-mono">
            {bi(`Total Invoices: ${invoices.length}`, `মোট ইনভয়েস: ${invoices.length}টি`)}
          </span>
        </div>

        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi('Loading invoices...', 'ইনভয়েস লোড হচ্ছে...')}
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi(
                'No platform invoices have been issued for this institution yet.',
                'এই প্রতিষ্ঠানের জন্য এখনো কোনো প্ল্যাটফর্ম ইনভয়েস ইস্যু করা হয়নি।',
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">{bi('Invoice Number', 'ইনভয়েস নম্বর')}</th>
                  <th className="px-4 py-3">{bi('Billing Period', 'বিলিং মেয়াদ')}</th>
                  <th className="px-4 py-3">{bi('Amount (BDT)', 'পরিমাণ (BDT)')}</th>
                  <th className="px-4 py-3">{bi('Due Date', 'পরিশোধের শেষ তারিখ')}</th>
                  <th className="px-4 py-3">{bi('Status', 'অবস্থা')}</th>
                  <th className="px-4 py-3 text-right">
                    {bi('Receipt / Payment', 'রসিদ / পেমেন্ট')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-bold text-brand-primary">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {new Date(inv.billingPeriodStart).toLocaleDateString(dateLocale)} -{' '}
                      {new Date(inv.billingPeriodEnd).toLocaleDateString(dateLocale)}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      ৳{' '}
                      {(inv.totalNetAmountPoisha / 100).toLocaleString(dateLocale, {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {new Date(inv.dueDate).toLocaleDateString(dateLocale)}
                    </td>
                    <td className="px-4 py-3">{renderInvoiceStatus(inv.status)}</td>
                    <td className="px-4 py-3 text-right space-x-1.5 rtl:space-x-reverse">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedInvoiceId(inv.id);
                          setIsInvoiceDetailsOpen(true);
                        }}
                        className="text-[11px] h-7 border-slate-300"
                      >
                        {bi('View Receipt', 'রসিদ দেখুন')}
                      </Button>

                      {inv.status !== 'PAID' &&
                        inv.status !== 'VOID' &&
                        inv.status !== 'UNCOLLECTIBLE' && (
                          <Can anyPermissions={['billing.pay']}>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isSubmittingPayment}
                              onClick={() => void handleOnlinePayment(inv)}
                              className="bg-brand-primary text-white text-[11px] h-7 hover:bg-brand-primary/90"
                            >
                              {bi('Pay Online', 'অনলাইনে পরিশোধ')}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isSubmittingPayment}
                              onClick={() => {
                                setSelectedInvoiceId(inv.id);
                                setIsManualPaymentOpen(true);
                              }}
                              className="text-[11px] h-7 border-slate-300"
                            >
                              {bi('Submit Bank Slip', 'ব্যাংক স্লিপ জমা')}
                            </Button>
                          </Can>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal: View Receipt / Invoice Details */}
      {selectedInvoice && (
        <Modal
          isOpen={isInvoiceDetailsOpen}
          onClose={() => setIsInvoiceDetailsOpen(false)}
          title={bi(
            `Official Invoice & Receipt - ${selectedInvoice.invoiceNumber}`,
            `অফিসিয়াল ইনভয়েস ও রসিদ - ${selectedInvoice.invoiceNumber}`,
          )}
          size="md"
        >
          <div className="space-y-4 text-xs" data-testid="invoice-receipt-modal">
            <div className="p-4 bg-slate-50 rounded-xl space-y-2 border border-slate-200">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                <span className="font-bold text-slate-800">
                  {bi('Smart Campus Platform Invoice', 'স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম ইনভয়েস')}
                </span>
                <span className="font-mono text-brand-primary font-bold">
                  {selectedInvoice.invoiceNumber}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{bi('Billing Period:', 'বিলিং পিরিয়ড:')}</span>
                <span className="font-mono">
                  {new Date(selectedInvoice.billingPeriodStart).toLocaleDateString(dateLocale)} -{' '}
                  {new Date(selectedInvoice.billingPeriodEnd).toLocaleDateString(dateLocale)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{bi('Payment Status:', 'পরিশোধের স্থিতি:')}</span>
                <span className="font-bold text-emerald-700">{selectedInvoice.status}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{bi('Paid / Due:', 'পরিশোধিত / বকেয়া:')}</span>
                <span className="font-mono">
                  ৳ {(selectedInvoice.paidAmountPoisha / 100).toLocaleString(dateLocale)} / ৳{' '}
                  {(selectedInvoice.dueAmountPoisha / 100).toLocaleString(dateLocale)}
                </span>
              </div>
            </div>

            {/* Line items table */}
            <table className="w-full text-left border-collapse border border-slate-200 text-xs">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="p-2 border border-slate-200">{bi('Description', 'বিবরণ')}</th>
                  <th className="p-2 border border-slate-200 text-right">
                    {bi('Quantity', 'পরিমাণ')}
                  </th>
                  <th className="p-2 border border-slate-200 text-right">
                    {bi('Total (BDT)', 'মোট (BDT)')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {(selectedInvoice.lines ?? []).map((item, idx) => (
                  <tr key={item.id ?? idx}>
                    <td className="p-2 border border-slate-200">
                      {locale === 'bn' && item.descriptionBn
                        ? item.descriptionBn
                        : item.description}
                    </td>
                    <td className="p-2 border border-slate-200 text-right font-mono">
                      {item.quantity}
                    </td>
                    <td className="p-2 border border-slate-200 text-right font-mono font-bold">
                      ৳ {(item.totalAmountPoisha / 100).toLocaleString(dateLocale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <div className="text-[11px] text-slate-400">
                {bi(
                  'Watermark: Computer-generated receipt, no seal or signature required.',
                  'ওয়াটারমার্ক: কম্পিউটার জেনারেটেড রসিদ, সিল বা স্বাক্ষরের প্রয়োজন নেই।',
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsInvoiceDetailsOpen(false)}
                className="text-xs"
              >
                {bi('Close', 'বন্ধ করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Submit Manual Bank Payment Slip */}
      {selectedInvoice && (
        <Modal
          isOpen={isManualPaymentOpen}
          onClose={() => setIsManualPaymentOpen(false)}
          title={bi(
            `Submit Bank Deposit or Offline Slip - ${selectedInvoice.invoiceNumber}`,
            `ব্যাংক ডিপোজিট বা অফলাইন স্লিপ জমা - ${selectedInvoice.invoiceNumber}`,
          )}
        >
          <form onSubmit={(e) => void handleSubmitManualPayment(e)} className="space-y-4 text-xs">
            <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-900 text-[11px] leading-relaxed">
              {bi(
                'ℹ️ Enter your bank deposit slip number or manual bKash transaction reference below. Your payment will be verified by platform billing administration.',
                'ℹ️ নিচে আপনার ব্যাংক ডিপোজিট স্লিপ নম্বর বা ম্যানুয়াল বিকাশ ট্রানজেকশন রেফারেন্স উল্লেখ করুন। প্ল্যাটফর্ম বিলিং অ্যাডমিন যাচাইয়ের পর পেমেন্ট অনুমোদিত হবে।',
              )}
            </div>

            <div>
              <label
                htmlFor="manualPaymentMethod"
                className="block text-slate-700 mb-1 font-medium"
              >
                {bi('Payment Method', 'পেমেন্টের মাধ্যম')}
              </label>
              <select
                id="manualPaymentMethod"
                value={manualPaymentMethod}
                onChange={(e) => setManualPaymentMethod(e.target.value as ManualPaymentMethod)}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
              >
                <option value="MANUAL_BANK_TRANSFER">
                  {bi('Bank Deposit / Wire Transfer', 'ব্যাংক ডিপোজিট / ট্রান্সফার')}
                </option>
                <option value="MANUAL_BKASH">
                  {bi('Manual bKash Transfer', 'ম্যানুয়াল বিকাশ ট্রান্সফার')}
                </option>
              </select>
            </div>

            <Input
              id="bankRef"
              label={bi(
                'Bank Transaction ID / Check No. / Slip Reference',
                'ব্যাংক ট্রানজেকশন আইডি / চেক নম্বর / স্লিপ রেফারেন্স',
              )}
              required
              minLength={3}
              maxLength={100}
              value={manualBankRef}
              onChange={(e) => setManualBankRef(e.target.value)}
              placeholder="e.g. IBBL-DEP-459201"
              className="text-xs font-mono"
            />

            <div>
              <label htmlFor="manualPaymentNotes" className="block text-slate-700 mb-1 font-medium">
                {bi('Additional Notes (Optional)', 'অতিরিক্ত নোট (ঐচ্ছিক)')}
              </label>
              <textarea
                id="manualPaymentNotes"
                rows={2}
                maxLength={500}
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder={bi(
                  'Branch name, depositor name, etc.',
                  'শাখার নাম, জমাদানকারীর নাম ইত্যাদি',
                )}
                className="w-full p-2.5 rounded-lg border border-slate-300 text-xs text-slate-800"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsManualPaymentOpen(false)}
                className="text-slate-600 border-slate-300 text-xs"
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingPayment}
                className="bg-brand-primary text-white font-semibold text-xs"
              >
                {isSubmittingPayment
                  ? bi('Submitting...', 'জমা হচ্ছে...')
                  : bi('Submit Payment Receipt', 'পেমেন্ট রসিদ জমা দিন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

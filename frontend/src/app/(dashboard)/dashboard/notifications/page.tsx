'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  LockIcon,
  PhoneIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { CreateTemplateModal, type CreateTemplatePayload } from './_components/CreateTemplateModal';
import { DeliveryLogsTab } from './_components/DeliveryLogsTab';
import { TemplatesTab } from './_components/TemplatesTab';
import { WalletTab, type TopupPayload } from './_components/WalletTab';
import {
  CARD_CLASS,
  LEDGER_ENDPOINT,
  LOGS_ENDPOINT,
  NOTIFICATIONS_BASE,
  OUTLINE_BTN_CLASS,
  TEMPLATES_ENDPOINT,
  WALLET_ENDPOINT,
  extractErrorMessage,
  extractList,
  type NotificationLogItem,
  type NotificationTab,
  type SmsTemplateItem,
  type WalletLedgerEntry,
  type WalletSummary,
} from './_components/types';

export default function NotificationsPage() {
  const { hasPermission } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const biRef = useRef(bi);
  biRef.current = bi;

  const numberLocale = locale === 'bn' ? 'bn-BD' : 'en-US';
  const canRead = hasPermission('notification.read');
  const canManageWallet = hasPermission('wallet.manage');

  const [activeTab, setActiveTab] = useState<NotificationTab>('wallet');
  const [isLoading, setIsLoading] = useState(canRead);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [walletBalancePoisha, setWalletBalancePoisha] = useState<number>(0);
  const [isTopupLoading, setIsTopupLoading] = useState(false);
  const [ledgerHistory, setLedgerHistory] = useState<WalletLedgerEntry[]>([]);
  const [templates, setTemplates] = useState<SmsTemplateItem[]>([]);
  const [sendLogs, setSendLogs] = useState<NotificationLogItem[]>([]);
  const [isCreateTemplateOpen, setIsCreateTemplateOpen] = useState(false);
  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);

  const loadNotificationData = useCallback(async () => {
    if (!canRead) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      const [walletRes, ledgerRes, templatesRes, logsRes] = await Promise.allSettled([
        canManageWallet
          ? apiClient.get<WalletSummary>(WALLET_ENDPOINT)
          : Promise.resolve<WalletSummary | null>(null),
        canManageWallet
          ? apiClient.get<WalletLedgerEntry[] | { items: WalletLedgerEntry[] }>(LEDGER_ENDPOINT)
          : Promise.resolve<WalletLedgerEntry[]>([]),
        apiClient.get<SmsTemplateItem[]>(TEMPLATES_ENDPOINT),
        apiClient.get<NotificationLogItem[]>(LOGS_ENDPOINT),
      ]);

      if (walletRes.status === 'fulfilled' && walletRes.value) {
        setWalletBalancePoisha(walletRes.value.balancePoisha ?? 0);
      }
      if (ledgerRes.status === 'fulfilled') {
        setLedgerHistory(extractList<WalletLedgerEntry>(ledgerRes.value));
      } else {
        setLedgerHistory([]);
      }
      if (templatesRes.status === 'fulfilled') {
        setTemplates(extractList<SmsTemplateItem>(templatesRes.value));
      } else {
        setTemplates([]);
      }
      if (logsRes.status === 'fulfilled') {
        setSendLogs(extractList<NotificationLogItem>(logsRes.value));
      } else {
        setSendLogs([]);
      }
    } catch (err) {
      const parsed = extractErrorMessage(
        err,
        biRef.current('Failed to load notifications data.', 'নোটিফিকেশন ডাটা লোড করতে ব্যর্থ হয়েছে।'),
      );
      setErrorMessage(parsed.message);
      setErrorRequestId(parsed.requestId);
    } finally {
      setIsLoading(false);
    }
  }, [canManageWallet, canRead]);

  useEffect(() => {
    void loadNotificationData();
  }, [loadNotificationData]);

  const reloadFresh = async () => {
    clearApiCache(NOTIFICATIONS_BASE);
    await loadNotificationData();
  };

  const handleTopup = async (payload: TopupPayload): Promise<boolean> => {
    if (!Number.isFinite(payload.amountBDT) || payload.amountBDT <= 0) {
      setErrorMessage(
        bi('Please enter a valid positive BDT amount.', 'সঠিক ধনাত্মক টাকার পরিমাণ লিখুন।'),
      );
      return false;
    }

    const addedPoisha = Math.round(payload.amountBDT * 100);
    setIsTopupLoading(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    setSuccessMessage(null);
    try {
      const idempotencyKey = `topup-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      await apiClient.post('/api/v1/notifications/wallet/topup', {
        amountPoisha: addedPoisha,
        idempotencyKey,
        description: `SMS Wallet Top-up via ${payload.method}`,
        ...(payload.referenceId ? { referenceId: payload.referenceId } : {}),
      });
      await reloadFresh();
      setSuccessMessage(
        bi(
          `SMS wallet top-up of ৳ ${payload.amountBDT.toLocaleString(numberLocale)} recorded successfully.`,
          `৳ ${payload.amountBDT.toLocaleString(numberLocale)} এসএমএস ওয়ালেট রিচার্জ সফল হয়েছে।`,
        ),
      );
      return true;
    } catch (err) {
      const parsed = extractErrorMessage(
        err,
        bi('Wallet top-up failed.', 'ওয়ালেট রিচার্জ ব্যর্থ হয়েছে।'),
      );
      setErrorMessage(parsed.message);
      setErrorRequestId(parsed.requestId);
      return false;
    } finally {
      setIsTopupLoading(false);
    }
  };

  const handleCreateTemplate = async (payload: CreateTemplatePayload): Promise<boolean> => {
    setIsCreatingTemplate(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      await apiClient.post(TEMPLATES_ENDPOINT, payload);
      setIsCreateTemplateOpen(false);
      setSuccessMessage(
        bi('Notification template created successfully.', 'নোটিফিকেশন টেমপ্লেট সফলভাবে তৈরি হয়েছে।'),
      );
      await reloadFresh();
      return true;
    } catch (err) {
      const parsed = extractErrorMessage(
        err,
        bi('Failed to create notification template.', 'টেমপ্লেট তৈরি করতে ব্যর্থ হয়েছে।'),
      );
      setErrorMessage(parsed.message);
      setErrorRequestId(parsed.requestId);
      return false;
    } finally {
      setIsCreatingTemplate(false);
    }
  };

  return (
    <Can
      permission="notification.read"
      fallback={
        <div className={`${CARD_CLASS} p-8 text-center space-y-2`}>
          <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
            <LockIcon className="w-5 h-5 text-slate-600" />
          </div>
          <h1 className="text-base font-bold text-slate-900">
            {bi('Access Restricted', 'প্রবেশাধিকার সংরক্ষিত')}
          </h1>
          <p className="text-slate-500 text-xs">
            {bi(
              'You do not have permission to view SMS and notifications.',
              'এসএমএস ও নোটিফিকেশন দেখার অনুমতি নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-5">
        <div
          className={`${CARD_CLASS} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center shrink-0">
              <PhoneIcon className="w-5 h-5 text-[#2E7D32]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi('Notifications & SMS Gateway', 'নোটিফিকেশন ও এসএমএস গেটওয়ে')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Prepaid SMS wallet, Unicode segment calculator, templates, and delivery logs',
                  'প্রিপেইড এসএমএস ওয়ালেট, ইউনিকোড সেগমেন্ট হিসাবক, টেমপ্লেট ও ডেলিভারি লগ',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void reloadFresh()}
            disabled={isLoading}
            className={OUTLINE_BTN_CLASS}
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between"
          >
            <div className="flex items-start gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold">{errorMessage}</p>
                {errorRequestId ? (
                  <p className="text-[11px] font-mono text-red-600">
                    {bi('Request ID:', 'অনুরোধ আইডি:')} {errorRequestId}
                  </p>
                ) : null}
              </div>
            </div>
            <button type="button" onClick={() => setErrorMessage(null)} aria-label="Dismiss">
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        {successMessage ? (
          <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs font-medium flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button type="button" onClick={() => setSuccessMessage(null)} aria-label="Dismiss">
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        {/* Tabs */}
        <div className="flex border-b border-slate-200 overflow-x-auto gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-none transition-colors whitespace-nowrap ${
              activeTab === 'wallet'
                ? 'bg-[#EDF7EE] text-[#2E7D32] border-b-2 border-[#2E7D32]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('SMS Wallet', 'এসএমএস ওয়ালেট (SMS Wallet)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-none transition-colors whitespace-nowrap ${
              activeTab === 'templates'
                ? 'bg-[#EDF7EE] text-[#2E7D32] border-b-2 border-[#2E7D32]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('Templates & Segment Calculator', 'টেমপ্লেট ও সেগমেন্ট হিসাবক (Templates)')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-none transition-colors whitespace-nowrap ${
              activeTab === 'logs'
                ? 'bg-[#EDF7EE] text-[#2E7D32] border-b-2 border-[#2E7D32]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi('SMS Delivery Logs', 'এসএমএস ডেলিভারি লগ (Send Logs)')}
          </button>
        </div>

        {activeTab === 'wallet' ? (
          <WalletTab
            walletBalancePoisha={walletBalancePoisha}
            ledgerHistory={ledgerHistory}
            isTopupLoading={isTopupLoading}
            numberLocale={numberLocale}
            bi={bi}
            onTopup={handleTopup}
          />
        ) : null}

        {activeTab === 'templates' ? (
          <TemplatesTab
            templates={templates}
            bi={bi}
            onOpenCreate={() => setIsCreateTemplateOpen(true)}
          />
        ) : null}

        {activeTab === 'logs' ? (
          <DeliveryLogsTab sendLogs={sendLogs} numberLocale={numberLocale} bi={bi} />
        ) : null}

        <CreateTemplateModal
          isOpen={isCreateTemplateOpen}
          isSubmitting={isCreatingTemplate}
          bi={bi}
          onClose={() => setIsCreateTemplateOpen(false)}
          onSubmit={handleCreateTemplate}
        />
      </div>
    </Can>
  );
}

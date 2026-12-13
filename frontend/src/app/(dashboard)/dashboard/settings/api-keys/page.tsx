'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  LockIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import {
  ConfirmKeyActionModal,
  CreateKeyModal,
  ShowOnceModal,
  type CreateKeyPayload,
} from './_components/ApiKeyModals';
import { ApiKeysTable } from './_components/ApiKeysTable';
import {
  API_KEYS_ENDPOINT,
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  REQUIRED_PERMISSION,
  extractErrorMessage,
  extractList,
  type ApiKeyCreatedResponse,
  type ApiKeyItem,
  type ApiKeyRotatedResponse,
} from './_components/types';

export default function ApiKeysSettingsPage() {
  const { hasPermission } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const canManage = hasPermission(REQUIRED_PERMISSION);

  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [isLoading, setIsLoading] = useState(canManage);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [secret, setSecret] = useState<{ value: string; title: string } | null>(null);
  const [pending, setPending] = useState<{ action: 'revoke' | 'rotate'; key: ApiKeyItem } | null>(
    null,
  );

  const loadApiKeys = useCallback(async () => {
    if (!canManage) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get<ApiKeyItem[] | { items: ApiKeyItem[] }>(API_KEYS_ENDPOINT);
      setApiKeys(extractList<ApiKeyItem>(res).filter((k) => !k.revokedAt));
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to load API keys.', 'এপিআই কি তালিকা লোড করতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, [bi, canManage]);

  useEffect(() => {
    void loadApiKeys();
  }, [loadApiKeys]);

  const reloadFresh = async () => {
    clearApiCache(API_KEYS_ENDPOINT);
    await loadApiKeys();
  };

  const handleCreate = async (payload: CreateKeyPayload) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const created = await apiClient.post<ApiKeyCreatedResponse>(API_KEYS_ENDPOINT, payload);
      setIsCreateOpen(false);
      // Plaintext lives only in React state for the show-once dialog.
      setSecret({
        value: created.apiKey,
        title: bi('Your Secret API Key', 'আপনার সিক্রেট এপিআই কি (Secret API Key)'),
      });
      await reloadFresh();
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(err, bi('Failed to create API key.', 'এপিআই কি তৈরি করতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmPending = async () => {
    if (!pending) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    const { action, key } = pending;
    try {
      if (action === 'revoke') {
        await apiClient.delete(`${API_KEYS_ENDPOINT}/${key.id}`);
        setNotification(
          bi(
            `${key.name} API key has been immediately revoked.`,
            `${key.name} এপিআই কি তাৎক্ষণিকভাবে বাতিল (Revoked) করা হয়েছে।`,
          ),
        );
      } else {
        const rotated = await apiClient.post<ApiKeyRotatedResponse>(
          `${API_KEYS_ENDPOINT}/${key.id}/rotate`,
          {},
        );
        setSecret({
          value: rotated.newApiKey,
          title: bi(`New Secret - ${key.name}`, `নতুন সিক্রেট - ${key.name}`),
        });
      }
      setPending(null);
      await reloadFresh();
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(err, bi('API key action failed.', 'এপিআই কি অ্যাকশন ব্যর্থ হয়েছে।')),
      );
      setPending(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseSecret = () => {
    // Explicitly wipe the plaintext secret from component state.
    setSecret(null);
    setNotification(
      bi(
        'API key secret shown once and cleared from memory.',
        'এপিআই কি সিক্রেট একবার দেখানো হয়েছে এবং মেমরি থেকে মুছে ফেলা হয়েছে।',
      ),
    );
  };

  return (
    <Can
      permission={REQUIRED_PERMISSION}
      fallback={
        <div className={`${CARD_CLASS} p-8 text-center space-y-2`}>
          <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
            <LockIcon className="w-5 h-5 text-slate-600" />
          </div>
          <h1 className="text-base font-bold text-slate-900">
            {bi('Access Denied — API Keys', 'প্রবেশাধিকার নেই — এপিআই কি')}
          </h1>
          <p className="text-xs text-slate-500">
            {bi(
              'You need the apikey.manage permission to manage integration API keys.',
              'এপিআই কি ব্যবস্থাপনার জন্য apikey.manage অনুমতি প্রয়োজন।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-5">
        <div
          className={`${CARD_CLASS} p-5 flex flex-col md:flex-row md:items-center justify-between gap-4`}
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi('Integration API Keys', 'ইন্টিগ্রেশন এপিআই কি (API Keys)')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Secure programmatic access for biometric devices, RFID gates, and external systems',
                  'বায়োমেট্রিক ডিভাইস, আরএফআইডি গেট ও বহিঃস্থ সিস্টেমের জন্য নিরাপদ প্রোগ্রামাটিক এক্সেস',
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void reloadFresh()}
              disabled={isLoading}
              className={OUTLINE_BTN_CLASS}
            >
              {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
            </button>
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className={PRIMARY_BTN_CLASS}
              data-testid="create-api-key-btn"
            >
              {bi('+ Create New API Key', '+ নতুন API Key তৈরি করুন')}
            </button>
          </div>
        </div>

        {errorMessage ? (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
            <button type="button" onClick={() => setErrorMessage(null)} aria-label="Dismiss">
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        {notification ? (
          <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs font-medium flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{notification}</span>
            </div>
            <button type="button" onClick={() => setNotification(null)} aria-label="Dismiss">
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        <div className="p-4 bg-[#EDF7EE] border border-[#2E7D32]/20 text-slate-800 text-xs leading-relaxed space-y-1">
          <span className="font-bold block text-[#2E7D32]">
            {bi('API Security Policy:', 'এপিআই নিরাপত্তা নীতিমালা:')}
          </span>
          <p>
            {bi(
              '• Keys are stored only as one-way HMAC-SHA256 hashes and displayed once at creation.',
              '• কি-সমূহ কেবল একমুখী HMAC-SHA256 হ্যাশ হিসেবে সংরক্ষিত থাকে এবং তৈরির সময় একবারই দেখানো হয়।',
            )}
          </p>
          <p>
            {bi(
              '• API keys can never reach the Super Admin console; sensitive data (NID, health) is always filtered out.',
              '• এপিআই কি কখনো সুপার অ্যাডমিন কনসোলে প্রবেশ করতে পারে না; সংবেদনশীল তথ্য (NID, স্বাস্থ্য) সর্বদা ফিল্টার করা হয়।',
            )}
          </p>
        </div>

        <ApiKeysTable
          apiKeys={apiKeys}
          isLoading={isLoading}
          locale={locale}
          bi={bi}
          onRotate={(key) => setPending({ action: 'rotate', key })}
          onRevoke={(key) => setPending({ action: 'revoke', key })}
        />

        <CreateKeyModal
          isOpen={isCreateOpen}
          isSubmitting={isSubmitting}
          locale={locale}
          bi={bi}
          onClose={() => setIsCreateOpen(false)}
          onSubmit={handleCreate}
        />

        {secret ? (
          <ShowOnceModal
            secret={secret.value}
            title={secret.title}
            bi={bi}
            locale={locale}
            onClose={handleCloseSecret}
          />
        ) : null}

        {pending ? (
          <ConfirmKeyActionModal
            action={pending.action}
            target={pending.key}
            isSubmitting={isSubmitting}
            bi={bi}
            onClose={() => setPending(null)}
            onConfirm={handleConfirmPending}
          />
        ) : null}
      </div>
    </Can>
  );
}

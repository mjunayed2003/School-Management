'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { WebhookDeliveriesTable } from './_components/WebhookDeliveriesTable';
import { WebhookEndpointsList } from './_components/WebhookEndpointsList';
import {
  ConfirmRotateSecretModal,
  CreateWebhookModal,
  ShowOnceSecretModal,
  type CreateWebhookPayload,
} from './_components/WebhookModals';
import {
  CARD_CLASS,
  DELIVERIES_ENDPOINT,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  REQUIRED_PERMISSION,
  WEBHOOKS_ENDPOINT,
  extractErrorMessage,
  extractList,
  type WebhookDeliveryItem,
  type WebhookEndpointItem,
} from './_components/types';

export default function WebhooksSettingsPage() {
  const { hasPermission } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const biRef = useRef(bi);
  biRef.current = bi;
  const canManage = hasPermission(REQUIRED_PERMISSION);

  const [endpoints, setEndpoints] = useState<WebhookEndpointItem[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryItem[]>([]);
  const [activeTab, setActiveTab] = useState<'endpoints' | 'logs'>('endpoints');
  const [isLoading, setIsLoading] = useState(canManage);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [testingEndpointId, setTestingEndpointId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [rotateTarget, setRotateTarget] = useState<WebhookEndpointItem | null>(null);

  const loadWebhooks = useCallback(async () => {
    if (!canManage) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [epRes, delRes] = await Promise.allSettled([
        apiClient.get<WebhookEndpointItem[]>(WEBHOOKS_ENDPOINT),
        apiClient.get<WebhookDeliveryItem[]>(DELIVERIES_ENDPOINT),
      ]);

      if (epRes.status === 'fulfilled') {
        setEndpoints(extractList<WebhookEndpointItem>(epRes.value));
      } else {
        setErrorMessage(
          extractErrorMessage(
            epRes.reason,
            biRef.current(
              'Failed to load webhook endpoints.',
              'ওয়েবহুক এন্ডপয়েন্ট লোড করতে ব্যর্থ হয়েছে।',
            ),
          ),
        );
      }

      if (delRes.status === 'fulfilled') {
        setDeliveries(extractList<WebhookDeliveryItem>(delRes.value));
      } else {
        setDeliveries([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void loadWebhooks();
  }, [loadWebhooks]);

  const reloadFresh = async () => {
    clearApiCache(WEBHOOKS_ENDPOINT);
    await loadWebhooks();
  };

  const handleCreateEndpoint = async (payload: CreateWebhookPayload): Promise<string | null> => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const created = await apiClient.post<{ id: string; url: string; secret?: string }>(
        WEBHOOKS_ENDPOINT,
        payload,
      );
      setIsCreateOpen(false);
      if (created.secret) {
        setRevealedSecret(created.secret);
      }
      setNotification(
        bi(
          `Webhook endpoint (${created.url}) registered successfully.`,
          `ওয়েবহুক এন্ডপয়েন্ট (${created.url}) সফলভাবে নিবন্ধিত হয়েছে।`,
        ),
      );
      await reloadFresh();
      return null;
    } catch (err) {
      return extractErrorMessage(
        err,
        bi('Failed to register webhook endpoint.', 'ওয়েবহুক এন্ডপয়েন্ট নিবন্ধন ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTriggerTestEvent = async (ep: WebhookEndpointItem) => {
    setTestingEndpointId(ep.id);
    setErrorMessage(null);
    try {
      const eventType = ep.events?.[0] ?? 'student.created';
      await apiClient.post(`${WEBHOOKS_ENDPOINT}/${ep.id}/test`, { eventType });
      setNotification(
        bi(
          `Test event (${eventType}) dispatched to ${ep.url}. Check Delivery History Logs for result.`,
          `টেস্ট ইভেন্ট (${eventType}) ${ep.url}-এ প্রেরণ করা হয়েছে। ফলাফলের জন্য ডেলিভারি লগ দেখুন।`,
        ),
      );
      await reloadFresh();
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to dispatch test webhook.', 'টেস্ট ওয়েবহুক পাঠাতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setTestingEndpointId(null);
    }
  };

  const handleConfirmRotateSecret = async () => {
    if (!rotateTarget) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.post<{ newSecret?: string }>(
        `${WEBHOOKS_ENDPOINT}/${rotateTarget.id}/rotate-secret`,
        {},
      );
      const targetUrl = rotateTarget.url;
      setRotateTarget(null);
      if (res.newSecret) {
        setRevealedSecret(res.newSecret);
      }
      setNotification(
        bi(
          `HMAC-SHA256 secret rotated for ${targetUrl}.`,
          `${targetUrl}-এর HMAC-SHA256 সিক্রেট রোটেট করা হয়েছে।`,
        ),
      );
      clearApiCache(WEBHOOKS_ENDPOINT);
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to rotate webhook secret.', 'ওয়েবহুক সিক্রেট রোটেট করতে ব্যর্থ হয়েছে।'),
        ),
      );
      setRotateTarget(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (ep: WebhookEndpointItem) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.put(`${WEBHOOKS_ENDPOINT}/${ep.id}`, {
        isActive: !ep.isActive,
      });
      await reloadFresh();
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to update endpoint status.', 'এন্ডপয়েন্ট স্ট্যাটাস আপডেট করতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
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
            {bi('Access Denied — Webhooks', 'প্রবেশাধিকার নেই — ওয়েবহুক ইন্টিগ্রেশন')}
          </h1>
          <p className="text-xs text-slate-500">
            {bi(
              'You need the webhook.manage permission to manage webhook endpoints and delivery logs.',
              'ওয়েবহুক এন্ডপয়েন্ট ও ডেলিভারি লগ ব্যবস্থাপনার জন্য webhook.manage অনুমতি প্রয়োজন।',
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
                {bi('Webhook Integrations (Webhooks)', 'ওয়েবহুক ইন্টিগ্রেশন (Webhooks)')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Real-time event notifications, HTTPS signature verification, and delivery log monitoring',
                  'রিয়েল-টাইম ইভেন্ট নোটিফিকেশন, এইচটিটিপিএস সিগনেচার যাচাই ও ডেলিভারি লগ মনিটরিং',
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
              data-testid="create-webhook-btn"
            >
              {bi('+ New Webhook Endpoint', '+ নতুন ওয়েবহুক এন্ডপয়েন্ট')}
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
          <span className="font-bold text-[#2E7D32] block">
            {bi('Webhook Security & Signature Rules:', 'ওয়েবহুক নিরাপত্তা ও সিগনেচার নিয়ম:')}
          </span>
          <p>
            {locale === 'bn' ? (
              <>
                &bull; প্রতিটি ওয়েবহুক রিকোয়েস্টের সাথে{' '}
                <span className="font-mono text-[#2E7D32] font-bold">
                  x-smartcampus-signature: t=timestamp,v1=hmac_sha256
                </span>{' '}
                হেডার পাঠানো হয়।
              </>
            ) : (
              <>
                &bull; Every webhook request includes the{' '}
                <span className="font-mono text-[#2E7D32] font-bold">
                  x-smartcampus-signature: t=timestamp,v1=hmac_sha256
                </span>{' '}
                header.
              </>
            )}
          </p>
          <p>
            {bi(
              '• For SSRF protection, loopback, private, and cloud metadata subnets are blocked and DNS is pinned. Redirects are disallowed.',
              '• এসএসআরএফ (SSRF) সুরক্ষার জন্য লুপব্যাক, প্রাইভেট ও ক্লাউড মেটাডাটা সাবনেট ব্লক করা হয় এবং ডিএনএস পিন করা থাকে। রিডাইরেক্ট নিষিদ্ধ।',
            )}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('endpoints')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-none transition-colors ${
              activeTab === 'endpoints'
                ? 'bg-[#EDF7EE] text-[#2E7D32] border-b-2 border-[#2E7D32]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {bi(
              `Registered Endpoints (${endpoints.length})`,
              `নিবন্ধিত এন্ডপয়েন্টসমূহ (${endpoints.length})`,
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-none transition-colors ${
              activeTab === 'logs'
                ? 'bg-[#EDF7EE] text-[#2E7D32] border-b-2 border-[#2E7D32]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {bi(
              `Delivery History Logs (${deliveries.length})`,
              `ডেলিভারি হিস্ট্রি লগ (${deliveries.length})`,
            )}
          </button>
        </div>

        {activeTab === 'endpoints' ? (
          <WebhookEndpointsList
            endpoints={endpoints}
            isLoading={isLoading}
            isSubmitting={isSubmitting}
            testingEndpointId={testingEndpointId}
            locale={locale}
            bi={bi}
            onTest={(ep) => void handleTriggerTestEvent(ep)}
            onRotate={(ep) => setRotateTarget(ep)}
            onToggleActive={(ep) => void handleToggleActive(ep)}
          />
        ) : (
          <WebhookDeliveriesTable deliveries={deliveries} locale={locale} bi={bi} />
        )}

        <CreateWebhookModal
          isOpen={isCreateOpen}
          isSubmitting={isSubmitting}
          locale={locale}
          bi={bi}
          onClose={() => setIsCreateOpen(false)}
          onSubmit={handleCreateEndpoint}
        />

        {revealedSecret ? (
          <ShowOnceSecretModal
            secret={revealedSecret}
            bi={bi}
            onClose={() => setRevealedSecret(null)}
          />
        ) : null}

        {rotateTarget ? (
          <ConfirmRotateSecretModal
            endpoint={rotateTarget}
            isSubmitting={isSubmitting}
            bi={bi}
            onClose={() => setRotateTarget(null)}
            onConfirm={handleConfirmRotateSecret}
          />
        ) : null}
      </div>
    </Can>
  );
}

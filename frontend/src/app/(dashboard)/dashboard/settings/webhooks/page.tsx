'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface WebhookEndpointItem {
  id: string;
  url: string;
  description?: string | null;
  events: string[];
  isActive: boolean;
  isSandbox?: boolean;
  failureCount: number;
  createdAt: string;
}

export interface WebhookDeliveryItem {
  id: string;
  endpointId: string;
  endpoint?: { url: string } | null;
  eventType: string;
  status: 'SUCCESS' | 'FAILED' | 'PENDING' | 'RETRYING' | 'DEAD_LETTER';
  statusCode?: number | null;
  requestDurationMs?: number | null;
  attemptNumber: number;
  createdAt: string;
  payload?: unknown;
  errorMessage?: string | null;
}

const AVAILABLE_EVENTS = [
  {
    id: 'student.created',
    labelBn: 'নতুন শিক্ষার্থী ভর্তি (student.created)',
    labelEn: 'New Student Admission (student.created)',
  },
  {
    id: 'payment.received',
    labelBn: 'ফি পেমেন্ট গ্রহণ (payment.received)',
    labelEn: 'Fee Payment Received (payment.received)',
  },
  {
    id: 'result.published',
    labelBn: 'ফলাফল প্রকাশ (result.published)',
    labelEn: 'Results Published (result.published)',
  },
  {
    id: 'attendance.absent',
    labelBn: 'অনুপস্থিতি রেকর্ড (attendance.absent)',
    labelEn: 'Absence Recorded (attendance.absent)',
  },
];

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

export default function WebhooksSettingsPage() {
  const { locale, bi } = useDashboardI18n();
  const [endpoints, setEndpoints] = useState<WebhookEndpointItem[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryItem[]>([]);
  const [activeTab, setActiveTab] = useState<'endpoints' | 'logs'>('endpoints');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Create endpoint modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [endpointUrl, setEndpointUrl] = useState('');
  const [endpointDesc, setEndpointDesc] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>([
    'student.created',
    'payment.received',
  ]);
  const [urlError, setUrlError] = useState<string | null>(null);

  // Show-once signing secret modal
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Test Event state
  const [testingEndpointId, setTestingEndpointId] = useState<string | null>(null);

  // Secret rotation modal
  const [selectedEndpoint, setSelectedEndpoint] = useState<WebhookEndpointItem | null>(null);
  const [isSecretRotateOpen, setIsSecretRotateOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const loadWebhooks = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [epRes, delRes] = await Promise.allSettled([
        apiClient.get<WebhookEndpointItem[]>('/api/v1/integrations/webhooks'),
        apiClient.get<WebhookDeliveryItem[]>('/api/v1/integrations/webhooks/deliveries'),
      ]);

      if (epRes.status === 'fulfilled') {
        setEndpoints(extractList<WebhookEndpointItem>(epRes.value));
      } else {
        setErrorMessage(
          epRes.reason instanceof Error
            ? epRes.reason.message
            : bi('Failed to load webhook endpoints.', 'ওয়েবহুক এন্ডপয়েন্ট লোড করতে ব্যর্থ হয়েছে।'),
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
  }, [bi]);

  useEffect(() => {
    void loadWebhooks();
  }, [loadWebhooks]);

  const handleCreateEndpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    setErrorMessage(null);

    if (!endpointUrl.trim().startsWith('https://')) {
      setUrlError(
        bi(
          'Webhook endpoint must use a secure HTTPS URL.',
          'ওয়েবহুক এন্ডপয়েন্ট অবশ্যই সুরক্ষিত HTTPS হতে হবে।',
        ),
      );
      return;
    }
    if (
      endpointUrl.includes('localhost') ||
      endpointUrl.includes('127.0.0.1') ||
      endpointUrl.includes('169.254')
    ) {
      setUrlError(
        bi(
          'Loopback, localhost, or cloud metadata addresses are not allowed (SSRF Blocked).',
          'লুপব্যাক, লোকালহোস্ট বা ক্লাউড মেটাডাটা ঠিকানা অনুমোদিত নয় (SSRF Blocked)।',
        ),
      );
      return;
    }
    if (selectedEvents.length === 0) {
      setUrlError(
        bi('Please select at least one event.', 'অনুগ্রহ করে কমপক্ষে একটি ইভেন্ট নির্বাচন করুন।'),
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await apiClient.post<{ id: string; url: string; secret?: string }>(
        '/api/v1/integrations/webhooks',
        {
          url: endpointUrl.trim(),
          events: selectedEvents,
          ...(endpointDesc.trim() ? { description: endpointDesc.trim() } : {}),
        },
      );
      setIsCreateModalOpen(false);
      setEndpointUrl('');
      setEndpointDesc('');
      if (created.secret) {
        setRevealedSecret(created.secret);
        setCopiedSecret(false);
      }
      setNotification(
        bi(
          `Webhook endpoint (${created.url}) registered successfully.`,
          `ওয়েবহুক এন্ডপয়েন্ট (${created.url}) সফলভাবে নিবন্ধিত হয়েছে।`,
        ),
      );
      await loadWebhooks();
    } catch (err) {
      setUrlError(
        err instanceof Error
          ? err.message
          : bi('Failed to register webhook endpoint.', 'ওয়েবহুক এন্ডপয়েন্ট নিবন্ধন ব্যর্থ হয়েছে।'),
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
      await apiClient.post(`/api/v1/integrations/webhooks/${ep.id}/test`, { eventType });
      setNotification(
        bi(
          `Test event (${eventType}) dispatched to ${ep.url}. Check Delivery History Logs for result.`,
          `টেস্ট ইভেন্ট (${eventType}) ${ep.url}-এ প্রেরণ করা হয়েছে। ফলাফলের জন্য ডেলিভারি লগ দেখুন।`,
        ),
      );
      await loadWebhooks();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to dispatch test webhook.', 'টেস্ট ওয়েবহুক পাঠাতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setTestingEndpointId(null);
    }
  };

  const handleConfirmRotateSecret = async () => {
    if (!selectedEndpoint) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.post<{ newSecret?: string }>(
        `/api/v1/integrations/webhooks/${selectedEndpoint.id}/rotate-secret`,
        {},
      );
      setIsSecretRotateOpen(false);
      if (res.newSecret) {
        setRevealedSecret(res.newSecret);
        setCopiedSecret(false);
      }
      setNotification(
        bi(
          `HMAC-SHA256 secret rotated for ${selectedEndpoint.url}.`,
          `${selectedEndpoint.url}-এর HMAC-SHA256 সিক্রেট রোটেট করা হয়েছে।`,
        ),
      );
      setSelectedEndpoint(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to rotate webhook secret.', 'ওয়েবহুক সিক্রেট রোটেট করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (ep: WebhookEndpointItem) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.put(`/api/v1/integrations/webhooks/${ep.id}`, {
        isActive: !ep.isActive,
      });
      await loadWebhooks();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to update endpoint status.', 'এন্ডপয়েন্ট স্ট্যাটাস আপডেট করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleEvent = (eventId: string) => {
    setSelectedEvents((prev) =>
      prev.includes(eventId) ? prev.filter((e) => e !== eventId) : [...prev, eventId],
    );
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/integrations/webhooks" label="Webhook Endpoints API" />

      {/* Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bi('Webhook Integrations (Webhooks)', 'ওয়েবহুক ইন্টিগ্রেশন (Webhooks)')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {bi(
              'Real-time event notifications, HTTPS signature verification, and delivery log monitoring',
              'রিয়েল-টাইম ইভেন্ট নোটিফিকেশন, এইচটিটিপিএস সিগনেচার যাচাই ও ডেলিভারি লগ মনিটরিং',
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadWebhooks()}
            disabled={isLoading}
            className="text-xs h-9 border-slate-300"
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </Button>
          <Button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-brand-primary text-white font-semibold text-xs"
          >
            {bi('+ New Webhook Endpoint', '+ নতুন ওয়েবহুক এন্ডপয়েন্ট')}
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-600 hover:text-rose-900 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {notification && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center justify-between">
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-600 hover:text-emerald-900 ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Security Architecture Info */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 text-xs leading-relaxed space-y-1">
        <span className="font-bold text-slate-900 block">
          {bi('🛡️ Webhook Security & Signature Rules:', '🛡️ ওয়েবহুক নিরাপত্তা ও সিগনেচার নিয়ম:')}
        </span>
        <p>
          {locale === 'bn' ? (
            <>
              &bull; প্রতিটি ওয়েবহুক রিকোয়েস্টের সাথে{' '}
              <span className="font-mono text-brand-primary font-bold">
                x-smartcampus-signature: t=timestamp,v1=hmac_sha256
              </span>{' '}
              হেডার পাঠানো হয়।
            </>
          ) : (
            <>
              &bull; Every webhook request includes the{' '}
              <span className="font-mono text-brand-primary font-bold">
                x-smartcampus-signature: t=timestamp,v1=hmac_sha256
              </span>{' '}
              header.
            </>
          )}
        </p>
        <p>
          {bi(
            '• For SSRF protection, loopback, private, and cloud metadata subnets are blocked and DNS is pinned. Redirects are disallowed.',
            '• এসএসআরএফ (SSRF) সুরক্ষার জন্য লুপব্যাক, প্রাইভেট ও ক্লাউড মেটাডাটা সাবনেট ব্লক করা হয় এবং ডিএনএস পিন করা থাকে। রিডাইরেক্ট নিষিদ্ধ।',
          )}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-2 rtl:space-x-reverse">
        <button
          type="button"
          onClick={() => setActiveTab('endpoints')}
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors ${
            activeTab === 'endpoints'
              ? 'bg-slate-100 text-slate-900 border-b-2 border-brand-primary'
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
          className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-colors ${
            activeTab === 'logs'
              ? 'bg-slate-100 text-slate-900 border-b-2 border-brand-primary'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {bi(
            `Delivery History Logs (${deliveries.length})`,
            `ডেলিভারি হিস্ট্রি লগ (${deliveries.length})`,
          )}
        </button>
      </div>

      {activeTab === 'endpoints' && (
        <div className="space-y-4">
          {isLoading ? (
            <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
              {bi('Loading webhook endpoints...', 'ওয়েবহুক এন্ডপয়েন্ট লোড হচ্ছে...')}
            </div>
          ) : endpoints.length === 0 ? (
            <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
              {bi(
                'No webhook endpoints registered yet. Click "+ New Webhook Endpoint" to add one.',
                'এখনো কোনো ওয়েবহুক এন্ডপয়েন্ট নিবন্ধিত হয়নি। নতুন যোগ করতে "+ নতুন ওয়েবহুক এন্ডপয়েন্ট" ক্লিক করুন।',
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {endpoints.map((ep) => (
                <div
                  key={ep.id}
                  className="p-5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-brand-primary block truncate max-w-lg">
                        {ep.url}
                      </span>
                      {ep.description && (
                        <p className="text-xs text-slate-600 mt-0.5">{ep.description}</p>
                      )}
                    </div>
                    <div className="flex items-center space-x-2">
                      {ep.isActive ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {bi('Active', 'সক্রিয় (Active)')}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          {bi('Disabled', 'নিষ্ক্রিয় (Disabled)')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(ep.events ?? []).map((evt) => (
                      <span
                        key={evt}
                        className="px-2 py-0.5 rounded text-[10px] bg-slate-100 text-slate-700 font-mono border border-slate-200"
                      >
                        {evt}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-3 border-t border-slate-100 gap-2">
                    <span className="text-[11px] text-slate-400 font-mono">
                      {bi('Registered:', 'নিবন্ধন:')}{' '}
                      {new Date(ep.createdAt).toLocaleDateString(
                        locale === 'bn' ? 'bn-BD' : 'en-US',
                      )}{' '}
                      &bull; {bi('Failures:', 'ব্যর্থতা:')} {ep.failureCount}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={testingEndpointId === ep.id || !ep.isActive}
                        onClick={() => void handleTriggerTestEvent(ep)}
                        className="text-xs border-indigo-200 text-brand-primary hover:bg-brand-primary/5"
                      >
                        {testingEndpointId === ep.id
                          ? bi('Sending test...', 'টেস্ট পাঠানো হচ্ছে...')
                          : bi('🧪 Send Test Event', '🧪 টেস্ট ইভেন্ট পাঠান')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedEndpoint(ep);
                          setIsSecretRotateOpen(true);
                        }}
                        className="text-xs border-slate-300 text-slate-600 hover:bg-slate-50"
                      >
                        {bi('Rotate Secret', 'সিক্রেট রোটেট')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={() => void handleToggleActive(ep)}
                        className="text-xs border-slate-300 text-slate-600 hover:bg-slate-50"
                      >
                        {ep.isActive ? bi('Disable', 'নিষ্ক্রিয় করুন') : bi('Enable', 'সক্রিয় করুন')}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              {bi('Recent Webhook Delivery Logs', 'রিসেন্ট ওয়েবহুক ডেলিভারি লগ')}
            </h3>
            <span className="text-xs text-slate-500 font-mono">
              {bi(`Total records: ${deliveries.length}`, `মোট রেকর্ড: ${deliveries.length}টি`)}
            </span>
          </div>

          <div className="overflow-x-auto">
            {deliveries.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {bi(
                  'No webhook delivery attempts recorded yet.',
                  'এখনো কোনো ওয়েবহুক ডেলিভারি লগ নেই।',
                )}
              </div>
            ) : (
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3">{bi('Event Type', 'ইভেন্ট টাইপ')}</th>
                    <th className="px-4 py-3">{bi('Endpoint URL', 'এন্ডপয়েন্ট ইউআরএল')}</th>
                    <th className="px-4 py-3">{bi('Status', 'অবস্থা')}</th>
                    <th className="px-4 py-3">{bi('HTTP Status', 'এইচটিটিপি স্ট্যাটাস')}</th>
                    <th className="px-4 py-3">{bi('Latency', 'বিলম্ব (Latency)')}</th>
                    <th className="px-4 py-3">{bi('Delivered At', 'ডেলিভারির সময়')}</th>
                    <th className="px-4 py-3">{bi('Payload Preview', 'পেলোড প্রিভিউ')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deliveries.map((del) => (
                    <tr key={del.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {del.eventType}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-xs truncate">
                        {del.endpoint?.url ?? del.endpointId}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            del.status === 'SUCCESS'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : del.status === 'FAILED' || del.status === 'DEAD_LETTER'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {del.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-700">
                        {del.statusCode
                          ? `${del.statusCode}${del.statusCode < 300 ? ' OK' : ''}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-500">
                        {del.requestDurationMs != null ? `${del.requestDurationMs}ms` : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-500">
                        {new Date(del.createdAt).toLocaleString(
                          locale === 'bn' ? 'bn-BD' : 'en-US',
                          { timeZone: 'Asia/Dhaka' },
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[10px] text-slate-500 max-w-xs truncate">
                        {del.errorMessage
                          ? del.errorMessage
                          : del.payload
                            ? JSON.stringify(del.payload)
                            : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Modal: Create Webhook Endpoint */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={bi('Register New Webhook Endpoint', 'নতুন ওয়েবহুক এন্ডপয়েন্ট নিবন্ধন')}
        size="md"
      >
        <form onSubmit={(e) => void handleCreateEndpoint(e)} className="space-y-4 text-xs">
          <div>
            <Input
              id="epUrl"
              label={bi('HTTPS Endpoint URL', 'HTTPS এন্ডপয়েন্ট ইউআরএল')}
              required
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              placeholder="https://your-server.com/api/webhooks"
              error={urlError || undefined}
              className="text-xs font-mono"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              {bi(
                'For security reasons, only valid public HTTPS URLs are accepted (loopback and private IPs are blocked).',
                'নিরাপত্তার কারণে শুধুমাত্র বৈধ পাবলিক HTTPS ইউআরএল গ্রহণযোগ্য (লুপব্যাক ও প্রাইভেট আইপি নিষিদ্ধ)।',
              )}
            </p>
          </div>

          <Input
            id="epDesc"
            label={bi('Description / Purpose', 'বিবরণ / উদ্দেশ্য')}
            value={endpointDesc}
            onChange={(e) => setEndpointDesc(e.target.value)}
            placeholder={bi(
              'e.g., Auto-sync fee data with ERP system',
              'যেমন: ইআরপি সিস্টেমে ফি ডাটা অটো-সিঙ্ক',
            )}
            className="text-xs"
          />

          <div>
            <label className="block text-slate-700 mb-1 font-medium">
              {bi('Subscribed Events', 'সাবস্ক্রাইবকৃত ইভেন্টসমূহ')}
            </label>
            <div className="space-y-2 p-2 bg-slate-50 rounded-lg border border-slate-200">
              {AVAILABLE_EVENTS.map((evt) => (
                <label
                  key={evt.id}
                  className="flex items-center space-x-2 text-slate-700 hover:text-slate-900 cursor-pointer py-0.5"
                >
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes(evt.id)}
                    onChange={() => toggleEvent(evt.id)}
                    className="rounded border-slate-300 text-brand-primary focus:ring-brand-primary"
                  />
                  <span className="text-xs">{locale === 'bn' ? evt.labelBn : evt.labelEn}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateModalOpen(false)}
              className="text-slate-600 border-slate-300 text-xs"
            >
              {bi('Cancel', 'বাতিল')}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-brand-primary text-white font-semibold text-xs"
            >
              {isSubmitting
                ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                : bi('Save Endpoint', 'এন্ডপয়েন্ট সংরক্ষণ করুন')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Show-Once Signing Secret Modal */}
      {revealedSecret && (
        <Modal
          isOpen={Boolean(revealedSecret)}
          onClose={() => {
            setRevealedSecret(null);
            setCopiedSecret(false);
          }}
          title={bi(
            'Webhook Signing Secret (Shown Once)',
            'ওয়েবহুক সাইনিং সিক্রেট (একবারই দেখানো হবে)',
          )}
          size="md"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[11px]">
              {bi(
                '⚠️ Copy this HMAC-SHA256 signing secret now. Once closed, it will be cleared from memory.',
                '⚠️ এই HMAC-SHA256 সাইনিং সিক্রেটটি এখনই কপি করে সংরক্ষণ করুন। উইন্ডো বন্ধ করলে এটি মেমরি থেকে মুছে যাবে।',
              )}
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                readOnly
                value={revealedSecret}
                className="w-full p-2.5 bg-slate-900 text-emerald-400 font-mono text-xs rounded-lg select-all"
              />
              <Button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(revealedSecret).catch(() => {});
                  setCopiedSecret(true);
                }}
                className="bg-brand-primary text-white text-xs shrink-0"
              >
                {copiedSecret ? bi('✓ Copied', '✓ কপি হয়েছে') : bi('Copy', 'কপি')}
              </Button>
            </div>
            <div className="flex justify-end">
              <Button
                type="button"
                onClick={() => {
                  setRevealedSecret(null);
                  setCopiedSecret(false);
                }}
                className="bg-slate-900 text-white text-xs"
              >
                {bi('I have saved it', 'আমি সংরক্ষণ করেছি')}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Secret Rotation */}
      {selectedEndpoint && (
        <Modal
          isOpen={isSecretRotateOpen}
          onClose={() => setIsSecretRotateOpen(false)}
          title={bi(
            `Rotate Webhook Secret - ${selectedEndpoint.url}`,
            `ওয়েবহুক সিক্রেট রোটেট - ${selectedEndpoint.url}`,
          )}
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[11px] leading-relaxed">
              {bi(
                '⚠️ Rotating the signing secret immediately issues a new HMAC-SHA256 secret for this endpoint. Update your receiver configuration right away.',
                '⚠️ সিক্রেট রোটেট করলে এই এন্ডপয়েন্টের জন্য নতুন HMAC-SHA256 সিক্রেট ইস্যু হবে। দ্রুত আপনার রিসিভার সার্ভারে নতুন সিক্রেট আপডেট করুন।',
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsSecretRotateOpen(false)}
                className="text-slate-600 border-slate-300 text-xs"
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleConfirmRotateSecret()}
                className="bg-brand-primary text-white font-semibold text-xs"
              >
                {isSubmitting
                  ? bi('Rotating...', 'রোটেট হচ্ছে...')
                  : bi('Issue New Secret', 'নতুন সিক্রেট ইস্যু করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

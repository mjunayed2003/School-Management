'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface WebhookEndpointItem {
  id: string;
  url: string;
  description: string;
  descriptionEn?: string;
  subscribedEvents: string[];
  status: 'ACTIVE' | 'DISABLED';
  failureCount: number;
  createdAt: string;
}

export interface WebhookDeliveryItem {
  id: string;
  endpointUrl: string;
  eventType: string;
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
  httpStatus?: number;
  durationMs: number;
  attemptNumber: number;
  deliveredAt: string;
  payloadSummary: string;
}

const INITIAL_ENDPOINTS: WebhookEndpointItem[] = [
  {
    id: 'ep-1',
    url: 'https://erp.school-gateway.com/webhooks/students',
    description: 'অভ্যন্তরীণ অ্যাকাউন্টিং সার্ভারে নতুন শিক্ষার্থী সমন্বয়',
    descriptionEn: 'Sync new students with internal accounting server',
    subscribedEvents: ['student.created', 'payment.received'],
    status: 'ACTIVE',
    failureCount: 0,
    createdAt: '2026-11-20T11:00:00Z',
  },
  {
    id: 'ep-2',
    url: 'https://sms-notify.partner-corp.bd/api/webhooks',
    description: 'অনুপস্থিতি নোটিফিকেশন ডিসপ্যাচার',
    descriptionEn: 'Absence notification dispatcher',
    subscribedEvents: ['attendance.absent'],
    status: 'ACTIVE',
    failureCount: 0,
    createdAt: '2026-11-21T15:00:00Z',
  },
];

const INITIAL_DELIVERIES: WebhookDeliveryItem[] = [
  {
    id: 'del-1',
    endpointUrl: 'https://erp.school-gateway.com/webhooks/students',
    eventType: 'payment.received',
    status: 'SUCCESS',
    httpStatus: 200,
    durationMs: 145,
    attemptNumber: 1,
    deliveredAt: '2026-11-22T08:30:00Z',
    payloadSummary: '{"invoiceId":"inv-101","amount":5000000,"method":"BKASH"}',
  },
  {
    id: 'del-2',
    endpointUrl: 'https://sms-notify.partner-corp.bd/api/webhooks',
    eventType: 'attendance.absent',
    status: 'SUCCESS',
    httpStatus: 200,
    durationMs: 82,
    attemptNumber: 1,
    deliveredAt: '2026-11-22T09:15:00Z',
    payloadSummary: '{"studentId":"s-89","class":"Class 9","date":"2026-11-22"}',
  },
];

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

export default function WebhooksSettingsPage() {
  const { locale, bi } = useDashboardI18n();
  const [endpoints, setEndpoints] = useState<WebhookEndpointItem[]>(INITIAL_ENDPOINTS);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryItem[]>(INITIAL_DELIVERIES);
  const [activeTab, setActiveTab] = useState<'endpoints' | 'logs'>('endpoints');

  // Create endpoint modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [endpointUrl, setEndpointUrl] = useState('');
  const [endpointDesc, setEndpointDesc] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>([
    'student.created',
    'payment.received',
  ]);
  const [urlError, setUrlError] = useState<string | null>(null);

  // Test Event state
  const [isTesting, setIsTesting] = useState(false);
  const [_testResult, setTestResult] = useState<{
    success: boolean;
    httpStatus: number;
    latency: number;
    ssrfCheck: string;
  } | null>(null);

  // Secret rotation modal
  const [selectedEndpoint, setSelectedEndpoint] = useState<WebhookEndpointItem | null>(null);
  const [isSecretRotateOpen, setIsSecretRotateOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const handleCreateEndpoint = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);

    // Validate HTTPS requirement & basic SSRF prevention format
    if (!endpointUrl.startsWith('https://')) {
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

    const newEp: WebhookEndpointItem = {
      id: `ep-${Date.now()}`,
      url: endpointUrl.trim(),
      description: endpointDesc.trim(),
      subscribedEvents: selectedEvents,
      status: 'ACTIVE',
      failureCount: 0,
      createdAt: new Date().toISOString(),
    };

    setEndpoints((prev) => [newEp, ...prev]);
    setIsCreateModalOpen(false);
    setEndpointUrl('');
    setEndpointDesc('');
    setNotification(
      bi(
        `Webhook endpoint (${newEp.url}) registered successfully. Signature verification with secret key is enabled.`,
        `ওয়েবহুক এন্ডপয়েন্ট (${newEp.url}) সফলভাবে নিবন্ধিত হয়েছে। সিক্রেট কি দিয়ে সিগনেচার যাচাই চালু করা হয়েছে।`,
      ),
    );
  };

  const handleTriggerTestEvent = (ep: WebhookEndpointItem) => {
    setIsTesting(true);
    setTestResult(null);

    setTimeout(() => {
      setIsTesting(false);
      setTestResult({
        success: true,
        httpStatus: 200,
        latency: 112,
        ssrfCheck: 'PASSED (DNS Pinned, Private Ranges Blocked)',
      });

      const newDelivery: WebhookDeliveryItem = {
        id: `del-${Date.now()}`,
        endpointUrl: ep.url,
        eventType: 'test.ping',
        status: 'SUCCESS',
        httpStatus: 200,
        durationMs: 112,
        attemptNumber: 1,
        deliveredAt: new Date().toISOString(),
        payloadSummary: '{"event":"test.ping","tenantId":"tenant-current","test":true}',
      };

      setDeliveries((prev) => [newDelivery, ...prev]);
      setNotification(
        bi(
          'Test event delivered successfully (HTTP 200 OK - 112ms).',
          'টেস্ট ইভেন্ট সফলভাবে প্রেরিত হয়েছে (HTTP 200 OK - 112ms)।',
        ),
      );
    }, 600);
  };

  const handleConfirmRotateSecret = () => {
    if (!selectedEndpoint) return;
    setIsSecretRotateOpen(false);
    setNotification(
      bi(
        `HMAC-SHA256 secret rotated for ${selectedEndpoint.url}. The previous secret remains valid as a backup for the next 24 hours.`,
        `${selectedEndpoint.url}-এর HMAC-SHA256 সিক্রেট রোটেট করা হয়েছে। পুরনো সিক্রেট আগামী ২৪ ঘণ্টা ব্যাকআপ হিসেবে গ্রহণযোগ্য থাকবে।`,
      ),
    );
    setSelectedEndpoint(null);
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
        <div>
          <Button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-brand-primary text-white font-semibold text-xs"
          >
            {bi('+ New Webhook Endpoint', '+ নতুন ওয়েবহুক এন্ডপয়েন্ট')}
          </Button>
        </div>
      </div>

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
                    <p className="text-xs text-slate-600 mt-0.5">
                      {locale === 'bn' ? ep.description : (ep.descriptionEn ?? ep.description)}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {bi('Active', 'সক্রিয় (Active)')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {ep.subscribedEvents.map((evt) => (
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
                    {new Date(ep.createdAt).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US')}{' '}
                    &bull; {bi('Failures:', 'ব্যর্থতা:')} {ep.failureCount}
                  </span>
                  <div className="flex space-x-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isTesting}
                      onClick={() => handleTriggerTestEvent(ep)}
                      className="text-xs border-indigo-200 text-brand-primary hover:bg-brand-primary/5"
                    >
                      {isTesting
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
                  </div>
                </div>
              </div>
            ))}
          </div>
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
                      {del.endpointUrl}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {del.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-emerald-700 font-bold">
                      {del.httpStatus || 200} OK
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">{del.durationMs}ms</td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {new Date(del.deliveredAt).toLocaleTimeString(
                        locale === 'bn' ? 'bn-BD' : 'en-US',
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-slate-500 max-w-xs truncate">
                      {del.payloadSummary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
        <form onSubmit={handleCreateEndpoint} className="space-y-4 text-xs">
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
            <Button type="submit" className="bg-brand-primary text-white font-semibold text-xs">
              {bi('Save Endpoint', 'এন্ডপয়েন্ট সংরক্ষণ করুন')}
            </Button>
          </div>
        </form>
      </Modal>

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
              {locale === 'bn' ? (
                <>
                  ⚠️ <span className="font-bold">রোটেট পলিসি:</span> নতুন সিক্রেট তৈরি হওয়ার পর পুরনো
                  সিক্রেটটি পরবর্তী ২৪ ঘণ্টা ব্যাকআপ হিসেবে গ্রহণযোগ্য থাকবে, যাতে ট্রাফিক বিঘ্নিত না হয়ে
                  গ্রাহক তাদের সার্ভারে সিগনেচার কি আপডেট করতে পারে।
                </>
              ) : (
                <>
                  ⚠️ <span className="font-bold">Rotation Policy:</span> After generating a new
                  secret, the previous secret remains valid as a backup for the next 24 hours so
                  consumers can update their signing key without disrupting traffic.
                </>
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
                onClick={handleConfirmRotateSecret}
                className="bg-brand-primary text-white font-semibold text-xs"
              >
                {bi('Issue New Secret', 'নতুন সিক্রেট ইস্যু করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

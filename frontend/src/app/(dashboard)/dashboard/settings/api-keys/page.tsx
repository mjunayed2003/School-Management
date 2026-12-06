'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  isSandbox: boolean;
  rateLimitRpm: number;
  createdAt: string;
  lastUsedAt?: string | null;
  lastUsedIp?: string | null;
  revokedAt?: string | null;
  expiresAt?: string | null;
}

interface ApiKeyCreatedResponse extends ApiKeyItem {
  apiKey: string;
}

const AVAILABLE_SCOPES = [
  {
    id: 'students:read',
    labelBn: 'শিক্ষার্থী তথ্য পঠন (students:read)',
    labelEn: 'Read Student Data (students:read)',
  },
  {
    id: 'students:write',
    labelBn: 'শিক্ষার্থী তথ্য লিখন (students:write)',
    labelEn: 'Write Student Data (students:write)',
  },
  {
    id: 'attendance:read',
    labelBn: 'উপস্থিতি রেকর্ড পঠন (attendance:read)',
    labelEn: 'Read Attendance Records (attendance:read)',
  },
  {
    id: 'attendance:write',
    labelBn: 'হাজিরা রেকর্ড সংরক্ষণ (attendance:write)',
    labelEn: 'Write Attendance Records (attendance:write)',
  },
  {
    id: 'fees:read',
    labelBn: 'ফি ও ইনভয়েস পঠন (fees:read)',
    labelEn: 'Read Fees & Invoices (fees:read)',
  },
  {
    id: 'fees:write',
    labelBn: 'ফি কালেকশন লিখন (fees:write)',
    labelEn: 'Write Fee Collection (fees:write)',
  },
  {
    id: 'exams:read',
    labelBn: 'পরীক্ষা ও ফলাফল পঠন (exams:read)',
    labelEn: 'Read Exams & Results (exams:read)',
  },
  {
    id: 'exams:write',
    labelBn: 'পরীক্ষা ও ফলাফল লিখন (exams:write)',
    labelEn: 'Write Exams & Results (exams:write)',
  },
  {
    id: 'branches:read',
    labelBn: 'ক্যাম্পাস ও শাখা তথ্য (branches:read)',
    labelEn: 'Read Campus & Branch Info (branches:read)',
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

export default function ApiKeysSettingsPage() {
  const { locale, bi } = useDashboardI18n();
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Form state
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>([
    'attendance:write',
    'students:read',
  ]);
  const [isSandbox, setIsSandbox] = useState(false);
  const [rateLimitRpm, setRateLimitRpm] = useState('60');
  const [ipAllowlist, setIpAllowlist] = useState('');

  // Show-Once Plaintext Key Modal State
  const [plaintextKey, setPlaintextKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Revoke state
  const [selectedKeyForRevoke, setSelectedKeyForRevoke] = useState<ApiKeyItem | null>(null);
  const [isRevokeModalOpen, setIsRevokeModalOpen] = useState(false);

  const loadApiKeys = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.get<ApiKeyItem[] | { items: ApiKeyItem[] }>(
        '/api/v1/integrations/api-keys',
      );
      const list = extractList<ApiKeyItem>(res).filter((k) => !k.revokedAt);
      setApiKeys(list);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to load API keys.', 'এপিআই কি তালিকা লোড করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadApiKeys();
  }, [loadApiKeys]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (keyName.trim().length < 3 || selectedScopes.length === 0) return;

    const parsedIps = ipAllowlist
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const created = await apiClient.post<ApiKeyCreatedResponse>('/api/v1/integrations/api-keys', {
        name: keyName.trim(),
        scopes: selectedScopes,
        isSandbox,
        rateLimitRpm: parseInt(rateLimitRpm, 10) || 60,
        ...(parsedIps.length > 0 ? { ipAllowlist: parsedIps } : {}),
      });

      setIsCreateModalOpen(false);
      // Set plaintext key ONLY into local React memory for the show-once dialog
      setPlaintextKey(created.apiKey);
      setCopied(false);

      // Reset create form
      setKeyName('');
      setSelectedScopes(['attendance:write', 'students:read']);
      setIpAllowlist('');
      await loadApiKeys();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to create API key.', 'এপিআই কি তৈরি করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyKey = () => {
    if (plaintextKey) {
      navigator.clipboard?.writeText(plaintextKey).catch(() => {});
      setCopied(true);
    }
  };

  const handleCloseShowOnceDialog = () => {
    // Explicitly wipe the plaintext key from component state memory
    setPlaintextKey(null);
    setCopied(false);
    setNotification(
      bi(
        'API key created securely and secret value has been cleared from memory.',
        'এপিআই কি নিরাপদে তৈরি হয়েছে এবং মেমরি থেকে গোপনীয় তথ্য মুছে ফেলা হয়েছে।',
      ),
    );
  };

  const handleConfirmRevoke = async () => {
    if (!selectedKeyForRevoke) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.delete(`/api/v1/integrations/api-keys/${selectedKeyForRevoke.id}`);
      const revokedName = selectedKeyForRevoke.name;
      setIsRevokeModalOpen(false);
      setSelectedKeyForRevoke(null);
      setNotification(
        bi(
          `${revokedName} API key has been immediately revoked.`,
          `${revokedName} এপিআই কি সফলভাবে তাৎক্ষণিকভাবে বাতিল (Revoked) করা হয়েছে।`,
        ),
      );
      await loadApiKeys();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to revoke API key.', 'এপিআই কি বাতিল করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleScope = (scopeId: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((s) => s !== scopeId) : [...prev, scopeId],
    );
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/integrations/api-keys" label="API Keys Management API" />

      {/* Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bi('Integration API Keys', 'ইন্টিগ্রেশন এপিআই কি (API Keys)')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {bi(
              'Secure programmatic access for biometric devices, RFID gates, and external systems',
              'বায়োমেট্রিক ডিভাইস, আরএফআইডি গেট ও বহিঃস্থ সিস্টেমের জন্য নিরাপদ প্রোগ্রামাটিক এক্সেস',
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadApiKeys()}
            disabled={isLoading}
            className="text-xs h-9 border-slate-300"
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </Button>
          <Button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-brand-primary text-white font-semibold text-xs"
            data-testid="create-api-key-btn"
          >
            {bi('+ Create New API Key', '+ নতুন API Key তৈরি করুন')}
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

      {/* Security Best Practices Card */}
      <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-900 text-xs leading-relaxed space-y-1">
        <span className="font-bold block">
          {bi('🔒 API Security Policy:', '🔒 এপিআই নিরাপত্তা নীতিমালা:')}
        </span>
        <p>
          {bi(
            '• API keys are stored in the database strictly as one-way HMAC-SHA256 hashes. The key is displayed only once upon creation.',
            '• এপিআই কি-সমূহ ডাটাবেজে কেবল একমুখী HMAC-SHA256 হ্যাশ আকারে সংরক্ষিত থাকে। তৈরির সময় কী-টি শুধুমাত্র একবার প্রদর্শন করা হয়।',
          )}
        </p>
        <p>
          {bi(
            '• API keys can never access the Super Admin console, and sensitive data (such as NID or health records) is always automatically filtered out.',
            '• এপিআই কি কখনো সুপার অ্যাডমিন কনসোলে প্রবেশ করতে পারে না এবং সংবেদনশীল তথ্য (যেমন: NID বা স্বাস্থ্য রেকর্ড) সর্বদা স্বয়ংক্রিয়ভাবে ফিল্টার করা হয়।',
          )}
        </p>
      </div>

      {/* API Keys Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {bi('Active API Keys', 'সক্রিয় এপিআই কি তালিকা')}
          </h3>
          <span className="text-xs text-slate-500 font-mono">
            {bi(`Total ${apiKeys.length}`, `মোট ${apiKeys.length}টি`)}
          </span>
        </div>

        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi('Loading API keys...', 'এপিআই কি লোড হচ্ছে...')}
            </div>
          ) : apiKeys.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi(
                'No active API keys created yet. Click "+ Create New API Key" to generate one.',
                'এখনো কোনো সক্রিয় এপিআই কি তৈরি করা হয়নি। নতুন তৈরি করতে "+ নতুন API Key তৈরি করুন" ক্লিক করুন।',
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">{bi('Key Name & Prefix', 'কি-এর নাম ও প্রিফিক্স')}</th>
                  <th className="px-4 py-3">{bi('Scopes', 'স্কোপ (Scopes)')}</th>
                  <th className="px-4 py-3">{bi('Environment', 'পরিবেশ')}</th>
                  <th className="px-4 py-3">{bi('Rate Limit', 'রেট লিমিট')}</th>
                  <th className="px-4 py-3">{bi('Last Used', 'সর্বশেষ ব্যবহার')}</th>
                  <th className="px-4 py-3 text-right">
                    {bi('Revoke / Actions', 'বাতিল / অ্যাকশন')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {apiKeys.map((key) => (
                  <tr key={key.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{key.name}</p>
                      <p className="font-mono text-slate-500 text-[11px] mt-0.5">
                        {key.keyPrefix}...
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {(key.scopes ?? []).map((sc) => (
                          <span
                            key={sc}
                            className="px-1.5 py-0.2 rounded text-[10px] bg-slate-100 text-slate-700 font-mono border border-slate-200"
                          >
                            {sc}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {key.isSandbox ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {bi('Sandbox (sc_test_)', 'স্যান্ডবক্স (sc_test_)')}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {bi('Live (sc_live_)', 'লাইভ (sc_live_)')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-slate-800">
                      {key.rateLimitRpm} RPM
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {key.lastUsedAt
                        ? new Date(key.lastUsedAt).toLocaleString(
                            locale === 'bn' ? 'bn-BD' : 'en-US',
                            { timeZone: 'Asia/Dhaka' },
                          )
                        : bi('Never used', 'ব্যবহৃত হয়নি')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedKeyForRevoke(key);
                          setIsRevokeModalOpen(true);
                        }}
                        className="text-rose-600 border-rose-200 hover:bg-rose-50 text-[11px] h-7"
                      >
                        {bi('Revoke', 'বাতিল (Revoke)')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal: Create API Key */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={bi('Create New API Key', 'নতুন এপিআই কি তৈরি করুন')}
        size="md"
      >
        <form onSubmit={(e) => void handleCreateKey(e)} className="space-y-4 text-xs">
          <Input
            id="keyName"
            label={bi('Descriptive Key Name', 'কি-এর পরিচয়মূলক নাম')}
            required
            minLength={3}
            maxLength={100}
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder={bi(
              'e.g., Gate 1 Biometric Attendance Machine',
              'যেমন: গেট ১ বায়োমেট্রিক হাজিরা মেশিন',
            )}
            className="text-xs"
          />

          <div>
            <label className="block text-slate-700 mb-1 font-medium">
              {bi('Select Permitted Scopes', 'অনুমোদিত স্কোপ নির্বাচন করুন')}{' '}
              <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 bg-slate-50 rounded-lg border border-slate-200">
              {AVAILABLE_SCOPES.map((sc) => (
                <label
                  key={sc.id}
                  className="flex items-center space-x-2 text-slate-700 hover:text-slate-900 cursor-pointer py-0.5"
                >
                  <input
                    type="checkbox"
                    checked={selectedScopes.includes(sc.id)}
                    onChange={() => toggleScope(sc.id)}
                    className="rounded border-slate-300 text-brand-primary focus:ring-brand-primary"
                  />
                  <span className="text-[11px]">{locale === 'bn' ? sc.labelBn : sc.labelEn}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="rateLimitSelect" className="block text-slate-700 mb-1 font-medium">
                {bi('Rate Limit (RPM)', 'রেট লিমিট (RPM)')}
              </label>
              <Select
                id="rateLimitSelect"
                value={rateLimitRpm}
                onChange={(e) => setRateLimitRpm(e.target.value)}
                options={[
                  { value: '30', label: bi('30 requests/min', '৩০ রিকোয়েস্ট/মিনিট') },
                  {
                    value: '60',
                    label: bi('60 requests/min (Default)', '৬০ রিকোয়েস্ট/মিনিট (ডিফল্ট)'),
                  },
                  { value: '120', label: bi('120 requests/min', '১২০ রিকোয়েস্ট/মিনিট') },
                  {
                    value: '300',
                    label: bi('300 requests/min (High)', '৩০০ রিকোয়েস্ট/মিনিট (উচ্চ)'),
                  },
                ]}
                className="text-xs"
              />
            </div>

            <div className="pt-6">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSandbox}
                  onChange={(e) => setIsSandbox(e.target.checked)}
                  className="rounded border-slate-300 text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-slate-700 font-medium">
                  {bi('Sandbox Test Mode (sc_test_)', 'স্যান্ডবক্স টেস্ট মোড (sc_test_)')}
                </span>
              </label>
            </div>
          </div>

          <Input
            id="ipAllowlist"
            label={bi(
              'IP Allowlist (Optional - comma-separated CIDRs/IPs)',
              'আইপি হোয়াইটলিস্ট (ঐচ্ছিক - কমা দিয়ে একাধিক CIDR/আইপি)',
            )}
            value={ipAllowlist}
            onChange={(e) => setIpAllowlist(e.target.value)}
            placeholder="e.g. 103.145.10.42, 103.145.10.0/24"
            className="text-xs font-mono"
          />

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
              data-testid="submit-create-key-btn"
            >
              {isSubmitting ? bi('Creating...', 'তৈরি হচ্ছে...') : bi('Create', 'তৈরি করুন')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Show-Once Plaintext Key Dialog */}
      {plaintextKey && (
        <Modal
          isOpen={Boolean(plaintextKey)}
          onClose={handleCloseShowOnceDialog}
          title={bi('Your Secret API Key', 'আপনার সিক্রেট এপিআই কি (Secret API Key)')}
          size="md"
        >
          <div className="space-y-4 text-xs" data-testid="show-once-api-key-dialog">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[11px] leading-relaxed">
              {locale === 'bn' ? (
                <>
                  ⚠️ <span className="font-bold">গুরুত্বপূর্ণ সতর্কতা:</span> এটি{' '}
                  <span className="font-bold underline">শুধুমাত্র একবারই</span> দেখানো হবে। এটি কপি করে
                  আপনার পাসওয়ার্ড ম্যানেজার বা সার্ভার সিক্রেটে সংরক্ষণ করুন। এই উইন্ডো বন্ধ করলে বা রিফ্রেশ
                  করলে কী-টি মেমরি থেকে মুছে যাবে এবং আর কখনোই এটি দেখতে পারবেন না।
                </>
              ) : (
                <>
                  ⚠️ <span className="font-bold">Important Warning:</span> This key will be shown{' '}
                  <span className="font-bold underline">only once</span>. Copy and store it in your
                  password manager or server secrets. Once you close this window or refresh, the key
                  will be wiped from memory and cannot be viewed again.
                </>
              )}
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                {bi('Plaintext API Key:', 'প্লেইনটেক্সট এপিআই কি:')}
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  readOnly
                  value={plaintextKey}
                  data-testid="plaintext-api-key-value"
                  className="w-full p-2.5 bg-slate-900 text-emerald-400 font-mono text-xs rounded-lg select-all border border-slate-800"
                />
                <Button
                  type="button"
                  onClick={handleCopyKey}
                  className="bg-brand-primary text-white text-xs shrink-0 font-semibold"
                  data-testid="copy-key-btn"
                >
                  {copied ? bi('✓ Copied!', '✓ কপি হয়েছে!') : bi('Copy', 'কপি করুন')}
                </Button>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <Button
                type="button"
                onClick={handleCloseShowOnceDialog}
                className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs"
                data-testid="close-show-once-dialog-btn"
              >
                {bi('I have saved it (Close Window)', 'আমি এটি সংরক্ষণ করেছি (উইন্ডো বন্ধ করুন)')}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Instant Revocation Confirmation */}
      {selectedKeyForRevoke && (
        <Modal
          isOpen={isRevokeModalOpen}
          onClose={() => setIsRevokeModalOpen(false)}
          title={bi(
            `Revoke API Key - ${selectedKeyForRevoke.name}`,
            `এপিআই কি বাতিল - ${selectedKeyForRevoke.name}`,
          )}
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-700 leading-relaxed">
              {locale === 'bn' ? (
                <>
                  আপনি কি নিশ্চিত যে{' '}
                  <span className="font-bold text-slate-900">{selectedKeyForRevoke.name}</span> (
                  {selectedKeyForRevoke.keyPrefix}...) তাৎক্ষণিকভাবে বাতিল (Revoke) করতে চান? এটি
                  বাতিল করলে এই কি ব্যবহারকারী সমস্ত ডিভাইস বা ইন্টিগ্রেশন থেকে আর কোনো রিকোয়েস্ট সফল হবে
                  না।
                </>
              ) : (
                <>
                  Are you sure you want to immediately revoke{' '}
                  <span className="font-bold text-slate-900">{selectedKeyForRevoke.name}</span> (
                  {selectedKeyForRevoke.keyPrefix}...)? Once revoked, any device or integration
                  using this key will no longer be able to authenticate requests.
                </>
              )}
            </p>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsRevokeModalOpen(false)}
                className="text-slate-600 border-slate-300 text-xs"
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleConfirmRevoke()}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs"
              >
                {isSubmitting
                  ? bi('Revoking...', 'বাতিল হচ্ছে...')
                  : bi('Yes, Revoke Immediately', 'হ্যাঁ, নিশ্চিত বাতিল করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

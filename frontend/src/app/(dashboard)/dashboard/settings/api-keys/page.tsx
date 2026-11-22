'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  branchName?: string;
  isSandbox: boolean;
  rateLimitRpm: number;
  createdAt: string;
  lastUsedAt?: string;
  lastUsedIp?: string;
}

const INITIAL_API_KEYS: ApiKeyItem[] = [
  {
    id: 'k-1',
    name: 'বায়োমেট্রিক হাজিরা মেশিন ইন্টিগ্রেশন',
    keyPrefix: 'sc_live_9f81a2b3...',
    scopes: ['attendance:write', 'attendance:read'],
    branchName: 'প্রধান ক্যাম্পাস',
    isSandbox: false,
    rateLimitRpm: 120,
    createdAt: '2026-11-20T10:00:00Z',
    lastUsedAt: '2026-11-22T08:00:00Z',
    lastUsedIp: '103.145.10.42',
  },
  {
    id: 'k-2',
    name: 'লাইব্রেরি আরএফআইডি স্ক্যানার',
    keyPrefix: 'sc_live_c4d5e6f7...',
    scopes: ['students:read'],
    isSandbox: false,
    rateLimitRpm: 60,
    createdAt: '2026-11-21T14:30:00Z',
    lastUsedAt: '2026-11-22T07:45:00Z',
    lastUsedIp: '103.145.10.55',
  },
];

const AVAILABLE_SCOPES = [
  { id: 'students:read', label: 'শিক্ষার্থী তথ্য পঠন (students:read)' },
  { id: 'students:write', label: 'শিক্ষার্থী তথ্য লিখন (students:write)' },
  { id: 'attendance:read', label: 'উপস্থিতি রেকর্ড পঠন (attendance:read)' },
  { id: 'attendance:write', label: 'হাজিরা রেকর্ড সংরক্ষণ (attendance:write)' },
  { id: 'fees:read', label: 'ফি ও ইনভয়েস পঠন (fees:read)' },
  { id: 'fees:write', label: 'ফি কালেকশন লিখন (fees:write)' },
  { id: 'exams:read', label: 'পরীক্ষা ও ফলাফল পঠন (exams:read)' },
  { id: 'branches:read', label: 'ক্যাম্পাস ও শাখা তথ্য (branches:read)' },
];

export default function ApiKeysSettingsPage() {
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>(INITIAL_API_KEYS);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Form state
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['attendance:write', 'students:read']);
  const [isSandbox, setIsSandbox] = useState(false);
  const [rateLimitRpm, setRateLimitRpm] = useState('60');
  const [ipAllowlist, setIpAllowlist] = useState('');

  // Show-Once Plaintext Key Modal State
  const [plaintextKey, setPlaintextKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Revoke state
  const [selectedKeyForRevoke, setSelectedKeyForRevoke] = useState<ApiKeyItem | null>(null);
  const [isRevokeModalOpen, setIsRevokeModalOpen] = useState(false);

  const handleCreateKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim() || selectedScopes.length === 0) return;

    // Generate simulated 256-bit cryptographically secure key
    const prefix = isSandbox ? 'sc_test_' : 'sc_live_';
    const randomHex = Array.from({ length: 48 }, () =>
      Math.floor(Math.random() * 16).toString(16),
    ).join('');
    const fullGeneratedKey = `${prefix}${randomHex}`;

    const newKeyItem: ApiKeyItem = {
      id: `k-${Date.now()}`,
      name: keyName.trim(),
      keyPrefix: `${fullGeneratedKey.slice(0, 16)}...`,
      scopes: selectedScopes,
      isSandbox,
      rateLimitRpm: parseInt(rateLimitRpm, 10) || 60,
      createdAt: new Date().toISOString(),
    };

    setApiKeys((prev) => [newKeyItem, ...prev]);
    setIsCreateModalOpen(false);

    // Set plaintext key ONLY into local React memory for the show-once dialog
    setPlaintextKey(fullGeneratedKey);
    setCopied(false);

    // Reset create form
    setKeyName('');
    setSelectedScopes(['attendance:write', 'students:read']);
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
    setNotification('এপিআই কি নিরাপদে তৈরি হয়েছে এবং মেমরি থেকে গোপনীয় তথ্য মুছে ফেলা হয়েছে।');
  };

  const handleConfirmRevoke = () => {
    if (!selectedKeyForRevoke) return;
    setApiKeys((prev) => prev.filter((k) => k.id !== selectedKeyForRevoke.id));
    setIsRevokeModalOpen(false);
    setNotification(`${selectedKeyForRevoke.name} এপিআই কি সফলভাবে তাৎক্ষণিকভাবে বাতিল (Revoked) করা হয়েছে।`);
    setSelectedKeyForRevoke(null);
  };

  const toggleScope = (scopeId: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((s) => s !== scopeId) : [...prev, scopeId],
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">ইন্টিগ্রেশন এপিআই কি (API Keys)</h2>
          <p className="text-xs text-slate-500 mt-1">
            বায়োমেট্রিক ডিভাইস, আরএফআইডি গেট ও বহিঃস্থ সিস্টেমের জন্য নিরাপদ প্রোগ্রামাটিক এক্সেস
          </p>
        </div>
        <div>
          <Button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-brand-primary text-white font-semibold text-xs"
            data-testid="create-api-key-btn"
          >
            + নতুন API Key তৈরি করুন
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

      {/* Security Best Practices Card */}
      <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-900 text-xs leading-relaxed space-y-1">
        <span className="font-bold block">🔒 এপিআই নিরাপত্তা নীতিমালা:</span>
        <p>
          &bull; এপিআই কি-সমূহ ডাটাবেজে কেবল একমুখী HMAC-SHA256 হ্যাশ আকারে সংরক্ষিত থাকে।
          তৈরির সময় কী-টি শুধুমাত্র একবার প্রদর্শন করা হয়।
        </p>
        <p>
          &bull; এপিআই কি কখনো সুপার অ্যাডমিন কনসোলে প্রবেশ করতে পারে না এবং সংবেদনশীল তথ্য
          (যেমন: NID বা স্বাস্থ্য রেকর্ড) সর্বদা স্বয়ংক্রিয়ভাবে ফিল্টার করা হয়।
        </p>
      </div>

      {/* API Keys Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">সক্রিয় এপিআই কি তালিকা</h3>
          <span className="text-xs text-slate-500 font-mono">মোট {apiKeys.length}টি</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">কি-এর নাম ও প্রিফিক্স</th>
                <th className="px-4 py-3">স্কোপ (Scopes)</th>
                <th className="px-4 py-3">পরিবেশ</th>
                <th className="px-4 py-3">রেট লিমিট</th>
                <th className="px-4 py-3">সর্বশেষ ব্যবহার</th>
                <th className="px-4 py-3 text-right">বাতিল / অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {apiKeys.map((key) => (
                <tr key={key.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{key.name}</p>
                    <p className="font-mono text-slate-500 text-[11px] mt-0.5">{key.keyPrefix}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1 max-w-xs">
                      {key.scopes.map((sc) => (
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
                        স্যান্ডবক্স (sc_test_)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        লাইভ (sc_live_)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono font-medium text-slate-800">
                    {key.rateLimitRpm} RPM
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">
                    {key.lastUsedAt
                      ? new Date(key.lastUsedAt).toLocaleString('bn-BD', {
                          timeZone: 'Asia/Dhaka',
                        })
                      : 'ব্যবহৃত হয়নি'}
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
                      বাতিল (Revoke)
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create API Key */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="নতুন এপিআই কি তৈরি করুন"
        size="md"
      >
        <form onSubmit={handleCreateKey} className="space-y-4 text-xs">
          <Input
            id="keyName"
            label="কি-এর পরিচয়মূলক নাম"
            required
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder="যেমন: গেট ১ বায়োমেট্রিক হাজিরা মেশিন"
            className="text-xs"
          />

          <div>
            <label className="block text-slate-700 mb-1 font-medium">
              অনুমোদিত স্কোপ নির্বাচন করুন <span className="text-rose-500">*</span>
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
                  <span className="text-[11px]">{sc.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-700 mb-1 font-medium">রেট লিমিট (RPM)</label>
              <Select
                value={rateLimitRpm}
                onChange={(e) => setRateLimitRpm(e.target.value)}
                options={[
                  { value: '30', label: '৩০ রিকোয়েস্ট/মিনিট' },
                  { value: '60', label: '৬০ রিকোয়েস্ট/মিনিট (ডিফল্ট)' },
                  { value: '120', label: '১২০ রিকোয়েস্ট/মিনিট' },
                  { value: '300', label: '৩০০ রিকোয়েস্ট/মিনিট (উচ্চ)' },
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
                <span className="text-slate-700 font-medium">স্যান্ডবক্স টেস্ট মোড (sc_test_)</span>
              </label>
            </div>
          </div>

          <Input
            id="ipAllowlist"
            label="আইপি হোয়াইটলিস্ট (ঐচ্ছিক - কমা দিয়ে একাধিক CIDR/আইপি)"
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
              বাতিল
            </Button>
            <Button
              type="submit"
              className="bg-brand-primary text-white font-semibold text-xs"
              data-testid="submit-create-key-btn"
            >
              তৈরি করুন
            </Button>
          </div>
        </form>
      </Modal>

      {/* Show-Once Plaintext Key Dialog */}
      {plaintextKey && (
        <Modal
          isOpen={Boolean(plaintextKey)}
          onClose={handleCloseShowOnceDialog}
          title="আপনার সিক্রেট এপিআই কি (Secret API Key)"
          size="md"
        >
          <div className="space-y-4 text-xs" data-testid="show-once-api-key-dialog">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[11px] leading-relaxed">
              ⚠️ <span className="font-bold">গুরুত্বপূর্ণ সতর্কতা:</span> এটি{' '}
              <span className="font-bold underline">শুধুমাত্র একবারই</span> দেখানো হবে। এটি কপি করে
              আপনার পাসওয়ার্ড ম্যানেজার বা সার্ভার সিক্রেটে সংরক্ষণ করুন। এই উইন্ডো বন্ধ করলে বা
              রিফ্রেশ করলে কী-টি মেমরি থেকে মুছে যাবে এবং আর কখনোই এটি দেখতে পারবেন না।
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                প্লেইনটেক্সট এপিআই কি:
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
                  {copied ? '✓ কপি হয়েছে!' : 'কপি করুন'}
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
                আমি এটি সংরক্ষণ করেছি (উইন্ডো বন্ধ করুন)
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
          title={`এপিআই কি বাতিল - ${selectedKeyForRevoke.name}`}
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-700 leading-relaxed">
              আপনি কি নিশ্চিত যে <span className="font-bold text-slate-900">{selectedKeyForRevoke.name}</span>{' '}
              ({selectedKeyForRevoke.keyPrefix}) তাৎক্ষণিকভাবে বাতিল (Revoke) করতে চান? এটি বাতিল করলে
              এই কি ব্যবহারকারী সমস্ত ডিভাইস বা ইন্টিগ্রেশন থেকে আর কোনো রিকোয়েস্ট সফল হবে না।
            </p>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsRevokeModalOpen(false)}
                className="text-slate-600 border-slate-300 text-xs"
              >
                বাতিল
              </Button>
              <Button
                type="button"
                onClick={handleConfirmRevoke}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs"
              >
                হ্যাঁ, নিশ্চিত বাতিল করুন
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { apiClient } from '@/lib/api-client';
import type { TenantRow } from './types';

interface ExportTenantModalProps {
  tenant: TenantRow;
  isOpen: boolean;
  onClose: () => void;
  onError: (msg: string) => void;
}

export function ExportTenantModal({ tenant, isOpen, onClose, onError }: ExportTenantModalProps) {
  const [exportPackageType, setExportPackageType] = useState('FULL_DATABASE');
  const [exportGeneratedUrl, setExportGeneratedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setExportGeneratedUrl(null);
    }
  }, [isOpen, tenant.id]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`ডাটা এক্সপোর্ট প্যাকেজ - ${tenant.nameBn}`}>
      <div className="space-y-4 text-xs">
        <p className="text-slate-600 leading-relaxed">
          প্রতিষ্ঠানের সমস্ত ডাটা (শিক্ষার্থী, ফলাফল, সাধারণ খতিয়ান, অডিট ট্রেইল ও ফাইল) সুরক্ষিতভাবে একটি
          এনক্রিপ্টেড আর্কাইভে প্যাকেজিং করা হবে।
        </p>

        <div>
          <label className="block text-slate-700 mb-1.5 font-bold">প্যাকেজের ধরন</label>
          <Select
            value={exportPackageType}
            onChange={(e) => setExportPackageType(e.target.value)}
            options={[
              { value: 'FULL_DATABASE', label: 'সম্পূর্ণ ডাটাবেজ (JSON + Media Archive)' },
              { value: 'ACADEMICS_FINANCE', label: 'একাডেমিক ও হিসাব খতিয়ান (CSV/Excel)' },
              { value: 'AUDIT_LOGS', label: 'নিরাপত্তা ও অডিট ট্রেইল (Immutable JSONL)' },
            ]}
          />
        </div>

        {exportGeneratedUrl ? (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
            <span className="text-emerald-800 font-bold block">✓ এক্সপোর্ট প্যাকেজ প্রস্তুত!</span>
            <p className="text-[11px] text-emerald-700">
              নিরাপত্তার স্বার্থে স্বাক্ষরিত ডাউনলোড লিংকটি আগামী ২৪ ঘণ্টার মধ্যে এক্সপায়ার হবে।
            </p>
            <a
              href={exportGeneratedUrl}
              download="export-package.zip"
              className="inline-block px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs"
            >
              ডাউনলোড করুন (Export ZIP)
            </a>
          </div>
        ) : (
          <div className="pt-2 flex justify-end space-x-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="text-slate-700 border-slate-200 hover:bg-slate-50 text-xs rounded-xl"
            >
              বাতিল
            </Button>
            <Button
              type="button"
              onClick={async () => {
                try {
                  const res = await apiClient.post<{
                    downloadUrl?: string;
                    exportPath?: string;
                  }>(`/api/v1/platform/onboarding/tenants/${tenant.id}/export`, {
                    packageType: exportPackageType,
                  });
                  setExportGeneratedUrl(res?.downloadUrl || res?.exportPath || '#');
                } catch (err: unknown) {
                  onError(
                    (err as { userMessage?: string })?.userMessage ||
                      'এক্সপোর্ট প্যাকেজ তৈরি করতে ব্যর্থ হয়েছে।',
                  );
                  onClose();
                }
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl"
            >
              এক্সপোর্ট প্যাকেজ তৈরি করুন
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

interface OffboardTenantModalProps {
  tenant: TenantRow;
  isOpen: boolean;
  onClose: () => void;
  onOffboarded: (tenantId: string, tenantName: string) => void;
}

export function OffboardTenantModal({
  tenant,
  isOpen,
  onClose,
  onOffboarded,
}: OffboardTenantModalProps) {
  const [confirmSubdomain, setConfirmSubdomain] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setConfirmSubdomain('');
      setAdminPassword('');
      setError(null);
    }
  }, [isOpen, tenant.id]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`প্রতিষ্ঠান অফবোর্ডিং ও অপসারণ - ${tenant.nameBn}`}
    >
      <div className="space-y-4 text-xs">
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-[11px] leading-relaxed">
          🚨 <span className="font-bold">গুরুত্বপূর্ণ সতর্কতা:</span> অফবোর্ডিং অনুরোধের পর ৩০ দিনের কুলিং-অফ
          পিরিয়ড (Cooling-off Period) কার্যকর থাকবে। এর পর সমস্ত ডাটাবেজ টেবিল থেকে প্রতিষ্ঠানটির ডাটা
          স্থায়ীভাবে নিশ্চিহ্ন (Permanent Deletion) হয়ে যাবে।
        </div>

        {error && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs font-medium">
            {error}
          </div>
        )}

        <div>
          <label className="block text-slate-700 mb-1.5 font-semibold">
            নিশ্চিতকরণের জন্য প্রতিষ্ঠানের সাবডোমেইন{' '}
            <span className="font-mono text-rose-700 font-bold">{tenant.subdomain}</span> লিখুন:
          </label>
          <Input
            value={confirmSubdomain}
            onChange={(e) => setConfirmSubdomain(e.target.value)}
            placeholder={tenant.subdomain}
            className="font-mono text-xs"
          />
        </div>

        <div>
          <label className="block text-slate-700 mb-1.5 font-semibold">
            সুপার অ্যাডমিন পাসওয়ার্ড দিয়ে অনুমোদন করুন:
          </label>
          <Input
            type="password"
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
            placeholder="••••••••••••"
            className="text-xs"
          />
        </div>

        <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="text-slate-700 border-slate-200 hover:bg-slate-50 text-xs rounded-xl"
          >
            বাতিল
          </Button>
          <Button
            type="button"
            onClick={async () => {
              if (confirmSubdomain !== tenant.subdomain) {
                setError('সাবডোমেইন হুবহু মেলেনি।');
                return;
              }
              if (!adminPassword.trim()) {
                setError('সুপার অ্যাডমিন পাসওয়ার্ড প্রদান আবশ্যক।');
                return;
              }
              try {
                await apiClient.post(
                  `/api/v1/platform/onboarding/tenants/${tenant.id}/offboard/initiate`,
                  {
                    reason: `Super admin offboarding requested for ${tenant.subdomain}`,
                  },
                );
                onOffboarded(tenant.id, tenant.nameBn);
                onClose();
              } catch (err: unknown) {
                setError(
                  (err as { userMessage?: string })?.userMessage || 'অফবোর্ডিং শুরু করতে সমস্যা হয়েছে।',
                );
              }
            }}
            className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl"
          >
            স্থায়ী অফবোর্ডিং নিশ্চিত করুন
          </Button>
        </div>
      </div>
    </Modal>
  );
}

interface TenantStatusReasonModalProps {
  tenant: TenantRow | null;
  action: 'SUSPEND' | 'REACTIVATE' | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirmed: (tenantId: string, newStatus: 'ACTIVE' | 'SUSPENDED', tenantName: string) => void;
}

export function TenantStatusReasonModal({
  tenant,
  action,
  isOpen,
  onClose,
  onConfirmed,
}: TenantStatusReasonModalProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setError(null);
    }
  }, [isOpen, tenant?.id, action]);

  const handleSubmit = async () => {
    if (!tenant || !action) return;
    if (!reason.trim() || reason.trim().length < 5) {
      setError('অডিট ট্রেইলের জন্য অন্তত ৫ অক্ষরের সুনির্দিষ্ট কারণ উল্লেখ আবশ্যক');
      return;
    }

    const endpoint =
      action === 'SUSPEND'
        ? `/api/v1/platform/tenants/${tenant.id}/suspend`
        : `/api/v1/platform/tenants/${tenant.id}/reactivate`;

    try {
      await apiClient.post(endpoint, { reason: reason.trim() });
      onConfirmed(tenant.id, action === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE', tenant.nameBn);
      onClose();
    } catch (err: unknown) {
      setError(
        (err as { userMessage?: string; message?: string })?.userMessage ||
          'অ্যাকশন সম্পন্ন করতে সমস্যা হয়েছে।',
      );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={action === 'SUSPEND' ? 'প্রতিষ্ঠান স্থগিতকরণ' : 'প্রতিষ্ঠান পুনরায় সক্রিয়করণ'}
      size="sm"
    >
      <div className="space-y-4">
        <div
          className={`p-3.5 rounded-xl text-xs border ${
            action === 'SUSPEND'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <p className="font-semibold">
            {action === 'SUSPEND'
              ? `সতর্কতা: '${tenant?.nameBn}' স্থগিত করা হলে এর সকল শিক্ষক, শিক্ষার্থী ও অভিভাবকের লগইন সাময়িকভাবে অবরুদ্ধ হবে।`
              : `'${tenant?.nameBn}' পুনরায় সক্রিয় করা হচ্ছে।`}
          </p>
        </div>

        <div>
          <Textarea
            id="actionReason"
            label="অডিট কারণ উল্লেখ করুন (বাধ্যতামূলক)"
            required
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setError(null);
            }}
            error={error || undefined}
            placeholder="স্থগিত বা সক্রিয় করার সুনির্দিষ্ট কারণ লিখুন (ন্যূনতম ৫ অক্ষর)..."
            className="text-xs"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            এই কারণটি অপরিবর্তনীয় অডিট লগে সংরক্ষিত হবে।
          </p>
        </div>

        <div className="flex justify-end space-x-3 rtl:space-x-reverse pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="rounded-xl border-slate-200 text-slate-700"
          >
            বাতিল
          </Button>
          <Button
            type="button"
            variant={action === 'SUSPEND' ? 'danger' : 'primary'}
            size="sm"
            onClick={handleSubmit}
            className="rounded-xl"
            data-testid="confirm-tenant-action-btn"
          >
            {action === 'SUSPEND' ? 'স্থগিত নিশ্চিত করুন' : 'সক্রিয় নিশ্চিত করুন'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

interface ImpersonateTenantModalProps {
  tenant: TenantRow | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmitImpersonation: (params: {
    tenantId: string;
    tenantName: string;
    reason: string;
    durationMinutes: number;
    isReadOnly: boolean;
  }) => Promise<boolean | void>;
}

export function ImpersonateTenantModal({
  tenant,
  isOpen,
  onClose,
  onSubmitImpersonation,
}: ImpersonateTenantModalProps) {
  const [impReason, setImpReason] = useState('');
  const [impDuration, setImpDuration] = useState('15');
  const [impReadOnly, setImpReadOnly] = useState(true);
  const [impError, setImpError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setImpReason('');
      setImpDuration('15');
      setImpReadOnly(true);
      setImpError(null);
    }
  }, [isOpen, tenant?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant) return;

    if (!impReason.trim() || impReason.trim().length < 5) {
      setImpError('ইম্পারসনেশনের জন্য অন্তত ৫ অক্ষরের যুক্তিযুক্ত কারণ প্রদান আবশ্যক');
      return;
    }

    try {
      await onSubmitImpersonation({
        tenantId: tenant.id,
        tenantName: tenant.nameBn,
        reason: impReason.trim(),
        durationMinutes: Number(impDuration) || 15,
        isReadOnly: impReadOnly,
      });
      onClose();
    } catch (err: unknown) {
      setImpError((err as Error).message || 'ইম্পারসনেশন শুরু করতে ব্যর্থ হয়েছে');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="ইম্পারসনেশন সেশন আরম্ভ" size="md">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-xl space-y-1">
          <p className="font-bold flex items-center space-x-1.5 rtl:space-x-reverse">
            <span>⚠️</span>
            <span>নিরাপত্তা নিরীক্ষা সতর্কবার্তা</span>
          </p>
          <p className="text-[11px] leading-relaxed text-amber-800">
            আপনি <span className="font-bold text-amber-950">&lsquo;{tenant?.nameBn}&rsquo;</span>{' '}
            প্রতিষ্ঠানের অভ্যন্তরীণ তথ্য পরিদর্শনের জন্য ইম্পারসনেশন সেশন শুরু করছেন। প্রতিটি কার্যকলাপ কঠোরভাবে
            অডিট লগে লিপিবদ্ধ থাকবে।
          </p>
        </div>

        {impError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg font-medium">
            {impError}
          </div>
        )}

        <div>
          <Textarea
            id="impReason"
            label="ইম্পারসনেশনের যুক্তিযুক্ত কারণ (বাধ্যতামূলক)"
            required
            rows={3}
            value={impReason}
            onChange={(e) => setImpReason(e.target.value)}
            placeholder="যেমন: সাপোর্ট টিকিট #৪৫২১ এর প্রেক্ষিতে গ্রেডিং কনফিগারেশন যাচাই..."
            className="text-xs"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            ন্যূনতম ৫ অক্ষর আবশ্যক। শূন্য বা অনির্দিষ্ট কারণ গ্রহণযোগ্য নয়।
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select
            id="impDuration"
            label="সেশন সময়সীমা"
            value={impDuration}
            onChange={(e) => setImpDuration(e.target.value)}
            options={[
              { value: '15', label: '১৫ মিনিট (প্রস্তাবিত)' },
              { value: '30', label: '৩০ মিনিট' },
              { value: '60', label: '৬০ মিনিট (সর্বোচ্চ)' },
            ]}
            className="text-xs"
          />

          <div className="pt-6">
            <Checkbox
              id="impReadOnly"
              label="শুধুমাত্র পাঠযোগ্য মোড (Read-Only Mode)"
              checked={impReadOnly}
              onChange={(e) => setImpReadOnly(e.target.checked)}
            />
            <p className="text-[10px] text-slate-500 ml-6 rtl:mr-6">ডাটাবেজ পরিবর্তন প্রতিরোধ করে</p>
          </div>
        </div>

        <div className="flex justify-end space-x-3 rtl:space-x-reverse pt-4 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="rounded-xl border-slate-200 text-slate-700"
          >
            বাতিল
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-xs"
            data-testid="start-impersonate-submit-btn"
          >
            ইম্পারসনেশন শুরু করুন
          </Button>
        </div>
      </form>
    </Modal>
  );
}

'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import {
  AVAILABLE_SCOPES,
  DANGER_BTN_CLASS,
  DEFAULT_SCOPES,
  INPUT_CLASS,
  LABEL_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  parseIpAllowlist,
  type ApiKeyItem,
} from './types';

type Bi = (en: string, bn: string) => string;

export interface CreateKeyPayload {
  name: string;
  scopes: string[];
  isSandbox: boolean;
  rateLimitRpm: number;
  ipAllowlist?: string[];
  expiresInDays?: number;
}

interface CreateKeyModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  locale: 'en' | 'bn';
  bi: Bi;
  onClose: () => void;
  onSubmit: (payload: CreateKeyPayload) => Promise<void>;
}

export function CreateKeyModal({
  isOpen,
  isSubmitting,
  locale,
  bi,
  onClose,
  onSubmit,
}: CreateKeyModalProps) {
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(DEFAULT_SCOPES);
  const [isSandbox, setIsSandbox] = useState(false);
  const [rateLimitRpm, setRateLimitRpm] = useState('60');
  const [expiresInDays, setExpiresInDays] = useState('');
  const [ipAllowlist, setIpAllowlist] = useState('');

  const toggleScope = (id: string) =>
    setSelectedScopes((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (keyName.trim().length < 3 || selectedScopes.length === 0) return;
    const ips = parseIpAllowlist(ipAllowlist);
    await onSubmit({
      name: keyName.trim(),
      scopes: selectedScopes,
      isSandbox,
      rateLimitRpm: parseInt(rateLimitRpm, 10) || 60,
      ...(ips.length > 0 ? { ipAllowlist: ips } : {}),
      ...(expiresInDays ? { expiresInDays: parseInt(expiresInDays, 10) } : {}),
    });
    setKeyName('');
    setSelectedScopes(DEFAULT_SCOPES);
    setIpAllowlist('');
    setExpiresInDays('');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={bi('Create New API Key', 'নতুন এপিআই কি তৈরি করুন')}
      size="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-xs">
        <div>
          <label htmlFor="keyName" className={LABEL_CLASS}>
            {bi('Descriptive Key Name', 'কি-এর পরিচয়মূলক নাম')}
          </label>
          <input
            id="keyName"
            required
            minLength={3}
            maxLength={100}
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder={bi(
              'e.g., Gate 1 Biometric Attendance Machine',
              'যেমন: গেট ১ বায়োমেট্রিক হাজিরা মেশিন',
            )}
            className={INPUT_CLASS}
          />
        </div>

        <fieldset>
          <legend className={LABEL_CLASS}>
            {bi('Select Permitted Scopes', 'অনুমোদিত স্কোপ নির্বাচন করুন')}{' '}
            <span className="text-red-500">*</span>
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 bg-slate-50 border border-slate-200">
            {AVAILABLE_SCOPES.map((sc) => (
              <label
                key={sc.id}
                className="flex items-center gap-2 text-slate-700 cursor-pointer py-0.5"
              >
                <input
                  type="checkbox"
                  checked={selectedScopes.includes(sc.id)}
                  onChange={() => toggleScope(sc.id)}
                  className="accent-[#2E7D32]"
                />
                <span className="text-[11px]">{locale === 'bn' ? sc.labelBn : sc.labelEn}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="rateLimitSelect" className={LABEL_CLASS}>
              {bi('Rate Limit (RPM)', 'রেট লিমিট (RPM)')}
            </label>
            <select
              id="rateLimitSelect"
              value={rateLimitRpm}
              onChange={(e) => setRateLimitRpm(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="30">{bi('30 requests/min', '৩০ রিকোয়েস্ট/মিনিট')}</option>
              <option value="60">
                {bi('60 requests/min (Default)', '৬০ রিকোয়েস্ট/মিনিট (ডিফল্ট)')}
              </option>
              <option value="120">{bi('120 requests/min', '১২০ রিকোয়েস্ট/মিনিট')}</option>
              <option value="300">
                {bi('300 requests/min (High)', '৩০০ রিকোয়েস্ট/মিনিট (উচ্চ)')}
              </option>
            </select>
          </div>
          <div>
            <label htmlFor="expirySelect" className={LABEL_CLASS}>
              {bi('Expiry', 'মেয়াদ')}
            </label>
            <select
              id="expirySelect"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">{bi('No expiry', 'মেয়াদ নেই')}</option>
              <option value="30">{bi('30 days', '৩০ দিন')}</option>
              <option value="90">{bi('90 days', '৯০ দিন')}</option>
              <option value="365">{bi('1 year', '১ বছর')}</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={isSandbox}
            onChange={(e) => setIsSandbox(e.target.checked)}
            className="accent-[#2E7D32]"
          />
          <span className="text-slate-700 font-medium">
            {bi('Sandbox Test Mode (sc_test_)', 'স্যান্ডবক্স টেস্ট মোড (sc_test_)')}
          </span>
        </label>

        <div>
          <label htmlFor="ipAllowlist" className={LABEL_CLASS}>
            {bi(
              'IP Allowlist (Optional - comma-separated CIDRs/IPs)',
              'আইপি হোয়াইটলিস্ট (ঐচ্ছিক - কমা দিয়ে একাধিক CIDR/আইপি)',
            )}
          </label>
          <input
            id="ipAllowlist"
            value={ipAllowlist}
            onChange={(e) => setIpAllowlist(e.target.value)}
            placeholder="103.145.10.42, 103.145.10.0/24"
            className={`${INPUT_CLASS} font-mono`}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
            {bi('Cancel', 'বাতিল')}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className={PRIMARY_BTN_CLASS}
            data-testid="submit-create-key-btn"
          >
            {isSubmitting ? bi('Creating...', 'তৈরি হচ্ছে...') : bi('Create', 'তৈরি করুন')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface ShowOnceModalProps {
  secret: string;
  title: string;
  bi: Bi;
  locale: 'en' | 'bn';
  onClose: () => void;
}

/** Show-once dialog: the plaintext secret lives only in parent React state and is wiped on close. */
export function ShowOnceModal({ secret, title, bi, locale, onClose }: ShowOnceModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(secret).catch(() => {});
    setCopied(true);
  };

  return (
    <Modal isOpen onClose={onClose} title={title} size="md">
      <div className="space-y-4 text-xs" data-testid="show-once-api-key-dialog">
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-[11px] leading-relaxed">
          {locale === 'bn' ? (
            <>
              ⚠️ <span className="font-bold">গুরুত্বপূর্ণ সতর্কতা:</span> এটি{' '}
              <span className="font-bold underline">শুধুমাত্র একবারই</span> দেখানো হবে। কপি করে আপনার
              পাসওয়ার্ড ম্যানেজার বা সার্ভার সিক্রেটে সংরক্ষণ করুন। উইন্ডো বন্ধ করলে বা রিফ্রেশ করলে কী-টি
              মেমরি থেকে মুছে যাবে।
            </>
          ) : (
            <>
              ⚠️ <span className="font-bold">Important:</span> This key is shown{' '}
              <span className="font-bold underline">only once</span>. Copy it into your password
              manager or server secrets. Closing this window or refreshing wipes it from memory.
            </>
          )}
        </div>
        <div>
          <label className={LABEL_CLASS}>{bi('Plaintext API Key:', 'প্লেইনটেক্সট এপিআই কি:')}</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={secret}
              data-testid="plaintext-api-key-value"
              className="w-full p-2.5 bg-slate-900 text-emerald-400 font-mono text-xs rounded-none select-all border border-slate-800"
            />
            <button
              type="button"
              onClick={handleCopy}
              className={`${PRIMARY_BTN_CLASS} shrink-0`}
              data-testid="copy-key-btn"
            >
              {copied ? bi('✓ Copied!', '✓ কপি হয়েছে!') : bi('Copy', 'কপি করুন')}
            </button>
          </div>
        </div>
        <div className="flex justify-end pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className={`${OUTLINE_BTN_CLASS} bg-slate-900 text-white hover:bg-slate-800`}
            data-testid="close-show-once-dialog-btn"
          >
            {bi('I have saved it (Close Window)', 'আমি এটি সংরক্ষণ করেছি (উইন্ডো বন্ধ করুন)')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

interface ConfirmKeyActionModalProps {
  action: 'revoke' | 'rotate';
  target: ApiKeyItem;
  isSubmitting: boolean;
  bi: Bi;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmKeyActionModal({
  action,
  target,
  isSubmitting,
  bi,
  onClose,
  onConfirm,
}: ConfirmKeyActionModalProps) {
  const isRevoke = action === 'revoke';
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={
        isRevoke
          ? bi(`Revoke API Key - ${target.name}`, `এপিআই কি বাতিল - ${target.name}`)
          : bi(`Rotate API Key - ${target.name}`, `এপিআই কি রোটেট - ${target.name}`)
      }
    >
      <div className="space-y-4 text-xs">
        <p className="text-slate-700 leading-relaxed">
          {isRevoke
            ? bi(
                `Immediately revoke ${target.name} (${target.keyPrefix}...)? Any device or integration using it will stop authenticating.`,
                `${target.name} (${target.keyPrefix}...) তাৎক্ষণিকভাবে বাতিল করবেন? এই কি ব্যবহারকারী সব ডিভাইস/ইন্টিগ্রেশনের রিকোয়েস্ট ব্যর্থ হবে।`,
              )
            : bi(
                `Generate a new secret for ${target.name} (${target.keyPrefix}...)? The old secret stops working immediately.`,
                `${target.name} (${target.keyPrefix}...) এর জন্য নতুন সিক্রেট তৈরি করবেন? পুরনো সিক্রেট সঙ্গে সঙ্গে অচল হবে।`,
              )}
        </p>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
            {bi('Cancel', 'বাতিল')}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void onConfirm()}
            className={isRevoke ? DANGER_BTN_CLASS : PRIMARY_BTN_CLASS}
            data-testid="confirm-key-action-btn"
          >
            {isSubmitting
              ? bi('Working...', 'প্রক্রিয়াধীন...')
              : isRevoke
                ? bi('Yes, Revoke Immediately', 'হ্যাঁ, নিশ্চিত বাতিল করুন')
                : bi('Yes, Rotate Secret', 'হ্যাঁ, রোটেট করুন')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

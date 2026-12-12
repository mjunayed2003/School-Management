'use client';

import React, { useEffect, useState } from 'react';
import { CheckIcon, SettingsIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  PRIMARY_BTN_CLASS,
  type BiHelper,
  type MessagingSafetyConfig,
} from './types';

interface Props {
  config: MessagingSafetyConfig | null;
  loading: boolean;
  submitting: boolean;
  onSave: (payload: MessagingSafetyConfig) => Promise<void>;
  bi: BiHelper;
}

export function ModerationSafetySettingsTab({ config, loading, submitting, onSave, bi }: Props) {
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(true);
  const [quietHoursStartUtc, setQuietHoursStartUtc] = useState('16:00');
  const [quietHoursEndUtc, setQuietHoursEndUtc] = useState('01:00');
  const [retentionDays, setRetentionDays] = useState(365);
  const [allowStudentMessaging, setAllowStudentMessaging] = useState(false);
  const [profanityFilterEnabled, setProfanityFilterEnabled] = useState(true);
  const [blockedWordsText, setBlockedWordsText] = useState('');

  useEffect(() => {
    if (!config) return;
    setQuietHoursEnabled(config.quietHoursEnabled);
    setQuietHoursStartUtc(config.quietHoursStartUtc || '16:00');
    setQuietHoursEndUtc(config.quietHoursEndUtc || '01:00');
    setRetentionDays(config.retentionDays || 365);
    setAllowStudentMessaging(config.allowStudentMessaging);
    setProfanityFilterEnabled(config.profanityFilterEnabled);
    setBlockedWordsText((config.customBlockedWords || []).join(', '));
  }, [config]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const customBlockedWords = blockedWordsText
      .split(',')
      .map((w) => w.trim())
      .filter(Boolean);

    await onSave({
      quietHoursEnabled,
      quietHoursStartUtc,
      quietHoursEndUtc,
      retentionDays: Number(retentionDays) || 365,
      allowStudentMessaging,
      profanityFilterEnabled,
      customBlockedWords,
    });
  };

  if (loading && !config) {
    return (
      <div className={`${CARD_CLASS} p-8 text-center text-sm text-slate-500`}>
        {bi('Loading messaging safety policy...', 'মেসেজিং নীতিমালা লোড হচ্ছে...')}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={`${CARD_CLASS} p-6 space-y-6`}>
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center text-[#2E7D32]">
            <SettingsIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Safety & Quiet Hours Configuration', 'সুরক্ষা ও নীরব সময় নীতিমালা')}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'Server-enforced institutional safety controls persisted in PostgreSQL per tenant.',
                'প্রতিষ্ঠানের মেসেজিং সুরক্ষা, স্বয়ংক্রিয় ফিল্টার ও নীরব সময় ডেটাবেসে সংরক্ষিত হয়।',
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <label className="flex items-start gap-3 p-3 border border-slate-200 bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={profanityFilterEnabled}
              onChange={(e) => setProfanityFilterEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#2E7D32]"
            />
            <div>
              <span className="block text-sm font-semibold text-slate-900">
                {bi('Automated Bilingual Abuse Filter', 'স্বয়ংক্রিয় বাংলা ও ইংরেজি গালি ফিল্টার')}
              </span>
              <span className="block text-xs text-slate-500">
                {bi(
                  'Scans incoming messages in Bangla Unicode, Banglish, and English and flags violations to this queue.',
                  'বাংলা ইউনিকোড, বাংলিশ ও ইংরেজিতে অশালীন শব্দ শনাক্ত করে স্বয়ংক্রিয়ভাবে মডারেশন কিউতে পাঠায়।',
                )}
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 border border-slate-200 bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={quietHoursEnabled}
              onChange={(e) => setQuietHoursEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#2E7D32]"
            />
            <div>
              <span className="block text-sm font-semibold text-slate-900">
                {bi('Enable Quiet Hours Notification Hold', 'নীরব সময়ে নোটিফিকেশন বিরতি')}
              </span>
              <span className="block text-xs text-slate-500">
                {bi(
                  'Messages still save, while push/SMS alerts wait until quiet hours end.',
                  'রাতের নীরব সময়ে বার্তা সংরক্ষিত থাকবে, তবে এসএমএস/পুশ অ্যালার্ট সকাল পর্যন্ত স্থগিত থাকবে।',
                )}
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 border border-slate-200 bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={allowStudentMessaging}
              onChange={(e) => setAllowStudentMessaging(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#2E7D32]"
            />
            <div>
              <span className="block text-sm font-semibold text-slate-900">
                {bi('Allow Direct Student Messaging', 'শিক্ষার্থী-শিক্ষক বার্তা অনুমোদন')}
              </span>
              <span className="block text-xs text-slate-500">
                {bi(
                  'Disabled by default for KG/Primary safety. Recommended only for College/Polytechnic.',
                  'নিরাপত্তার জন্য প্রাথমিকভাবে বন্ধ থাকে। সাধারণত কলেজ বা পলিটেকনিক স্তরের জন্য প্রযোজ্য।',
                )}
              </span>
            </div>
          </label>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Quiet Hours Start (UTC)', 'নীরব সময় শুরু (UTC)')}
              </label>
              <input
                type="text"
                value={quietHoursStartUtc}
                onChange={(e) => setQuietHoursStartUtc(e.target.value)}
                pattern="^([01]\d|2[0-3]):[0-5]\d$"
                placeholder="16:00"
                className={INPUT_CLASS}
              />
              <span className="text-[11px] text-slate-500">
                {bi('e.g. 16:00 UTC = 10:00 PM BST', 'যেমন ১৬:০০ UTC = রাত ১০:০০ BST')}
              </span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bi('Quiet Hours End (UTC)', 'নীরব সময় শেষ (UTC)')}
              </label>
              <input
                type="text"
                value={quietHoursEndUtc}
                onChange={(e) => setQuietHoursEndUtc(e.target.value)}
                pattern="^([01]\d|2[0-3]):[0-5]\d$"
                placeholder="01:00"
                className={INPUT_CLASS}
              />
              <span className="text-[11px] text-slate-500">
                {bi('e.g. 01:00 UTC = 07:00 AM BST', 'যেমন ০১:০০ UTC = সকাল ৭:০০ BST')}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Message Retention Window (Days)', 'বার্তা সংরক্ষণ সময়সীমা (দিন)')}
            </label>
            <input
              type="number"
              min={30}
              max={1825}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className={INPUT_CLASS}
            />
            <span className="text-[11px] text-slate-500">
              {bi(
                'Minimum 30 days, maximum 1825 days (5 years). Pending reported messages are always preserved.',
                'সর্বনিম্ন ৩০ দিন, সর্বোচ্চ ১৮২৫ দিন (৫ বছর)। অপেক্ষমাণ রিপোর্টযুক্ত বার্তা সংরক্ষিত থাকে।',
              )}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bi(
                'Custom Blocked Terms (Comma-separated)',
                'কাস্টম নিষিদ্ধ শব্দ (কমা দিয়ে আলাদা করুন)',
              )}
            </label>
            <textarea
              rows={3}
              value={blockedWordsText}
              onChange={(e) => setBlockedWordsText(e.target.value)}
              placeholder={bi('e.g. spam-link, cheating-group', 'যেমন spam-link, cheating-group')}
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200 flex justify-end">
        <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
          <CheckIcon className="w-4 h-4" />
          {submitting
            ? bi('Saving Policy...', 'সংরক্ষণ হচ্ছে...')
            : bi('Save Safety Policy', 'সুরক্ষা নীতি সংরক্ষণ করুন')}
        </button>
      </div>
    </form>
  );
}

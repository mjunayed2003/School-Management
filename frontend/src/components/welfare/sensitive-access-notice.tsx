'use client';

import React from 'react';
import { ShieldCheckIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface SensitiveAccessNoticeProps {
  moduleName?: string;
  className?: string;
}

/**
 * Notice banner displayed on all Restricted-class welfare screens
 * reminding staff that every view is permanently logged to the welfare access audit trail.
 */
export function SensitiveAccessNotice({ moduleName, className = '' }: SensitiveAccessNoticeProps) {
  const { bi } = useDashboardI18n();
  const resolvedModule = moduleName ?? bi('Sensitive', 'সংবেদনশীল');

  return (
    <div
      role="note"
      aria-label={bi('Audit Access Warning', 'অডিট অ্যাক্সেস সতর্কতা')}
      className={`rounded-none border border-amber-300 bg-amber-50/90 p-3.5 text-amber-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex items-start gap-3 ${className}`}
    >
      <div className="flex-shrink-0 pt-0.5 text-amber-800" aria-hidden="true">
        <ShieldCheckIcon className="w-5 h-5" />
      </div>
      <div className="flex-1 text-xs sm:text-sm">
        <p className="font-semibold text-amber-950 flex items-center gap-2 flex-wrap">
          <span>
            {bi(`${resolvedModule} Data & Audit Notice:`, `${resolvedModule} তথ্য ও অডিট সতর্কতা:`)}
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded-none border border-amber-300 text-[11px] font-bold bg-amber-100 text-amber-900 uppercase tracking-wide">
            {bi('Access Logged', 'অ্যাক্সেস লগ করা হচ্ছে')}
          </span>
        </p>
        <p className="mt-1 text-amber-800 leading-relaxed">
          {bi(
            'Every view and query on this screen is permanently recorded in the institution welfare audit log (including user ID, timestamp, IP address, and reason code). Unauthorized viewing or sharing of information is punishable by law.',
            'এই স্ক্রিনের প্রতিটি পরিদর্শন এবং তথ্য অনুসন্ধান প্রতিষ্ঠানের ডেডিকেটেড ওয়েলফেয়ার অডিট লগে (ইউজার আইডি, সময়, আইপি ঠিকানা ও কারণ কোডসহ) স্থায়ীভাবে লিপিবদ্ধ হচ্ছে। অননুমোদিত দেখা বা তথ্য শেয়ার করা আইনত দণ্ডনীয়।',
          )}
        </p>
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import { CARD_CLASS, DANGER_BTN_CLASS, OUTLINE_BTN_CLASS, type ApiKeyItem } from './types';

interface ApiKeysTableProps {
  apiKeys: ApiKeyItem[];
  isLoading: boolean;
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
  onRotate: (key: ApiKeyItem) => void;
  onRevoke: (key: ApiKeyItem) => void;
}

export function ApiKeysTable({
  apiKeys,
  isLoading,
  locale,
  bi,
  onRotate,
  onRevoke,
}: ApiKeysTableProps) {
  const dateLocale = locale === 'bn' ? 'bn-BD' : 'en-US';
  const fmt = (iso: string) => new Date(iso).toLocaleString(dateLocale, { timeZone: 'Asia/Dhaka' });

  return (
    <div className={`${CARD_CLASS} overflow-hidden`}>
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
              'No active API keys yet. Use the create button above to generate one.',
              'এখনো কোনো সক্রিয় এপিআই কি তৈরি করা হয়নি। উপরের বাটন থেকে নতুন তৈরি করুন।',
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
                <th className="px-4 py-3">{bi('Expires', 'মেয়াদ')}</th>
                <th className="px-4 py-3">{bi('Last Used', 'সর্বশেষ ব্যবহার')}</th>
                <th className="px-4 py-3 text-right">{bi('Actions', 'অ্যাকশন')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {apiKeys.map((key) => {
                const expired = key.expiresAt ? new Date(key.expiresAt) < new Date() : false;
                return (
                  <tr key={key.id} className="hover:bg-[#EDF7EE]/50">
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
                            className="px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-700 font-mono border border-slate-200"
                          >
                            {sc}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {key.isSandbox ? (
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {bi('Sandbox (sc_test_)', 'স্যান্ডবক্স (sc_test_)')}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
                          {bi('Live (sc_live_)', 'লাইভ (sc_live_)')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-slate-800">
                      {key.rateLimitRpm} RPM
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {key.expiresAt ? (
                        <span className={expired ? 'text-red-600 font-semibold' : ''}>
                          {expired ? bi('Expired', 'মেয়াদোত্তীর্ণ') : fmt(key.expiresAt)}
                        </span>
                      ) : (
                        bi('No expiry', 'মেয়াদ নেই')
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {key.lastUsedAt ? fmt(key.lastUsedAt) : bi('Never used', 'ব্যবহৃত হয়নি')}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => onRotate(key)}
                        className={OUTLINE_BTN_CLASS}
                        data-testid={`rotate-key-${key.id}`}
                      >
                        {bi('Rotate', 'রোটেট')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRevoke(key)}
                        className={DANGER_BTN_CLASS}
                        data-testid={`revoke-key-${key.id}`}
                      >
                        {bi('Revoke', 'বাতিল (Revoke)')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

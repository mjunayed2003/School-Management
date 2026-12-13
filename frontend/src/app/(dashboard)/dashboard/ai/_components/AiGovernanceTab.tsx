'use client';

import React, { useEffect, useState } from 'react';
import {
  CARD_CLASS,
  INPUT_CLASS,
  PRIMARY_BTN_CLASS,
  type AiTenantSettings,
  type AiUsageSummary,
  type BiHelper,
} from './types';

interface Props {
  settings: AiTenantSettings | null;
  usage: AiUsageSummary | null;
  saving: boolean;
  onSaveSettings: (payload: AiTenantSettings) => Promise<void>;
  bi: BiHelper;
}

export function AiGovernanceTab({ settings, usage, saving, onSaveSettings, bi }: Props) {
  const [isAiEnabled, setIsAiEnabled] = useState(settings?.isAiEnabled ?? true);
  const [isRiskIndicatorEnabled, setIsRiskIndicatorEnabled] = useState(
    settings?.isRiskIndicatorEnabled ?? true,
  );
  const [monthlyCostCapUsdCents, setMonthlyCostCapUsdCents] = useState(
    String(settings?.monthlyCostCapUsdCents ?? 2500),
  );
  const [rateLimitPerMinute, setRateLimitPerMinute] = useState(
    String(settings?.rateLimitPerMinute ?? 30),
  );

  useEffect(() => {
    if (!settings) return;
    setIsAiEnabled(settings.isAiEnabled);
    setIsRiskIndicatorEnabled(settings.isRiskIndicatorEnabled);
    setMonthlyCostCapUsdCents(String(settings.monthlyCostCapUsdCents));
    setRateLimitPerMinute(String(settings.rateLimitPerMinute));
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings({
      isAiEnabled,
      isRiskIndicatorEnabled,
      monthlyCostCapUsdCents: Math.min(
        100000,
        Math.max(100, Number(monthlyCostCapUsdCents) || 2500),
      ),
      rateLimitPerMinute: Math.min(120, Math.max(1, Number(rateLimitPerMinute) || 30)),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className={`lg:col-span-6 ${CARD_CLASS} p-5 space-y-4`}
      >
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Institution AI Governance & Limits', 'প্রতিষ্ঠানের এআই সীমা ও নিয়ন্ত্রণ')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Configure monthly USD spend caps, rate limits, and feature opt-ins.',
              'মাসিক খরচ সীমা, প্রতি মিনিটে রিকোয়েস্ট সীমা ও অনুমোদন নির্ধারণ করুন।',
            )}
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={isAiEnabled}
            onChange={(e) => setIsAiEnabled(e.target.checked)}
            className="w-4 h-4 accent-[#2E7D32]"
          />
          <span>{bi('Enable AI Draft Generators', 'এআই ড্রাফট জেনারেটর সক্রিয় রাখুন')}</span>
        </label>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={isRiskIndicatorEnabled}
            onChange={(e) => setIsRiskIndicatorEnabled(e.target.checked)}
            className="w-4 h-4 accent-[#2E7D32]"
          />
          <span>
            {bi(
              'Enable In-Process Student Risk Indicators',
              'ইন-প্রসেস শিক্ষার্থী ঝুঁকি নির্দেশক সক্রিয় রাখুন',
            )}
          </span>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="ai-cost-cap"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Monthly Cost Cap (USD Cents)', 'মাসিক খরচ সীমা (সেন্ট)')}
            </label>
            <input
              id="ai-cost-cap"
              type="number"
              min={100}
              max={100000}
              value={monthlyCostCapUsdCents}
              onChange={(e) => setMonthlyCostCapUsdCents(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="ai-rate-limit"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Rate Limit (Req/Min)', 'হার সীমা (প্রতি মিনিটে)')}
            </label>
            <input
              id="ai-rate-limit"
              type="number"
              min={1}
              max={120}
              value={rateLimitPerMinute}
              onChange={(e) => setRateLimitPerMinute(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-200">
          <button type="submit" disabled={saving} className={PRIMARY_BTN_CLASS}>
            {saving
              ? bi('Saving Settings...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save AI Settings', 'এআই সেটিংস সংরক্ষণ করুন')}
          </button>
        </div>
      </form>

      <div className={`lg:col-span-6 ${CARD_CLASS} p-5 space-y-4`}>
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Monthly Usage Accounting', 'মাসিক এআই ব্যবহারের হিসাব')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Token accounting only — zero student personal prompts stored.',
              'শুধুমাত্র টোকেন হিসাব রাখা হয় — কোনো ব্যক্তিগত প্রম্পট সংরক্ষিত হয় না।',
            )}
          </p>
        </div>

        {usage ? (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200">
              <p className="text-slate-500 uppercase font-semibold">{bi('Billing Month', 'মাস')}</p>
              <p className="mt-1 font-mono font-bold text-slate-900 text-sm">
                {usage.currentMonth}
              </p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200">
              <p className="text-slate-500 uppercase font-semibold">
                {bi('Total Requests', 'মোট রিকোয়েস্ট')}
              </p>
              <p className="mt-1 font-mono font-bold text-slate-900 text-sm">
                {usage.totalRequests}
              </p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200">
              <p className="text-slate-500 uppercase font-semibold">
                {bi('Total Tokens', 'মোট টোকেন')}
              </p>
              <p className="mt-1 font-mono font-bold text-slate-900 text-sm">{usage.totalTokens}</p>
            </div>
            <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/25">
              <p className="text-[#2E7D32] uppercase font-semibold">
                {bi('Spent USD', 'ব্যয়িত খরচ')}
              </p>
              <p className="mt-1 font-mono font-bold text-[#2E7D32] text-sm">
                ${(usage.totalCostUsdCents / 100).toFixed(2)}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            {bi('Usage metrics unavailable.', 'তথ্য পাওয়া যায়নি।')}
          </p>
        )}
      </div>
    </div>
  );
}

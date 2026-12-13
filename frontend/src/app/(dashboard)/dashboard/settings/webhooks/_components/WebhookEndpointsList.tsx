'use client';

import React from 'react';
import { CARD_CLASS, OUTLINE_BTN_CLASS, type WebhookEndpointItem } from './types';

interface WebhookEndpointsListProps {
  endpoints: WebhookEndpointItem[];
  isLoading: boolean;
  isSubmitting: boolean;
  testingEndpointId: string | null;
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
  onTest: (ep: WebhookEndpointItem) => void;
  onRotate: (ep: WebhookEndpointItem) => void;
  onToggleActive: (ep: WebhookEndpointItem) => void;
}

export function WebhookEndpointsList({
  endpoints,
  isLoading,
  isSubmitting,
  testingEndpointId,
  locale,
  bi,
  onTest,
  onRotate,
  onToggleActive,
}: WebhookEndpointsListProps) {
  const dateLocale = locale === 'bn' ? 'bn-BD' : 'en-US';

  if (isLoading) {
    return (
      <div className={`${CARD_CLASS} p-8 text-center text-xs text-slate-500`}>
        {bi('Loading webhook endpoints...', 'ওয়েবহুক এন্ডপয়েন্ট লোড হচ্ছে...')}
      </div>
    );
  }

  if (endpoints.length === 0) {
    return (
      <div className={`${CARD_CLASS} p-8 text-center text-xs text-slate-500`}>
        {bi(
          'No webhook endpoints registered yet. Click "+ New Webhook Endpoint" to add one.',
          'এখনো কোনো ওয়েবহুক এন্ডপয়েন্ট নিবন্ধিত হয়নি। নতুন যোগ করতে "+ নতুন ওয়েবহুক এন্ডপয়েন্ট" ক্লিক করুন।',
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      {endpoints.map((ep) => (
        <div key={ep.id} className={`${CARD_CLASS} p-5 space-y-3`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-mono text-xs font-bold text-[#2E7D32] block truncate max-w-lg">
                {ep.url}
              </span>
              {ep.description ? (
                <p className="text-xs text-slate-600 mt-0.5">{ep.description}</p>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              {ep.isActive ? (
                <span className="px-2.5 py-0.5 text-[10px] font-bold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
                  {bi('Active', 'সক্রিয় (Active)')}
                </span>
              ) : (
                <span className="px-2.5 py-0.5 text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                  {bi('Disabled', 'নিষ্ক্রিয় (Disabled)')}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {(ep.events ?? []).map((evt) => (
              <span
                key={evt}
                className="px-2 py-0.5 text-[10px] bg-slate-100 text-slate-700 font-mono border border-slate-200"
              >
                {evt}
              </span>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-3 border-t border-slate-100 gap-2">
            <span className="text-[11px] text-slate-500 font-mono">
              {bi('Registered:', 'নিবন্ধন:')}{' '}
              {new Date(ep.createdAt).toLocaleDateString(dateLocale, { timeZone: 'Asia/Dhaka' })}{' '}
              &bull; {bi('Failures:', 'ব্যর্থতা:')} {ep.failureCount}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={testingEndpointId === ep.id || !ep.isActive}
                onClick={() => onTest(ep)}
                data-testid={`test-webhook-${ep.id}`}
                className={`${OUTLINE_BTN_CLASS} border-[#2E7D32]/40 text-[#2E7D32] hover:bg-[#EDF7EE]`}
              >
                {testingEndpointId === ep.id
                  ? bi('Sending test...', 'টেস্ট পাঠানো হচ্ছে...')
                  : bi('Send Test Event', 'টেস্ট ইভেন্ট পাঠান')}
              </button>
              <button
                type="button"
                onClick={() => onRotate(ep)}
                data-testid={`rotate-webhook-${ep.id}`}
                className={OUTLINE_BTN_CLASS}
              >
                {bi('Rotate Secret', 'সিক্রেট রোটেট')}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onToggleActive(ep)}
                data-testid={`toggle-webhook-${ep.id}`}
                className={OUTLINE_BTN_CLASS}
              >
                {ep.isActive ? bi('Disable', 'নিষ্ক্রিয় করুন') : bi('Enable', 'সক্রিয় করুন')}
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

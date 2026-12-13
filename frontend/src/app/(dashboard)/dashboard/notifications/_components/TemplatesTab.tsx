'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  PRIMARY_BTN_CLASS,
  calculateSmsSegments,
  type SmsTemplateItem,
} from './types';

interface TemplatesTabProps {
  templates: SmsTemplateItem[];
  bi: (en: string, bn: string) => string;
  onOpenCreate: () => void;
}

export function TemplatesTab({ templates, bi, onOpenCreate }: TemplatesTabProps) {
  const [calculatorText, setCalculatorText] = useState('');
  const { isUnicode, charCount, segmentsCount } = calculateSmsSegments(calculatorText);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Template List */}
      <div className={`${CARD_CLASS} p-5 space-y-4`}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Approved Notification Templates', 'অনুমোদিত নোটিফিকেশন টেমপ্লেট')}
          </h2>
          <Can permission="notification.send">
            <button
              type="button"
              onClick={onOpenCreate}
              className={PRIMARY_BTN_CLASS}
              data-testid="new-template-btn"
            >
              {bi('+ New Template', '+ নতুন টেমপ্লেট')}
            </button>
          </Can>
        </div>

        {templates.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            {bi(
              'No notification templates created yet.',
              'এখনো কোনো নোটিফিকেশন টেমপ্লেট তৈরি করা হয়নি।',
            )}
          </p>
        ) : (
          <div className="space-y-3">
            {templates.map((tpl) => (
              <div key={tpl.id} className="p-4 border border-slate-200 bg-slate-50/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900">
                    {tpl.title || tpl.code}{' '}
                    <span className="text-[10px] font-mono text-slate-500">v{tpl.version}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5">
                      {tpl.channel}
                    </span>
                    <span className="text-[10px] font-mono bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30 px-1.5 py-0.5">
                      {tpl.language.toUpperCase()}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-700 font-mono leading-relaxed bg-white p-2.5 border border-slate-200">
                  {tpl.body}
                </p>
                {(tpl.allowedVariables ?? []).length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                    <span>{bi('Variables:', 'ভেরিয়েবল:')}</span>
                    {tpl.allowedVariables.map((v, i) => (
                      <span
                        key={i}
                        className="font-mono bg-slate-100 text-slate-800 border border-slate-200 px-1.5 py-0.5"
                      >
                        {`{{${v}}}`}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Unicode Segment Calculator */}
      <div className={`${CARD_CLASS} p-5 space-y-4`}>
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              'Bangla Unicode Segment Calculator',
              'বাংলা ইউনিকোড সেগমেন্ট হিসাবক (Segment Calculator)',
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Bangla messages use UCS-2 encoding (70 chars for 1st segment, 67 chars per subsequent segment)',
              'বাংলা বার্তা UCS-2 এনকোডিংয়ে গণিত হয় (১ম মেসেজ ৭০ অক্ষর, পরবর্তী প্রতি মেসেজ ৬৭ অক্ষর)',
            )}
          </p>
        </div>

        <div>
          <label htmlFor="smsSegmentCalc" className={LABEL_CLASS}>
            {bi('Enter Sample Message', 'পরীক্ষামূলক বার্তা লিখুন')}
          </label>
          <textarea
            id="smsSegmentCalc"
            rows={4}
            value={calculatorText}
            onChange={(e) => setCalculatorText(e.target.value)}
            placeholder={bi(
              'Type a Bangla or English SMS here to count segments...',
              'সেগমেন্ট হিসাব করতে এখানে বাংলা বা ইংরেজি এসএমএস লিখুন...',
            )}
            className={INPUT_CLASS}
          />
        </div>

        <div className="p-4 bg-slate-50 border border-slate-200 grid grid-cols-3 gap-3 text-center">
          <div>
            <span className="text-xs text-slate-500 block">
              {bi('Total Characters', 'মোট অক্ষর')}
            </span>
            <span className="text-lg font-mono font-bold text-slate-900" data-testid="calc-chars">
              {charCount}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">{bi('Message Mode', 'বার্তা মোড')}</span>
            <span
              className={`text-xs font-bold ${isUnicode ? 'text-amber-700' : 'text-[#2E7D32]'}`}
              data-testid="calc-mode"
            >
              {isUnicode
                ? bi('Unicode (Bangla)', 'ইউনিকোড (বাংলা)')
                : bi('GSM-7 (English)', 'GSM-7 (ইংরেজি)')}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">
              {bi('SMS Segments', 'এসএমএস সেগমেন্ট')}
            </span>
            <span
              className="text-lg font-mono font-bold text-[#2E7D32]"
              data-testid="calc-segments"
            >
              {bi(`${segmentsCount} seg`, `${segmentsCount} টি`)}
            </span>
          </div>
        </div>

        <div className="text-[11px] bg-amber-50 p-3 border border-amber-200 text-amber-900 flex items-start gap-2">
          <AlertTriangleIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            {bi(
              'Sending a message longer than one segment deducts credits for multiple SMS.',
              'একটি সেগমেন্টের অতিরিক্ত দীর্ঘ বার্তা পাঠালে একাধিক এসএমএসের ক্রেডিট কাটা হবে।',
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

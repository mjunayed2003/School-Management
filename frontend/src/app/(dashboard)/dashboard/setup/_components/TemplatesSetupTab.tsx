'use client';

import React from 'react';
import { CheckCircleIcon, FileTextIcon, InfoIcon } from '@/components/ui/icons';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  formatDhakaDate,
  type BiHelper,
  type Level,
  type PlanUpgradeRequestItem,
  type TemplateCode,
  type TemplatePreviewData,
} from './types';

interface Props {
  locale: string;
  levels: Level[];
  userInstitutionType?: string | undefined;
  selectedTemplate: TemplateCode;
  onSelectTemplate: (code: TemplateCode) => void;
  templatePreview: TemplatePreviewData | null;
  loadingPreview: boolean;
  planRequests: PlanUpgradeRequestItem[];
  isApplyingTemplate: boolean;
  onRequestApplyTemplate: () => void;
  onOpenPlanRequest: (code: TemplateCode) => void;
  bi: BiHelper;
}

export function TemplatesSetupTab({
  locale,
  levels,
  userInstitutionType,
  selectedTemplate,
  onSelectTemplate,
  templatePreview,
  loadingPreview,
  planRequests,
  isApplyingTemplate,
  onRequestApplyTemplate,
  onOpenPlanRequest,
  bi,
}: Props) {
  const catalog: Array<{ id: TemplateCode; name: string; desc: string }> = [
    {
      id: 'SCHOOL',
      name: bi('General School', 'সাধারণ স্কুল (General School)'),
      desc: bi(
        'Class 1 to 10, NCTB Curriculum, Bangla & English',
        '১ম হতে ১০ম শ্রেণি, NCTB কারিকুলাম, বাংলা ও ইংরেজি',
      ),
    },
    {
      id: 'MADRASA',
      name: bi('Madrasa / Dakhil', 'মাদ্রাসা (Madrasa / Dakhil)'),
      desc: bi(
        'Ebtedayee & Dakhil levels, Arabic & Islamic Studies',
        'ইবতেদায়ি ও দাখিল স্তর, আরবি ও ইসলামিক স্টাডিজ',
      ),
    },
    {
      id: 'COLLEGE',
      name: bi('HSC College', 'উচ্চ মাধ্যমিক কলেজ (HSC College)'),
      desc: bi(
        'Class XI & XII, Science / Humanities / Business',
        'একাদশ ও দ্বাদশ শ্রেণি, বিজ্ঞান/মানবিক/ব্যবসায়',
      ),
    },
    {
      id: 'KG',
      name: bi('KG School', 'কিন্ডারগার্টেন (KG School)'),
      desc: bi(
        'Play, Nursery & KG 1–2 pre-primary levels',
        'প্লে, নার্সারি ও কেজি ১-২ প্রাক-প্রাথমিক স্তর',
      ),
    },
    {
      id: 'POLYTECHNIC',
      name: bi('Polytechnic (BTEB)', 'কারিগরি / পলিটেকনিক (BTEB)'),
      desc: bi(
        'Diploma in Engineering, Technical Board & Semesters',
        'ডিপ্লোমা ইন ইঞ্জিনিয়ারিং, কারিগরি বোর্ড ও সেমিস্টার',
      ),
    },
  ];

  const evaluateTemplateStatus = (tplId: TemplateCode) => {
    let activeCount = 0;
    if (tplId === 'KG') {
      activeCount = levels.filter((l) =>
        ['PLAY', 'NURSERY', 'KG'].includes(l.code.toUpperCase()),
      ).length;
    } else if (tplId === 'SCHOOL') {
      activeCount = levels.filter((l) => l.code.toUpperCase().startsWith('CLS-')).length;
    } else if (tplId === 'MADRASA') {
      activeCount = levels.filter((l) =>
        ['IBT-', 'DKH-', 'ALM-', 'EBT-', 'DAK-'].some((p) => l.code.toUpperCase().startsWith(p)),
      ).length;
    } else if (tplId === 'COLLEGE') {
      activeCount = levels.filter((l) =>
        ['HSC-', 'DEG-', 'HON-'].some((p) => l.code.toUpperCase().startsWith(p)),
      ).length;
    } else if (tplId === 'POLYTECHNIC') {
      activeCount = levels.filter((l) =>
        ['SEM-', 'DIP-'].some((p) => l.code.toUpperCase().startsWith(p)),
      ).length;
    }
    const isActive = activeCount > 0 || userInstitutionType === tplId;
    return { activeCount, isActive };
  };

  const selectedStatus = evaluateTemplateStatus(selectedTemplate);

  return (
    <div className={`${CARD_CLASS} p-6 space-y-6`}>
      <div>
        <h2 className="text-base font-bold text-slate-900">
          {bi(
            'Bangladeshi Education Curriculum Templates',
            'বাংলাদেশি শিক্ষাব্যবস্থার কারিকুলাম টেমপ্লেট',
          )}
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          {bi(
            'Apply verified board templates from the backend template catalog cleanly without duplicating existing levels or subjects.',
            'বাংলাদেশ শিক্ষা বোর্ড ও কারিগরি বোর্ডের প্রমিত টেমপ্লেটগুলো সার্ভার থেকে প্রিভিউ ও প্রয়োগ করুন।',
          )}
        </p>
      </div>

      {/* Template Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {catalog.map((tpl) => {
          const { activeCount, isActive } = evaluateTemplateStatus(tpl.id);
          const isSelected = selectedTemplate === tpl.id;
          const pendingReq = planRequests.find(
            (r) => r.requestedType === tpl.id && r.status === 'PENDING',
          );

          return (
            <div
              key={tpl.id}
              onClick={() => onSelectTemplate(tpl.id)}
              className={`p-4 border-2 cursor-pointer transition-colors flex flex-col justify-between rounded-none ${
                isSelected
                  ? 'border-[#2E7D32] bg-[#EDF7EE]'
                  : isActive
                    ? 'border-[#2E7D32]/30 bg-white hover:border-[#2E7D32]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="font-bold text-sm text-slate-900 leading-snug">{tpl.name}</span>
                  <input
                    type="radio"
                    name="templateRadio"
                    checked={isSelected}
                    onChange={() => onSelectTemplate(tpl.id)}
                    className="accent-[#2E7D32] mt-0.5 shrink-0"
                  />
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{tpl.desc}</p>
              </div>

              <div className="mt-4 pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
                {isActive ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#EDF7EE] text-[#2E7D32] text-[10px] font-bold border border-[#2E7D32]/25">
                    <CheckCircleIcon className="w-3 h-3" />
                    {bi('Active', 'সক্রিয়')} {activeCount > 0 ? `(${activeCount})` : ''}
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500 font-medium">
                    {pendingReq ? bi('Requested', 'অনুরোধকৃত') : bi('Inactive', 'নিষ্ক্রিয়')}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Backend Preview of Selected Template */}
      <div className="border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {bi('Live Template Blueprint:', 'টেমপ্লেট কাঠামোর বিবরণ:')} {selectedTemplate}
            </h3>
          </div>
          {loadingPreview && (
            <span className="text-xs text-slate-500">
              {bi('Loading blueprint...', 'ব্লুপ্রিন্ট লোড হচ্ছে...')}
            </span>
          )}
        </div>

        {templatePreview ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-white border border-slate-200 p-3 space-y-1.5">
              <p className="font-bold text-slate-800">
                {bi('Classes / Levels', 'শ্রেণি সমূহ')} ({templatePreview.levels?.length ?? 0})
              </p>
              <div className="flex flex-wrap gap-1">
                {(templatePreview.levels ?? []).slice(0, 12).map((lvl) => (
                  <span
                    key={lvl.code}
                    className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 text-[11px] text-slate-700"
                  >
                    {locale === 'bn' ? lvl.nameBn || lvl.name : lvl.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 p-3 space-y-1.5">
              <p className="font-bold text-slate-800">
                {bi('Core Subjects', 'মূল বিষয়সমূহ')} ({templatePreview.subjects?.length ?? 0})
              </p>
              <div className="flex flex-wrap gap-1">
                {(templatePreview.subjects ?? []).slice(0, 10).map((sub) => (
                  <span
                    key={sub.code}
                    className="px-1.5 py-0.5 bg-[#EDF7EE] border border-[#2E7D32]/20 text-[11px] text-[#2E7D32]"
                  >
                    {locale === 'bn'
                      ? sub.nameBn || sub.nameEn || sub.name
                      : sub.nameEn || sub.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 p-3 space-y-1.5">
              <p className="font-bold text-slate-800">
                {bi('Default Shifts', 'প্রাথমিক শিফট')} ({templatePreview.shifts?.length ?? 0})
              </p>
              <ul className="space-y-1 text-slate-600">
                {(templatePreview.shifts ?? []).map((sh) => (
                  <li key={sh.name}>
                    {sh.name} ({sh.startTime} – {sh.endTime})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <InfoIcon className="w-4 h-4" />
            <span>
              {bi(
                'Select a template card to inspect classes, subjects, and shifts from the backend catalog.',
                'টেমপ্লেট কার্ড নির্বাচন করে নির্ধারিত শ্রেণি ও বিষয় দেখুন।',
              )}
            </span>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenPlanRequest(selectedTemplate)}
          className={OUTLINE_BTN_CLASS}
        >
          {bi('Request Plan Upgrade / Multi-Branch Access', 'প্ল্যান আপগ্রেড অনুরোধ পাঠান')}
        </button>

        <button
          type="button"
          disabled={isApplyingTemplate}
          onClick={onRequestApplyTemplate}
          className={PRIMARY_BTN_CLASS}
        >
          {isApplyingTemplate
            ? bi('Applying...', 'প্রয়োগ হচ্ছে...')
            : selectedStatus.isActive
              ? bi(`Sync "${selectedTemplate}" Template`, `"${selectedTemplate}" টেমপ্লেট সিঙ্ক করুন`)
              : bi(
                  `Apply "${selectedTemplate}" Template`,
                  `"${selectedTemplate}" টেমপ্লেট প্রয়োগ করুন`,
                )}
        </button>
      </div>

      {/* Plan Upgrade Request History */}
      {planRequests.length > 0 && (
        <div className="border-t border-slate-200 pt-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            {bi('Recent Plan Upgrade Requests', 'সাম্প্রতিক প্ল্যান আপগ্রেড অনুরোধ')}
          </h3>
          <div className="divide-y divide-slate-200 border border-slate-200">
            {planRequests.map((req) => (
              <div
                key={req.id}
                className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900">{req.requestedType}</span>
                  {req.reason && <span className="text-slate-600 ml-2">— {req.reason}</span>}
                  {req.reviewNote && (
                    <p className="text-[11px] text-slate-500 mt-0.5">{req.reviewNote}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">{formatDhakaDate(req.createdAt)}</span>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold border ${
                      req.status === 'APPROVED'
                        ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/25'
                        : req.status === 'REJECTED'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

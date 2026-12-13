'use client';

import React from 'react';
import {
  CheckCircleIcon,
  FileTextIcon,
  SettingsIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import {
  CARD_CLASS,
  type ExamFormFillup,
  type FormFillupWindow,
  type SubjectCombination,
} from './types';

interface FormFillupSummaryCardsProps {
  bi: (en: string, bn: string) => string;
  forms: ExamFormFillup[];
  windows: FormFillupWindow[];
  combinations: SubjectCombination[];
}

export function FormFillupSummaryCards({
  bi,
  forms,
  windows,
  combinations,
}: FormFillupSummaryCardsProps) {
  const pendingCount = forms.filter((f) => f.status === 'SUBMITTED').length;
  const admitIssuedCount = forms.filter(
    (f) => f.status === 'ADMIT_ISSUED' || Boolean(f.admitCard?.id),
  ).length;
  const publishedWindows = windows.filter((w) => w.isPublished).length;

  const cards = [
    {
      label: bi('Total Submissions', 'মোট ফর্ম আবেদন'),
      value: forms.length,
      hint: bi('Active term records', 'বর্তমান সেশনের আবেদন'),
      icon: <FileTextIcon className="w-4 h-4 text-[#2E7D32]" />,
      accent: 'border-l-4 border-l-[#2E7D32]',
    },
    {
      label: bi('Pending Review', 'যাচাইয়ের অপেক্ষায়'),
      value: pendingCount,
      hint: bi('Requires staff approval', 'কর্মকর্তার অনুমোদন প্রয়োজন'),
      icon: <ShieldCheckIcon className="w-4 h-4 text-amber-700" />,
      accent: 'border-l-4 border-l-amber-500',
    },
    {
      label: bi('Admit Cards Issued', 'ইস্যুকৃত প্রবেশপত্র'),
      value: admitIssuedCount,
      hint: bi('Ready for PDF print', 'PDF ডাউনলোডের জন্য প্রস্তুত'),
      icon: <CheckCircleIcon className="w-4 h-4 text-[#2E7D32]" />,
      accent: 'border-l-4 border-l-emerald-600',
    },
    {
      label: bi('Published Windows & Streams', 'সক্রিয় উইন্ডো ও স্ট্রিম'),
      value: `${publishedWindows} / ${combinations.length}`,
      hint: bi('Windows / Subject groups', 'উইন্ডো / বিষয় গুচ্ছ'),
      icon: <SettingsIcon className="w-4 h-4 text-slate-600" />,
      accent: 'border-l-4 border-l-slate-500',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <div key={card.label} className={`${CARD_CLASS} ${card.accent} p-4`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              {card.label}
            </span>
            {card.icon}
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{card.value}</div>
          <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
        </div>
      ))}
    </div>
  );
}

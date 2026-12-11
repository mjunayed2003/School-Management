'use client';

import React from 'react';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface PeopleHeaderProps {
  actions?: React.ReactNode;
}

export function PeopleHeader({ actions }: PeopleHeaderProps) {
  const { bi } = useDashboardI18n();

  return (
    <div className="bg-white border border-slate-200 rounded-none p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          {bi('Students, Teachers & Guardians Management', 'শিক্ষার্থী, শিক্ষক ও অভিভাবক ব্যবস্থাপনা')}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {bi(
            'Manage student profiles, guide teacher assignments, guardian links, and bulk CSV/XLSX imports.',
            'শিক্ষার্থীর প্রোফাইল, গাইড শিক্ষক নির্ধারণ, অভিভাবক সংযোগ এবং বাল্ক সিএসভি/এক্সেল ইমপোর্ট পরিচালনা করুন।',
          )}
        </p>
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

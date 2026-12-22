'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

interface TenantsFiltersProps {
  search: string;
  typeFilter: string;
  statusFilter: string;
  onSearchChange: (value: string) => void;
  onTypeFilterChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
}

export function TenantsFilters({
  search,
  typeFilter,
  statusFilter,
  onSearchChange,
  onTypeFilterChange,
  onStatusFilterChange,
}: TenantsFiltersProps) {
  return (
    <div className="p-5 bg-white rounded-2xl border border-slate-200/70 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Input
        id="search"
        placeholder="নাম বা সাবডোমেইন অনুসন্ধান..."
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        className="bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 text-xs rounded-xl"
      />

      <Select
        id="typeFilter"
        label=""
        value={typeFilter}
        onChange={(e) => onTypeFilterChange(e.target.value)}
        options={[
          { value: 'ALL', label: 'সকল ধরন (All Types)' },
          { value: 'SCHOOL', label: 'স্কুল (School)' },
          { value: 'MADRASA', label: 'মাদ্রাসা (Madrasa)' },
          { value: 'COLLEGE', label: 'কলেজ (College)' },
          { value: 'POLYTECHNIC', label: 'পলিটেকনিক (Polytechnic)' },
          { value: 'KG', label: 'কিন্ডারগার্টেন (KG)' },
        ]}
        className="bg-slate-50 border-slate-200 text-slate-900 text-xs rounded-xl"
      />

      <Select
        id="statusFilter"
        label=""
        value={statusFilter}
        onChange={(e) => onStatusFilterChange(e.target.value)}
        options={[
          { value: 'ALL', label: 'সকল অবস্থা (All Status)' },
          { value: 'ACTIVE', label: 'শুধুমাত্র সক্রিয় (Active)' },
          { value: 'SUSPENDED', label: 'শুধুমাত্র স্থগিত (Suspended)' },
        ]}
        className="bg-slate-50 border-slate-200 text-slate-900 text-xs rounded-xl"
      />
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { getMemberDisplayName, type LibraryMember, type PersonOption } from './types';

interface LibraryMembersTabProps {
  members: LibraryMember[];
  students: PersonOption[];
  teachers: PersonOption[];
  loading: boolean;
  submitting: boolean;
  searchQuery: string;
  memberTypeFilter: string;
  onSearchQueryChange: (val: string) => void;
  onMemberTypeFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onRegisterMember: (payload: {
    memberType: 'STUDENT' | 'STAFF';
    studentId?: string;
    teacherId?: string;
    maxBooksAllowed: number;
    issueDurationDays: number;
  }) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function LibraryMembersTab({
  members,
  students,
  teachers,
  loading,
  submitting,
  searchQuery,
  memberTypeFilter,
  onSearchQueryChange,
  onMemberTypeFilterChange,
  onApplyFilters,
  onRegisterMember,
  bi,
}: LibraryMembersTabProps) {
  const [memberType, setMemberType] = useState<'STUDENT' | 'STAFF'>('STUDENT');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [maxBooks, setMaxBooks] = useState('3');
  const [durationDays, setDurationDays] = useState('14');

  const effectiveStudentId = selectedStudentId || students[0]?.id || '';
  const effectiveTeacherId = selectedTeacherId || teachers[0]?.id || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = memberType === 'STUDENT' ? effectiveStudentId : effectiveTeacherId;
    if (!targetId) return;
    await onRegisterMember({
      memberType,
      ...(memberType === 'STUDENT'
        ? { studentId: effectiveStudentId }
        : { teacherId: effectiveTeacherId }),
      maxBooksAllowed: Math.max(1, Number(maxBooks) || 3),
      issueDurationDays: Math.max(1, Number(durationDays) || 14),
    });
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['library.manage']}>
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Register Library Member', 'নতুন লাইব্রেরি সদস্য নিবন্ধন করুন')}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {bi(
                'Issue library membership cards and borrowing limits to students or teachers.',
                'শিক্ষার্থী বা শিক্ষকদের জন্য লাইব্রেরি কার্ড ও বই ধার নেওয়ার সীমা নির্ধারণ করুন।',
              )}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Member Type *', 'সদস্যের ধরন *')}
              </label>
              <select
                value={memberType}
                onChange={(e) => setMemberType(e.target.value as 'STUDENT' | 'STAFF')}
                className={INPUT_CLASS}
              >
                <option value="STUDENT">{bi('Student', 'শিক্ষার্থী')}</option>
                <option value="STAFF">{bi('Teacher / Staff', 'শিক্ষক / স্টাফ')}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {memberType === 'STUDENT'
                  ? bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')
                  : bi('Select Teacher *', 'শিক্ষক নির্বাচন করুন *')}
              </label>
              {memberType === 'STUDENT' ? (
                <select
                  required
                  value={effectiveStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {students.length === 0 ? (
                    <option value="">{bi('No students found', 'কোনো শিক্ষার্থী নেই')}</option>
                  ) : (
                    students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nameEn || s.nameBn} {s.studentCode ? `(${s.studentCode})` : ''}
                      </option>
                    ))
                  )}
                </select>
              ) : (
                <select
                  required
                  value={effectiveTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {teachers.length === 0 ? (
                    <option value="">{bi('No teachers found', 'কোনো শিক্ষক নেই')}</option>
                  ) : (
                    teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nameEn || t.nameBn}
                        {t.designation ? ` (${t.designation})` : ''}
                      </option>
                    ))
                  )}
                </select>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Max Books Allowed', 'সর্বোচ্চ বইয়ের কোটা')}
              </label>
              <input
                type="number"
                min="1"
                value={maxBooks}
                onChange={(e) => setMaxBooks(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Loan Duration (Days)', 'ইস্যু মেয়াদ (দিন)')}
              </label>
              <input
                type="number"
                min="1"
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={
              submitting || (memberType === 'STUDENT' ? !effectiveStudentId : !effectiveTeacherId)
            }
            className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? bi('Registering...', 'নিবন্ধন হচ্ছে...')
              : bi('Register Member', 'সদস্য নিবন্ধন করুন')}
          </button>
        </form>
      </Can>

      {/* Registered Members Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Registered Library Members (${members.length})`,
              `নিবন্ধিত লাইব্রেরি সদস্য তালিকা (${members.length})`,
            )}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onApplyFilters();
                }
              }}
              placeholder={bi('Search card number or name...', 'কার্ড নম্বর বা নাম খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-56 focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={memberTypeFilter}
              onChange={(e) => onMemberTypeFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Member Types', 'সব ধরনের সদস্য')}</option>
              <option value="STUDENT">{bi('Student', 'শিক্ষার্থী')}</option>
              <option value="STAFF">{bi('Staff / Teacher', 'শিক্ষক / স্টাফ')}</option>
              <option value="EXTERNAL">{bi('External', 'অন্যান্য')}</option>
            </select>
            <button
              type="button"
              onClick={onApplyFilters}
              className="px-3 py-1.5 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold cursor-pointer"
            >
              {bi('Search', 'খুঁজুন')}
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-6">{bi('Loading members...', 'লোড হচ্ছে...')}</p>
        ) : members.length === 0 ? (
          <p className="text-xs text-slate-500 py-6">
            {bi('No library members found.', 'কোনো লাইব্রেরি সদস্য পাওয়া যায়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Card No', 'কার্ড নং')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Name', 'নাম')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Type', 'ধরন')}</th>
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('Issued / Quota', 'ইস্যু / কোটা')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Duration', 'মেয়াদ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                      {m.cardNumber || m.id.slice(0, 8)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {getMemberDisplayName(m)}
                    </td>
                    <td className="py-2.5 px-3">{m.memberType}</td>
                    <td className="py-2.5 px-3 font-mono">
                      {m.issuedBooksCount ?? 0} / {m.maxBooksAllowed ?? 3} {bi('books', 'বই')}
                    </td>
                    <td className="py-2.5 px-3">
                      {m.issueDurationDays ?? 14} {bi('days', 'দিন')}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                          (m.status ?? 'ACTIVE') === 'ACTIVE'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {m.status ?? 'ACTIVE'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

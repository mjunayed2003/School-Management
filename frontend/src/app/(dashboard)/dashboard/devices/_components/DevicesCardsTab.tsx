'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import type { EnrolledCard, PersonOption } from './types';

interface DevicesCardsTabProps {
  cards: EnrolledCard[];
  students: PersonOption[];
  teachers: PersonOption[];
  loading: boolean;
  submitting: boolean;
  busyCardId: string | null;
  searchQuery: string;
  statusFilter: string;
  onSearchQueryChange: (val: string) => void;
  onStatusFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onEnrollCard: (payload: {
    rawCardUid: string;
    targetType: 'STUDENT' | 'TEACHER';
    studentId?: string;
    teacherId?: string;
  }) => Promise<boolean>;
  onDeactivateCard: (cardId: string, reason: string) => Promise<void>;
  onReportLostCard: (
    cardId: string,
    reason: string,
    replacementRawCardUid?: string,
  ) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function DevicesCardsTab({
  cards,
  students,
  teachers,
  loading,
  submitting,
  busyCardId,
  searchQuery,
  statusFilter,
  onSearchQueryChange,
  onStatusFilterChange,
  onApplyFilters,
  onEnrollCard,
  onDeactivateCard,
  onReportLostCard,
  bi,
}: DevicesCardsTabProps) {
  const [rawCardUid, setRawCardUid] = useState('');
  const [targetType, setTargetType] = useState<'STUDENT' | 'TEACHER'>('STUDENT');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');

  const [lostCardId, setLostCardId] = useState<string | null>(null);
  const [lostReason, setLostReason] = useState('Card reported lost by holder');
  const [replacementUid, setReplacementUid] = useState('');

  const effectiveStudentId = selectedStudentId || students[0]?.id || '';
  const effectiveTeacherId = selectedTeacherId || teachers[0]?.id || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawCardUid.trim()) return;
    const ok = await onEnrollCard({
      rawCardUid: rawCardUid.trim(),
      targetType,
      ...(targetType === 'STUDENT' && effectiveStudentId ? { studentId: effectiveStudentId } : {}),
      ...(targetType === 'TEACHER' && effectiveTeacherId ? { teacherId: effectiveTeacherId } : {}),
    });
    if (ok) {
      setRawCardUid('');
    }
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['device.manage', 'devices.manage']}>
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Enroll RFID Smart Card', 'নতুন আরএফআইডি কার্ড নিবন্ধন করুন')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('RFID Card UID *', 'আরএফআইডি কার্ড নম্বর (UID) *')}
              </label>
              <input
                type="text"
                required
                value={rawCardUid}
                onChange={(e) => setRawCardUid(e.target.value)}
                placeholder="04A3B2C1D4"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Card Holder Type *', 'কার্ডধারীর ধরন *')}
              </label>
              <select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as 'STUDENT' | 'TEACHER')}
                className={INPUT_CLASS}
              >
                <option value="STUDENT">{bi('Student', 'শিক্ষার্থী')}</option>
                <option value="TEACHER">{bi('Teacher', 'শিক্ষক')}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {targetType === 'STUDENT'
                  ? bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')
                  : bi('Select Teacher *', 'শিক্ষক নির্বাচন করুন *')}
              </label>
              {targetType === 'STUDENT' ? (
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
                      </option>
                    ))
                  )}
                </select>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting ? bi('Enrolling...', 'যুক্ত হচ্ছে...') : bi('Enroll Card', 'কার্ড নিবন্ধন করুন')}
          </button>
        </form>
      </Can>

      {/* Cards List Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(`Enrolled RFID Cards (${cards.length})`, `নিবন্ধিত আরএফআইডি কার্ড (${cards.length})`)}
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
              placeholder={bi('Search holder or last 4...', 'নাম বা কার্ড শেষ ৪ ডিজিট...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-52 focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Statuses', 'সব স্ট্যাটাস')}</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="LOST">LOST</option>
              <option value="DEACTIVATED">DEACTIVATED</option>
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
          <p className="text-xs text-slate-500 py-4">{bi('Loading cards...', 'লোড হচ্ছে...')}</p>
        ) : cards.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {bi('No RFID cards enrolled yet.', 'এখনও কোনো কার্ড নিবন্ধিত হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Holder', 'কার্ডধারী')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Type', 'ধরন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Card Masked', 'কার্ড নম্বর')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    {bi('Actions', 'অ্যাকশন')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cards.map((c) => {
                  const holderName =
                    c.student?.nameEn ||
                    c.student?.nameBn ||
                    c.teacher?.nameEn ||
                    c.teacher?.nameBn ||
                    c.id.slice(0, 8);
                  const masked = c.cardLastFour
                    ? `****${c.cardLastFour}`
                    : c.cardUidMasked || '****';
                  return (
                    <React.Fragment key={c.id}>
                      <tr className="hover:bg-[#EDF7EE]/40">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{holderName}</div>
                          {c.student?.studentCode && (
                            <div className="text-[11px] font-mono text-slate-500">
                              {c.student.studentCode}
                            </div>
                          )}
                          {c.teacher?.designation && (
                            <div className="text-[11px] text-slate-500">
                              {c.teacher.designation}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-none bg-slate-100 border border-slate-200 text-[10px] font-semibold">
                            {c.targetType}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                          {masked}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                              c.status === 'ACTIVE'
                                ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <Can anyPermissions={['device.manage', 'devices.manage']}>
                            {c.status === 'ACTIVE' && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyCardId === c.id}
                                  onClick={() => setLostCardId(lostCardId === c.id ? null : c.id)}
                                  className="px-2.5 py-1 rounded-none border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                  {bi('Report Lost', 'হারানো রিপোর্ট')}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyCardId === c.id}
                                  onClick={() =>
                                    void onDeactivateCard(c.id, 'Deactivated by device admin')
                                  }
                                  className="px-2.5 py-1 rounded-none border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                  {bi('Deactivate', 'নিষ্ক্রিয় করুন')}
                                </button>
                              </div>
                            )}
                          </Can>
                        </td>
                      </tr>
                      {lostCardId === c.id && (
                        <tr className="bg-amber-50/50">
                          <td colSpan={5} className="py-2.5 px-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={lostReason}
                                onChange={(e) => setLostReason(e.target.value)}
                                placeholder={bi('Loss reason', 'হারানোর কারণ')}
                                className="px-2.5 py-1 rounded-none border border-amber-300 bg-white text-xs flex-1 min-w-[180px]"
                              />
                              <input
                                type="text"
                                value={replacementUid}
                                onChange={(e) => setReplacementUid(e.target.value)}
                                placeholder={bi(
                                  'Replacement UID (Optional)',
                                  'নতুন কার্ড UID (ঐচ্ছিক)',
                                )}
                                className="px-2.5 py-1 rounded-none border border-slate-300 bg-white text-xs w-48"
                              />
                              <button
                                type="button"
                                disabled={busyCardId === c.id || !lostReason.trim()}
                                onClick={async () => {
                                  await onReportLostCard(
                                    c.id,
                                    lostReason.trim(),
                                    replacementUid.trim() || undefined,
                                  );
                                  setLostCardId(null);
                                  setReplacementUid('');
                                }}
                                className="px-3 py-1 rounded-none bg-[#2E7D32] text-white text-xs font-semibold hover:bg-[#256828] disabled:opacity-50 cursor-pointer"
                              >
                                {bi('Confirm Lost', 'নিশ্চিত করুন')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setLostCardId(null)}
                                className="px-2.5 py-1 rounded-none border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                              >
                                {bi('Cancel', 'বাতিল')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import type { AttendanceDevice, PersonMapping, PersonOption } from './types';

interface DevicesMappingsTabProps {
  mappings: PersonMapping[];
  devices: AttendanceDevice[];
  students: PersonOption[];
  teachers: PersonOption[];
  loading: boolean;
  submitting: boolean;
  busyMappingId: string | null;
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  onApplyFilters: () => void;
  onCreateMapping: (payload: {
    personId: string;
    targetType: 'STUDENT' | 'TEACHER';
    studentId?: string;
    teacherId?: string;
    deviceId?: string;
  }) => Promise<boolean>;
  onDeleteMapping: (mappingId: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function DevicesMappingsTab({
  mappings,
  devices,
  students,
  teachers,
  loading,
  submitting,
  busyMappingId,
  searchQuery,
  onSearchQueryChange,
  onApplyFilters,
  onCreateMapping,
  onDeleteMapping,
  bi,
}: DevicesMappingsTabProps) {
  const [personId, setPersonId] = useState('');
  const [targetType, setTargetType] = useState<'STUDENT' | 'TEACHER'>('STUDENT');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [selectedDeviceId, setSelectedDeviceId] = useState('');

  const effectiveStudentId = selectedStudentId || students[0]?.id || '';
  const effectiveTeacherId = selectedTeacherId || teachers[0]?.id || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personId.trim()) return;
    const ok = await onCreateMapping({
      personId: personId.trim(),
      targetType,
      ...(targetType === 'STUDENT' && effectiveStudentId ? { studentId: effectiveStudentId } : {}),
      ...(targetType === 'TEACHER' && effectiveTeacherId ? { teacherId: effectiveTeacherId } : {}),
      ...(selectedDeviceId ? { deviceId: selectedDeviceId } : {}),
    });
    if (ok) {
      setPersonId('');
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
              {bi('Map Terminal Person ID / PIN', 'বায়োমেট্রিক ডিভাইস আইডি ও ইউজার ম্যাপিং')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Device PIN / User ID *', 'ডিভাইস পিন / আইডি *')}
              </label>
              <input
                type="text"
                required
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
                placeholder="10042"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Person Type *', 'ধরন *')}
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
                  ? bi('Select Student *', 'শিক্ষার্থী নির্বাচন *')
                  : bi('Select Teacher *', 'শিক্ষক নির্বাচন *')}
              </label>
              {targetType === 'STUDENT' ? (
                <select
                  required
                  value={effectiveStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameEn || s.nameBn} {s.studentCode ? `(${s.studentCode})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  required
                  value={effectiveTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nameEn || t.nameBn}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Terminal (Optional)', 'টার্মিনাল (ঐচ্ছিক)')}
              </label>
              <select
                value={selectedDeviceId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">{bi('All Campus Terminals', 'সব টার্মিনাল')}</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Link Person ID', 'ম্যাপিং যোগ করুন')}
          </button>
        </form>
      </Can>

      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Active Biometric Mappings (${mappings.length})`,
              `সক্রিয় বায়োমেট্রিক ম্যাপিং (${mappings.length})`,
            )}
          </h2>
          <div className="flex items-center gap-2">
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
              placeholder={bi('Search PIN or user...', 'পিন বা নাম খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-52 focus:outline-none focus:border-[#2E7D32]"
            />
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
          <p className="text-xs text-slate-500 py-4">{bi('Loading mappings...', 'লোড হচ্ছে...')}</p>
        ) : mappings.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {bi('No biometric person mappings configured yet.', 'এখনও কোনো পিন ম্যাপিং যুক্ত হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Device PIN', 'ডিভাইস পিন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('User', 'ব্যবহারকারী')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Type', 'ধরন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Terminal Scope', 'ডিভাইস')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mappings.map((m) => (
                  <tr key={m.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#2E7D32]">{m.personId}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {m.student?.nameEn ||
                        m.student?.nameBn ||
                        m.teacher?.nameEn ||
                        m.teacher?.nameBn ||
                        m.id.slice(0, 8)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-none bg-slate-100 border border-slate-200 text-[10px] font-semibold">
                        {m.targetType}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {m.device?.name || bi('All Terminals', 'সকল ডিভাইস')}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <Can anyPermissions={['device.manage', 'devices.manage']}>
                        <button
                          type="button"
                          disabled={busyMappingId === m.id}
                          onClick={() => void onDeleteMapping(m.id)}
                          className="px-2.5 py-1 rounded-none border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {bi('Unmap', 'মুছুন')}
                        </button>
                      </Can>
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

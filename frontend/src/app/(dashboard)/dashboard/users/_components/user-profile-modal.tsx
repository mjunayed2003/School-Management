'use client';

import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface FullUserProfileResponse {
  account: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    maskedNid: string | null;
    maskedBirthRegNo: string | null;
    status: string;
    twoFactorEnabled: boolean;
    createdAt: string;
    updatedAt: string;
  };
  roles: Array<{ id: string; name: string; description: string }>;
  permissions: string[];
  shift: {
    shiftName: string;
    startTime: string;
    endTime: string;
    weeklyOffDays: string[];
    useInstitutionOffDays: boolean;
  } | null;
  monthlyAttendance: {
    month: string;
    presentDays: number;
    lateDays: number;
    onLeaveDays: number;
    halfDayDays: number;
    absentDays: number;
    totalMarkedDays: number;
    attendancePercentage: number;
  };
  teacherProfile: {
    id: string;
    nameEn: string;
    nameBn: string;
    designation: string;
    qualification: string;
    subjects: string[];
    joiningDate: string;
    status: string;
    classTeacherSections: Array<{
      id: string;
      sectionName: string;
      levelName: string;
      levelNameBn: string | null;
    }>;
    subjectAssignments: Array<{
      levelName: string;
      sectionName: string;
      subjectName: string;
      subjectNameBn: string | null;
    }>;
  } | null;
  studentProfile: {
    id: string;
    studentCode: string;
    nameEn: string;
    nameBn: string;
    gender: string;
    dateOfBirth: string;
    bloodGroup: string | null;
    rollNumber: string | null;
    status: string;
    guardians: Array<{
      id: string;
      nameEn: string;
      nameBn: string | null;
      relationship: string;
      isPrimary: boolean;
      phone: string | null;
      email: string | null;
    }>;
  } | null;
  guardianProfile: {
    id: string;
    nameEn: string;
    nameBn: string | null;
    relationshipType: string;
    occupation: string | null;
    email: string | null;
    linkedStudents: Array<{
      id: string;
      studentCode: string;
      nameEn: string;
      nameBn: string;
      rollNumber: string | null;
      status: string;
      relationship: string;
      isPrimary: boolean;
    }>;
  } | null;
  activeSessions: Array<{
    id: string;
    deviceInfo: string;
    ipAddress: string;
    lastUsedAt: string | null;
    createdAt: string;
    expiresAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    entityType: string;
    ipAddress: string;
    createdAt: string;
  }>;
}

function formatDhakaDateTime(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTime12h(hhmm: string): string {
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const h = hRaw ?? 9;
  const m = mRaw ?? 0;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function UserProfileModal({
  userId,
  onClose,
}: {
  userId: string | null;
  onClose: () => void;
}) {
  const { bi, locale } = useDashboardI18n();
  const [profile, setProfile] = useState<FullUserProfileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setErrorMsg(null);
      return;
    }

    let active = true;
    setIsLoading(true);
    setErrorMsg(null);

    apiClient
      .get<FullUserProfileResponse>(
        `/api/v1/auth/admin/users/${encodeURIComponent(userId)}/profile`,
      )
      .then((res) => {
        if (active) setProfile(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(
          err instanceof ApiClientError
            ? err.userMessage || err.message
            : bi('Failed to load user profile.', 'ব্যবহারকারীর প্রোফাইল লোড করা যায়নি।'),
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, bi]);

  return (
    <Modal
      isOpen={Boolean(userId)}
      onClose={onClose}
      title={bi('Full User Profile', 'ব্যবহারকারীর সম্পূর্ণ প্রোফাইল')}
      size="lg"
    >
      {isLoading ? (
        <div className="py-10 text-center text-xs text-slate-500">
          {bi('Loading complete user profile...', 'সম্পূর্ণ প্রোফাইল লোড হচ্ছে...')}
        </div>
      ) : errorMsg ? (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          {errorMsg}
        </div>
      ) : !profile ? null : (
        <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
          {/* Header Banner */}
          <div className="p-4 bg-[#EDF7EE]/60 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 bg-[#2E7D32] text-white font-bold text-lg flex items-center justify-center shrink-0">
                {profile.account.fullName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">
                  {profile.account.fullName}
                </h3>
                <p className="text-xs font-mono text-slate-600 truncate">
                  {profile.account.email || '—'}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {profile.roles.map((r) => (
                    <span
                      key={r.id}
                      className="px-2 py-0.5 text-[10px] font-bold bg-[#2E7D32] text-white font-mono"
                    >
                      {r.name}
                    </span>
                  ))}
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold ${
                      profile.account.status === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {profile.account.status}
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold ${
                      profile.account.twoFactorEnabled
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {profile.account.twoFactorEnabled
                      ? bi('2FA Enabled', '২FA চালু')
                      : bi('2FA Off', '২FA বন্ধ')}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-[11px] text-slate-500 sm:text-right shrink-0">
              <div>
                {bi('Joined:', 'যোগদান:')}{' '}
                <strong className="text-slate-800">
                  {formatDhakaDateTime(profile.account.createdAt, locale)}
                </strong>
              </div>
              <div className="font-mono text-[10px] text-slate-400 mt-0.5">
                ID: {profile.account.id.slice(0, 12)}…
              </div>
            </div>
          </div>

          {/* Core Contact & Identity Info */}
          <div className="border border-slate-200 p-4 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {bi('Account & Contact Information', 'অ্যাকাউন্ট ও যোগাযোগের তথ্য')}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block text-[11px]">
                  {bi('Full Name', 'পূর্ণ নাম')}
                </span>
                <span className="font-semibold text-slate-900">{profile.account.fullName}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">{bi('Email', 'ইমেইল')}</span>
                <span className="font-mono text-slate-900">{profile.account.email || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">
                  {bi('Phone', 'মোবাইল নম্বর')}
                </span>
                <span className="font-mono text-slate-900">{profile.account.phone || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">
                  {bi('NID / Birth Reg (Masked)', 'এনআইডি / জন্ম নিবন্ধন (মাস্কড)')}
                </span>
                <span className="font-mono text-slate-900">
                  {profile.account.maskedNid || profile.account.maskedBirthRegNo || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">
                  {bi('Last Updated', 'সর্বশেষ আপডেট')}
                </span>
                <span className="text-slate-800">
                  {formatDhakaDateTime(profile.account.updatedAt, locale)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">
                  {bi('User UUID', 'ইউজার আইডি')}
                </span>
                <span className="font-mono text-[11px] text-slate-700 break-all">
                  {profile.account.id}
                </span>
              </div>
            </div>
          </div>

          {/* Teacher / Faculty Details */}
          {profile.teacherProfile && (
            <div className="border border-slate-200 p-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#2E7D32]">
                {bi('Teacher / Faculty Profile', 'শিক্ষক প্রোফাইল')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {bi('Bangla Name', 'বাংলা নাম')}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {profile.teacherProfile.nameBn || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {bi('Designation', 'পদবি')}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {profile.teacherProfile.designation}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {bi('Qualification', 'শিক্ষাগত যোগ্যতা')}
                  </span>
                  <span className="text-slate-800">
                    {profile.teacherProfile.qualification || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {bi('Joining Date', 'যোগদানের তারিখ')}
                  </span>
                  <span className="font-mono text-slate-800">
                    {profile.teacherProfile.joiningDate}
                  </span>
                </div>
                {profile.teacherProfile.subjects.length > 0 && (
                  <div className="sm:col-span-2">
                    <span className="text-slate-500 block text-[11px] mb-1">
                      {bi('Subjects', 'বিষয়সমূহ')}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {profile.teacherProfile.subjects.map((sub) => (
                        <span
                          key={sub}
                          className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[11px] font-medium"
                        >
                          {sub}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {profile.teacherProfile.classTeacherSections.length > 0 && (
                  <div className="sm:col-span-2">
                    <span className="text-slate-500 block text-[11px]">
                      {bi('Class Teacher Of', 'শ্রেণি শিক্ষক')}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {profile.teacherProfile.classTeacherSections
                        .map((s) => `${s.levelName} — ${s.sectionName}`)
                        .join(', ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Shift & Monthly Attendance Summary (for Staff/Teachers/Principal) */}
          {(profile.shift ||
            profile.monthlyAttendance.totalMarkedDays > 0 ||
            profile.teacherProfile) && (
            <div className="border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {bi(
                    `Shift & Attendance (${profile.monthlyAttendance.month})`,
                    `শিফট ও উপস্থিতি (${profile.monthlyAttendance.month})`,
                  )}
                </h4>
                <span className="text-xs font-bold text-[#2E7D32]">
                  {profile.monthlyAttendance.attendancePercentage}% {bi('Rate', 'হার')}
                </span>
              </div>

              {profile.shift && (
                <div className="p-2.5 bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>{profile.shift.shiftName}:</strong>{' '}
                    {formatTime12h(profile.shift.startTime)} –{' '}
                    {formatTime12h(profile.shift.endTime)}
                  </span>
                  <span className="text-slate-600">
                    {bi('Weekly Off:', 'সাপ্তাহিক ছুটি:')}{' '}
                    <strong>
                      {profile.shift.useInstitutionOffDays
                        ? bi('Institution Default', 'প্রতিষ্ঠানের ডিফল্ট')
                        : profile.shift.weeklyOffDays.length > 0
                          ? profile.shift.weeklyOffDays.join(', ')
                          : bi('None', 'নেই')}
                    </strong>
                  </span>
                </div>
              )}

              <div className="grid grid-cols-5 gap-2 text-center text-xs">
                <div className="p-2 bg-[#EDF7EE] border border-emerald-200">
                  <div className="text-[10px] text-slate-500">{bi('Present', 'উপস্থিত')}</div>
                  <div className="font-bold text-[#2E7D32] text-sm">
                    {profile.monthlyAttendance.presentDays}
                  </div>
                </div>
                <div className="p-2 bg-amber-50 border border-amber-200">
                  <div className="text-[10px] text-slate-500">{bi('Late', 'দেরি')}</div>
                  <div className="font-bold text-amber-700 text-sm">
                    {profile.monthlyAttendance.lateDays}
                  </div>
                </div>
                <div className="p-2 bg-sky-50 border border-sky-200">
                  <div className="text-[10px] text-slate-500">{bi('Half Day', 'হাফ ডে')}</div>
                  <div className="font-bold text-sky-700 text-sm">
                    {profile.monthlyAttendance.halfDayDays}
                  </div>
                </div>
                <div className="p-2 bg-violet-50 border border-violet-200">
                  <div className="text-[10px] text-slate-500">{bi('Leave', 'ছুটি')}</div>
                  <div className="font-bold text-violet-700 text-sm">
                    {profile.monthlyAttendance.onLeaveDays}
                  </div>
                </div>
                <div className="p-2 bg-rose-50 border border-rose-200">
                  <div className="text-[10px] text-slate-500">{bi('Absent', 'অনুপস্থিত')}</div>
                  <div className="font-bold text-rose-700 text-sm">
                    {profile.monthlyAttendance.absentDays}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Student Profile */}
          {profile.studentProfile && (
            <div className="border border-slate-200 p-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#2E7D32]">
                {bi('Student Profile', 'শিক্ষার্থী প্রোফাইল')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {bi('Student Code', 'শিক্ষার্থী আইডি')}
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {profile.studentProfile.studentCode}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {bi('Roll Number', 'রোল নম্বর')}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {profile.studentProfile.rollNumber || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {bi('Date of Birth', 'জন্ম তারিখ')}
                  </span>
                  <span className="font-mono text-slate-800">
                    {profile.studentProfile.dateOfBirth}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {bi('Gender / Blood Group', 'লিঙ্গ / রক্তের গ্রুপ')}
                  </span>
                  <span className="text-slate-800">
                    {profile.studentProfile.gender} · {profile.studentProfile.bloodGroup || '—'}
                  </span>
                </div>
              </div>
              {profile.studentProfile.guardians.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                    {bi('Linked Guardians', 'সংযুক্ত অভিভাবক')}
                  </p>
                  <div className="space-y-1.5">
                    {profile.studentProfile.guardians.map((g) => (
                      <div
                        key={g.id}
                        className="text-xs p-2 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <span className="font-semibold text-slate-900">
                          {g.nameEn} ({g.relationship})
                        </span>
                        <span className="font-mono text-slate-600">
                          {g.phone || g.email || '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Guardian Profile */}
          {profile.guardianProfile && (
            <div className="border border-slate-200 p-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#2E7D32]">
                {bi('Guardian Profile & Children', 'অভিভাবক প্রোফাইল ও সন্তানদের তালিকা')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {bi('Relationship', 'সম্পর্ক')}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {profile.guardianProfile.relationshipType}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">
                    {bi('Occupation', 'পেশা')}
                  </span>
                  <span className="text-slate-800">
                    {profile.guardianProfile.occupation || '—'}
                  </span>
                </div>
              </div>
              {profile.guardianProfile.linkedStudents.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {bi('Linked Students', 'সংযুক্ত শিক্ষার্থী')}
                  </p>
                  {profile.guardianProfile.linkedStudents.map((st) => (
                    <div
                      key={st.id}
                      className="p-2 bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{st.nameEn}</span>
                        {st.nameBn && <span className="text-slate-500 ml-1">({st.nameBn})</span>}
                      </div>
                      <span className="font-mono text-slate-600">
                        {st.studentCode} · {bi('Roll', 'রোল')}: {st.rollNumber || '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Permissions */}
          <div className="border border-slate-200 p-4 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {bi(
                `Assigned Permissions (${profile.permissions.length})`,
                `বরাদ্দকৃত পারমিশনসমূহ (${profile.permissions.length})`,
              )}
            </h4>
            {profile.permissions.length === 0 ? (
              <p className="text-xs text-slate-400">
                {bi('No explicit permissions assigned.', 'কোনো আলাদা পারমিশন নেই।')}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {profile.permissions.map((perm) => (
                  <span
                    key={perm}
                    className="px-2 py-0.5 text-[10px] font-mono bg-slate-100 border border-slate-200 text-slate-700"
                  >
                    {perm}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Active Sessions & Recent Security Activity */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-slate-200 p-4 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {bi(
                  `Active Sessions (${profile.activeSessions.length})`,
                  `সক্রিয় সেশন (${profile.activeSessions.length})`,
                )}
              </h4>
              {profile.activeSessions.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {bi('No active login sessions.', 'কোনো সক্রিয় সেশন নেই।')}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {profile.activeSessions.map((s) => (
                    <div key={s.id} className="p-2 bg-slate-50 border border-slate-100 text-[11px]">
                      <div className="font-semibold text-slate-800 truncate">{s.deviceInfo}</div>
                      <div className="text-slate-500 font-mono text-[10px]">
                        IP: {s.ipAddress} ·{' '}
                        {formatDhakaDateTime(s.lastUsedAt || s.createdAt, locale)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border border-slate-200 p-4 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {bi('Recent Activity', 'সাম্প্রতিক কার্যক্রম')}
              </h4>
              {profile.recentActivity.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {bi('No recent activity logged.', 'সাম্প্রতিক কোনো লগ নেই।')}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {profile.recentActivity.map((a) => (
                    <div key={a.id} className="p-2 bg-slate-50 border border-slate-100 text-[11px]">
                      <div className="font-semibold text-slate-800">
                        {a.action} <span className="text-slate-400">({a.entityType})</span>
                      </div>
                      <div className="text-slate-500 font-mono text-[10px]">
                        {formatDhakaDateTime(a.createdAt, locale)} · {a.ipAddress}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

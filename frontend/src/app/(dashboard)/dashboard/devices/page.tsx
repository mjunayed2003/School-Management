'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type DevicesTab = 'terminals' | 'cards' | 'anomalies';

interface AttendanceDevice {
  id: string;
  name: string;
  deviceType?: string;
  serialNumber?: string | null;
  location?: string;
  ipAddress?: string | null;
  status?: string;
  lastHeartbeatAt?: string | null;
}

interface EnrolledCard {
  id: string;
  targetType: string;
  cardUidMasked?: string;
  status: string;
  student?: { nameEn?: string; nameBn?: string; studentCode?: string } | null;
  teacher?: { nameEn?: string; nameBn?: string } | null;
  createdAt?: string;
}

interface DeviceAnomaly {
  id: string;
  anomalyType?: string;
  severity?: string;
  status?: string;
  description?: string;
  detectedAt?: string;
  createdAt?: string;
}

interface PersonOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  studentCode?: string;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export default function DevicesDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<DevicesTab>('terminals');

  const [devices, setDevices] = useState<AttendanceDevice[]>([]);
  const [cards, setCards] = useState<EnrolledCard[]>([]);
  const [anomalies, setAnomalies] = useState<DeviceAnomaly[]>([]);
  const [students, setStudents] = useState<PersonOption[]>([]);
  const [teachers, setTeachers] = useState<PersonOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [newDeviceSecret, setNewDeviceSecret] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Register Device Form (RegisterDeviceDto)
  const [name, setName] = useState('');
  const [deviceType, setDeviceType] = useState<
    'BIOMETRIC' | 'RFID_GATE' | 'CARD_READER' | 'TURNSTILE' | 'FACE_RECOGNITION_TERMINAL'
  >('BIOMETRIC');
  const [location, setLocation] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [ipAddress, setIpAddress] = useState('');

  // Enroll RFID Card Form (EnrollCardDto)
  const [rawCardUid, setRawCardUid] = useState('');
  const [targetType, setTargetType] = useState<'STUDENT' | 'TEACHER'>('STUDENT');
  const [cardStudentId, setCardStudentId] = useState('');
  const [cardTeacherId, setCardTeacherId] = useState('');

  const showMessage = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dRes, cRes, aRes, stRes, tcRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/devices'),
        apiClient.get<unknown>('/api/v1/devices/cards/list'),
        apiClient.get<unknown>('/api/v1/devices/anomalies'),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
        apiClient.get<unknown>('/api/v1/teachers?limit=100'),
      ]);

      if (dRes.status === 'fulfilled') setDevices(extractArray<AttendanceDevice>(dRes.value));
      if (cRes.status === 'fulfilled') setCards(extractArray<EnrolledCard>(cRes.value));
      if (aRes.status === 'fulfilled') setAnomalies(extractArray<DeviceAnomaly>(aRes.value));
      if (stRes.status === 'fulfilled') {
        const list = extractArray<PersonOption>(stRes.value);
        setStudents(list);
        if (list.length > 0 && !cardStudentId) setCardStudentId(list[0]!.id);
      }
      if (tcRes.status === 'fulfilled') {
        const list = extractArray<PersonOption>(tcRes.value);
        setTeachers(list);
        if (list.length > 0 && !cardTeacherId) setCardTeacherId(list[0]!.id);
      }
    } finally {
      setLoading(false);
    }
  }, [cardStudentId, cardTeacherId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // 1. Register Device
  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !location.trim()) return;
    setSubmitting(true);
    setNewDeviceSecret(null);
    try {
      const res = await apiClient.post<{ plainSecret?: string; secret?: string }>(
        '/api/v1/devices',
        {
          name: name.trim(),
          deviceType,
          location: location.trim(),
          ...(serialNumber.trim() ? { serialNumber: serialNumber.trim() } : {}),
          ...(ipAddress.trim() ? { ipAddress: ipAddress.trim() } : {}),
        },
      );
      setName('');
      setLocation('');
      setSerialNumber('');
      setIpAddress('');
      const secret = res?.plainSecret || res?.secret || null;
      if (secret) setNewDeviceSecret(secret);
      showMessage(
        'success',
        bi('Attendance device registered successfully.', 'ডিভাইস সফলভাবে নিবন্ধিত হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to register device.', 'ডিভাইস নিবন্ধন ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Enroll RFID Card
  const handleEnrollCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawCardUid.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/devices/cards/enroll', {
        rawCardUid: rawCardUid.trim(),
        targetType,
        ...(targetType === 'STUDENT' && cardStudentId ? { studentId: cardStudentId } : {}),
        ...(targetType === 'TEACHER' && cardTeacherId ? { teacherId: cardTeacherId } : {}),
      });
      setRawCardUid('');
      showMessage(
        'success',
        bi('RFID card enrolled successfully.', 'আরএফআইডি কার্ড সফলভাবে যুক্ত হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to enroll RFID card.', 'কার্ড যুক্ত ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['devices.read', 'devices.manage', 'attendance.manage']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Devices.', 'ডিভাইস দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header & KPIs */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {bi('Biometric & RFID Devices', 'বায়োমেট্রিক ও আরএফআইডি ডিভাইস')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {bi(
                  'Manage ZKTeco/Hikvision attendance terminals, RFID card enrollments, and punch anomalies.',
                  'বায়োমেট্রিক ও আরএফআইডি টার্মিনাল, কার্ড এনরোলমেন্ট এবং পাঞ্চ অ্যানোমালি পরিচালনা করুন।',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Registered Terminals', 'নিবন্ধিত টার্মিনাল')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : devices.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Enrolled RFID Cards', 'নিবন্ধিত আরএফআইডি কার্ড')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : cards.length}
              </p>
            </div>
            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
              <span className="text-xs text-amber-800 font-semibold">
                {bi('Punch Anomalies', 'অস্বাভাবিক পাঞ্চ')}
              </span>
              <p className="text-2xl font-bold text-amber-900 mt-1">
                {loading ? '...' : anomalies.length}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pt-2">
            {(
              [
                { id: 'terminals', label: bi('1. Attendance Terminals', '১. অ্যাটেনডেন্স টার্মিনাল') },
                { id: 'cards', label: bi('2. RFID Card Enrollment', '২. আরএফআইডি কার্ড') },
                { id: 'anomalies', label: bi('3. Punch Anomalies', '৩. পাঞ্চ অ্যানোমালি') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-emerald-600 text-emerald-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {success}
          </div>
        )}
        {newDeviceSecret && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-1">
            <p className="font-bold">
              {bi(
                'Save this Device HMAC Secret now (shown only once):',
                'এই ডিভাইসের HMAC সিক্রেটটি এখনই সংরক্ষণ করুন (শুধু একবারই দেখা যাবে):',
              )}
            </p>
            <code className="block p-2 rounded bg-white border border-amber-200 font-mono break-all">
              {newDeviceSecret}
            </code>
          </div>
        )}

        {/* TAB 1: TERMINALS */}
        {activeTab === 'terminals' && (
          <div className="space-y-6">
            <form
              onSubmit={handleRegisterDevice}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Register New Attendance Terminal', 'নতুন বায়োমেট্রিক / আরএফআইডি ডিভাইস নিবন্ধন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Device Name *', 'ডিভাইসের নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={bi('e.g. Main Gate ZKTeco', 'যেমন: মেইন গেট জেডকেটেকো')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Device Type *', 'ডিভাইসের ধরন *')}
                  </label>
                  <select
                    value={deviceType}
                    onChange={(e) => setDeviceType(e.target.value as typeof deviceType)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="BIOMETRIC">Biometric (Fingerprint)</option>
                    <option value="RFID_GATE">RFID Gate</option>
                    <option value="CARD_READER">Card Reader</option>
                    <option value="TURNSTILE">Turnstile</option>
                    <option value="FACE_RECOGNITION_TERMINAL">Face Recognition Terminal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Location *', 'অবস্থান *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={bi('e.g. Main Gate', 'যেমন: প্রধান ফটক')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Serial Number (Optional)', 'সিরিয়াল নম্বর (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="ZK-2026-001"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Local IP Address (Optional)', 'লোকাল আইপি (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={ipAddress}
                    onChange={(e) => setIpAddress(e.target.value)}
                    placeholder="192.168.1.201"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {submitting
                  ? bi('Registering...', 'নিবন্ধন হচ্ছে...')
                  : bi('Register Device', 'ডিভাইস নিবন্ধন করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Connected Devices', 'নিবন্ধিত ডিভাইসসমূহ')}
              </h2>
              {loading ? (
                <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
              ) : devices.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No attendance devices registered yet.', 'এখনও কোনো ডিভাইস নিবন্ধিত হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                        <th className="py-2.5 px-3">{bi('Type', 'ধরন')}</th>
                        <th className="py-2.5 px-3">{bi('Serial', 'সিরিয়াল')}</th>
                        <th className="py-2.5 px-3">{bi('Location', 'অবস্থান')}</th>
                        <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {devices.map((d) => (
                        <tr key={d.id}>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{d.name}</td>
                          <td className="py-2.5 px-3">{d.deviceType || '-'}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">
                            {d.serialNumber || '-'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{d.location || '-'}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                              {d.status || 'ACTIVE'}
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
        )}

        {/* TAB 2: RFID CARD ENROLLMENT */}
        {activeTab === 'cards' && (
          <div className="space-y-6">
            <form
              onSubmit={handleEnrollCard}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Enroll RFID Smart Card', 'নতুন আরএফআইডি কার্ড নিবন্ধন করুন')}
              </h2>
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Card Holder Type *', 'কার্ডধারীর ধরন *')}
                  </label>
                  <select
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as 'STUDENT' | 'TEACHER')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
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
                      value={cardStudentId}
                      onChange={(e) => setCardStudentId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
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
                      value={cardTeacherId}
                      onChange={(e) => setCardTeacherId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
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
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('Enroll Card', 'কার্ড নিবন্ধন করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Enrolled RFID Cards', 'নিবন্ধিত আরএফআইডি কার্ড তালিকা')}
              </h2>
              {cards.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No RFID cards enrolled yet.', 'এখনও কোনো কার্ড নিবন্ধিত হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Holder', 'কার্ডধারী')}</th>
                        <th className="py-2.5 px-3">{bi('Type', 'ধরন')}</th>
                        <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cards.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {c.student?.nameEn || c.teacher?.nameEn || c.id.slice(0, 8)}
                          </td>
                          <td className="py-2.5 px-3">{c.targetType}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                              {c.status}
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
        )}

        {/* TAB 3: ANOMALIES */}
        {activeTab === 'anomalies' && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <h2 className="text-sm font-bold text-slate-900 mb-3">
              {bi('Punch Anomalies & Security Alerts', 'অস্বাভাবিক পাঞ্চ ও নিরাপত্তা সতর্কতা')}
            </h2>
            {anomalies.length === 0 ? (
              <p className="text-xs text-emerald-700">
                {bi('No punch anomalies detected.', 'কোনো অস্বাভাবিক পাঞ্চ শনাক্ত হয়নি।')}
              </p>
            ) : (
              <div className="space-y-2">
                {anomalies.map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-amber-900">
                        {a.anomalyType || 'ANOMALY'}
                      </span>
                      {a.description && <p className="text-slate-600 mt-0.5">{a.description}</p>}
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 font-semibold">
                      {a.severity || a.status || 'OPEN'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Can>
  );
}

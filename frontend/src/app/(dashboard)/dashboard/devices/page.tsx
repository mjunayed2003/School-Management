'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface AttendanceDevice {
  id: string;
  name?: string;
  serialNumber?: string;
  location?: string;
  deviceType?: string;
  status?: string;
  lastHeartbeatAt?: string;
}

export default function DevicesDashboardPage() {
  const { bi } = useDashboardI18n();
  const [devices, setDevices] = useState<AttendanceDevice[]>([]);
  const [cardsCount, setCardsCount] = useState(0);
  const [anomaliesCount, setAnomaliesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [location, setLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dRes, cRes, aRes] = await Promise.all([
        apiClient.get<AttendanceDevice[] | { data?: AttendanceDevice[] }>('/api/v1/devices'),
        apiClient
          .get<unknown[] | { data?: unknown[] }>('/api/v1/devices/cards/list')
          .catch(() => []),
        apiClient
          .get<unknown[] | { data?: unknown[] }>('/api/v1/devices/anomalies')
          .catch(() => []),
      ]);
      setDevices(Array.isArray(dRes) ? dRes : (dRes?.data ?? []));
      setCardsCount(Array.isArray(cRes) ? cRes.length : (cRes?.data?.length ?? 0));
      setAnomaliesCount(Array.isArray(aRes) ? aRes.length : (aRes?.data?.length ?? 0));
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load IoT devices.', 'ডিভাইস তথ্য লোড করা যায়নি।'),
      );
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !serialNumber.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post('/api/v1/devices', {
        name: name.trim(),
        serialNumber: serialNumber.trim(),
        location: location.trim() || 'Main Gate',
      });
      setName('');
      setSerialNumber('');
      setLocation('');
      setSuccess(bi('Device registered successfully.', 'ডিভাইস সফলভাবে নিবন্ধিত হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to register device.', 'ডিভাইস নিবন্ধন করা যায়নি।'),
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
          {bi('You do not have permission to manage Devices.', 'ডিভাইস পরিচালনার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Biometric & RFID Devices', 'বায়োমেট্রিক ও আরএফআইডি ডিভাইস')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Manage ZKTeco/Hikvision attendance terminals, RFID card enrollments, and bridge-agent sync.',
                'বায়োমেট্রিক টার্মিনাল, আরএফআইডি কার্ড নিবন্ধন এবং ব্রিজ-এজেন্ট সিঙ্ক পরিচালনা করুন।',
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Registered Terminals', 'নিবন্ধিত ডিভাইস')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : devices.length}
            </p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Enrolled RFID Cards', 'আরএফআইডি কার্ড')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">{loading ? '...' : cardsCount}</p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-amber-200 bg-amber-50/40">
            <span className="text-xs text-amber-800 font-semibold">
              {bi('Punch Anomalies', 'অসঙ্গতি অ্যালার্ট')}
            </span>
            <p className="text-2xl font-bold text-amber-900 mt-2">
              {loading ? '...' : anomaliesCount}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleRegisterDevice}
          className="bg-white p-6 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={bi('Device Name (e.g. Main Gate ZKTeco)', 'ডিভাইসের নাম')}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="text"
            required
            value={serialNumber}
            onChange={(e) => setSerialNumber(e.target.value)}
            placeholder={bi('Serial Number', 'সিরিয়াল নম্বর')}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
          />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={bi('Location (e.g. Main Gate)', 'অবস্থান')}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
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
            {bi('Connected Devices', 'সংযুক্ত ডিভাইসসমূহ')}
          </h2>
          {loading ? (
            <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
          ) : devices.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('No attendance devices registered yet.', 'এখনও কোনো ডিভাইস নিবন্ধন করা হয়নি।')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b">
                  <tr>
                    <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                    <th className="py-2.5 px-3">{bi('Serial', 'সিরিয়াল')}</th>
                    <th className="py-2.5 px-3">{bi('Location', 'অবস্থান')}</th>
                    <th className="py-2.5 px-3">{bi('Status', 'অবস্থা')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {devices.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{d.name || d.id}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">
                        {d.serialNumber || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{d.location || '-'}</td>
                      <td className="py-2.5 px-3 font-semibold text-emerald-700">
                        {d.status || 'ACTIVE'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Can>
  );
}

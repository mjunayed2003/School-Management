'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface TransportRoute {
  id: string;
  name: string;
  code?: string;
  monthlyFeePoisha?: number;
}

interface TransportVehicle {
  id: string;
  registrationNumber: string;
  model?: string;
  capacity?: number;
  status?: string;
}

export default function TransportDashboardPage() {
  const { bi } = useDashboardI18n();
  const [routes, setRoutes] = useState<TransportRoute[]>([]);
  const [vehicles, setVehicles] = useState<TransportVehicle[]>([]);
  const [staffCount, setStaffCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [routeName, setRouteName] = useState('');
  const [monthlyFeeBdt, setMonthlyFeeBdt] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rRes, vRes, sRes] = await Promise.all([
        apiClient.get<TransportRoute[] | { data?: TransportRoute[] }>('/api/v1/transport/routes'),
        apiClient.get<TransportVehicle[] | { data?: TransportVehicle[] }>(
          '/api/v1/transport/vehicles',
        ),
        apiClient.get<unknown[] | { data?: unknown[] }>('/api/v1/transport/staff'),
      ]);
      setRoutes(Array.isArray(rRes) ? rRes : (rRes?.data ?? []));
      setVehicles(Array.isArray(vRes) ? vRes : (vRes?.data ?? []));
      setStaffCount(Array.isArray(sRes) ? sRes.length : (sRes?.data?.length ?? 0));
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load transport fleet data.', 'পরিবহন তথ্য লোড করা যায়নি।'),
      );
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post('/api/v1/transport/routes', {
        name: routeName.trim(),
        monthlyFeePoisha: Math.round((Number(monthlyFeeBdt) || 0) * 100),
      });
      setRouteName('');
      setMonthlyFeeBdt('');
      setSuccess(bi('Transport route created.', 'পরিবহন রুট তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create route.', 'রুট তৈরি করা যায়নি।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['transport.read', 'transport.manage']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Transport.', 'পরিবহন দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Transport & GPS Fleet Management', 'পরিবহন ও জিপিএস ট্র্যাকিং')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Manage school bus routes, stops, vehicle fitness, drivers, and live GPS tracking.',
                'স্কুল বাস রুট, স্টপেজ, যানবাহন, ড্রাইভার এবং লাইভ জিপিএস পরিচালনা করুন।',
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
              {bi('Active Routes', 'সক্রিয় রুট')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : routes.length}
            </p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Fleet Vehicles', 'যানবাহন')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : vehicles.length}
            </p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Drivers & Helpers', 'ড্রাইভার ও হেল্পার')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">{loading ? '...' : staffCount}</p>
          </div>
        </div>

        <form
          onSubmit={handleAddRoute}
          className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            required
            value={routeName}
            onChange={(e) => setRouteName(e.target.value)}
            placeholder={bi('Route Name (e.g. Uttara - Campus)', 'রুটের নাম')}
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="number"
            min="0"
            value={monthlyFeeBdt}
            onChange={(e) => setMonthlyFeeBdt(e.target.value)}
            placeholder={bi('Monthly Fee (BDT)', 'মাসিক ভাড়া (টাকা)')}
            className="w-full sm:w-48 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? bi('Creating...', 'তৈরি হচ্ছে...') : bi('Add Route', 'রুট যোগ করুন')}
          </button>
        </form>

        <div className="bg-white p-6 rounded-2xl border border-slate-200">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            {bi('Configured Routes', 'সংরক্ষিত রুটসমূহ')}
          </h2>
          {loading ? (
            <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
          ) : routes.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('No transport routes configured yet.', 'এখনও কোনো রুট তৈরি করা হয়নি।')}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {routes.map((r) => (
                <li key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-900">{r.name}</span>
                  <span className="text-slate-500">
                    ৳ {Math.floor((r.monthlyFeePoisha ?? 0) / 100).toLocaleString('en-US')}/mo
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Can>
  );
}

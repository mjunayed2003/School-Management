'use client';

import React, { useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import type { FleetVehicleTrackingView, TransportConfigData } from './types';

interface TransportSettingsTabProps {
  fleetTracking: FleetVehicleTrackingView[];
  config: TransportConfigData | null;
  submitting: boolean;
  onSaveConfig: (payload: TransportConfigData) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function TransportSettingsTab({
  fleetTracking,
  config,
  submitting,
  onSaveConfig,
  bi,
}: TransportSettingsTabProps) {
  const [maxSpeedKmh, setMaxSpeedKmh] = useState(String(config?.maxSpeedKmh ?? 60));
  const [lateMinutes, setLateMinutes] = useState(String(config?.lateArrivalThresholdMinutes ?? 15));
  const [retentionDays, setRetentionDays] = useState(String(config?.trailRetentionDays ?? 7));
  const [notifyBoarding, setNotifyBoarding] = useState(config?.notifyGuardiansOnBoarding ?? true);
  const [notifyAlighting, setNotifyAlighting] = useState(
    config?.notifyGuardiansOnAlighting ?? true,
  );
  const [notifyAlerts, setNotifyAlerts] = useState(config?.notifyGuardiansOnAlerts ?? false);

  useEffect(() => {
    if (!config) return;
    setMaxSpeedKmh(String(config.maxSpeedKmh));
    setLateMinutes(String(config.lateArrivalThresholdMinutes));
    setRetentionDays(String(config.trailRetentionDays));
    setNotifyBoarding(config.notifyGuardiansOnBoarding);
    setNotifyAlighting(config.notifyGuardiansOnAlighting);
    setNotifyAlerts(config.notifyGuardiansOnAlerts);
  }, [config]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveConfig({
      maxSpeedKmh: Math.min(100, Math.max(30, Number(maxSpeedKmh) || 60)),
      lateArrivalThresholdMinutes: Math.min(60, Math.max(5, Number(lateMinutes) || 15)),
      trailRetentionDays: Math.min(30, Math.max(1, Number(retentionDays) || 7)),
      notifyGuardiansOnBoarding: notifyBoarding,
      notifyGuardiansOnAlighting: notifyAlighting,
      notifyGuardiansOnAlerts: notifyAlerts,
    });
  };

  return (
    <div className="space-y-6">
      {/* Live Fleet Tracking Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Live Fleet GPS Status', 'লাইভ ফ্লিট জিপিএস অবস্থা')}
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {bi(
              'Real-time hardware tracker telemetry (available for supervisors).',
              'সুপারভাইজারদের জন্য রিয়েল-টাইম বাস অবস্থান ও গতি তথ্য।',
            )}
          </p>
        </div>

        {fleetTracking.length === 0 ? (
          <p className="text-xs text-slate-500">
            {bi(
              'No live GPS telemetry pings received yet.',
              'এখনও কোনো লাইভ জিপিএস ডেটা পাওয়া যায়নি।',
            )}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2 px-3 font-semibold">{bi('Vehicle', 'গাড়ি')}</th>
                  <th className="py-2 px-3 font-semibold">{bi('Route', 'রুট')}</th>
                  <th className="py-2 px-3 font-semibold">{bi('Coordinates', 'স্থানাঙ্ক')}</th>
                  <th className="py-2 px-3 font-semibold">{bi('Speed', 'গতি')}</th>
                  <th className="py-2 px-3 font-semibold">{bi('Status', 'অবস্থা')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fleetTracking.map((v) => (
                  <tr key={v.vehicleId}>
                    <td className="py-2 px-3 font-mono font-semibold text-slate-900">
                      {v.registrationNumber}
                    </td>
                    <td className="py-2 px-3">{v.routeName || '-'}</td>
                    <td className="py-2 px-3 font-mono text-slate-700">
                      {v.latitude != null && v.longitude != null
                        ? `${v.latitude.toFixed(4)}, ${v.longitude.toFixed(4)}`
                        : '-'}
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {v.speedKmh != null ? `${v.speedKmh} km/h` : '-'}
                    </td>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 rounded-none border border-slate-200 bg-slate-50 text-[10px] font-semibold">
                        {v.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Safety & Notification Config */}
      <form
        onSubmit={handleSubmit}
        className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
      >
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Safety Speed & Notification Rules', 'গতিসীমা ও অভিভাবক নোটিফিকেশন সেটিংস')}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Max Speed Alert (km/h, 30-100)', 'সর্বোচ্চ গতিসীমা (কিমি/ঘণ্টা)')}
            </label>
            <input
              type="number"
              min="30"
              max="100"
              required
              value={maxSpeedKmh}
              onChange={(e) => setMaxSpeedKmh(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Late Arrival Threshold (mins, 5-60)', 'বিলম্ব সতর্কতা সময় (মিনিট)')}
            </label>
            <input
              type="number"
              min="5"
              max="60"
              required
              value={lateMinutes}
              onChange={(e) => setLateMinutes(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('GPS Trail Retention (days, 1-30)', 'জিপিএস হিস্ট্রি সংরক্ষণ (দিন)')}
            </label>
            <input
              type="number"
              min="1"
              max="30"
              required
              value={retentionDays}
              onChange={(e) => setRetentionDays(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1 text-xs text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyBoarding}
              onChange={(e) => setNotifyBoarding(e.target.checked)}
              className="rounded-none accent-[#2E7D32]"
            />
            {bi('Notify guardians on bus boarding', 'বাসে ওঠার সময় অভিভাবককে SMS/নোটিফিকেশন')}
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyAlighting}
              onChange={(e) => setNotifyAlighting(e.target.checked)}
              className="rounded-none accent-[#2E7D32]"
            />
            {bi('Notify guardians on safe alighting', 'নামার সময় অভিভাবককে নিশ্চিতকরণ')}
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyAlerts}
              onChange={(e) => setNotifyAlerts(e.target.checked)}
              className="rounded-none accent-[#2E7D32]"
            />
            {bi('Notify guardians on speed/delay alerts', 'গতি বা বিলম্ব সতর্কতা পাঠানো')}
          </label>
        </div>

        <Can anyPermissions={['transport.manage']}>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save Transport Settings', 'সেটিংস সংরক্ষণ করুন')}
          </button>
        </Can>
      </form>
    </div>
  );
}

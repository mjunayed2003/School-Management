'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { XIcon } from '@/components/ui/icons';
import { formatBdt, type TransportRoute } from './types';

interface TransportRoutesTabProps {
  routes: TransportRoute[];
  loading: boolean;
  submitting: boolean;
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  onApplyFilters: () => void;
  onCreateRoute: (payload: {
    code: string;
    name: string;
    startLocation: string;
    endLocation: string;
    monthlyFeeMinorUnits: number;
  }) => Promise<boolean>;
  onCreateStop: (
    routeId: string,
    payload: {
      name: string;
      sequence: number;
      latitude: number;
      longitude: number;
      pickupTime?: string;
    },
  ) => Promise<boolean>;
  onDeleteStop: (stopId: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function TransportRoutesTab({
  routes,
  loading,
  submitting,
  searchQuery,
  onSearchQueryChange,
  onApplyFilters,
  onCreateRoute,
  onCreateStop,
  onDeleteStop,
  bi,
}: TransportRoutesTabProps) {
  const [routeCode, setRouteCode] = useState('');
  const [routeName, setRouteName] = useState('');
  const [startLocation, setStartLocation] = useState('');
  const [endLocation, setEndLocation] = useState('');
  const [routeFeeBdt, setRouteFeeBdt] = useState('1500');

  const [stopRouteId, setStopRouteId] = useState('');
  const [stopName, setStopName] = useState('');
  const [stopSeq, setStopSeq] = useState('1');
  const [stopLat, setStopLat] = useState('23.8103');
  const [stopLng, setStopLng] = useState('90.4125');
  const [stopPickupTime, setStopPickupTime] = useState('07:30');
  const [busyStopId, setBusyStopId] = useState<string | null>(null);

  const effectiveStopRouteId = stopRouteId || routes[0]?.id || '';

  const submitRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeCode.trim() || !routeName.trim() || !startLocation.trim() || !endLocation.trim()) {
      return;
    }
    const ok = await onCreateRoute({
      code: routeCode.trim().toUpperCase(),
      name: routeName.trim(),
      startLocation: startLocation.trim(),
      endLocation: endLocation.trim(),
      monthlyFeeMinorUnits: Math.max(0, Math.round((Number(routeFeeBdt) || 0) * 100)),
    });
    if (ok) {
      setRouteCode('');
      setRouteName('');
      setStartLocation('');
      setEndLocation('');
    }
  };

  const submitStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveStopRouteId || !stopName.trim()) return;
    const ok = await onCreateStop(effectiveStopRouteId, {
      name: stopName.trim(),
      sequence: Math.max(1, Number(stopSeq) || 1),
      latitude: Number(stopLat) || 23.8103,
      longitude: Number(stopLng) || 90.4125,
      ...(stopPickupTime.trim() ? { pickupTime: stopPickupTime.trim() } : {}),
    });
    if (ok) {
      setStopName('');
      setStopSeq(String((Number(stopSeq) || 1) + 1));
    }
  };

  const removeStop = async (stopId: string) => {
    setBusyStopId(stopId);
    try {
      await onDeleteStop(stopId);
    } finally {
      setBusyStopId(null);
    }
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['transport.manage']}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Add Route */}
          <form
            onSubmit={submitRoute}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Transport Route', 'নতুন বাস রুট তৈরি করুন')}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Route Code *', 'রুট কোড *')}
                </label>
                <input
                  type="text"
                  required
                  value={routeCode}
                  onChange={(e) => setRouteCode(e.target.value)}
                  placeholder="RT-01"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Route Name *', 'রুটের নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder={bi('e.g. Uttara - Main Campus', 'যেমন: উত্তরা - মূল ক্যাম্পাস')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Start Location *', 'শুরুর স্থান *')}
                </label>
                <input
                  type="text"
                  required
                  value={startLocation}
                  onChange={(e) => setStartLocation(e.target.value)}
                  placeholder={bi('e.g. Uttara Sector 10', 'যেমন: উত্তরা সেক্টর ১০')}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('End Location *', 'গন্তব্য স্থান *')}
                </label>
                <input
                  type="text"
                  required
                  value={endLocation}
                  onChange={(e) => setEndLocation(e.target.value)}
                  placeholder={bi('e.g. Main School Campus', 'যেমন: মূল স্কুল ক্যাম্পাস')}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Monthly Fee (BDT)', 'মাসিক ভাড়া (টাকা)')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={routeFeeBdt}
                  onChange={(e) => setRouteFeeBdt(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {bi('Save Route', 'রুট সংরক্ষণ করুন')}
            </button>
          </form>

          {/* Add Stop */}
          <form
            onSubmit={submitStop}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Bus Stop to Route', 'রুটে বাস স্টপ যোগ করুন')}
              </h2>
            </div>
            {routes.length === 0 ? (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-none p-3">
                {bi(
                  'Create at least one route on the left before adding stops.',
                  'স্টপ যোগ করার আগে বাম পাশ থেকে একটি রুট তৈরি করুন।',
                )}
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Select Route *', 'রুট নির্বাচন করুন *')}
                    </label>
                    <select
                      required
                      value={effectiveStopRouteId}
                      onChange={(e) => setStopRouteId(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      {routes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.code} — {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Sequence *', 'ক্রম *')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={stopSeq}
                      onChange={(e) => setStopSeq(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Stop Name *', 'স্টপের নাম *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={stopName}
                      onChange={(e) => setStopName(e.target.value)}
                      placeholder={bi('e.g. House Building Mor', 'যেমন: হাউজ বিল্ডিং মোড়')}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Pickup Time', 'পিকআপ সময়')}
                    </label>
                    <input
                      type="text"
                      value={stopPickupTime}
                      onChange={(e) => setStopPickupTime(e.target.value)}
                      placeholder="07:30"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Latitude *', 'অক্ষাংশ *')}
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={stopLat}
                      onChange={(e) => setStopLat(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Longitude *', 'দ্রাঘিমাংশ *')}
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={stopLng}
                      onChange={(e) => setStopLng(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {bi('Add Bus Stop', 'স্টপ যোগ করুন')}
                </button>
              </>
            )}
          </form>
        </div>
      </Can>

      {/* Configured Routes & Stops List */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Configured Bus Routes (${routes.length})`,
              `নির্ধারিত বাস রুটসমূহ (${routes.length})`,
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
              placeholder={bi('Search route code or name...', 'রুট কোড বা নাম খুঁজুন...')}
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
          <p className="text-xs text-slate-500 py-6">{bi('Loading routes...', 'লোড হচ্ছে...')}</p>
        ) : routes.length === 0 ? (
          <p className="text-xs text-slate-500 py-6">
            {bi('No transport routes configured yet.', 'এখনও কোনো রুট তৈরি হয়নি।')}
          </p>
        ) : (
          <div className="space-y-4">
            {routes.map((r) => (
              <div key={r.id} className="border border-slate-200 rounded-none p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30 rounded-none">
                        {r.code}
                      </span>
                      <span className="text-sm font-bold text-slate-900">{r.name}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {r.startLocation} — {r.endLocation}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-xs font-bold text-[#2E7D32]">
                      {formatBdt(r.monthlyFeeMinorUnits)} / {bi('month', 'মাস')}
                    </span>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {r._count?.studentAssignments ?? 0} {bi('riders', 'শিক্ষার্থী')} •{' '}
                      {r._count?.assignedVehicles ?? 0} {bi('vehicles', 'গাড়ি')}
                    </div>
                  </div>
                </div>

                {(r.stops ?? []).length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-600 mb-2">
                      {bi('Ordered Stops:', 'স্টপসমূহ:')}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(r.stops ?? []).map((stop) => (
                        <span
                          key={stop.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none bg-slate-50 border border-slate-200 text-xs text-slate-800"
                        >
                          <span className="font-mono font-bold text-[#2E7D32]">
                            #{stop.sequence}
                          </span>
                          <span>{stop.name}</span>
                          {stop.pickupTime && (
                            <span className="font-mono text-[10px] text-slate-500">
                              ({stop.pickupTime})
                            </span>
                          )}
                          <Can anyPermissions={['transport.manage']}>
                            <button
                              type="button"
                              aria-label={`Remove stop ${stop.name}`}
                              disabled={busyStopId === stop.id}
                              onClick={() => void removeStop(stop.id)}
                              className="text-slate-400 hover:text-rose-700 disabled:opacity-50 cursor-pointer ml-1"
                            >
                              <XIcon className="w-3 h-3" />
                            </button>
                          </Can>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

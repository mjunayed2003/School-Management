'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type TransportTab = 'routes' | 'vehicles' | 'staff' | 'assignments';

interface TransportStop {
  id: string;
  name: string;
  sequence: number;
  pickupTime?: string | null;
  dropTime?: string | null;
}

interface TransportRoute {
  id: string;
  code: string;
  name: string;
  startLocation?: string;
  endLocation?: string;
  monthlyFeeMinorUnits?: number;
  isActive?: boolean;
  stops?: TransportStop[];
}

interface TransportVehicle {
  id: string;
  registrationNumber: string;
  vehicleType?: string;
  capacity?: number;
  status?: string;
  fitnessExpiryDate?: string;
  insuranceExpiryDate?: string;
  assignedRoute?: { name?: string } | null;
}

interface TransportStaff {
  id: string;
  type: string;
  name: string;
  phone?: string;
  licenseNumber?: string | null;
  licenseExpiryDate?: string | null;
}

interface TransportAssignment {
  id: string;
  direction?: string;
  monthlyFeeMinorUnits?: number;
  effectiveFrom?: string;
  student?: { nameEn?: string; nameBn?: string; studentCode?: string };
  route?: { name?: string; code?: string };
  pickupStop?: { name?: string };
}

interface StudentOption {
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

function formatBdt(poisha: number | undefined): string {
  const safe = typeof poisha === 'number' && Number.isFinite(poisha) ? poisha : 0;
  return `৳ ${(safe / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function TransportDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<TransportTab>('routes');

  const [routes, setRoutes] = useState<TransportRoute[]>([]);
  const [vehicles, setVehicles] = useState<TransportVehicle[]>([]);
  const [staff, setStaff] = useState<TransportStaff[]>([]);
  const [assignments, setAssignments] = useState<TransportAssignment[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Route Form (CreateRouteDto)
  const [routeCode, setRouteCode] = useState('');
  const [routeName, setRouteName] = useState('');
  const [startLocation, setStartLocation] = useState('');
  const [endLocation, setEndLocation] = useState('');
  const [routeFeeBdt, setRouteFeeBdt] = useState('1500');

  // Stop Form (CreateStopDto)
  const [stopRouteId, setStopRouteId] = useState('');
  const [stopName, setStopName] = useState('');
  const [stopSeq, setStopSeq] = useState('1');
  const [stopLat, setStopLat] = useState('23.8103');
  const [stopLng, setStopLng] = useState('90.4125');
  const [stopPickupTime, setStopPickupTime] = useState('07:30');

  // Vehicle Form (CreateVehicleDto)
  const [vehRegNo, setVehRegNo] = useState('');
  const [vehType, setVehType] = useState<'BUS' | 'MINIBUS' | 'MICROBUS' | 'VAN' | 'OTHER'>('BUS');
  const [vehCapacity, setVehCapacity] = useState('40');
  const [vehFitnessExpiry, setVehFitnessExpiry] = useState('2027-12-31');
  const [vehInsuranceExpiry, setVehInsuranceExpiry] = useState('2027-12-31');
  const [vehRouteId, setVehRouteId] = useState('');

  // Staff Form (CreateTransportStaffDto)
  const [staffType, setStaffType] = useState<'DRIVER' | 'HELPER'>('DRIVER');
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffLicense, setStaffLicense] = useState('');
  const [staffLicenseExpiry, setStaffLicenseExpiry] = useState('2028-12-31');

  // Student Assignment Form (AssignStudentTransportDto)
  const [assignStudentId, setAssignStudentId] = useState('');
  const [assignRouteId, setAssignRouteId] = useState('');
  const [routeStops, setRouteStops] = useState<TransportStop[]>([]);
  const [assignStopId, setAssignStopId] = useState('');
  const [assignDirection, setAssignDirection] = useState<
    'ROUND_TRIP' | 'PICKUP_ONLY' | 'DROP_ONLY'
  >('ROUND_TRIP');
  const [assignEffectiveFrom, setAssignEffectiveFrom] = useState(
    new Date().toISOString().split('T')[0] ?? '2026-01-01',
  );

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
      const [rRes, vRes, sRes, aRes, stRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/transport/routes'),
        apiClient.get<unknown>('/api/v1/transport/vehicles'),
        apiClient.get<unknown>('/api/v1/transport/staff'),
        apiClient.get<unknown>('/api/v1/transport/assignments'),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
      ]);

      if (rRes.status === 'fulfilled') {
        const list = extractArray<TransportRoute>(rRes.value);
        setRoutes(list);
        if (list.length > 0 && !stopRouteId) setStopRouteId(list[0]!.id);
        if (list.length > 0 && !assignRouteId) setAssignRouteId(list[0]!.id);
      }
      if (vRes.status === 'fulfilled') setVehicles(extractArray<TransportVehicle>(vRes.value));
      if (sRes.status === 'fulfilled') setStaff(extractArray<TransportStaff>(sRes.value));
      if (aRes.status === 'fulfilled')
        setAssignments(extractArray<TransportAssignment>(aRes.value));
      if (stRes.status === 'fulfilled') {
        const list = extractArray<StudentOption>(stRes.value);
        setStudents(list);
        if (list.length > 0 && !assignStudentId) setAssignStudentId(list[0]!.id);
      }
    } finally {
      setLoading(false);
    }
  }, [stopRouteId, assignRouteId, assignStudentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Load stops when assignRouteId changes
  useEffect(() => {
    if (activeTab !== 'assignments' || !assignRouteId) return;
    let active = true;
    async function loadRouteStops() {
      try {
        const detail = await apiClient.get<TransportRoute>(
          `/api/v1/transport/routes/${assignRouteId}`,
        );
        if (!active) return;
        const stops = detail?.stops ?? [];
        setRouteStops(stops);
        setAssignStopId(stops[0]?.id ?? '');
      } catch {
        if (!active) return;
        setRouteStops([]);
        setAssignStopId('');
      }
    }
    void loadRouteStops();
    return () => {
      active = false;
    };
  }, [activeTab, assignRouteId]);

  // 1. Create Route
  const handleAddRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeCode.trim() || !routeName.trim() || !startLocation.trim() || !endLocation.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/transport/routes', {
        code: routeCode.trim().toUpperCase(),
        name: routeName.trim(),
        startLocation: startLocation.trim(),
        endLocation: endLocation.trim(),
        monthlyFeeMinorUnits: Math.round((Number(routeFeeBdt) || 0) * 100),
      });
      setRouteCode('');
      setRouteName('');
      setStartLocation('');
      setEndLocation('');
      showMessage('success', bi('Transport route created.', 'পরিবহন রুট তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create route.', 'রুট তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Add Stop to Route
  const handleAddStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stopRouteId || !stopName.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/transport/routes/${stopRouteId}/stops`, {
        name: stopName.trim(),
        sequence: Math.max(1, Number(stopSeq) || 1),
        latitude: Number(stopLat) || 23.8103,
        longitude: Number(stopLng) || 90.4125,
        ...(stopPickupTime.trim() ? { pickupTime: stopPickupTime.trim() } : {}),
      });
      setStopName('');
      setStopSeq(String((Number(stopSeq) || 1) + 1));
      showMessage('success', bi('Bus stop added to route.', 'বাস স্টপ রুটে যোগ হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add stop.', 'স্টপ যোগ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 3. Create Vehicle
  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehRegNo.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/transport/vehicles', {
        registrationNumber: vehRegNo.trim().toUpperCase(),
        vehicleType: vehType,
        capacity: Math.max(1, Number(vehCapacity) || 30),
        fitnessExpiryDate: vehFitnessExpiry,
        insuranceExpiryDate: vehInsuranceExpiry,
        ...(vehRouteId ? { assignedRouteId: vehRouteId } : {}),
      });
      setVehRegNo('');
      showMessage('success', bi('Vehicle registered successfully.', 'গাড়ি সফলভাবে নিবন্ধিত হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to register vehicle.', 'গাড়ি নিবন্ধন ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Create Driver / Helper
  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffPhone.trim()) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/transport/staff', {
        type: staffType,
        name: staffName.trim(),
        phone: staffPhone.trim(),
        ...(staffLicense.trim() ? { licenseNumber: staffLicense.trim() } : {}),
        ...(staffLicense.trim() && staffLicenseExpiry
          ? { licenseExpiryDate: staffLicenseExpiry }
          : {}),
      });
      setStaffName('');
      setStaffPhone('');
      setStaffLicense('');
      showMessage('success', bi('Transport staff added.', 'ড্রাইভার / হেল্পার যোগ হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to add transport staff.', 'স্টাফ যোগ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 5. Assign Student to Route
  const handleAssignStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignStudentId || !assignRouteId || !assignStopId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/transport/assignments', {
        studentId: assignStudentId,
        routeId: assignRouteId,
        pickupStopId: assignStopId,
        direction: assignDirection,
        effectiveFrom: assignEffectiveFrom,
      });
      showMessage(
        'success',
        bi('Student assigned to transport route.', 'শিক্ষার্থীকে বাস রুটে যুক্ত করা হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to assign student.', 'শিক্ষার্থী অ্যাসাইন ব্যর্থ হয়েছে।'),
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
        {/* Header & KPIs */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {bi('Transport & GPS Fleet Management', 'পরিবহন ও জিপিএস ব্যবস্থাপনা')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {bi(
                  'Manage school bus routes, stops, fleet vehicles, drivers/helpers, and student bus assignments.',
                  'স্কুল বাসের রুট, স্টপেজ, গাড়ি, ড্রাইভার/হেল্পার এবং শিক্ষার্থীদের বাস অ্যাসাইনমেন্ট পরিচালনা করুন।',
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

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Active Routes', 'সক্রিয় রুট')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : routes.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Fleet Vehicles', 'গাড়ির সংখ্যা')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : vehicles.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Drivers & Helpers', 'ড্রাইভার ও হেল্পার')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : staff.length}
              </p>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-semibold">
                {bi('Assigned Students', 'বাস ব্যবহারকারী শিক্ষার্থী')}
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? '...' : assignments.length}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pt-2">
            {(
              [
                { id: 'routes', label: bi('1. Routes & Stops', '১. রুট ও স্টপেজ') },
                { id: 'vehicles', label: bi('2. Fleet Vehicles', '২. গাড়ি ও ফিটনেস') },
                { id: 'staff', label: bi('3. Drivers & Helpers', '৩. ড্রাইভার ও হেল্পার') },
                {
                  id: 'assignments',
                  label: bi('4. Student Bus Assignments', '৪. শিক্ষার্থী অ্যাসাইনমেন্ট'),
                },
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

        {/* TAB 1: ROUTES & STOPS */}
        {activeTab === 'routes' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddRoute}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Step 1: Add Transport Route', 'ধাপ ১: নতুন বাস রুট তৈরি করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Monthly Fee (BDT)', 'মাসিক ভাড়া (টাকা)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={routeFeeBdt}
                    onChange={(e) => setRouteFeeBdt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('End Location *', 'গন্তব্য স্থান *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={endLocation}
                    onChange={(e) => setEndLocation(e.target.value)}
                    placeholder={bi('e.g. Main School Campus', 'যেমন: মূল স্কুল ক্যাম্পাস')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('+ Add Route', '+ রুট যোগ করুন')}
              </button>
            </form>

            {/* Step 2: Add Bus Stop */}
            {routes.length > 0 && (
              <form
                onSubmit={handleAddStop}
                className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
              >
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Step 2: Add Bus Stop to Route', 'ধাপ ২: রুটে বাস স্টপ যোগ করুন')}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Select Route *', 'রুট নির্বাচন করুন *')}
                    </label>
                    <select
                      required
                      value={stopRouteId}
                      onChange={(e) => setStopRouteId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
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
                      {bi('Stop Name *', 'স্টপের নাম *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={stopName}
                      onChange={(e) => setStopName(e.target.value)}
                      placeholder={bi('e.g. House Building Mor', 'যেমন: হাউজ বিল্ডিং মোড়')}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Stop Sequence *', 'স্টপ ক্রম (Sequence) *')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={stopSeq}
                      onChange={(e) => setStopSeq(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Latitude (GPS) *', 'অক্ষাংশ (Latitude) *')}
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={stopLat}
                      onChange={(e) => setStopLat(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Longitude (GPS) *', 'দ্রাঘিমাংশ (Longitude) *')}
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={stopLng}
                      onChange={(e) => setStopLng(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Pickup Time (Optional)', 'পিকআপ সময় (ঐচ্ছিক)')}
                    </label>
                    <input
                      type="text"
                      value={stopPickupTime}
                      onChange={(e) => setStopPickupTime(e.target.value)}
                      placeholder="07:30"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {bi('+ Add Stop', '+ স্টপ যোগ করুন')}
                </button>
              </form>
            )}

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Configured Routes', 'নির্ধারিত বাস রুটসমূহ')}
              </h2>
              {routes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No transport routes configured yet.', 'এখনও কোনো রুট তৈরি হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Code', 'কোড')}</th>
                        <th className="py-2.5 px-3">{bi('Route Name', 'রুটের নাম')}</th>
                        <th className="py-2.5 px-3">{bi('From → To', 'শুরু → গন্তব্য')}</th>
                        <th className="py-2.5 px-3">{bi('Monthly Fee', 'মাসিক ভাড়া')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {routes.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold">{r.code}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{r.name}</td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {r.startLocation} → {r.endLocation}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-emerald-700">
                            {formatBdt(r.monthlyFeeMinorUnits)}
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

        {/* TAB 2: FLEET VEHICLES */}
        {activeTab === 'vehicles' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddVehicle}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Register Fleet Vehicle', 'নতুন স্কুল বাস / গাড়ি যোগ করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Registration Number *', 'গাড়ির রেজিস্ট্রেশন নম্বর *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={vehRegNo}
                    onChange={(e) => setVehRegNo(e.target.value)}
                    placeholder="DHAKA-METRO-BA-11-2233"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Vehicle Type *', 'গাড়ির ধরন *')}
                  </label>
                  <select
                    value={vehType}
                    onChange={(e) => setVehType(e.target.value as typeof vehType)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="BUS">Bus</option>
                    <option value="MINIBUS">Minibus</option>
                    <option value="MICROBUS">Microbus</option>
                    <option value="VAN">Van</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Seat Capacity *', 'আসন সংখ্যা *')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={vehCapacity}
                    onChange={(e) => setVehCapacity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Fitness Expiry Date *', 'ফিটনেস মেয়াদ শেষ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={vehFitnessExpiry}
                    onChange={(e) => setVehFitnessExpiry(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Insurance Expiry Date *', 'ইন্স্যুরেন্স মেয়াদ শেষ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={vehInsuranceExpiry}
                    onChange={(e) => setVehInsuranceExpiry(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Assigned Route (Optional)', 'নির্ধারিত রুট (ঐচ্ছিক)')}
                  </label>
                  <select
                    value={vehRouteId}
                    onChange={(e) => setVehRouteId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="">{bi('-- None --', '-- নেই --')}</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} — {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('+ Save Vehicle', '+ গাড়ি সংরক্ষণ করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Fleet Vehicles List', 'নিবন্ধিত গাড়ির তালিকা')}
              </h2>
              {vehicles.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No vehicles registered yet.', 'এখনও কোনো গাড়ি যোগ হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Reg. Number', 'রেজিস্ট্রেশন')}</th>
                        <th className="py-2.5 px-3">{bi('Type', 'ধরন')}</th>
                        <th className="py-2.5 px-3">{bi('Capacity', 'আসন')}</th>
                        <th className="py-2.5 px-3">{bi('Fitness Expiry', 'ফিটনেস মেয়াদ')}</th>
                        <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {vehicles.map((v) => (
                        <tr key={v.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold">
                            {v.registrationNumber}
                          </td>
                          <td className="py-2.5 px-3">{v.vehicleType}</td>
                          <td className="py-2.5 px-3">{v.capacity}</td>
                          <td className="py-2.5 px-3">
                            {v.fitnessExpiryDate ? String(v.fitnessExpiryDate).split('T')[0] : '-'}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                              {v.status ?? 'ACTIVE'}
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

        {/* TAB 3: DRIVERS & HELPERS */}
        {activeTab === 'staff' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddStaff}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Driver / Helper', 'নতুন ড্রাইভার / হেল্পার যোগ করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Role Type *', 'পদবি *')}
                  </label>
                  <select
                    value={staffType}
                    onChange={(e) => setStaffType(e.target.value as 'DRIVER' | 'HELPER')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="DRIVER">{bi('Driver', 'ড্রাইভার')}</option>
                    <option value="HELPER">{bi('Helper / Attendant', 'হেল্পার')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Full Name *', 'পূর্ণ নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    placeholder={bi('e.g. Md. Rafiq Mia', 'যেমন: মোঃ রফিক মিয়া')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Phone Number *', 'মোবাইল নম্বর *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={staffPhone}
                    onChange={(e) => setStaffPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Driving License Number (Optional)', 'ড্রাইভিং লাইসেন্স নম্বর (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="text"
                    value={staffLicense}
                    onChange={(e) => setStaffLicense(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('License Expiry Date', 'লাইসেন্স মেয়াদ শেষ')}
                  </label>
                  <input
                    type="date"
                    value={staffLicenseExpiry}
                    onChange={(e) => setStaffLicenseExpiry(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('+ Save Staff', '+ সংরক্ষণ করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Registered Drivers & Helpers', 'ড্রাইভার ও হেল্পার তালিকা')}
              </h2>
              {staff.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No drivers or helpers added yet.', 'এখনও কোনো ড্রাইভার বা হেল্পার যোগ হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                        <th className="py-2.5 px-3">{bi('Type', 'পদবি')}</th>
                        <th className="py-2.5 px-3">{bi('Phone', 'ফোন')}</th>
                        <th className="py-2.5 px-3">{bi('License', 'লাইসেন্স')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {staff.map((st) => (
                        <tr key={st.id}>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{st.name}</td>
                          <td className="py-2.5 px-3">{st.type}</td>
                          <td className="py-2.5 px-3">{st.phone || '-'}</td>
                          <td className="py-2.5 px-3 font-mono">{st.licenseNumber || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: STUDENT BUS ASSIGNMENTS */}
        {activeTab === 'assignments' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAssignStudent}
              className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Assign Student to Bus Route', 'শিক্ষার্থীকে বাস রুটে যুক্ত করুন')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
                  </label>
                  <select
                    required
                    value={assignStudentId}
                    onChange={(e) => setAssignStudentId(e.target.value)}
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
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Route *', 'রুট নির্বাচন করুন *')}
                  </label>
                  <select
                    required
                    value={assignRouteId}
                    onChange={(e) => setAssignRouteId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {routes.length === 0 ? (
                      <option value="">{bi('Create a route first', 'আগে রুট তৈরি করুন')}</option>
                    ) : (
                      routes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.code} — {r.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Pickup Stop *', 'পিকআপ স্টপ *')}
                  </label>
                  <select
                    required
                    value={assignStopId}
                    onChange={(e) => setAssignStopId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {routeStops.length === 0 ? (
                      <option value="">
                        {bi('Add stops to this route in Tab 1', 'ট্যাব ১-এ এই রুটে স্টপ যোগ করুন')}
                      </option>
                    ) : (
                      routeStops.map((st) => (
                        <option key={st.id} value={st.id}>
                          #{st.sequence} {st.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Trip Direction *', 'যাতায়াতের ধরন *')}
                  </label>
                  <select
                    value={assignDirection}
                    onChange={(e) => setAssignDirection(e.target.value as typeof assignDirection)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="ROUND_TRIP">
                      {bi('Round Trip (Both Ways)', 'আসা-যাওয়া উভয়')}
                    </option>
                    <option value="PICKUP_ONLY">{bi('Pickup Only', 'শুধু আসা (Pickup)')}</option>
                    <option value="DROP_ONLY">{bi('Drop Only', 'শুধু যাওয়া (Drop)')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Effective From *', 'কার্যকর তারিখ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={assignEffectiveFrom}
                    onChange={(e) => setAssignEffectiveFrom(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || !assignStudentId || !assignRouteId || !assignStopId}
                className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {bi('Assign Student', 'শিক্ষার্থী অ্যাসাইন করুন')}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {bi('Assigned Students List', 'বাস ব্যবহারকারী শিক্ষার্থীদের তালিকা')}
              </h2>
              {assignments.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {bi('No students assigned to transport yet.', 'এখনও কোনো শিক্ষার্থী অ্যাসাইন হয়নি।')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b">
                      <tr>
                        <th className="py-2.5 px-3">{bi('Student', 'শিক্ষার্থী')}</th>
                        <th className="py-2.5 px-3">{bi('Route', 'রুট')}</th>
                        <th className="py-2.5 px-3">{bi('Pickup Stop', 'স্টপ')}</th>
                        <th className="py-2.5 px-3">{bi('Direction', 'ধরন')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {assignments.map((a) => (
                        <tr key={a.id}>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {a.student?.nameEn || a.student?.nameBn || '-'}
                          </td>
                          <td className="py-2.5 px-3">{a.route?.name || '-'}</td>
                          <td className="py-2.5 px-3">{a.pickupStop?.name || '-'}</td>
                          <td className="py-2.5 px-3">{a.direction || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Can>
  );
}

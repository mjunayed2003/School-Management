'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  formatBdt,
  type AttendanceEventValue,
  type StudentOption,
  type TransportAssignment,
  type TransportRoute,
  type TransportStaff,
  type TransportStop,
  type TransportTrip,
  type TransportVehicle,
  type TripDirectionValue,
  type TripTypeValue,
} from './types';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

interface TransportTripsTabProps {
  routes: TransportRoute[];
  vehicles: TransportVehicle[];
  staff: TransportStaff[];
  students: StudentOption[];
  assignments: TransportAssignment[];
  trips: TransportTrip[];
  selectedAssignRouteId: string;
  onSelectAssignRouteId: (id: string) => void;
  routeStops: TransportStop[];
  assignmentSearch: string;
  tripSearch: string;
  onAssignmentSearchChange: (val: string) => void;
  onTripSearchChange: (val: string) => void;
  onApplyFilters: () => void;
  loading: boolean;
  submitting: boolean;
  busyTripId: string | null;
  onAssignStudent: (payload: {
    studentId: string;
    routeId: string;
    pickupStopId: string;
    direction: TripDirectionValue;
    effectiveFrom: string;
  }) => Promise<boolean>;
  onCreateTrip: (payload: {
    routeId: string;
    vehicleId: string;
    driverId: string;
    helperId?: string;
    tripType: TripTypeValue;
    tripDate: string;
  }) => Promise<boolean>;
  onTripLifecycle: (tripId: string, action: 'start' | 'complete') => Promise<void>;
  onRecordAttendance: (payload: {
    tripId: string;
    studentId: string;
    stopId: string;
    eventType: AttendanceEventValue;
  }) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function TransportTripsTab({
  routes,
  vehicles,
  staff,
  students,
  assignments,
  trips,
  selectedAssignRouteId,
  onSelectAssignRouteId,
  routeStops,
  assignmentSearch,
  tripSearch,
  onAssignmentSearchChange,
  onTripSearchChange,
  onApplyFilters,
  loading,
  submitting,
  busyTripId,
  onAssignStudent,
  onCreateTrip,
  onTripLifecycle,
  onRecordAttendance,
  bi,
}: TransportTripsTabProps) {
  const drivers = staff.filter((s) => s.type === 'DRIVER');
  const helpers = staff.filter((s) => s.type === 'HELPER');
  const todayIso = getDhakaDateIso();

  // Assignment State
  const [studentId, setStudentId] = useState('');
  const [stopId, setStopId] = useState('');
  const [direction, setDirection] = useState<TripDirectionValue>('ROUND_TRIP');
  const [effectiveFrom, setEffectiveFrom] = useState(todayIso);

  // Schedule Trip State
  const [tripRouteId, setTripRouteId] = useState('');
  const [tripVehicleId, setTripVehicleId] = useState('');
  const [tripDriverId, setTripDriverId] = useState('');
  const [tripHelperId, setTripHelperId] = useState('');
  const [tripType, setTripType] = useState<TripTypeValue>('MORNING_PICKUP');
  const [tripDate, setTripDate] = useState(todayIso);

  // Boarding Attendance State
  const [attTripId, setAttTripId] = useState('');
  const [attStudentId, setAttStudentId] = useState('');
  const [attStopId, setAttStopId] = useState('');
  const [attEvent, setAttEvent] = useState<AttendanceEventValue>('BOARDED');

  const effectiveAssignStudentId = studentId || students[0]?.id || '';
  const effectiveAssignStopId = routeStops.some((s) => s.id === stopId)
    ? stopId
    : (routeStops[0]?.id ?? '');

  const effectiveTripRouteId = tripRouteId || routes[0]?.id || '';
  const effectiveTripVehicleId = tripVehicleId || vehicles[0]?.id || '';
  const effectiveTripDriverId = tripDriverId || drivers[0]?.id || '';

  const activeTrips = trips.filter((t) => t.status === 'IN_PROGRESS' || t.status === 'SCHEDULED');
  const effectiveAttTripId = attTripId || activeTrips[0]?.id || '';
  const effectiveAttStudentId = attStudentId || students[0]?.id || '';
  const selectedTripRouteStops =
    routes.find((r) => r.id === trips.find((t) => t.id === effectiveAttTripId)?.route?.id)?.stops ??
    routeStops;
  const effectiveAttStopId = selectedTripRouteStops.some((s) => s.id === attStopId)
    ? attStopId
    : (selectedTripRouteStops[0]?.id ?? '');

  const submitAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAssignStudentId || !selectedAssignRouteId || !effectiveAssignStopId) return;
    await onAssignStudent({
      studentId: effectiveAssignStudentId,
      routeId: selectedAssignRouteId,
      pickupStopId: effectiveAssignStopId,
      direction,
      effectiveFrom,
    });
  };

  const submitTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveTripRouteId || !effectiveTripVehicleId || !effectiveTripDriverId) return;
    await onCreateTrip({
      routeId: effectiveTripRouteId,
      vehicleId: effectiveTripVehicleId,
      driverId: effectiveTripDriverId,
      ...(tripHelperId ? { helperId: tripHelperId } : {}),
      tripType,
      tripDate,
    });
  };

  const submitAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAttTripId || !effectiveAttStudentId || !effectiveAttStopId) return;
    await onRecordAttendance({
      tripId: effectiveAttTripId,
      studentId: effectiveAttStudentId,
      stopId: effectiveAttStopId,
      eventType: attEvent,
    });
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['transport.manage', 'transport.trip']}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Assign Student */}
          <Can anyPermissions={['transport.manage']}>
            <form
              onSubmit={submitAssign}
              className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
            >
              <div className="border-b border-slate-100 pb-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Assign Student to Bus Route', 'শিক্ষার্থীকে বাস রুটে যুক্ত করুন')}
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Student *', 'শিক্ষার্থী *')}
                  </label>
                  <select
                    required
                    value={effectiveAssignStudentId}
                    onChange={(e) => setStudentId(e.target.value)}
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
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Select Route *', 'রুট *')}
                  </label>
                  <select
                    required
                    value={selectedAssignRouteId}
                    onChange={(e) => onSelectAssignRouteId(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {routes.length === 0 ? (
                      <option value="">{bi('Create route first', 'আগে রুট তৈরি করুন')}</option>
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
                    value={effectiveAssignStopId}
                    onChange={(e) => setStopId(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {routeStops.length === 0 ? (
                      <option value="">{bi('Add stop to route first', 'আগে স্টপ যোগ করুন')}</option>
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
                    {bi('Direction *', 'যাতায়াতের ধরন *')}
                  </label>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as TripDirectionValue)}
                    className={INPUT_CLASS}
                  >
                    <option value="ROUND_TRIP">{bi('Round Trip', 'আসা-যাওয়া উভয়')}</option>
                    <option value="PICKUP_ONLY">{bi('Pickup Only', 'শুধু আসা')}</option>
                    <option value="DROP_ONLY">{bi('Drop Only', 'শুধু যাওয়া')}</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {bi('Effective From *', 'কার্যকর তারিখ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={effectiveFrom}
                    onChange={(e) => setEffectiveFrom(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || !effectiveAssignStudentId || !effectiveAssignStopId}
                className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {bi('Assign Student', 'শিক্ষার্থী অ্যাসাইন করুন')}
              </button>
            </form>
          </Can>

          {/* Schedule Trip & Mark Attendance */}
          <div className="space-y-6">
            <Can anyPermissions={['transport.manage']}>
              <form
                onSubmit={submitTrip}
                className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
              >
                <div className="border-b border-slate-100 pb-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {bi('Schedule Daily Bus Trip', 'দৈনিক বাস ট্রিপ নির্ধারণ করুন')}
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Route *', 'রুট *')}
                    </label>
                    <select
                      required
                      value={effectiveTripRouteId}
                      onChange={(e) => setTripRouteId(e.target.value)}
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
                      {bi('Vehicle *', 'গাড়ি *')}
                    </label>
                    <select
                      required
                      value={effectiveTripVehicleId}
                      onChange={(e) => setTripVehicleId(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.registrationNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Driver *', 'ড্রাইভার *')}
                    </label>
                    <select
                      required
                      value={effectiveTripDriverId}
                      onChange={(e) => setTripDriverId(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      {drivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Helper (Optional)', 'হেল্পার (ঐচ্ছিক)')}
                    </label>
                    <select
                      value={tripHelperId}
                      onChange={(e) => setTripHelperId(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      <option value="">{bi('None', 'কেউ নয়')}</option>
                      {helpers.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Trip Type *', 'ট্রিপের ধরন *')}
                    </label>
                    <select
                      value={tripType}
                      onChange={(e) => setTripType(e.target.value as TripTypeValue)}
                      className={INPUT_CLASS}
                    >
                      <option value="MORNING_PICKUP">{bi('Morning Pickup', 'সকাল পিকআপ')}</option>
                      <option value="AFTERNOON_DROP">{bi('Afternoon Drop', 'বিকাল ড্রপ')}</option>
                      <option value="SPECIAL_EVENT">{bi('Special Event', 'বিশেষ ট্রিপ')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {bi('Trip Date *', 'ট্রিপের তারিখ *')}
                    </label>
                    <input
                      type="date"
                      required
                      value={tripDate}
                      onChange={(e) => setTripDate(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !effectiveTripRouteId ||
                    !effectiveTripVehicleId ||
                    !effectiveTripDriverId
                  }
                  className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {bi('Schedule Trip', 'ট্রিপ নির্ধারণ করুন')}
                </button>
              </form>
            </Can>

            {/* Quick Boarding / Alighting Log */}
            {activeTrips.length > 0 && (
              <form
                onSubmit={submitAttendance}
                className="bg-white p-5 rounded-none border border-slate-200 space-y-3"
              >
                <h2 className="text-sm font-bold text-slate-900">
                  {bi('Mark Student Boarding / Alighting', 'শিক্ষার্থীর বাসে ওঠা ও নামা রেকর্ড')}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={effectiveAttTripId}
                    onChange={(e) => setAttTripId(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {activeTrips.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.route?.code || ''} — {t.tripType} ({t.status})
                      </option>
                    ))}
                  </select>
                  <select
                    value={effectiveAttStudentId}
                    onChange={(e) => setAttStudentId(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nameEn || s.nameBn}
                      </option>
                    ))}
                  </select>
                  <select
                    value={effectiveAttStopId}
                    onChange={(e) => setAttStopId(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {selectedTripRouteStops.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={attEvent}
                    onChange={(e) => setAttEvent(e.target.value as AttendanceEventValue)}
                    className={INPUT_CLASS}
                  >
                    <option value="BOARDED">BOARDED</option>
                    <option value="ALIGHTED">ALIGHTED</option>
                    <option value="ABSENT">ABSENT</option>
                    <option value="MISSED">MISSED</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={submitting || !effectiveAttStopId}
                  className="px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {bi('Record Bus Event', 'রেকর্ড সংরক্ষণ করুন')}
                </button>
              </form>
            )}
          </div>
        </div>
      </Can>

      {/* Trips Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Scheduled & Active Trips (${trips.length})`,
              `নির্ধারিত ও চলমান ট্রিপ (${trips.length})`,
            )}
          </h2>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={tripSearch}
              onChange={(e) => onTripSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onApplyFilters();
                }
              }}
              placeholder={bi('Search route, vehicle, driver...', 'রুট, গাড়ি বা ড্রাইভার খুঁজুন...')}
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
          <p className="text-xs text-slate-500 py-4">{bi('Loading trips...', 'লোড হচ্ছে...')}</p>
        ) : trips.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {bi('No trips scheduled yet.', 'এখনও কোনো ট্রিপ নির্ধারিত হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Date & Type', 'তারিখ ও ধরন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Route', 'রুট')}</th>
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('Vehicle & Driver', 'গাড়ি ও ড্রাইভার')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trips.map((tr) => (
                  <tr key={tr.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-semibold text-slate-900">
                        {tr.tripDate ? String(tr.tripDate).split('T')[0] : '-'}
                      </div>
                      <div className="text-[11px] text-slate-500">{tr.tripType}</div>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {tr.route?.name || '-'}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-mono text-slate-800">
                        {tr.vehicle?.registrationNumber || '-'}
                      </div>
                      <div className="text-[11px] text-slate-500">{tr.driver?.name || '-'}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                          tr.status === 'IN_PROGRESS'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : tr.status === 'COMPLETED'
                              ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {tr.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <Can anyPermissions={['transport.manage', 'transport.trip']}>
                        {tr.status === 'SCHEDULED' && (
                          <button
                            type="button"
                            disabled={busyTripId === tr.id}
                            onClick={() => void onTripLifecycle(tr.id, 'start')}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white disabled:opacity-50 cursor-pointer"
                          >
                            {bi('Start Trip', 'ট্রিপ শুরু')}
                          </button>
                        )}
                        {tr.status === 'IN_PROGRESS' && (
                          <button
                            type="button"
                            disabled={busyTripId === tr.id}
                            onClick={() => void onTripLifecycle(tr.id, 'complete')}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-none border border-[#2E7D32] bg-[#EDF7EE] text-[#2E7D32] hover:bg-[#dcf2de] disabled:opacity-50 cursor-pointer"
                          >
                            {bi('Complete Trip', 'ট্রিপ শেষ')}
                          </button>
                        )}
                      </Can>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Assigned Students Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Assigned Student Riders (${assignments.length})`,
              `বাস ব্যবহারকারী শিক্ষার্থী তালিকা (${assignments.length})`,
            )}
          </h2>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={assignmentSearch}
              onChange={(e) => onAssignmentSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onApplyFilters();
                }
              }}
              placeholder={bi('Search student or route...', 'শিক্ষার্থী বা রুট খুঁজুন...')}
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

        {assignments.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {bi('No students assigned to transport yet.', 'এখনও কোনো শিক্ষার্থী অ্যাসাইন হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Student', 'শিক্ষার্থী')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Route', 'রুট')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Pickup Stop', 'স্টপ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Direction', 'ধরন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Monthly Fee', 'মাসিক ফি')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((a) => (
                  <tr key={a.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {a.student?.nameEn || a.student?.nameBn || '-'}
                      {a.student?.studentCode && (
                        <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                          ({a.student.studentCode})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{a.route?.name || '-'}</td>
                    <td className="py-2.5 px-3 text-slate-700">{a.pickupStop?.name || '-'}</td>
                    <td className="py-2.5 px-3">{a.direction || '-'}</td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#2E7D32]">
                      {formatBdt(a.monthlyFeeMinorUnits)}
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

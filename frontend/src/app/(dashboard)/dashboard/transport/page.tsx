'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { TransportFleetTab } from './_components/TransportFleetTab';
import { TransportRoutesTab } from './_components/TransportRoutesTab';
import { TransportSettingsTab } from './_components/TransportSettingsTab';
import { TransportSummaryCards } from './_components/TransportSummaryCards';
import { TransportTripsTab } from './_components/TransportTripsTab';
import {
  extractArray,
  extractPaginated,
  type AttendanceEventValue,
  type FleetVehicleTrackingView,
  type StudentOption,
  type TransportAssignment,
  type TransportConfigData,
  type TransportRoute,
  type TransportStaff,
  type TransportStaffTypeValue,
  type TransportStop,
  type TransportTab,
  type TransportTrip,
  type TransportVehicle,
  type TripDirectionValue,
  type TripTypeValue,
  type VehicleDocumentAlert,
  type VehicleTypeValue,
} from './_components/types';

export default function TransportDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<TransportTab>('routes');

  const [routes, setRoutes] = useState<TransportRoute[]>([]);
  const [totalRoutes, setTotalRoutes] = useState(0);
  const [vehicles, setVehicles] = useState<TransportVehicle[]>([]);
  const [totalVehicles, setTotalVehicles] = useState(0);
  const [staff, setStaff] = useState<TransportStaff[]>([]);
  const [totalStaff, setTotalStaff] = useState(0);
  const [assignments, setAssignments] = useState<TransportAssignment[]>([]);
  const [totalAssignments, setTotalAssignments] = useState(0);
  const [trips, setTrips] = useState<TransportTrip[]>([]);
  const [documentAlerts, setDocumentAlerts] = useState<VehicleDocumentAlert[]>([]);
  const [fleetTracking, setFleetTracking] = useState<FleetVehicleTrackingView[]>([]);
  const [config, setConfig] = useState<TransportConfigData | null>(null);
  const [students, setStudents] = useState<StudentOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyTripId, setBusyTripId] = useState<string | null>(null);

  // Filters
  const [routeSearchInput, setRouteSearchInput] = useState('');
  const [appliedRouteQuery, setAppliedRouteQuery] = useState('');
  const [vehicleSearchInput, setVehicleSearchInput] = useState('');
  const [appliedVehicleQuery, setAppliedVehicleQuery] = useState('');
  const [staffSearchInput, setStaffSearchInput] = useState('');
  const [appliedStaffQuery, setAppliedStaffQuery] = useState('');
  const [assignSearchInput, setAssignSearchInput] = useState('');
  const [appliedAssignQuery, setAppliedAssignQuery] = useState('');
  const [tripSearchInput, setTripSearchInput] = useState('');
  const [appliedTripQuery, setAppliedTripQuery] = useState('');

  // Assignment route stop cascade
  const [selectedAssignRouteId, setSelectedAssignRouteId] = useState('');
  const [routeStops, setRouteStops] = useState<TransportStop[]>([]);

  const showMessage = useCallback((type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  }, []);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError ? err.userMessage : fallback,
    [],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    const routeParams = new URLSearchParams({ limit: '50' });
    if (appliedRouteQuery.trim()) routeParams.set('q', appliedRouteQuery.trim());

    const vehicleParams = new URLSearchParams({ limit: '50' });
    if (appliedVehicleQuery.trim()) vehicleParams.set('q', appliedVehicleQuery.trim());

    const staffParams = new URLSearchParams({ limit: '50' });
    if (appliedStaffQuery.trim()) staffParams.set('q', appliedStaffQuery.trim());

    const assignParams = new URLSearchParams({ limit: '50' });
    if (appliedAssignQuery.trim()) assignParams.set('q', appliedAssignQuery.trim());

    const tripParams = new URLSearchParams({ limit: '50' });
    if (appliedTripQuery.trim()) tripParams.set('q', appliedTripQuery.trim());

    try {
      const [rRes, vRes, alRes, sRes, aRes, tRes, flRes, cfgRes, stRes] = await Promise.allSettled([
        apiClient.get<unknown>(`/api/v1/transport/routes?${routeParams.toString()}`),
        apiClient.get<unknown>(`/api/v1/transport/vehicles?${vehicleParams.toString()}`),
        apiClient.get<unknown>('/api/v1/transport/vehicles/alerts/documents'),
        apiClient.get<unknown>(`/api/v1/transport/staff?${staffParams.toString()}`),
        apiClient.get<unknown>(`/api/v1/transport/assignments?${assignParams.toString()}`),
        apiClient.get<unknown>(`/api/v1/transport/trips?${tripParams.toString()}`),
        apiClient.get<unknown>('/api/v1/transport/tracking/fleet'),
        apiClient.get<TransportConfigData>('/api/v1/transport/config'),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
      ]);

      if (rRes.status === 'fulfilled') {
        const parsed = extractPaginated<TransportRoute>(rRes.value);
        setRoutes(parsed.items);
        setTotalRoutes(parsed.total);
        if (parsed.items.length > 0 && !selectedAssignRouteId) {
          setSelectedAssignRouteId(parsed.items[0]!.id);
        }
      }
      if (vRes.status === 'fulfilled') {
        const parsed = extractPaginated<TransportVehicle>(vRes.value);
        setVehicles(parsed.items);
        setTotalVehicles(parsed.total);
      }
      if (alRes.status === 'fulfilled') {
        setDocumentAlerts(extractArray<VehicleDocumentAlert>(alRes.value));
      }
      if (sRes.status === 'fulfilled') {
        const parsed = extractPaginated<TransportStaff>(sRes.value);
        setStaff(parsed.items);
        setTotalStaff(parsed.total);
      }
      if (aRes.status === 'fulfilled') {
        const parsed = extractPaginated<TransportAssignment>(aRes.value);
        setAssignments(parsed.items);
        setTotalAssignments(parsed.total);
      }
      if (tRes.status === 'fulfilled') {
        setTrips(extractArray<TransportTrip>(tRes.value));
      }
      if (flRes.status === 'fulfilled') {
        setFleetTracking(extractArray<FleetVehicleTrackingView>(flRes.value));
      }
      if (cfgRes.status === 'fulfilled' && cfgRes.value) {
        setConfig(cfgRes.value);
      }
      if (stRes.status === 'fulfilled') {
        setStudents(extractArray<StudentOption>(stRes.value));
      }
    } finally {
      setLoading(false);
    }
  }, [
    appliedAssignQuery,
    appliedRouteQuery,
    appliedStaffQuery,
    appliedTripQuery,
    appliedVehicleQuery,
    selectedAssignRouteId,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const effectiveAssignRouteId = selectedAssignRouteId || routes[0]?.id || '';

  useEffect(() => {
    if (activeTab !== 'trips' || !effectiveAssignRouteId) return;
    let active = true;
    async function loadRouteStops() {
      try {
        const detail = await apiClient.get<TransportRoute>(
          `/api/v1/transport/routes/${effectiveAssignRouteId}`,
        );
        if (!active) return;
        setRouteStops(detail?.stops ?? []);
      } catch {
        if (!active) return;
        setRouteStops([]);
      }
    }
    void loadRouteStops();
    return () => {
      active = false;
    };
  }, [activeTab, effectiveAssignRouteId]);

  const handleCreateRoute = async (payload: {
    code: string;
    name: string;
    startLocation: string;
    endLocation: string;
    monthlyFeeMinorUnits: number;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/transport/routes', payload);
      showMessage('success', bi('Transport route created.', 'পরিবহন রুট তৈরি হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create route.', 'রুট তৈরি ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateStop = async (
    routeId: string,
    payload: {
      name: string;
      sequence: number;
      latitude: number;
      longitude: number;
      pickupTime?: string;
    },
  ) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/transport/routes/${routeId}/stops`, payload);
      showMessage('success', bi('Bus stop added to route.', 'বাস স্টপ রুটে যোগ হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to add stop.', 'স্টপ যোগ ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStop = async (stopId: string) => {
    try {
      await apiClient.delete(`/api/v1/transport/stops/${stopId}`);
      showMessage('success', bi('Stop removed from route.', 'স্টপ রুট থেকে সরানো হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to remove stop.', 'স্টপ সরাতে ব্যর্থ হয়েছে।')));
    }
  };

  const handleCreateVehicle = async (payload: {
    registrationNumber: string;
    vehicleType: VehicleTypeValue;
    capacity: number;
    fitnessExpiryDate: string;
    insuranceExpiryDate: string;
    assignedRouteId?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/transport/vehicles', payload);
      showMessage('success', bi('Vehicle registered successfully.', 'গাড়ি সফলভাবে নিবন্ধিত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to register vehicle.', 'গাড়ি নিবন্ধন ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateStaff = async (payload: {
    type: TransportStaffTypeValue;
    name: string;
    phone: string;
    licenseNumber?: string;
    licenseExpiryDate?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/transport/staff', payload);
      showMessage('success', bi('Transport staff added.', 'ড্রাইভার / হেল্পার যোগ হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to add staff.', 'স্টাফ যোগ ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignStudent = async (payload: {
    studentId: string;
    routeId: string;
    pickupStopId: string;
    direction: TripDirectionValue;
    effectiveFrom: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/transport/assignments', payload);
      showMessage(
        'success',
        bi('Student assigned to transport route.', 'শিক্ষার্থীকে বাস রুটে যুক্ত করা হয়েছে।'),
      );
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to assign student.', 'শিক্ষার্থী অ্যাসাইন ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTrip = async (payload: {
    routeId: string;
    vehicleId: string;
    driverId: string;
    helperId?: string;
    tripType: TripTypeValue;
    tripDate: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/transport/trips', payload);
      showMessage('success', bi('Bus trip scheduled successfully.', 'বাস ট্রিপ নির্ধারিত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to schedule trip.', 'ট্রিপ নির্ধারণ ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleTripLifecycle = async (tripId: string, action: 'start' | 'complete') => {
    setBusyTripId(tripId);
    try {
      await apiClient.post(`/api/v1/transport/trips/${tripId}/${action}`, {});
      showMessage(
        'success',
        action === 'start'
          ? bi('Trip started and live tracking activated.', 'ট্রিপ শুরু হয়েছে এবং লাইভ ট্র্যাকিং সক্রিয়।')
          : bi('Trip completed successfully.', 'ট্রিপ সফলভাবে সম্পন্ন হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi(`Failed to ${action} trip.`, 'ট্রিপ আপডেট ব্যর্থ হয়েছে।')));
    } finally {
      setBusyTripId(null);
    }
  };

  const handleRecordAttendance = async (payload: {
    tripId: string;
    studentId: string;
    stopId: string;
    eventType: AttendanceEventValue;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/transport/attendance', payload);
      showMessage('success', bi('Transport attendance recorded.', 'বাস উপস্থিতি রেকর্ড হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to record attendance.', 'উপস্থিতি রেকর্ড ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveConfig = async (payload: TransportConfigData) => {
    setSubmitting(true);
    try {
      await apiClient.put('/api/v1/transport/config', payload);
      showMessage('success', bi('Transport settings saved.', 'পরিবহন সেটিংস সংরক্ষিত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to save settings.', 'সেটিংস সংরক্ষণ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const activeTripsCount = trips.filter((t) => t.status === 'IN_PROGRESS').length;

  return (
    <Can
      anyPermissions={[
        'transport.read',
        'transport.manage',
        'transport.trip',
        'transport.track.fleet',
      ]}
      fallback={
        <div className="p-6 bg-white rounded-none border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Transport.', 'পরিবহন দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="bg-white rounded-none border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Transport & Fleet Management', 'পরিবহন ও ফ্লিট ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Manage bus routes, stops, vehicles, expiry alerts, drivers, student riders, daily trips, and live tracking.',
                'বাস রুট, স্টপেজ, গাড়ি, কাগজপত্রের মেয়াদ, ড্রাইভার, শিক্ষার্থী অ্যাসাইনমেন্ট ও ট্রিপ পরিচালনা করুন।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-4 py-2 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer self-start sm:self-auto"
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {/* Summary KPI Cards */}
        <TransportSummaryCards
          loading={loading}
          totalRoutes={totalRoutes}
          totalVehicles={totalVehicles}
          totalStaff={totalStaff}
          totalAssignments={totalAssignments}
          activeTripsCount={activeTripsCount}
          documentAlertsCount={documentAlerts.length}
          bi={bi}
        />

        {/* Notifications */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-rose-800">
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-700 hover:text-rose-900 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {success && (
          <div className="bg-[#EDF7EE] border border-[#2E7D32]/30 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-[#2E7D32]">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              {success}
            </span>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              className="text-[#2E7D32] hover:opacity-80 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* PeopleDesk Tab Switcher */}
        <div className="bg-white rounded-none border border-slate-200 px-3 flex overflow-x-auto gap-1">
          {(
            [
              { id: 'routes', label: bi('Routes & Stops', 'রুট ও স্টপেজ') },
              {
                id: 'fleet',
                label: bi('Vehicles, Drivers & Expiry Alerts', 'গাড়ি, ড্রাইভার ও সতর্কতা'),
              },
              {
                id: 'trips',
                label: bi('Trips, Attendance & Assignments', 'ট্রিপ, উপস্থিতি ও অ্যাসাইনমেন্ট'),
              },
              {
                id: 'settings',
                label: bi('Live GPS & Safety Settings', 'লাইভ জিপিএস ও সেটিংস'),
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 rounded-none transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'routes' && (
          <TransportRoutesTab
            routes={routes}
            loading={loading}
            submitting={submitting}
            searchQuery={routeSearchInput}
            onSearchQueryChange={setRouteSearchInput}
            onApplyFilters={() => setAppliedRouteQuery(routeSearchInput)}
            onCreateRoute={handleCreateRoute}
            onCreateStop={handleCreateStop}
            onDeleteStop={handleDeleteStop}
            bi={bi}
          />
        )}

        {activeTab === 'fleet' && (
          <TransportFleetTab
            routes={routes}
            vehicles={vehicles}
            staff={staff}
            documentAlerts={documentAlerts}
            loading={loading}
            submitting={submitting}
            vehicleSearch={vehicleSearchInput}
            staffSearch={staffSearchInput}
            onVehicleSearchChange={setVehicleSearchInput}
            onStaffSearchChange={setStaffSearchInput}
            onApplyFilters={() => {
              setAppliedVehicleQuery(vehicleSearchInput);
              setAppliedStaffQuery(staffSearchInput);
            }}
            onCreateVehicle={handleCreateVehicle}
            onCreateStaff={handleCreateStaff}
            bi={bi}
          />
        )}

        {activeTab === 'trips' && (
          <TransportTripsTab
            routes={routes}
            vehicles={vehicles}
            staff={staff}
            students={students}
            assignments={assignments}
            trips={trips}
            selectedAssignRouteId={effectiveAssignRouteId}
            onSelectAssignRouteId={setSelectedAssignRouteId}
            routeStops={routeStops}
            assignmentSearch={assignSearchInput}
            tripSearch={tripSearchInput}
            onAssignmentSearchChange={setAssignSearchInput}
            onTripSearchChange={setTripSearchInput}
            onApplyFilters={() => {
              setAppliedAssignQuery(assignSearchInput);
              setAppliedTripQuery(tripSearchInput);
            }}
            loading={loading}
            submitting={submitting}
            busyTripId={busyTripId}
            onAssignStudent={handleAssignStudent}
            onCreateTrip={handleCreateTrip}
            onTripLifecycle={handleTripLifecycle}
            onRecordAttendance={handleRecordAttendance}
            bi={bi}
          />
        )}

        {activeTab === 'settings' && (
          <TransportSettingsTab
            fleetTracking={fleetTracking}
            config={config}
            submitting={submitting}
            onSaveConfig={handleSaveConfig}
            bi={bi}
          />
        )}
      </div>
    </Can>
  );
}

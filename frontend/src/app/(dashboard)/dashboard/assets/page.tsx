'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { AssetQrModal } from './_components/AssetQrModal';
import { AssetsBookingsTab } from './_components/AssetsBookingsTab';
import { AssetsGovernanceTab } from './_components/AssetsGovernanceTab';
import { AssetsMaintenanceTab } from './_components/AssetsMaintenanceTab';
import { AssetsRegisterTab } from './_components/AssetsRegisterTab';
import { AssetsSummaryCards } from './_components/AssetsSummaryCards';
import { AssetsTransfersTab } from './_components/AssetsTransfersTab';
import { AssetsVerificationTab } from './_components/AssetsVerificationTab';
import {
  extractArray,
  extractPaginated,
  OUTLINE_BTN_CLASS,
  type AssetCategory,
  type AssetDisposalRecord,
  type AssetRecord,
  type AssetStatusValue,
  type AssetTab,
  type DepreciationEntryRecord,
  type DepreciationMethodValue,
  type DepreciationRunSummary,
  type DiscrepancyReport,
  type DisposalMethodValue,
  type ExpiringAlerts,
  type MaintenancePriorityValue,
  type MaintenanceRequest,
  type MaintenanceStatusValue,
  type PreventiveSchedule,
  type RoomBookingRecord,
  type StaffOption,
  type TimetableRoomOption,
  type TransferRecord,
  type VerificationConditionValue,
  type VerificationSessionRecord,
} from './_components/types';

export default function AssetsManagementPage() {
  const { bi } = useDashboardI18n();
  const { user, hasAnyPermission } = useAuth();
  const canViewAssets = hasAnyPermission([
    'asset.read',
    'asset.manage',
    'maintenance.request',
    'maintenance.manage',
    'booking.request',
    'booking.approve',
  ]);

  const [activeTab, setActiveTab] = useState<AssetTab>('register');

  // Master data
  const [categories, setCategories] = useState<AssetCategory[]>([]);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [totalAssets, setTotalAssets] = useState(0);
  const [rooms, setRooms] = useState<TimetableRoomOption[]>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [expiringAlerts, setExpiringAlerts] = useState<ExpiringAlerts>({
    warrantyExpiring: [],
    insuranceExpiring: [],
  });

  // Tab-specific data
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);

  const [maintenanceRequests, setMaintenanceRequests] = useState<MaintenanceRequest[]>([]);
  const [schedules, setSchedules] = useState<PreventiveSchedule[]>([]);
  const [reminders, setReminders] = useState<PreventiveSchedule[]>([]);

  const [disposals, setDisposals] = useState<AssetDisposalRecord[]>([]);
  const [selectedDepAssetId, setSelectedDepAssetId] = useState('');
  const [depreciationHistory, setDepreciationHistory] = useState<DepreciationEntryRecord[]>([]);
  const [lastDepRun, setLastDepRun] = useState<DepreciationRunSummary | null>(null);

  const [sessions, setSessions] = useState<VerificationSessionRecord[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [discrepancyReport, setDiscrepancyReport] = useState<DiscrepancyReport | null>(null);

  const [bookings, setBookings] = useState<RoomBookingRecord[]>([]);

  // Register filters
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearchQuery, setAppliedSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // UI state
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [qrModalAsset, setQrModalAsset] = useState<AssetRecord | null>(null);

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

    const assetParams = new URLSearchParams({ limit: '100' });
    if (appliedSearchQuery.trim()) assetParams.set('search', appliedSearchQuery.trim());
    if (categoryFilter) assetParams.set('categoryId', categoryFilter);
    if (statusFilter) assetParams.set('status', statusFilter);

    try {
      const [cRes, aRes, expRes, mReqRes, schedRes, remRes, bRes, dRes, vRes, rmRes, stRes] =
        await Promise.allSettled([
          apiClient.get<unknown>('/api/v1/assets/categories'),
          apiClient.get<unknown>(`/api/v1/assets?${assetParams.toString()}`),
          apiClient.get<ExpiringAlerts>('/api/v1/assets/alerts/expiring?days=30'),
          apiClient.get<unknown>('/api/v1/assets/maintenance/requests?limit=50'),
          apiClient.get<unknown>('/api/v1/assets/maintenance/preventive-schedules'),
          apiClient.get<unknown>('/api/v1/assets/maintenance/preventive-reminders?days=30'),
          apiClient.get<unknown>('/api/v1/assets/bookings/calendar?status=ALL'),
          apiClient.get<unknown>('/api/v1/assets/disposal-requests'),
          apiClient.get<unknown>('/api/v1/assets/verifications/sessions'),
          apiClient.get<unknown>('/api/v1/timetable/rooms'),
          apiClient.get<unknown>('/api/v1/hr/staff?limit=100'),
        ]);

      if (cRes.status === 'fulfilled') {
        setCategories(extractArray<AssetCategory>(cRes.value));
      }

      if (aRes.status === 'fulfilled') {
        const parsed = extractPaginated<AssetRecord>(aRes.value);
        setAssets(parsed.items);
        setTotalAssets(parsed.total);
        if (parsed.items.length > 0) {
          setSelectedAssetId((prev) => prev || parsed.items[0]!.id);
          setSelectedDepAssetId((prev) => prev || parsed.items[0]!.id);
        }
      }

      if (expRes.status === 'fulfilled' && expRes.value) {
        setExpiringAlerts({
          warrantyExpiring: Array.isArray(expRes.value.warrantyExpiring)
            ? expRes.value.warrantyExpiring
            : [],
          insuranceExpiring: Array.isArray(expRes.value.insuranceExpiring)
            ? expRes.value.insuranceExpiring
            : [],
        });
      }

      if (mReqRes.status === 'fulfilled') {
        setMaintenanceRequests(extractArray<MaintenanceRequest>(mReqRes.value));
      }
      if (schedRes.status === 'fulfilled') {
        setSchedules(extractArray<PreventiveSchedule>(schedRes.value));
      }
      if (remRes.status === 'fulfilled') {
        setReminders(extractArray<PreventiveSchedule>(remRes.value));
      }
      if (bRes.status === 'fulfilled') {
        setBookings(extractArray<RoomBookingRecord>(bRes.value));
      }
      if (dRes.status === 'fulfilled') {
        setDisposals(extractArray<AssetDisposalRecord>(dRes.value));
      }
      if (vRes.status === 'fulfilled') {
        const list = extractArray<VerificationSessionRecord>(vRes.value);
        setSessions(list);
        if (list.length > 0) {
          setSelectedSessionId((prev) => prev || list[0]!.id);
        }
      }
      if (rmRes.status === 'fulfilled') {
        setRooms(extractArray<TimetableRoomOption>(rmRes.value));
      }
      if (stRes.status === 'fulfilled') {
        setStaffList(extractArray<StaffOption>(stRes.value));
      }
    } finally {
      setLoading(false);
    }
  }, [appliedSearchQuery, categoryFilter, statusFilter]);

  useEffect(() => {
    if (!canViewAssets) {
      setLoading(false);
      return;
    }
    void loadData();
  }, [canViewAssets, loadData]);

  // Load transfer history for selected asset
  const effectiveTransferAssetId = selectedAssetId || assets[0]?.id || '';
  useEffect(() => {
    if (!canViewAssets || activeTab !== 'transfers' || !effectiveTransferAssetId) return;
    let active = true;
    async function loadTransfers() {
      try {
        const res = await apiClient.get<unknown>(
          `/api/v1/assets/${effectiveTransferAssetId}/transfers`,
        );
        if (active) setTransfers(extractArray<TransferRecord>(res));
      } catch {
        if (active) setTransfers([]);
      }
    }
    void loadTransfers();
    return () => {
      active = false;
    };
  }, [canViewAssets, activeTab, effectiveTransferAssetId]);

  // Load depreciation history for selected asset
  const effectiveDepAssetId = selectedDepAssetId || assets[0]?.id || '';
  useEffect(() => {
    if (!canViewAssets || activeTab !== 'governance' || !effectiveDepAssetId) return;
    let active = true;
    async function loadDepHistory() {
      try {
        const res = await apiClient.get<unknown>(
          `/api/v1/assets/${effectiveDepAssetId}/depreciation-history`,
        );
        if (active) setDepreciationHistory(extractArray<DepreciationEntryRecord>(res));
      } catch {
        if (active) setDepreciationHistory([]);
      }
    }
    void loadDepHistory();
    return () => {
      active = false;
    };
  }, [canViewAssets, activeTab, effectiveDepAssetId]);

  // Load discrepancy report for selected verification session
  const effectiveSessionId = selectedSessionId || sessions[0]?.id || '';
  useEffect(() => {
    if (!canViewAssets || activeTab !== 'verification' || !effectiveSessionId) {
      setDiscrepancyReport(null);
      return;
    }
    let active = true;
    async function loadDiscrepancies() {
      try {
        const res = await apiClient.get<DiscrepancyReport>(
          `/api/v1/assets/verifications/sessions/${effectiveSessionId}/discrepancies`,
        );
        if (active) setDiscrepancyReport(res ?? null);
      } catch {
        if (active) setDiscrepancyReport(null);
      }
    }
    void loadDiscrepancies();
    return () => {
      active = false;
    };
  }, [canViewAssets, activeTab, effectiveSessionId]);

  // Action handlers
  const handleCreateCategory = async (payload: {
    code: string;
    name: string;
    nameBn?: string;
    depreciationMethod: DepreciationMethodValue;
    defaultUsefulLifeMonths: number;
    depreciationRateBasisPoints: number;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/assets/categories', payload);
      showMessage('success', bi('Asset category created.', 'অ্যাসেট ক্যাটাগরি তৈরি হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to create category.', 'ক্যাটাগরি তৈরি ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAsset = async (payload: {
    assetTag: string;
    name: string;
    nameBn?: string;
    categoryId: string;
    purchaseDate: string;
    purchaseCostMinorUnits: string;
    salvageValueMinorUnits: string;
    locationRoomId?: string;
    locationDescription?: string;
    department?: string;
    serialNumber?: string;
    supplier?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/assets', payload);
      showMessage('success', bi('Asset registered in database.', 'অ্যাসেট ডাটাবেসে সংরক্ষিত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to register asset.', 'অ্যাসেট সংরক্ষণ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateAssetStatus = async (id: string, status: AssetStatusValue) => {
    setSubmitting(true);
    try {
      await apiClient.put(`/api/v1/assets/${id}`, { status });
      showMessage('success', bi('Asset status updated.', 'সম্পদের স্ট্যাটাস আপডেট হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to update status.', 'স্ট্যাটাস আপডেট ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransferAsset = async (
    assetId: string,
    payload: {
      toRoomId?: string;
      toCustodianUserId?: string;
      toLocationDescription?: string;
      reason: string;
    },
  ) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/assets/${assetId}/transfer`, payload);
      showMessage('success', bi('Asset transfer recorded.', 'সম্পদ হস্তান্তর সংরক্ষিত হয়েছে।'));
      await loadData();
      const tRes = await apiClient.get<unknown>(`/api/v1/assets/${assetId}/transfers`);
      setTransfers(extractArray<TransferRecord>(tRes));
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to transfer asset.', 'সম্পদ হস্তান্তর ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateMaintenance = async (payload: {
    assetId: string;
    title: string;
    description: string;
    priority: MaintenancePriorityValue;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/assets/maintenance/requests', payload);
      showMessage('success', bi('Maintenance request submitted.', 'রক্ষণাবেক্ষণ অনুরোধ জমা হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to submit maintenance request.', 'অনুরোধ জমা ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateWorkOrder = async (
    id: string,
    payload: {
      status: MaintenanceStatusValue;
      assignedTechnician?: string;
      costPartsMinorUnits?: string;
      costLaborMinorUnits?: string;
      resolutionNotes?: string;
    },
  ) => {
    setSubmitting(true);
    try {
      await apiClient.put(`/api/v1/assets/maintenance/work-orders/${id}`, payload);
      showMessage('success', bi('Work order updated.', 'ওয়ার্ক অর্ডার আপডেট হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to update work order.', 'ওয়ার্ক অর্ডার আপডেট ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSchedule = async (payload: {
    assetId?: string;
    categoryId?: string;
    title: string;
    frequencyDays: number;
    nextDueDate: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/assets/maintenance/preventive-schedules', payload);
      showMessage(
        'success',
        bi('Preventive maintenance schedule saved.', 'নিয়মিত রক্ষণাবেক্ষণ সময়সূচি সংরক্ষিত হয়েছে।'),
      );
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to save preventive schedule.', 'সময়সূচি সংরক্ষণ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunDepreciation = async (payload: {
    periodDate: string;
    postToAccounting: boolean;
  }) => {
    setSubmitting(true);
    try {
      const res = await apiClient.post<DepreciationRunSummary>(
        '/api/v1/assets/depreciation/run',
        payload,
      );
      if (res) setLastDepRun(res);
      showMessage('success', bi('Depreciation run completed.', 'অবচয় হিসাব সম্পন্ন হয়েছে।'));
      await loadData();
      if (effectiveDepAssetId) {
        const hRes = await apiClient.get<unknown>(
          `/api/v1/assets/${effectiveDepAssetId}/depreciation-history`,
        );
        setDepreciationHistory(extractArray<DepreciationEntryRecord>(hRes));
      }
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to run depreciation.', 'অবচয় হিসাব ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestDisposal = async (
    assetId: string,
    payload: {
      disposalMethod: DisposalMethodValue;
      proceedsMinorUnits: string;
      reason: string;
    },
  ) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/assets/${assetId}/disposal-request`, payload);
      showMessage(
        'success',
        bi('Disposal request submitted for approval.', 'নিষ্পত্তি অনুরোধ অনুমোদনের জন্য জমা হয়েছে।'),
      );
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to submit disposal request.', 'নিষ্পত্তি অনুরোধ ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewDisposal = async (
    requestId: string,
    status: 'APPROVED' | 'REJECTED',
    rejectionReason?: string,
  ) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/assets/disposal-requests/${requestId}/review`, {
        status,
        ...(rejectionReason ? { rejectionReason } : {}),
      });
      showMessage(
        'success',
        status === 'APPROVED'
          ? bi('Disposal request approved.', 'নিষ্পত্তি অনুরোধ অনুমোদিত হয়েছে।')
          : bi('Disposal request rejected.', 'নিষ্পত্তি অনুরোধ বাতিল হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to review disposal request.', 'নিষ্পত্তি পর্যালোচনা ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateVerificationSession = async (payload: {
    sessionCode: string;
    title: string;
    startDate: string;
    notes?: string;
  }) => {
    setSubmitting(true);
    try {
      const created = await apiClient.post<VerificationSessionRecord>(
        '/api/v1/assets/verifications/sessions',
        payload,
      );
      if (created?.id) setSelectedSessionId(created.id);
      showMessage('success', bi('Verification session created.', 'যাচাই সেশন তৈরি হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to create verification session.', 'সেশন তৈরি ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleScanVerificationAsset = async (
    sessionId: string,
    payload: {
      assetTag: string;
      scannedLocationRoomId?: string;
      condition: VerificationConditionValue;
      notes?: string;
    },
  ) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/assets/verifications/sessions/${sessionId}/scan`, payload);
      showMessage('success', bi('Asset scan recorded.', 'অ্যাসেট স্ক্যান সংরক্ষিত হয়েছে।'));
      const dRes = await apiClient.get<DiscrepancyReport>(
        `/api/v1/assets/verifications/sessions/${sessionId}/discrepancies`,
      );
      setDiscrepancyReport(dRes ?? null);
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to record scan.', 'স্ক্যান সংরক্ষণ ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteVerificationSession = async (sessionId: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/assets/verifications/sessions/${sessionId}/complete`, {});
      showMessage('success', bi('Verification session completed.', 'যাচাই সেশন সম্পন্ন হয়েছে।'));
      const dRes = await apiClient.get<DiscrepancyReport>(
        `/api/v1/assets/verifications/sessions/${sessionId}/discrepancies`,
      );
      setDiscrepancyReport(dRes ?? null);
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to complete verification session.', 'সেশন সম্পন্ন ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateRoom = async (payload: {
    code: string;
    name: string;
    capacity: number;
    roomType: 'CLASSROOM' | 'LAB' | 'AUDITORIUM' | 'LIBRARY';
    building?: string;
    floor?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/timetable/rooms', payload);
      showMessage('success', bi('Campus room created.', 'নতুন কক্ষ সংরক্ষিত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create room.', 'কক্ষ তৈরি ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBooking = async (payload: {
    roomId: string;
    purpose: string;
    startTime: string;
    endTime: string;
    attendeesCount?: number;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/assets/bookings', payload);
      showMessage('success', bi('Room booking submitted.', 'কক্ষ বুকিং জমা হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create room booking.', 'বুকিং ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewBooking = async (bookingId: string, status: 'APPROVED' | 'REJECTED') => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/assets/bookings/${bookingId}/review`, { status });
      showMessage(
        'success',
        status === 'APPROVED'
          ? bi('Room booking approved.', 'কক্ষ বুকিং অনুমোদিত হয়েছে।')
          : bi('Room booking rejected.', 'কক্ষ বুকিং বাতিল হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to update booking.', 'বুকিং আপডেট ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  const openMaintenanceCount = maintenanceRequests.filter(
    (m) => m.status !== 'COMPLETED' && m.status !== 'CANCELLED',
  ).length;
  const expiringAlertsCount =
    expiringAlerts.warrantyExpiring.length + expiringAlerts.insuranceExpiring.length;

  return (
    <Can
      anyPermissions={[
        'asset.read',
        'asset.manage',
        'maintenance.request',
        'maintenance.manage',
        'booking.request',
        'booking.approve',
      ]}
      fallback={
        <div className="p-6 bg-white rounded-none border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Assets.', 'সম্পদ দেখার অনুমতি নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="bg-white rounded-none border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Assets & Facility Management', 'স্থাবর সম্পদ ও ফ্যাসিলিটি ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Manage fixed assets, custody transfers, depreciation, stock-take audits, maintenance work orders, and room bookings.',
                'স্থায়ী সম্পদ রেজিস্টার, হস্তান্তর, অবচয়, স্টক-টেক যাচাই, রক্ষণাবেক্ষণ এবং কক্ষ বুকিং পরিচালনা করুন।',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              clearApiCache('/api/v1/assets');
              void loadData();
            }}
            className={`${OUTLINE_BTN_CLASS} self-start sm:self-auto`}
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {/* Summary KPI Cards */}
        <AssetsSummaryCards
          loading={loading}
          totalAssets={totalAssets}
          assets={assets}
          categoriesCount={categories.length}
          openMaintenanceCount={openMaintenanceCount}
          remindersCount={reminders.length}
          bookings={bookings}
          expiringAlertsCount={expiringAlertsCount}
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
              { id: 'register', label: bi('Asset Register & QR', 'সম্পদ রেজিস্টার ও QR') },
              { id: 'transfers', label: bi('Transfers & Custody', 'হস্তান্তর ও কাস্টডি') },
              { id: 'maintenance', label: bi('Maintenance & Schedules', 'রক্ষণাবেক্ষণ ও সময়সূচি') },
              { id: 'governance', label: bi('Depreciation & Disposal', 'অবচয় ও নিষ্পত্তি') },
              { id: 'verification', label: bi('Stock-Take Audit', 'স্টক-টেক যাচাই') },
              { id: 'bookings', label: bi('Room Bookings', 'কক্ষ বুকিং') },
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

        {/* Tab Views */}
        {activeTab === 'register' && (
          <AssetsRegisterTab
            categories={categories}
            assets={assets}
            rooms={rooms}
            expiringAlerts={expiringAlerts}
            loading={loading}
            submitting={submitting}
            searchQuery={searchInput}
            categoryFilter={categoryFilter}
            statusFilter={statusFilter}
            onSearchQueryChange={setSearchInput}
            onCategoryFilterChange={setCategoryFilter}
            onStatusFilterChange={setStatusFilter}
            onApplyFilters={() => setAppliedSearchQuery(searchInput)}
            onCreateCategory={handleCreateCategory}
            onCreateAsset={handleCreateAsset}
            onUpdateAssetStatus={handleUpdateAssetStatus}
            onOpenQr={setQrModalAsset}
            bi={bi}
          />
        )}

        {activeTab === 'transfers' && (
          <AssetsTransfersTab
            assets={assets}
            rooms={rooms}
            staffList={staffList}
            selectedAssetId={effectiveTransferAssetId}
            onSelectAssetId={setSelectedAssetId}
            transfers={transfers}
            submitting={submitting}
            onTransferAsset={handleTransferAsset}
            bi={bi}
          />
        )}

        {activeTab === 'maintenance' && (
          <AssetsMaintenanceTab
            assets={assets}
            categories={categories}
            requests={maintenanceRequests}
            schedules={schedules}
            reminders={reminders}
            submitting={submitting}
            onCreateRequest={handleCreateMaintenance}
            onUpdateWorkOrder={handleUpdateWorkOrder}
            onCreateSchedule={handleCreateSchedule}
            bi={bi}
          />
        )}

        {activeTab === 'governance' && (
          <AssetsGovernanceTab
            assets={assets}
            disposals={disposals}
            selectedDepAssetId={effectiveDepAssetId}
            onSelectDepAssetId={setSelectedDepAssetId}
            depreciationHistory={depreciationHistory}
            lastDepRun={lastDepRun}
            currentUserId={user?.id}
            submitting={submitting}
            onRunDepreciation={handleRunDepreciation}
            onRequestDisposal={handleRequestDisposal}
            onReviewDisposal={handleReviewDisposal}
            bi={bi}
          />
        )}

        {activeTab === 'verification' && (
          <AssetsVerificationTab
            sessions={sessions}
            rooms={rooms}
            selectedSessionId={effectiveSessionId}
            onSelectSessionId={setSelectedSessionId}
            discrepancyReport={discrepancyReport}
            submitting={submitting}
            onCreateSession={handleCreateVerificationSession}
            onScanAsset={handleScanVerificationAsset}
            onCompleteSession={handleCompleteVerificationSession}
            bi={bi}
          />
        )}

        {activeTab === 'bookings' && (
          <AssetsBookingsTab
            rooms={rooms}
            bookings={bookings}
            submitting={submitting}
            onCreateRoom={handleCreateRoom}
            onCreateBooking={handleCreateBooking}
            onReviewBooking={handleReviewBooking}
            bi={bi}
          />
        )}

        <AssetQrModal asset={qrModalAsset} onClose={() => setQrModalAsset(null)} bi={bi} />
      </div>
    </Can>
  );
}

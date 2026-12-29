'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, CheckCircleIcon, ShieldCheckIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { DevicesAnomaliesTab } from './_components/DevicesAnomaliesTab';
import { DevicesCardsTab } from './_components/DevicesCardsTab';
import { DevicesMappingsTab } from './_components/DevicesMappingsTab';
import { DevicesSummaryCards } from './_components/DevicesSummaryCards';
import { DevicesTerminalsTab } from './_components/DevicesTerminalsTab';
import {
  extractArray,
  extractPaginated,
  type AttendanceDevice,
  type DeviceAnomaly,
  type DeviceTypeValue,
  type DevicesTab,
  type EnrolledCard,
  type PersonMapping,
  type PersonOption,
} from './_components/types';

export default function DevicesDashboardPage() {
  const { bi } = useDashboardI18n();
  const { user, hasAnyPermission } = useAuth();
  const canViewDevices = hasAnyPermission([
    'device.read',
    'device.manage',
    'device.events.review',
    'devices.read',
    'devices.manage',
  ]);

  const [activeTab, setActiveTab] = useState<DevicesTab>('terminals');

  const [devices, setDevices] = useState<AttendanceDevice[]>([]);
  const [totalDevices, setTotalDevices] = useState(0);
  const [cards, setCards] = useState<EnrolledCard[]>([]);
  const [totalCards, setTotalCards] = useState(0);
  const [mappings, setMappings] = useState<PersonMapping[]>([]);
  const [totalMappings, setTotalMappings] = useState(0);
  const [anomalies, setAnomalies] = useState<DeviceAnomaly[]>([]);
  const [totalAnomalies, setTotalAnomalies] = useState(0);
  const [students, setStudents] = useState<PersonOption[]>([]);
  const [teachers, setTeachers] = useState<PersonOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [newDeviceSecret, setNewDeviceSecret] = useState<string | null>(null);
  const [newSecretDeviceId, setNewSecretDeviceId] = useState<string | null>(null);
  const [secretCopied, setSecretCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);
  const [busyCardId, setBusyCardId] = useState<string | null>(null);
  const [busyMappingId, setBusyMappingId] = useState<string | null>(null);
  const [busyAnomalyId, setBusyAnomalyId] = useState<string | null>(null);

  // Filters
  const [deviceSearchInput, setDeviceSearchInput] = useState('');
  const [deviceStatusFilter, setDeviceStatusFilter] = useState('');
  const [appliedDeviceQuery, setAppliedDeviceQuery] = useState('');

  const [cardSearchInput, setCardSearchInput] = useState('');
  const [cardStatusFilter, setCardStatusFilter] = useState('');
  const [appliedCardQuery, setAppliedCardQuery] = useState('');

  const [mappingSearchInput, setMappingSearchInput] = useState('');
  const [appliedMappingQuery, setAppliedMappingQuery] = useState('');

  const [anomalySearchInput, setAnomalySearchInput] = useState('');
  const [anomalyStatusFilter, setAnomalyStatusFilter] = useState('');
  const [anomalySeverityFilter, setAnomalySeverityFilter] = useState('');
  const [appliedAnomalyQuery, setAppliedAnomalyQuery] = useState('');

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

    const devParams = new URLSearchParams({ limit: '50' });
    if (appliedDeviceQuery.trim()) devParams.set('q', appliedDeviceQuery.trim());
    if (deviceStatusFilter) devParams.set('status', deviceStatusFilter);

    const cardParams = new URLSearchParams({ limit: '50' });
    if (appliedCardQuery.trim()) cardParams.set('q', appliedCardQuery.trim());
    if (cardStatusFilter) cardParams.set('status', cardStatusFilter);

    const mapParams = new URLSearchParams({ limit: '50' });
    if (appliedMappingQuery.trim()) mapParams.set('q', appliedMappingQuery.trim());

    const anomParams = new URLSearchParams({ limit: '50' });
    if (appliedAnomalyQuery.trim()) anomParams.set('q', appliedAnomalyQuery.trim());
    if (anomalyStatusFilter) anomParams.set('status', anomalyStatusFilter);
    if (anomalySeverityFilter) anomParams.set('severity', anomalySeverityFilter);

    try {
      const [dRes, cRes, mRes, aRes, stRes, tcRes] = await Promise.allSettled([
        apiClient.get<unknown>(`/api/v1/devices?${devParams.toString()}`),
        apiClient.get<unknown>(`/api/v1/devices/cards/list?${cardParams.toString()}`),
        apiClient.get<unknown>(`/api/v1/devices/mappings?${mapParams.toString()}`),
        apiClient.get<unknown>(`/api/v1/devices/anomalies?${anomParams.toString()}`),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
        apiClient.get<unknown>('/api/v1/teachers?limit=100'),
      ]);

      if (dRes.status === 'fulfilled') {
        const parsed = extractPaginated<AttendanceDevice>(dRes.value);
        setDevices(parsed.items);
        setTotalDevices(parsed.total);
      }
      if (cRes.status === 'fulfilled') {
        const parsed = extractPaginated<EnrolledCard>(cRes.value);
        setCards(parsed.items);
        setTotalCards(parsed.total);
      }
      if (mRes.status === 'fulfilled') {
        const parsed = extractPaginated<PersonMapping>(mRes.value);
        setMappings(parsed.items);
        setTotalMappings(parsed.total);
      }
      if (aRes.status === 'fulfilled') {
        const parsed = extractPaginated<DeviceAnomaly>(aRes.value);
        setAnomalies(parsed.items);
        setTotalAnomalies(parsed.total);
      }
      if (stRes.status === 'fulfilled') {
        setStudents(extractArray<PersonOption>(stRes.value));
      }
      if (tcRes.status === 'fulfilled') {
        setTeachers(extractArray<PersonOption>(tcRes.value));
      }
    } finally {
      setLoading(false);
    }
  }, [
    appliedDeviceQuery,
    deviceStatusFilter,
    appliedCardQuery,
    cardStatusFilter,
    appliedMappingQuery,
    appliedAnomalyQuery,
    anomalyStatusFilter,
    anomalySeverityFilter,
  ]);

  useEffect(() => {
    if (!canViewDevices) {
      setLoading(false);
      return;
    }
    void loadData();
  }, [canViewDevices, loadData]);

  const handleRegisterDevice = async (payload: {
    name: string;
    deviceType: DeviceTypeValue;
    location: string;
    serialNumber?: string;
    ipAddress?: string;
  }) => {
    setSubmitting(true);
    setNewDeviceSecret(null);
    setNewSecretDeviceId(null);
    try {
      const res = await apiClient.post<{
        plainSecret?: string;
        secret?: string;
        device?: { id?: string };
      }>('/api/v1/devices', payload);
      const secret = res?.plainSecret || res?.secret || null;
      if (secret) {
        setNewDeviceSecret(secret);
        setNewSecretDeviceId(res?.device?.id ?? null);
      }
      showMessage(
        'success',
        bi('Attendance device registered successfully.', 'ডিভাইস সফলভাবে নিবন্ধিত হয়েছে।'),
      );
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to register device.', 'ডিভাইস নিবন্ধন ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleRotateSecret = async (deviceId: string) => {
    setBusyDeviceId(deviceId);
    setNewDeviceSecret(null);
    setNewSecretDeviceId(null);
    try {
      const res = await apiClient.post<{ secret?: string }>(
        `/api/v1/devices/${deviceId}/rotate-secret`,
        { reason: 'Manual secret rotation from dashboard' },
      );
      if (res?.secret) {
        setNewDeviceSecret(res.secret);
        setNewSecretDeviceId(deviceId);
      }
      showMessage(
        'success',
        bi('Device HMAC secret rotated successfully.', 'ডিভাইস HMAC সিক্রেট পরিবর্তন হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to rotate secret.', 'সিক্রেট পরিবর্তন ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusyDeviceId(null);
    }
  };

  const handleRevokeDevice = async (deviceId: string, reason: string) => {
    setBusyDeviceId(deviceId);
    try {
      await apiClient.post(`/api/v1/devices/${deviceId}/revoke`, { reason });
      showMessage('success', bi('Device credentials revoked.', 'ডিভাইস অ্যাক্সেস বাতিল করা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to revoke device.', 'ডিভাইস বাতিল ব্যর্থ হয়েছে।')));
    } finally {
      setBusyDeviceId(null);
    }
  };

  const handleSyncMappingsToDevice = async (deviceId: string) => {
    setBusyDeviceId(deviceId);
    try {
      const res = await apiClient.post<{ queuedCount?: number }>(
        `/api/v1/devices/${deviceId}/commands/sync-all-mappings`,
        {},
      );
      const count = res?.queuedCount ?? 0;
      showMessage(
        'success',
        bi(
          `Queued ${count} user sync command(s) for ADMS delivery.`,
          `${count}টি ইউজার সিঙ্ক কমান্ড ADMS ডিভাইসের জন্য কিউ করা হয়েছে।`,
        ),
      );
    } catch (err) {
      showMessage(
        'error',
        errMsg(
          err,
          bi('Failed to queue ADMS sync commands.', 'ADMS সিঙ্ক কমান্ড পাঠাতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setBusyDeviceId(null);
    }
  };

  const handleEnrollCard = async (payload: {
    rawCardUid: string;
    targetType: 'STUDENT' | 'TEACHER';
    studentId?: string;
    teacherId?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/devices/cards/enroll', payload);
      showMessage(
        'success',
        bi('RFID card enrolled successfully.', 'আরএফআইডি কার্ড সফলভাবে যুক্ত হয়েছে।'),
      );
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to enroll RFID card.', 'কার্ড যুক্ত ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivateCard = async (cardId: string, reason: string) => {
    setBusyCardId(cardId);
    try {
      await apiClient.post(`/api/v1/devices/cards/${cardId}/deactivate`, { reason });
      showMessage('success', bi('RFID card deactivated.', 'আরএফআইডি কার্ড নিষ্ক্রিয় করা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to deactivate card.', 'কার্ড নিষ্ক্রিয় ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusyCardId(null);
    }
  };

  const handleReportLostCard = async (
    cardId: string,
    reason: string,
    replacementRawCardUid?: string,
  ) => {
    setBusyCardId(cardId);
    try {
      await apiClient.post(`/api/v1/devices/cards/${cardId}/lost`, {
        reason,
        ...(replacementRawCardUid ? { replacementRawCardUid } : {}),
      });
      showMessage(
        'success',
        replacementRawCardUid
          ? bi(
              'Lost card revoked and replacement card enrolled.',
              'হারানো কার্ড বাতিল করে নতুন কার্ড যুক্ত হয়েছে।',
            )
          : bi('Card marked as lost and revoked.', 'কার্ডটি হারানো হিসেবে বাতিল হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to report lost card.', 'হারানো রিপোর্ট ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusyCardId(null);
    }
  };

  const handleCreateMapping = async (payload: {
    personId: string;
    targetType: 'STUDENT' | 'TEACHER';
    studentId?: string;
    teacherId?: string;
    deviceId?: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/devices/mappings', payload);
      showMessage('success', bi('Biometric PIN mapped successfully.', 'পিন ম্যাপিং সংরক্ষিত হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create mapping.', 'ম্যাপিং তৈরি ব্যর্থ হয়েছে।')));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMapping = async (mappingId: string) => {
    setBusyMappingId(mappingId);
    try {
      await apiClient.delete(`/api/v1/devices/mappings/${mappingId}`);
      showMessage('success', bi('Person mapping removed.', 'পিন ম্যাপিং মুছে ফেলা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to delete mapping.', 'ম্যাপিং মুছতে ব্যর্থ হয়েছে।')));
    } finally {
      setBusyMappingId(null);
    }
  };

  const handleReviewAnomaly = async (
    anomalyId: string,
    status: 'DISMISSED' | 'CONFIRMED_ANOMALY' | 'RESOLVED',
    reviewNotes?: string,
  ) => {
    setBusyAnomalyId(anomalyId);
    try {
      await apiClient.patch(`/api/v1/devices/anomalies/${anomalyId}/review`, {
        status,
        ...(reviewNotes ? { reviewNotes } : {}),
      });
      showMessage('success', bi('Anomaly status updated.', 'অ্যানোমালি পর্যালোচনা সম্পন্ন হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to review anomaly.', 'পর্যালোচনা ব্যর্থ হয়েছে।')));
    } finally {
      setBusyAnomalyId(null);
    }
  };

  return (
    <Can
      anyPermissions={[
        'device.read',
        'device.manage',
        'device.events.review',
        'devices.read',
        'devices.manage',
      ]}
      fallback={
        <div className="p-6 bg-white rounded-none border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Devices.', 'ডিভাইস দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="bg-white rounded-none border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Biometric & RFID Devices', 'বায়োমেট্রিক ও আরএফআইডি ডিভাইস')}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Manage ZKTeco/Hikvision attendance terminals, HMAC credentials, RFID cards, PIN mappings, and punch anomalies.',
                'বায়োমেট্রিক ও আরএফআইডি টার্মিনাল, সিক্রেট কী, স্মার্ট কার্ড, পিন ম্যাপিং ও পাঞ্চ অ্যানোমালি পরিচালনা করুন।',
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
        <DevicesSummaryCards
          loading={loading}
          totalDevices={totalDevices}
          totalCards={totalCards}
          totalMappings={totalMappings}
          anomalies={anomalies}
          totalAnomalies={totalAnomalies}
          bi={bi}
        />

        {/* Alerts */}
        {error && (
          <div className="p-3.5 rounded-none bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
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
          <div className="p-3.5 rounded-none bg-[#EDF7EE] border border-[#2E7D32]/30 text-xs text-[#2E7D32] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              className="text-[#2E7D32] hover:opacity-80 cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {newDeviceSecret && (
          <div className="p-4 rounded-none bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                <ShieldCheckIcon className="w-4 h-4 shrink-0 text-amber-700" />
                <span>
                  {bi(
                    'Save this Device HMAC Secret now (shown only once):',
                    'এই ডিভাইসের HMAC সিক্রেটটি এখনই সংরক্ষণ করুন (শুধু একবারই দেখা যাবে):',
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setNewDeviceSecret(null)}
                className="text-amber-800 hover:text-amber-950 cursor-pointer"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 block p-2.5 rounded-none bg-white border border-amber-200 font-mono break-all select-all">
                {newDeviceSecret}
              </code>
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(newDeviceSecret);
                    setSecretCopied(true);
                    window.setTimeout(() => setSecretCopied(false), 1800);
                  }
                }}
                className="px-3 py-2 rounded-none bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                {secretCopied ? bi('Copied', 'কপি হয়েছে') : bi('Copy Secret', 'সিক্রেট কপি')}
              </button>
            </div>
            {newSecretDeviceId && (
              <div className="text-[11px] font-mono text-amber-900/90">
                DEVICE_ID={newSecretDeviceId}
                {(user?.tenantId || devices[0]?.tenantId) &&
                  ` | TENANT_ID=${user?.tenantId || devices[0]?.tenantId}`}
              </div>
            )}
          </div>
        )}

        {/* PeopleDesk Tab Switcher */}
        <div className="bg-white rounded-none border border-slate-200 px-3 flex overflow-x-auto gap-1">
          {(
            [
              { id: 'terminals', label: bi('Attendance Terminals', 'অ্যাটেনডেন্স টার্মিনাল') },
              { id: 'cards', label: bi('RFID Smart Cards', 'আরএফআইডি কার্ড') },
              { id: 'mappings', label: bi('Biometric PIN Mappings', 'বায়োমেট্রিক পিন ম্যাপিং') },
              { id: 'anomalies', label: bi('Punch Anomalies', 'পাঞ্চ অ্যানোমালি') },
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
        {activeTab === 'terminals' && (
          <DevicesTerminalsTab
            tenantId={user?.tenantId || devices[0]?.tenantId || ''}
            devices={devices}
            loading={loading}
            submitting={submitting}
            busyDeviceId={busyDeviceId}
            searchQuery={deviceSearchInput}
            statusFilter={deviceStatusFilter}
            onSearchQueryChange={setDeviceSearchInput}
            onStatusFilterChange={(val) => setDeviceStatusFilter(val)}
            onApplyFilters={() => setAppliedDeviceQuery(deviceSearchInput)}
            onRegisterDevice={handleRegisterDevice}
            onRotateSecret={handleRotateSecret}
            onRevokeDevice={handleRevokeDevice}
            onSyncMappingsToDevice={handleSyncMappingsToDevice}
            bi={bi}
          />
        )}

        {activeTab === 'cards' && (
          <DevicesCardsTab
            cards={cards}
            students={students}
            teachers={teachers}
            loading={loading}
            submitting={submitting}
            busyCardId={busyCardId}
            searchQuery={cardSearchInput}
            statusFilter={cardStatusFilter}
            onSearchQueryChange={setCardSearchInput}
            onStatusFilterChange={(val) => setCardStatusFilter(val)}
            onApplyFilters={() => setAppliedCardQuery(cardSearchInput)}
            onEnrollCard={handleEnrollCard}
            onDeactivateCard={handleDeactivateCard}
            onReportLostCard={handleReportLostCard}
            bi={bi}
          />
        )}

        {activeTab === 'mappings' && (
          <DevicesMappingsTab
            mappings={mappings}
            devices={devices}
            students={students}
            teachers={teachers}
            loading={loading}
            submitting={submitting}
            busyMappingId={busyMappingId}
            searchQuery={mappingSearchInput}
            onSearchQueryChange={setMappingSearchInput}
            onApplyFilters={() => setAppliedMappingQuery(mappingSearchInput)}
            onCreateMapping={handleCreateMapping}
            onDeleteMapping={handleDeleteMapping}
            bi={bi}
          />
        )}

        {activeTab === 'anomalies' && (
          <DevicesAnomaliesTab
            anomalies={anomalies}
            loading={loading}
            busyAnomalyId={busyAnomalyId}
            searchQuery={anomalySearchInput}
            statusFilter={anomalyStatusFilter}
            severityFilter={anomalySeverityFilter}
            onSearchQueryChange={setAnomalySearchInput}
            onStatusFilterChange={(val) => setAnomalyStatusFilter(val)}
            onSeverityFilterChange={(val) => setAnomalySeverityFilter(val)}
            onApplyFilters={() => setAppliedAnomalyQuery(anomalySearchInput)}
            onReviewAnomaly={handleReviewAnomaly}
            bi={bi}
          />
        )}
      </div>
    </Can>
  );
}

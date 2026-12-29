'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { formatDateTimeDhaka, type AttendanceDevice, type DeviceTypeValue } from './types';

interface DevicesTerminalsTabProps {
  tenantId?: string;
  devices: AttendanceDevice[];
  loading: boolean;
  submitting: boolean;
  busyDeviceId: string | null;
  searchQuery: string;
  statusFilter: string;
  onSearchQueryChange: (val: string) => void;
  onStatusFilterChange: (val: string) => void;
  onApplyFilters: () => void;
  onRegisterDevice: (payload: {
    name: string;
    deviceType: DeviceTypeValue;
    location: string;
    serialNumber?: string;
    ipAddress?: string;
  }) => Promise<boolean>;
  onRotateSecret: (deviceId: string) => Promise<void>;
  onRevokeDevice: (deviceId: string, reason: string) => Promise<void>;
  onSyncMappingsToDevice: (deviceId: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function DevicesTerminalsTab({
  tenantId,
  devices,
  loading,
  submitting,
  busyDeviceId,
  searchQuery,
  statusFilter,
  onSearchQueryChange,
  onStatusFilterChange,
  onApplyFilters,
  onRegisterDevice,
  onRotateSecret,
  onRevokeDevice,
  onSyncMappingsToDevice,
  bi,
}: DevicesTerminalsTabProps) {
  const [name, setName] = useState('');
  const [deviceType, setDeviceType] = useState<DeviceTypeValue>('BIOMETRIC');
  const [location, setLocation] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [ipAddress, setIpAddress] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokeReason, setRevokeReason] = useState('Terminal decommissioned / replaced');

  const resolvedTenantId = tenantId || devices[0]?.tenantId || '';
  const admsDomain =
    typeof window !== 'undefined' ? window.location.hostname : '<your-school>.softdhara.com';

  const handleCopy = (key: string, value: string) => {
    if (!value || typeof navigator === 'undefined' || !navigator.clipboard) return;
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !location.trim()) return;
    const ok = await onRegisterDevice({
      name: name.trim(),
      deviceType,
      location: location.trim(),
      ...(serialNumber.trim() ? { serialNumber: serialNumber.trim() } : {}),
      ...(ipAddress.trim() ? { ipAddress: ipAddress.trim() } : {}),
    });
    if (ok) {
      setName('');
      setLocation('');
      setSerialNumber('');
      setIpAddress('');
    }
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['device.manage', 'devices.manage']}>
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Register New Attendance Terminal', 'নতুন বায়োমেট্রিক / আরএফআইডি ডিভাইস নিবন্ধন')}
            </h2>
          </div>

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
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Device Type *', 'ডিভাইসের ধরন *')}
              </label>
              <select
                value={deviceType}
                onChange={(e) => setDeviceType(e.target.value as DeviceTypeValue)}
                className={INPUT_CLASS}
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
                className={INPUT_CLASS}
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
                className={INPUT_CLASS}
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
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? bi('Registering...', 'নিবন্ধন হচ্ছে...')
              : bi('Register Device', 'ডিভাইস নিবন্ধন করুন')}
          </button>
        </form>
      </Can>

      {/* ADMS & Bridge Connection Info */}
      <div className="bg-[#EDF7EE] p-4 rounded-none border border-[#2E7D32]/30 text-xs text-slate-800 space-y-2">
        <div className="font-bold text-[#2E7D32]">
          {bi(
            'Cloud ADMS (Zero-PC) & Bridge Agent Connection Info',
            'ক্লাউড ADMS (পিসি ছাড়া) ও ব্রিজ এজেন্ট সংযোগ তথ্য',
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-white p-2.5 rounded-none border border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-500 uppercase">
                {bi('ADMS Server Domain (Comm. → Cloud Server)', 'ADMS সার্ভার ডোমেইন')}
              </div>
              <div className="font-mono text-xs text-slate-900 truncate">{admsDomain}</div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('adms-domain', admsDomain)}
              className="px-2 py-1 rounded-none border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold text-slate-700 shrink-0 cursor-pointer"
            >
              {copiedKey === 'adms-domain' ? bi('Copied', 'কপি হয়েছে') : bi('Copy', 'কপি')}
            </button>
          </div>
          {resolvedTenantId && (
            <div className="bg-white p-2.5 rounded-none border border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold text-slate-500 uppercase">
                  {bi('Tenant ID (for Bridge Agent / Pi)', 'টেন্যান্ট আইডি (ব্রিজ এজেন্ট / Pi)')}
                </div>
                <div className="font-mono text-xs text-slate-900 truncate">{resolvedTenantId}</div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('tenant-id', resolvedTenantId)}
                className="px-2 py-1 rounded-none border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold text-slate-700 shrink-0 cursor-pointer"
              >
                {copiedKey === 'tenant-id' ? bi('Copied', 'কপি হয়েছে') : bi('Copy', 'কপি')}
              </button>
            </div>
          )}
        </div>
        <p className="text-[11px] text-slate-600">
          {bi(
            'For ADMS terminals (e.g. MB20-VL, SenseFace, SpeedFace): enter the device Serial Number above and point Cloud Server Setting to the ADMS Server Domain. For Non-ADMS terminals (e.g. K40): copy Tenant ID, Device ID, and HMAC Secret into your local/Pi bridge-agent.',
            'ADMS ডিভাইসের জন্য (MB20-VL, SenseFace, SpeedFace): উপরে Serial Number দিয়ে রেজিস্টার করুন এবং মেশিনের Cloud Server Setting-এ এই ডোমেইন বসান। Non-ADMS ডিভাইসের জন্য (K40): Tenant ID, Device ID ও HMAC Secret আপনার Pi/লোকাল bridge-agent-এ বসান।',
          )}
        </p>
      </div>

      {/* Connected Devices Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(`Connected Devices (${devices.length})`, `নিবন্ধিত ডিভাইসসমূহ (${devices.length})`)}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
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
              placeholder={bi('Search name, location, IP...', 'নাম, অবস্থান বা আইপি খুঁজুন...')}
              className="px-3 py-1.5 rounded-none border border-slate-300 text-xs w-52 focus:outline-none focus:border-[#2E7D32]"
            />
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-none border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#2E7D32]"
            >
              <option value="">{bi('All Statuses', 'সব স্ট্যাটাস')}</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="REVOKED">REVOKED</option>
            </select>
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
          <p className="text-xs text-slate-500 py-4">{bi('Loading devices...', 'লোড হচ্ছে...')}</p>
        ) : devices.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {bi('No attendance devices registered yet.', 'এখনও কোনো ডিভাইস নিবন্ধিত হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Device', 'ডিভাইস')}</th>
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('Type / Location', 'ধরন / অবস্থান')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('Serial / Secret', 'সিরিয়াল / সিক্রেট')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Last Seen', 'সর্বশেষ সংযোগ')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    {bi('Actions', 'অ্যাকশন')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {devices.map((d) => {
                  const isRevoked = d.status === 'REVOKED';
                  return (
                    <React.Fragment key={d.id}>
                      <tr className="hover:bg-[#EDF7EE]/40">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{d.name}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] font-mono text-slate-500">ID: {d.id}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(`dev-${d.id}`, d.id)}
                              className="px-1.5 py-0.5 rounded-none border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] text-slate-600 cursor-pointer"
                            >
                              {copiedKey === `dev-${d.id}`
                                ? bi('Copied', 'কপি')
                                : bi('Copy', 'কপি')}
                            </button>
                          </div>
                          {d.ipAddress && (
                            <div className="text-[11px] font-mono text-slate-500">
                              {d.ipAddress}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-800">{d.deviceType || '-'}</div>
                          <div className="text-[11px] text-slate-500">{d.location || '-'}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          <div>{d.serialNumber || '-'}</div>
                          {d.secretLastFour && (
                            <div className="text-[10px] text-slate-500">
                              HMAC: ****{d.secretLastFour}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {formatDateTimeDhaka(d.lastSeenAt || d.lastHeartbeatAt)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                              d.status === 'ACTIVE' || !d.status
                                ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {d.status || 'ACTIVE'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <Can anyPermissions={['device.manage', 'devices.manage']}>
                            {!isRevoked && (
                              <div className="inline-flex items-center gap-1.5">
                                {d.serialNumber && (
                                  <button
                                    type="button"
                                    disabled={busyDeviceId === d.id}
                                    onClick={() => void onSyncMappingsToDevice(d.id)}
                                    className="px-2.5 py-1 rounded-none border border-[#2E7D32]/40 bg-[#EDF7EE] text-[#2E7D32] hover:bg-[#2E7D32] hover:text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                                  >
                                    {bi('Sync Users (ADMS)', 'ইউজার সিঙ্ক')}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busyDeviceId === d.id}
                                  onClick={() => void onRotateSecret(d.id)}
                                  className="px-2.5 py-1 rounded-none border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                  {bi('Rotate Secret', 'সিক্রেট পরিবর্তন')}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyDeviceId === d.id}
                                  onClick={() => setRevokingId(revokingId === d.id ? null : d.id)}
                                  className="px-2.5 py-1 rounded-none border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                  {bi('Revoke', 'বাতিল করুন')}
                                </button>
                              </div>
                            )}
                          </Can>
                        </td>
                      </tr>
                      {revokingId === d.id && (
                        <tr className="bg-rose-50/50">
                          <td colSpan={6} className="py-2.5 px-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={revokeReason}
                                onChange={(e) => setRevokeReason(e.target.value)}
                                placeholder={bi('Reason for revoking device', 'বাতিলের কারণ')}
                                className="px-2.5 py-1 rounded-none border border-rose-300 bg-white text-xs flex-1 min-w-[200px]"
                              />
                              <button
                                type="button"
                                disabled={busyDeviceId === d.id || !revokeReason.trim()}
                                onClick={async () => {
                                  await onRevokeDevice(d.id, revokeReason.trim());
                                  setRevokingId(null);
                                }}
                                className="px-3 py-1 rounded-none bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                              >
                                {bi('Confirm Revoke', 'নিশ্চিত করুন')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setRevokingId(null)}
                                className="px-2.5 py-1 rounded-none border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                              >
                                {bi('Cancel', 'বাতিল')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

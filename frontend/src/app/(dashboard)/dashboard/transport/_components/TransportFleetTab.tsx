'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon } from '@/components/ui/icons';
import type {
  TransportRoute,
  TransportStaff,
  TransportStaffTypeValue,
  TransportVehicle,
  VehicleDocumentAlert,
  VehicleTypeValue,
} from './types';

interface TransportFleetTabProps {
  routes: TransportRoute[];
  vehicles: TransportVehicle[];
  staff: TransportStaff[];
  documentAlerts: VehicleDocumentAlert[];
  loading: boolean;
  submitting: boolean;
  vehicleSearch: string;
  staffSearch: string;
  onVehicleSearchChange: (val: string) => void;
  onStaffSearchChange: (val: string) => void;
  onApplyFilters: () => void;
  onCreateVehicle: (payload: {
    registrationNumber: string;
    vehicleType: VehicleTypeValue;
    capacity: number;
    fitnessExpiryDate: string;
    insuranceExpiryDate: string;
    assignedRouteId?: string;
  }) => Promise<boolean>;
  onCreateStaff: (payload: {
    type: TransportStaffTypeValue;
    name: string;
    phone: string;
    licenseNumber?: string;
    licenseExpiryDate?: string;
  }) => Promise<boolean>;
  bi: (en: string, bn: string) => string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export function TransportFleetTab({
  routes,
  vehicles,
  staff,
  documentAlerts,
  loading,
  submitting,
  vehicleSearch,
  staffSearch,
  onVehicleSearchChange,
  onStaffSearchChange,
  onApplyFilters,
  onCreateVehicle,
  onCreateStaff,
  bi,
}: TransportFleetTabProps) {
  const [vehRegNo, setVehRegNo] = useState('');
  const [vehType, setVehType] = useState<VehicleTypeValue>('BUS');
  const [vehCapacity, setVehCapacity] = useState('40');
  const [vehFitnessExpiry, setVehFitnessExpiry] = useState('2027-12-31');
  const [vehInsuranceExpiry, setVehInsuranceExpiry] = useState('2027-12-31');
  const [vehRouteId, setVehRouteId] = useState('');

  const [staffType, setStaffType] = useState<TransportStaffTypeValue>('DRIVER');
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffLicense, setStaffLicense] = useState('');
  const [staffLicenseExpiry, setStaffLicenseExpiry] = useState('2028-12-31');

  const submitVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehRegNo.trim()) return;
    const ok = await onCreateVehicle({
      registrationNumber: vehRegNo.trim().toUpperCase(),
      vehicleType: vehType,
      capacity: Math.max(1, Number(vehCapacity) || 30),
      fitnessExpiryDate: vehFitnessExpiry,
      insuranceExpiryDate: vehInsuranceExpiry,
      ...(vehRouteId ? { assignedRouteId: vehRouteId } : {}),
    });
    if (ok) setVehRegNo('');
  };

  const submitStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffPhone.trim()) return;
    const ok = await onCreateStaff({
      type: staffType,
      name: staffName.trim(),
      phone: staffPhone.trim(),
      ...(staffLicense.trim() ? { licenseNumber: staffLicense.trim() } : {}),
      ...(staffLicense.trim() && staffLicenseExpiry
        ? { licenseExpiryDate: staffLicenseExpiry }
        : {}),
    });
    if (ok) {
      setStaffName('');
      setStaffPhone('');
      setStaffLicense('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Document Expiry Alerts */}
      {documentAlerts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-none p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
            <AlertTriangleIcon className="w-4 h-4 text-amber-600 shrink-0" />
            {bi(
              `Vehicle Fitness / Insurance Expiry Alerts (${documentAlerts.length})`,
              `গাড়ির ফিটনেস ও ইন্স্যুরেন্স মেয়াদ সতর্কতা (${documentAlerts.length})`,
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {documentAlerts.map((al, idx) => (
              <div
                key={`${al.vehicleId}-${al.alertType}-${idx}`}
                className="bg-white border border-amber-200 rounded-none p-2.5 text-xs flex items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono font-bold text-slate-900">
                    {al.registrationNumber}
                  </span>
                  <div className="text-[11px] text-amber-800">{al.alertType}</div>
                </div>
                <span className="font-mono text-[11px] font-bold text-rose-700">
                  {al.daysRemaining < 0
                    ? bi(
                        `${Math.abs(al.daysRemaining)}d overdue`,
                        `${Math.abs(al.daysRemaining)} দিন অতিক্রান্ত`,
                      )
                    : bi(`${al.daysRemaining}d left`, `${al.daysRemaining} দিন বাকি`)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Can anyPermissions={['transport.manage']}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Register Vehicle */}
          <form
            onSubmit={submitVehicle}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Register Fleet Vehicle', 'নতুন স্কুল বাস / গাড়ি যোগ করুন')}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Registration Number *', 'রেজিস্ট্রেশন নম্বর *')}
                </label>
                <input
                  type="text"
                  required
                  value={vehRegNo}
                  onChange={(e) => setVehRegNo(e.target.value)}
                  placeholder="DHAKA-METRO-BA-11-2233"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Vehicle Type *', 'গাড়ির ধরন *')}
                </label>
                <select
                  value={vehType}
                  onChange={(e) => setVehType(e.target.value as VehicleTypeValue)}
                  className={INPUT_CLASS}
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
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Assigned Route', 'নির্ধারিত রুট')}
                </label>
                <select
                  value={vehRouteId}
                  onChange={(e) => setVehRouteId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">{bi('None / Unassigned', 'নির্ধারিত নয়')}</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} — {r.name}
                    </option>
                  ))}
                </select>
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
                  className={INPUT_CLASS}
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
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {bi('Save Vehicle', 'গাড়ি সংরক্ষণ করুন')}
            </button>
          </form>

          {/* Add Driver / Helper */}
          <form
            onSubmit={submitStaff}
            className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
          >
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Add Driver / Helper', 'নতুন ড্রাইভার / হেল্পার যোগ করুন')}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('Role Type *', 'পদবি *')}
                </label>
                <select
                  value={staffType}
                  onChange={(e) => setStaffType(e.target.value as TransportStaffTypeValue)}
                  className={INPUT_CLASS}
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
                  className={INPUT_CLASS}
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
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('License Number (Optional)', 'লাইসেন্স নম্বর (ঐচ্ছিক)')}
                </label>
                <input
                  type="text"
                  value={staffLicense}
                  onChange={(e) => setStaffLicense(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {bi('License Expiry Date', 'লাইসেন্স মেয়াদ শেষ')}
                </label>
                <input
                  type="date"
                  value={staffLicenseExpiry}
                  onChange={(e) => setStaffLicenseExpiry(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {bi('Save Staff', 'স্টাফ সংরক্ষণ করুন')}
            </button>
          </form>
        </div>
      </Can>

      {/* Vehicles Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(
              `Fleet Vehicles List (${vehicles.length})`,
              `নিবন্ধিত গাড়ির তালিকা (${vehicles.length})`,
            )}
          </h2>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={vehicleSearch}
              onChange={(e) => onVehicleSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onApplyFilters();
                }
              }}
              placeholder={bi('Search registration or route...', 'গাড়ির নম্বর খুঁজুন...')}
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
          <p className="text-xs text-slate-500 py-4">{bi('Loading vehicles...', 'লোড হচ্ছে...')}</p>
        ) : vehicles.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {bi('No vehicles registered yet.', 'এখনও কোনো গাড়ি যোগ হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Reg. Number', 'রেজিস্ট্রেশন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Type', 'ধরন')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Capacity', 'আসন')}</th>
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('Assigned Route', 'নির্ধারিত রুট')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">
                    {bi('Fitness Expiry', 'ফিটনেস মেয়াদ')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                      {v.registrationNumber}
                    </td>
                    <td className="py-2.5 px-3">{v.vehicleType || '-'}</td>
                    <td className="py-2.5 px-3 font-mono">{v.capacity ?? '-'}</td>
                    <td className="py-2.5 px-3">{v.assignedRoute?.name || '-'}</td>
                    <td className="py-2.5 px-3 font-mono">
                      {v.fitnessExpiryDate ? String(v.fitnessExpiryDate).split('T')[0] : '-'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-none text-[10px] font-bold border ${
                          (v.status ?? 'ACTIVE') === 'ACTIVE'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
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

      {/* Staff Table */}
      <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(`Drivers & Helpers (${staff.length})`, `ড্রাইভার ও হেল্পার তালিকা (${staff.length})`)}
          </h2>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={staffSearch}
              onChange={(e) => onStaffSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onApplyFilters();
                }
              }}
              placeholder={bi('Search name or phone...', 'নাম বা মোবাইল খুঁজুন...')}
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

        {staff.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            {bi('No drivers or helpers added yet.', 'এখনও কোনো ড্রাইভার বা হেল্পার যোগ হয়নি।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-700 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{bi('Name', 'নাম')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Role', 'পদবি')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('Phone', 'মোবাইল')}</th>
                  <th className="py-2.5 px-3 font-semibold">{bi('License', 'লাইসেন্স')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((st) => (
                  <tr key={st.id} className="hover:bg-[#EDF7EE]/40">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{st.name}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-none bg-slate-100 border border-slate-200 text-[10px] font-semibold">
                        {st.type}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">{st.phone || '-'}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {st.licenseNumber || '-'}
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

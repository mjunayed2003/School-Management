'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface SalaryStructure {
  id: string;
  name: string;
  basicSalaryPoisha?: number;
  houseRentPoisha?: number;
  medicalPoisha?: number;
  conveyancePoisha?: number;
  isActive?: boolean;
}

interface PayrollAssignment {
  id: string;
  teacherId?: string;
  employeeName?: string;
  structureId?: string;
  status?: string;
}

function formatBdtFromPoisha(poisha: number | undefined): string {
  const safe = typeof poisha === 'number' && Number.isFinite(poisha) ? poisha : 0;
  const taka = Math.floor(safe / 100);
  const rem = Math.abs(safe % 100);
  return `৳ ${taka.toLocaleString('en-US')}.${String(rem).padStart(2, '0')}`;
}

export default function PayrollDashboardPage() {
  const { bi } = useDashboardI18n();
  const [structures, setStructures] = useState<SalaryStructure[]>([]);
  const [assignments, setAssignments] = useState<PayrollAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [basicBdt, setBasicBdt] = useState('');
  const [houseRentBdt, setHouseRentBdt] = useState('');
  const [medicalBdt, setMedicalBdt] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, aRes] = await Promise.all([
        apiClient.get<SalaryStructure[] | { data?: SalaryStructure[] }>(
          '/api/v1/payroll/structures',
        ),
        apiClient.get<PayrollAssignment[] | { data?: PayrollAssignment[] }>(
          '/api/v1/payroll/assignments',
        ),
      ]);
      setStructures(Array.isArray(sRes) ? sRes : (sRes?.data ?? []));
      setAssignments(Array.isArray(aRes) ? aRes : (aRes?.data ?? []));
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to load payroll data.', 'পেরোল ডেটা লোড করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post('/api/v1/payroll/structures', {
        name: name.trim(),
        basicSalaryPoisha: Math.round((Number(basicBdt) || 0) * 100),
        houseRentPoisha: Math.round((Number(houseRentBdt) || 0) * 100),
        medicalPoisha: Math.round((Number(medicalBdt) || 0) * 100),
      });
      setName('');
      setBasicBdt('');
      setHouseRentBdt('');
      setMedicalBdt('');
      setSuccess(bi('Salary structure created.', 'বেতন কাঠামো তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Could not create salary structure.', 'বেতন কাঠামো তৈরি করা যায়নি।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['payroll.read', 'payroll.manage', 'payroll.run', 'hr.staff.manage']}
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Payroll.', 'পেরোল দেখার অনুমতি আপনার নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Payroll & Salaries', 'বেতন ও পেরোল ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Manage salary structures, staff assignments, and monthly payroll runs (integer poisha precision).',
                'বেতন কাঠামো, স্টাফ অ্যাসাইনমেন্ট এবং মাসিক পেরোল পরিচালনা করুন।',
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Salary Structures', 'বেতন কাঠামো')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : structures.length}
            </p>
          </div>
          <div className="p-5 bg-white rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 font-semibold">
              {bi('Active Staff Assignments', 'সক্রিয় স্টাফ অ্যাসাইনমেন্ট')}
            </span>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : assignments.length}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreateStructure}
          className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Create Salary Structure', 'নতুন বেতন কাঠামো তৈরি করুন')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={bi('Structure Name (e.g. Senior Teacher)', 'কাঠামোর নাম')}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="number"
              min="0"
              value={basicBdt}
              onChange={(e) => setBasicBdt(e.target.value)}
              placeholder={bi('Basic (BDT)', 'মূল বেতন (টাকা)')}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="number"
              min="0"
              value={houseRentBdt}
              onChange={(e) => setHouseRentBdt(e.target.value)}
              placeholder={bi('House Rent (BDT)', 'বাড়ি ভাড়া (টাকা)')}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="number"
              min="0"
              value={medicalBdt}
              onChange={(e) => setMedicalBdt(e.target.value)}
              placeholder={bi('Medical (BDT)', 'চিকিৎসা ভাতা (টাকা)')}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {submitting
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save Structure', 'কাঠামো সংরক্ষণ করুন')}
          </button>
        </form>

        <div className="bg-white p-6 rounded-2xl border border-slate-200">
          <h2 className="text-sm font-bold text-slate-900 mb-3">
            {bi('Configured Salary Structures', 'সংরক্ষিত বেতন কাঠামো')}
          </h2>
          {loading ? (
            <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
          ) : structures.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('No salary structures configured yet.', 'এখনও কোনো বেতন কাঠামো তৈরি হয়নি।')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b">
                  <tr>
                    <th className="py-2.5 px-3">{bi('Name', 'নাম')}</th>
                    <th className="py-2.5 px-3">{bi('Basic', 'মূল বেতন')}</th>
                    <th className="py-2.5 px-3">{bi('House Rent', 'বাড়ি ভাড়া')}</th>
                    <th className="py-2.5 px-3">{bi('Medical', 'চিকিৎসা')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {structures.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{s.name}</td>
                      <td className="py-2.5 px-3">{formatBdtFromPoisha(s.basicSalaryPoisha)}</td>
                      <td className="py-2.5 px-3">{formatBdtFromPoisha(s.houseRentPoisha)}</td>
                      <td className="py-2.5 px-3">{formatBdtFromPoisha(s.medicalPoisha)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Can>
  );
}

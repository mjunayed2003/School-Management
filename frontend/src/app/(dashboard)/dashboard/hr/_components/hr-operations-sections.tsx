'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { CheckIcon, FileTextIcon, XIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type {
  ApplicantRecord,
  ApplicantStage,
  HrEmploymentType,
  JobPostItem,
  LeaveRequestItem,
  LeaveTypeItem,
  ReviewCycleItem,
  ReviewRecord,
  StaffMember,
} from './types';

/* ============================================================================
 * TAB 4: LEAVE APPROVAL & LEAVE TYPES
 * ============================================================================ */

interface LeaveApprovalSectionProps {
  leaveRequests: LeaveRequestItem[];
  leaveTypes: LeaveTypeItem[];
  loading: boolean;
  onReviewLeave: (id: string, level: number, action: 'APPROVE' | 'REJECT') => Promise<void>;
  onCreateLeaveType: (payload: {
    code: string;
    name: string;
    nameBn?: string;
    daysPerYear: number;
    isPaid: boolean;
  }) => Promise<void>;
}

const LEAVE_STATUS_BADGE: Record<string, string> = {
  PENDING_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
  SUBMITTED: 'bg-amber-50 text-amber-800 border-amber-200',
  APPROVED: 'bg-[#EDF7EE] text-[#2E7D32] border-[#C8E6C9]',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-300',
};

export function LeaveApprovalSection({
  leaveRequests,
  leaveTypes,
  loading,
  onReviewLeave,
  onCreateLeaveType,
}: LeaveApprovalSectionProps) {
  const { bi } = useDashboardI18n();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [createTypeOpen, setCreateTypeOpen] = useState(false);
  const [savingType, setSavingType] = useState(false);
  const [typeForm, setTypeForm] = useState({
    code: '',
    name: '',
    nameBn: '',
    daysPerYear: 14,
    isPaid: true,
  });

  const filtered = leaveRequests.filter(
    (req) => statusFilter === 'ALL' || req.status === statusFilter,
  );

  const handleSaveType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typeForm.code.trim() || !typeForm.name.trim()) return;
    setSavingType(true);
    try {
      await onCreateLeaveType({
        code: typeForm.code.trim().toUpperCase(),
        name: typeForm.name.trim(),
        ...(typeForm.nameBn.trim() ? { nameBn: typeForm.nameBn.trim() } : {}),
        daysPerYear: Number(typeForm.daysPerYear) || 14,
        isPaid: typeForm.isPaid,
      });
      setCreateTypeOpen(false);
      setTypeForm({ code: '', name: '', nameBn: '', daysPerYear: 14, isPaid: true });
    } finally {
      setSavingType(false);
    }
  };

  return (
    <Can
      permission="hr.leave.approve"
      fallback={
        <div className="bg-white rounded-none border border-slate-200 p-8 text-center text-sm text-slate-500">
          {bi(
            'You do not have permission to manage leave requests.',
            'ছুটির আবেদন পরিচালনার অনুমতি নেই।',
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <div className="bg-white rounded-none shadow-[0_1px_2px_rgba(16,24,40,0.04)] border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {bi('Staff Leave Applications', 'স্টাফদের ছুটির আবেদন')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Two-level approval chain with automatic atomic balance deduction.',
                  'দুই-স্তরের অনুমোদন চেইন ও স্বয়ংক্রিয় ছুটি ব্যালেন্স সমন্বয়।',
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-none text-xs bg-white"
              >
                <option value="ALL">{bi('All Statuses', 'সকল স্ট্যাটাস')}</option>
                <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
                <option value="APPROVED">APPROVED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
              <button
                type="button"
                onClick={() => setCreateTypeOpen(true)}
                className="px-3.5 py-1.5 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
              >
                {bi('+ Add Leave Type', '+ ছুটির ধরন যোগ')}
              </button>
            </div>
          </div>

          {leaveTypes.length > 0 && (
            <div className="flex flex-wrap gap-2 pb-1">
              {leaveTypes.map((lt) => (
                <span
                  key={lt.id}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-none border border-slate-200 bg-slate-50 text-slate-700"
                >
                  <strong className="font-mono text-[#2E7D32]">{lt.code}</strong> ·{' '}
                  {bi(lt.name, lt.nameBn || lt.name)} ({lt.daysPerYear} {bi('d/yr', 'দিন/বছর')})
                </span>
              ))}
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-500">
              {bi('Loading leave applications...', 'ছুটির আবেদন লোড হচ্ছে...')}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-none">
              {bi('No leave applications found in the database.', 'ডাটাবেসে কোনো ছুটির আবেদন নেই।')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((req) => {
                const isPending =
                  req.status === 'PENDING_APPROVAL' ||
                  req.status === 'SUBMITTED' ||
                  req.status === 'PENDING';
                return (
                  <div
                    key={req.id}
                    className="p-4 border border-slate-200 rounded-none flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[#2E7D32]/40 transition-colors"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">
                          {req.staffName}
                        </span>
                        {req.employeeId && (
                          <span className="text-[11px] font-mono text-slate-500">
                            ({req.employeeId})
                          </span>
                        )}
                        <span className="px-2 py-0.5 text-[11px] rounded-none border border-slate-200 bg-slate-50 text-slate-700 font-medium">
                          {req.leaveType}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[11px] rounded-none border font-semibold ${
                            LEAVE_STATUS_BADGE[req.status] ??
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {req.status}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {bi(
                            `Step ${req.currentApprovalLevel}/${req.totalApprovalLevels}`,
                            `ধাপ ${req.currentApprovalLevel}/${req.totalApprovalLevels}`,
                          )}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 font-mono">
                        {req.startDate} → {req.endDate} ({req.totalDays} {bi('days', 'দিন')})
                      </p>
                      {req.reason && <p className="text-xs text-slate-700 mt-1.5">{req.reason}</p>}
                    </div>
                    {isPending && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void onReviewLeave(req.id, req.currentApprovalLevel || 1, 'APPROVE')
                          }
                          className="px-3.5 py-1.5 text-xs font-semibold rounded-none bg-[#2E7D32] hover:bg-[#256628] text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckIcon className="w-3.5 h-3.5" />
                          <span>{bi('Approve', 'অনুমোদন')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onReviewLeave(req.id, req.currentApprovalLevel || 1, 'REJECT')
                          }
                          className="px-3.5 py-1.5 text-xs font-semibold rounded-none bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XIcon className="w-3.5 h-3.5" />
                          <span>{bi('Reject', 'বাতিল')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {createTypeOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900">
                  {bi('Add Leave Type Config', 'নতুন ছুটির ধরন যোগ করুন')}
                </h3>
                <button
                  type="button"
                  onClick={() => setCreateTypeOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={(e) => void handleSaveType(e)} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Code *', 'কোড *')}
                    </label>
                    <input
                      required
                      value={typeForm.code}
                      onChange={(e) => setTypeForm({ ...typeForm, code: e.target.value })}
                      placeholder="CL"
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Days / Year *', 'দিন / বছর *')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      required
                      value={typeForm.daysPerYear}
                      onChange={(e) =>
                        setTypeForm({ ...typeForm, daysPerYear: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Name (English) *', 'নাম (ইংরেজি) *')}
                  </label>
                  <input
                    required
                    value={typeForm.name}
                    onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
                    placeholder="Casual Leave"
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Name (Bangla)', 'নাম (বাংলা)')}
                  </label>
                  <input
                    value={typeForm.nameBn}
                    onChange={(e) => setTypeForm({ ...typeForm, nameBn: e.target.value })}
                    placeholder="নৈমিত্তিক ছুটি"
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={typeForm.isPaid}
                    onChange={(e) => setTypeForm({ ...typeForm, isPaid: e.target.checked })}
                    className="accent-[#2E7D32]"
                  />
                  <span>{bi('Paid Leave', 'সবেতন ছুটি')}</span>
                </label>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setCreateTypeOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-none cursor-pointer"
                  >
                    {bi('Cancel', 'বাতিল')}
                  </button>
                  <button
                    type="submit"
                    disabled={savingType}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#2E7D32] hover:bg-[#256628] rounded-none disabled:opacity-50 cursor-pointer"
                  >
                    {savingType ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Save', 'সংরক্ষণ')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Can>
  );
}

/* ============================================================================
 * TAB 5: PERFORMANCE APPRAISAL CYCLES & REVIEWS
 * ============================================================================ */

interface PerformanceReviewsSectionProps {
  cycles: ReviewCycleItem[];
  reviews: ReviewRecord[];
  staffList: StaffMember[];
  loading: boolean;
  onCreateCycle: (payload: {
    title: string;
    cycleType: 'ANNUAL' | 'MID_YEAR' | 'PROBATION' | 'SPECIAL';
    startDate: string;
    endDate: string;
  }) => Promise<void>;
  onAssignPair: (
    cycleId: string,
    payload: { staffProfileId: string; reviewerStaffProfileId: string },
  ) => Promise<void>;
}

export function PerformanceReviewsSection({
  cycles,
  reviews,
  staffList,
  loading,
  onCreateCycle,
  onAssignPair,
}: PerformanceReviewsSectionProps) {
  const { bi } = useDashboardI18n();
  const [cycleOpen, setCycleOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cycleForm, setCycleForm] = useState({
    title: '',
    cycleType: 'ANNUAL' as 'ANNUAL' | 'MID_YEAR' | 'PROBATION' | 'SPECIAL',
    startDate: new Date().toISOString().split('T')[0] ?? '2026-01-01',
    endDate: '2026-12-31',
  });
  const [assignForm, setAssignForm] = useState({
    cycleId: '',
    staffProfileId: '',
    reviewerStaffProfileId: '',
  });

  const handleCycleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cycleForm.title.trim()) return;
    setSaving(true);
    try {
      await onCreateCycle(cycleForm);
      setCycleOpen(false);
      setCycleForm({
        title: '',
        cycleType: 'ANNUAL',
        startDate: new Date().toISOString().split('T')[0] ?? '2026-01-01',
        endDate: '2026-12-31',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.cycleId || !assignForm.staffProfileId || !assignForm.reviewerStaffProfileId) {
      return;
    }
    setSaving(true);
    try {
      await onAssignPair(assignForm.cycleId, {
        staffProfileId: assignForm.staffProfileId,
        reviewerStaffProfileId: assignForm.reviewerStaffProfileId,
      });
      setAssignOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Can
      permission="hr.review.manage"
      fallback={
        <div className="bg-white rounded-none border border-slate-200 p-8 text-center text-sm text-slate-500">
          {bi('Access denied.', 'অনুমতি নেই।')}
        </div>
      }
    >
      <div className="bg-white rounded-none shadow-[0_1px_2px_rgba(16,24,40,0.04)] border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Performance Appraisal Cycles & Reviews', 'পারফরম্যান্স মূল্যায়ন চক্র ও রিভিউ')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Configure evaluation cycles, assign reviewers, and track appraisal status.',
                'মূল্যায়ন চক্র তৈরি করুন, রিভিউয়ার নির্ধারণ করুন এবং ফলাফল পর্যবেক্ষণ করুন।',
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {cycles.length > 0 && staffList.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setAssignForm({
                    cycleId: cycles[0]!.id,
                    staffProfileId: staffList[0]!.id,
                    reviewerStaffProfileId: staffList[1]!.id,
                  });
                  setAssignOpen(true);
                }}
                className="px-3.5 py-2 border border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE] hover:bg-[#2E7D32] hover:text-white text-xs font-semibold rounded-none cursor-pointer"
              >
                {bi('+ Assign Review Pair', '+ রিভিউ অ্যাসাইন করুন')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setCycleOpen(true)}
              className="px-3.5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
            >
              {bi('+ New Appraisal Cycle', '+ নতুন মূল্যায়ন চক্র')}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">
            {bi('Loading performance records...', 'পারফরম্যান্স ডেটা লোড হচ্ছে...')}
          </div>
        ) : cycles.length === 0 && reviews.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-none">
            {bi(
              'No performance review cycles found in the database.',
              'ডাটাবেসে এখনো কোনো পারফরম্যান্স মূল্যায়ন চক্র নেই।',
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {cycles.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {cycles.map((c) => (
                  <div key={c.id} className="p-4 border border-slate-200 rounded-none">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-sm text-slate-900 truncate">{c.title}</h3>
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-none border border-[#C8E6C9] bg-[#EDF7EE] text-[#2E7D32]">
                        {c.status}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 mt-1">{c.cycleType}</p>
                    <p className="text-xs text-slate-500 mt-1 font-mono">
                      {c.startDate} → {c.endDate}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {reviews.length > 0 && (
              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                      <th className="py-2.5 px-3">{bi('Cycle', 'চক্র')}</th>
                      <th className="py-2.5 px-3">{bi('Employee', 'কর্মী')}</th>
                      <th className="py-2.5 px-3">{bi('Reviewer', 'মূল্যায়নকারী')}</th>
                      <th className="py-2.5 px-3">{bi('Overall Score', 'স্কোর')}</th>
                      <th className="py-2.5 px-3">{bi('Rating', 'রেটিং')}</th>
                      <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reviews.map((r) => (
                      <tr key={r.id} className="hover:bg-[#EDF7EE]/40">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{r.cycleTitle}</td>
                        <td className="py-2.5 px-3 text-slate-700">{r.employeeName}</td>
                        <td className="py-2.5 px-3 text-slate-600">{r.reviewerName}</td>
                        <td className="py-2.5 px-3 font-mono">
                          {r.overallScore !== null ? r.overallScore : '—'}
                        </td>
                        <td className="py-2.5 px-3">{r.overallRating ?? '—'}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 text-[11px] rounded-none border border-slate-200 bg-slate-50 text-slate-700 font-medium">
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {cycleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Create Appraisal Cycle', 'নতুন মূল্যায়ন চক্র তৈরি করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setCycleOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCycleSubmit(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Cycle Title *', 'চক্রের শিরোনাম *')}
                </label>
                <input
                  required
                  value={cycleForm.title}
                  onChange={(e) => setCycleForm({ ...cycleForm, title: e.target.value })}
                  placeholder={bi('Annual Performance Review 2026', 'বার্ষিক মূল্যায়ন ২০২৬')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Cycle Type', 'চক্রের ধরন')}
                </label>
                <select
                  value={cycleForm.cycleType}
                  onChange={(e) =>
                    setCycleForm({
                      ...cycleForm,
                      cycleType: e.target.value as typeof cycleForm.cycleType,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  <option value="ANNUAL">ANNUAL</option>
                  <option value="MID_YEAR">MID_YEAR</option>
                  <option value="PROBATION">PROBATION</option>
                  <option value="SPECIAL">SPECIAL</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Start Date *', 'শুরুর তারিখ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={cycleForm.startDate}
                    onChange={(e) => setCycleForm({ ...cycleForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('End Date *', 'শেষের তারিখ *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={cycleForm.endDate}
                    onChange={(e) => setCycleForm({ ...cycleForm, endDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCycleOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-none cursor-pointer"
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#2E7D32] hover:bg-[#256628] rounded-none disabled:opacity-50 cursor-pointer"
                >
                  {saving ? bi('Creating...', 'তৈরি হচ্ছে...') : bi('Create Cycle', 'তৈরি করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {assignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {bi('Assign Review Pair', 'রিভিউ জোড়া নির্ধারণ করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setAssignOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleAssignSubmit(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Appraisal Cycle *', 'মূল্যায়ন চক্র *')}
                </label>
                <select
                  value={assignForm.cycleId}
                  onChange={(e) => setAssignForm({ ...assignForm, cycleId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  {cycles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Employee *', 'কর্মী *')}
                </label>
                <select
                  value={assignForm.staffProfileId}
                  onChange={(e) => setAssignForm({ ...assignForm, staffProfileId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.employeeCode} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi('Reviewer *', 'মূল্যায়নকারী *')}
                </label>
                <select
                  value={assignForm.reviewerStaffProfileId}
                  onChange={(e) =>
                    setAssignForm({ ...assignForm, reviewerStaffProfileId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                >
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.employeeCode} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAssignOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-none cursor-pointer"
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#2E7D32] hover:bg-[#256628] rounded-none disabled:opacity-50 cursor-pointer"
                >
                  {saving ? bi('Assigning...', 'সংরক্ষণ হচ্ছে...') : bi('Assign', 'অ্যাসাইন করুন')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Can>
  );
}

/* ============================================================================
 * TAB 6: RECRUITMENT PIPELINE (JOB POSTS + APPLICANTS)
 * ============================================================================ */

const VALID_APPLICANT_STAGES: ApplicantStage[] = [
  'APPLIED',
  'SCREENING',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFER_PENDING',
  'OFFER_ACCEPTED',
  'HIRED',
  'REJECTED',
  'WITHDRAWN',
];

interface RecruitmentSectionProps {
  jobPosts: JobPostItem[];
  applicants: ApplicantRecord[];
  loading: boolean;
  onChangeStage: (applicantId: string, stage: ApplicantStage) => Promise<void>;
  onCreateJobPost: (payload: {
    jobCode: string;
    title: string;
    department: string;
    designation: string;
    employmentType: HrEmploymentType;
    vacancyCount: number;
    jobDescription: string;
    requirements: string;
    applicationDeadline: string;
  }) => Promise<void>;
  onToggleJobStatus: (jobId: string, action: 'publish' | 'close') => Promise<void>;
  onConvertHire: (
    applicantId: string,
    payload: {
      employeeId: string;
      employmentType: HrEmploymentType;
      joiningDate: string;
      isTeacher: boolean;
    },
  ) => Promise<void>;
}

export function RecruitmentSection({
  jobPosts,
  applicants,
  loading,
  onChangeStage,
  onCreateJobPost,
  onToggleJobStatus,
  onConvertHire,
}: RecruitmentSectionProps) {
  const { bi } = useDashboardI18n();
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [hireTarget, setHireTarget] = useState<ApplicantRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [jobForm, setJobForm] = useState({
    jobCode: '',
    title: '',
    department: '',
    designation: '',
    employmentType: 'PERMANENT' as HrEmploymentType,
    vacancyCount: 1,
    jobDescription: '',
    requirements: '',
    applicationDeadline:
      new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0] ?? '2026-12-31',
  });

  const [hireForm, setHireForm] = useState({
    employeeId: '',
    employmentType: 'PROBATION' as HrEmploymentType,
    joiningDate: new Date().toISOString().split('T')[0] ?? '2026-01-01',
    isTeacher: true,
  });

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobForm.jobCode.trim() || !jobForm.title.trim()) return;
    setSaving(true);
    try {
      await onCreateJobPost({
        ...jobForm,
        jobCode: jobForm.jobCode.trim().toUpperCase(),
        title: jobForm.title.trim(),
        department: jobForm.department.trim(),
        designation: jobForm.designation.trim(),
        jobDescription:
          jobForm.jobDescription.trim().length >= 10
            ? jobForm.jobDescription.trim()
            : `${jobForm.title.trim()} — ${jobForm.department.trim()} position responsibilities`,
        requirements:
          jobForm.requirements.trim().length >= 10
            ? jobForm.requirements.trim()
            : `Minimum Bachelor/Masters degree in ${jobForm.department.trim()}`,
      });
      setJobModalOpen(false);
      setJobForm({
        jobCode: '',
        title: '',
        department: '',
        designation: '',
        employmentType: 'PERMANENT',
        vacancyCount: 1,
        jobDescription: '',
        requirements: '',
        applicationDeadline:
          new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0] ?? '2026-12-31',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleHireSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hireTarget || !hireForm.employeeId.trim()) return;
    setSaving(true);
    try {
      await onConvertHire(hireTarget.id, {
        employeeId: hireForm.employeeId.trim(),
        employmentType: hireForm.employmentType,
        joiningDate: hireForm.joiningDate,
        isTeacher: hireForm.isTeacher,
      });
      setHireTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Can
      permission="recruitment.manage"
      fallback={
        <div className="bg-white rounded-none border border-slate-200 p-8 text-center text-sm text-slate-500">
          {bi('Access denied.', 'অনুমতি নেই।')}
        </div>
      }
    >
      <div className="space-y-4">
        {/* Job Circulars Card */}
        <div className="bg-white rounded-none shadow-[0_1px_2px_rgba(16,24,40,0.04)] border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {bi('Job Circulars & Open Positions', 'নিয়োগ বিজ্ঞপ্তি ও পদসমূহ')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Publish vacancies to the public careers portal and manage deadlines.',
                  'পাবলিক ক্যারিয়ার পোর্টালে বিজ্ঞপ্তি প্রকাশ ও সময়সীমা নিয়ন্ত্রণ করুন।',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setJobModalOpen(true)}
              className="px-3.5 py-2 bg-[#2E7D32] hover:bg-[#256628] text-white text-xs font-semibold rounded-none cursor-pointer"
            >
              {bi('+ Post Job Circular', '+ নতুন চাকরির বিজ্ঞপ্তি')}
            </button>
          </div>

          {jobPosts.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-none">
              {bi('No job posts created yet.', 'এখনো কোনো নিয়োগ বিজ্ঞপ্তি তৈরি করা হয়নি।')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {jobPosts.map((job) => (
                <div
                  key={job.id}
                  className="p-3.5 border border-slate-200 rounded-none flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        {job.jobCode}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-none border ${
                          job.status === 'PUBLISHED'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#C8E6C9]'
                            : job.status === 'CLOSED'
                              ? 'bg-slate-100 text-slate-600 border-slate-300'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>
                    <h3 className="font-semibold text-sm text-slate-900 mt-1">{job.title}</h3>
                    <p className="text-xs text-slate-500">
                      {job.department} · {job.vacancyCount} {bi('vacancies', 'টি পদ')}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 mt-1">
                      {bi('Deadline:', 'শেষ তারিখ:')} {job.applicationDeadline}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {job.status === 'DRAFT' && (
                      <button
                        type="button"
                        onClick={() => void onToggleJobStatus(job.id, 'publish')}
                        className="flex-1 py-1.5 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none cursor-pointer"
                      >
                        {bi('Publish', 'প্রকাশ করুন')}
                      </button>
                    )}
                    {job.status === 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => void onToggleJobStatus(job.id, 'close')}
                        className="flex-1 py-1.5 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-none cursor-pointer"
                      >
                        {bi('Close Post', 'বন্ধ করুন')}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Applicants Table Card */}
        <div className="bg-white rounded-none shadow-[0_1px_2px_rgba(16,24,40,0.04)] border border-slate-200 p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            {bi('Recruitment Applicants Pipeline', 'নিয়োগ আবেদনকারীদের পাইপলাইন')}
          </h2>

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-500">
              {bi('Loading applicants...', 'আবেদনকারীদের তালিকা লোড হচ্ছে...')}
            </div>
          ) : applicants.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-none">
              {bi(
                'No recruitment applicants found in the database.',
                'ডাটাবেসে এখনো কোনো চাকরিপ্রার্থীর আবেদন নেই।',
              )}
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="py-2.5 px-3">{bi('Candidate', 'প্রার্থী')}</th>
                    <th className="py-2.5 px-3">{bi('Position', 'পদ')}</th>
                    <th className="py-2.5 px-3">{bi('Qualification', 'যোগ্যতা')}</th>
                    <th className="py-2.5 px-3">{bi('Applied Date', 'আবেদনের তারিখ')}</th>
                    <th className="py-2.5 px-3">{bi('Stage', 'ধাপ')}</th>
                    <th className="py-2.5 px-3 text-right">{bi('Actions', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applicants.map((app) => (
                    <tr key={app.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{app.candidateName}</div>
                        <div className="text-[11px] text-slate-500">
                          {app.applicantNumber} {app.email ? `· ${app.email}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{app.jobTitle}</td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {app.qualification} ({app.experienceYears} {bi('yrs', 'বছর')})
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">{app.appliedDate}</td>
                      <td className="py-2.5 px-3">
                        <select
                          value={app.stage}
                          onChange={(e) =>
                            void onChangeStage(app.id, e.target.value as ApplicantStage)
                          }
                          className="px-2 py-1 text-xs border border-slate-300 rounded-none bg-white"
                        >
                          {VALID_APPLICANT_STAGES.map((stage) => (
                            <option key={stage} value={stage}>
                              {stage}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={`/api/v1/recruitment/applicants/${app.id}/cv`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-none inline-flex items-center gap-1"
                          >
                            <FileTextIcon className="w-3 h-3" />
                            <span>{bi('CV', 'সিভি')}</span>
                          </a>
                          {app.stage !== 'HIRED' && app.stage !== 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setHireForm({
                                  employeeId: `EMP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
                                  employmentType: 'PROBATION',
                                  joiningDate:
                                    new Date().toISOString().split('T')[0] ?? '2026-01-01',
                                  isTeacher: true,
                                });
                                setHireTarget(app);
                              }}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none cursor-pointer"
                            >
                              {bi('Hire', 'নিয়োগ')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create Job Circular Modal */}
        {jobModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-lg w-full p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900">
                  {bi('Post New Job Circular', 'নতুন নিয়োগ বিজ্ঞপ্তি তৈরি করুন')}
                </h3>
                <button
                  type="button"
                  onClick={() => setJobModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={(e) => void handleCreateJob(e)} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Job Code *', 'পদ কোড *')}
                    </label>
                    <input
                      required
                      value={jobForm.jobCode}
                      onChange={(e) => setJobForm({ ...jobForm, jobCode: e.target.value })}
                      placeholder="JOB-2026-01"
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Job Title *', 'পদের শিরোনাম *')}
                    </label>
                    <input
                      required
                      value={jobForm.title}
                      onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                      placeholder={bi('Assistant Teacher (Physics)', 'সহকারী শিক্ষক (পদার্থবিজ্ঞান)')}
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Department *', 'বিভাগ *')}
                    </label>
                    <input
                      required
                      value={jobForm.department}
                      onChange={(e) => setJobForm({ ...jobForm, department: e.target.value })}
                      placeholder="Science"
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Designation *', 'পদবি *')}
                    </label>
                    <input
                      required
                      value={jobForm.designation}
                      onChange={(e) => setJobForm({ ...jobForm, designation: e.target.value })}
                      placeholder="Assistant Teacher"
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Vacancies *', 'শূন্যপদ *')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={jobForm.vacancyCount}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, vacancyCount: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Deadline *', 'আবেদনের শেষ তারিখ *')}
                    </label>
                    <input
                      type="date"
                      required
                      value={jobForm.applicationDeadline}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, applicationDeadline: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Description (min 10 chars) *', 'বিবরণ (কমপক্ষে ১০ অক্ষর) *')}
                  </label>
                  <textarea
                    required
                    minLength={10}
                    rows={2}
                    value={jobForm.jobDescription}
                    onChange={(e) => setJobForm({ ...jobForm, jobDescription: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Requirements (min 10 chars) *', 'যোগ্যতা ও শর্তাবলি (কমপক্ষে ১০ অক্ষর) *')}
                  </label>
                  <textarea
                    required
                    minLength={10}
                    rows={2}
                    value={jobForm.requirements}
                    onChange={(e) => setJobForm({ ...jobForm, requirements: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setJobModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-none cursor-pointer"
                  >
                    {bi('Cancel', 'বাতিল')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#2E7D32] hover:bg-[#256628] rounded-none disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? bi('Saving...', 'সংরক্ষণ হচ্ছে...') : bi('Save Draft', 'খসড়া সংরক্ষণ')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Hire Applicant Conversion Modal */}
        {hireTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900">
                  {bi('Convert Applicant to Employee', 'আবেদনকারীকে স্টাফ হিসেবে নিয়োগ দিন')}
                </h3>
                <button
                  type="button"
                  onClick={() => setHireTarget(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600">
                {hireTarget.candidateName} —{' '}
                <span className="font-semibold">{hireTarget.jobTitle}</span>
              </p>
              <form onSubmit={(e) => void handleHireSubmit(e)} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Assign Employee ID *', 'নতুন এমপ্লয়ি কোড *')}
                  </label>
                  <input
                    required
                    value={hireForm.employeeId}
                    onChange={(e) => setHireForm({ ...hireForm, employeeId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Employment Type', 'চাকরির ধরন')}
                    </label>
                    <select
                      value={hireForm.employmentType}
                      onChange={(e) =>
                        setHireForm({
                          ...hireForm,
                          employmentType: e.target.value as HrEmploymentType,
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs bg-white"
                    >
                      <option value="PROBATION">PROBATION</option>
                      <option value="PERMANENT">PERMANENT</option>
                      <option value="CONTRACTUAL">CONTRACTUAL</option>
                      <option value="PART_TIME">PART_TIME</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Joining Date *', 'যোগদানের তারিখ *')}
                    </label>
                    <input
                      type="date"
                      required
                      value={hireForm.joiningDate}
                      onChange={(e) => setHireForm({ ...hireForm, joiningDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-none text-xs"
                    />
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={hireForm.isTeacher}
                    onChange={(e) => setHireForm({ ...hireForm, isTeacher: e.target.checked })}
                    className="accent-[#2E7D32]"
                  />
                  <span>{bi('Also create Teacher profile', 'শিক্ষক প্রোফাইলও তৈরি করুন')}</span>
                </label>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setHireTarget(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-none cursor-pointer"
                  >
                    {bi('Cancel', 'বাতিল')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#2E7D32] hover:bg-[#256628] rounded-none disabled:opacity-50 cursor-pointer"
                  >
                    {saving
                      ? bi('Hiring...', 'প্রক্রিয়াধীন...')
                      : bi('Confirm Hire', 'নিয়োগ সম্পন্ন করুন')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Can>
  );
}

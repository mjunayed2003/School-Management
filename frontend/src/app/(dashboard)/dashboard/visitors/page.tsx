'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal, Select } from '@/components/ui';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface VisitorLogItem {
  id: string;
  visitorName: string;
  phone: string;
  idType?: string | null;
  idNumberMasked?: string | null;
  purpose: string;
  hostUserId?: string;
  hostName?: string | null;
  hostDepartment?: string | null;
  scheduledArrival?: string | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  badgeNumber?: string | null;
  status: 'PRE_REGISTERED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED' | 'DENIED';
  hasPhotoConsent?: boolean;
  notes?: string | null;
}

interface BlacklistItem {
  id: string;
  visitorName: string;
  phone?: string | null;
  reason: string;
  createdAt?: string;
}

function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export default function VisitorGatePage() {
  const { bi } = useDashboardI18n();
  const { user } = useAuth();

  const [visitors, setVisitors] = useState<VisitorLogItem[]>([]);
  const [blacklist, setBlacklist] = useState<BlacklistItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [blacklistAlert, setBlacklistAlert] = useState<{
    name: string;
    phone: string;
    reason?: string;
  } | null>(null);

  // New Walk-in / Pre-Register Modal
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newIdNumber, setNewIdNumber] = useState('');
  const [newPurpose, setNewPurpose] = useState('');
  const [newHostDept, setNewHostDept] = useState('');
  const [newNotes, setNewNotes] = useState('');

  // Check-In Modal
  const [checkInTarget, setCheckInTarget] = useState<VisitorLogItem | null>(null);
  const [badgeNumberInput, setBadgeNumberInput] = useState('');
  const [photoConsent, setPhotoConsent] = useState(false);

  // Blacklist Modal
  const [blacklistModalOpen, setBlacklistModalOpen] = useState(false);
  const [blName, setBlName] = useState('');
  const [blPhone, setBlPhone] = useState('');
  const [blReason, setBlReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [visRes, blRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/visitors?limit=100'),
        apiClient.get<unknown>('/api/v1/visitors/blacklist').catch(() => []),
      ]);
      setVisitors(unwrapArray<VisitorLogItem>(visRes));
      setBlacklist(unwrapArray<BlacklistItem>(blRes));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load visitor register');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredVisitors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visitors.filter((v) => {
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (q) {
        const hay = `${v.visitorName} ${v.phone} ${v.badgeNumber ?? ''} ${v.purpose}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visitors, statusFilter, searchQuery]);

  const counts = useMemo(
    () => ({
      preRegistered: visitors.filter((v) => v.status === 'PRE_REGISTERED').length,
      checkedIn: visitors.filter((v) => v.status === 'CHECKED_IN').length,
      checkedOut: visitors.filter((v) => v.status === 'CHECKED_OUT').length,
      blocked: blacklist.length,
    }),
    [visitors, blacklist],
  );

  const handleRegisterVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim() || !newPurpose.trim()) return;

    const normalizedPhone = newPhone.trim();
    const matchedBl = blacklist.find((b) => b.phone && b.phone.trim() === normalizedPhone);
    if (matchedBl) {
      setBlacklistAlert({
        name: newName.trim(),
        phone: normalizedPhone,
        reason: matchedBl.reason,
      });
      setWalkInOpen(false);
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    setBlacklistAlert(null);
    try {
      await apiClient.post('/api/v1/visitors/pre-register', {
        visitorName: newName.trim(),
        phone: normalizedPhone,
        purpose: newPurpose.trim(),
        hostUserId: user?.id || '00000000-0000-4000-8000-000000000001',
        ...(newIdNumber.trim() ? { idType: 'NID', idNumber: newIdNumber.trim() } : {}),
        ...(newHostDept.trim() ? { hostDepartment: newHostDept.trim() } : {}),
        ...(newNotes.trim() ? { notes: newNotes.trim() } : {}),
      });
      setWalkInOpen(false);
      setNewName('');
      setNewPhone('');
      setNewIdNumber('');
      setNewPurpose('');
      setNewHostDept('');
      setNewNotes('');
      setFeedback(bi('Visitor registered successfully!', 'দর্শনার্থী নিবন্ধন সফলভাবে সম্পন্ন হয়েছে!'));
      await loadData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to register visitor';
      if (msg.toLowerCase().includes('blacklist')) {
        setBlacklistAlert({ name: newName.trim(), phone: normalizedPhone, reason: msg });
        setWalkInOpen(false);
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInTarget) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/visitors/${encodeURIComponent(checkInTarget.id)}/check-in`, {
        badgeNumber: badgeNumberInput.trim() || `VIS-${Math.floor(100 + Math.random() * 900)}`,
        hasPhotoConsent: photoConsent,
      });
      setCheckInTarget(null);
      setBadgeNumberInput('');
      setPhotoConsent(false);
      setFeedback(
        bi('Visitor checked in and badge issued!', 'দর্শনার্থী প্রবেশ নিশ্চিত ও ব্যাজ বরাদ্দ হয়েছে!'),
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckOut = async (visitorId: string) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/visitors/${encodeURIComponent(visitorId)}/check-out`, {});
      setFeedback(bi('Visitor checked out successfully.', 'দর্শনার্থী প্রস্থান রেকর্ড হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-out failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddBlacklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blName.trim() || !blReason.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post('/api/v1/visitors/blacklist', {
        visitorName: blName.trim(),
        ...(blPhone.trim() ? { phone: blPhone.trim() } : {}),
        reason: blReason.trim(),
      });
      setBlName('');
      setBlPhone('');
      setBlReason('');
      setFeedback(bi('Added to institutional blacklist.', 'কালোতালিকায় যুক্ত করা হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add to blacklist');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/visitors" label="Campus Visitor Register API" />

      {/* Security Blacklist Alert Banner */}
      {blacklistAlert && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-600 text-white shadow-md flex items-center justify-between gap-3"
        >
          <div>
            <p className="font-bold text-sm">
              🚨{' '}
              {bi(
                'Security Alert: Visitor is Blacklisted!',
                'নিরাপত্তা সতর্কতা: দর্শনার্থী কালোতালিকাভুক্ত (Blacklisted)!',
              )}
            </p>
            <p className="text-xs text-rose-100 mt-0.5">
              {blacklistAlert.name} ({blacklistAlert.phone})
              {blacklistAlert.reason ? ` — ${blacklistAlert.reason}` : ''}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="bg-white text-rose-700 border-white"
            onClick={() => setBlacklistAlert(null)}
          >
            {bi('Dismiss', 'বন্ধ করুন')}
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {bi('Visitor & Gate Pass Management', 'দর্শনার্থী ও গেট পাস ব্যবস্থাপনা')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Main gate visitor verification, digital badge issuance, blacklist screening, and entry-exit log.',
              'মূল ফটকে দর্শনার্থী যাচাই, ডিজিটাল ব্যাজ প্রদান, কালোতালিকা যাচাই এবং প্রবেশ-প্রস্থান লগ।',
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Can permission="visitor.manage">
            <Button variant="outline" onClick={() => setBlacklistModalOpen(true)}>
              {bi(`🚫 Blacklist (${blacklist.length})`, `🚫 কালোতালিকা (${blacklist.length})`)}
            </Button>
          </Can>
          <Button variant="primary" onClick={() => setWalkInOpen(true)}>
            {bi('+ New Walk-in Visitor', '+ নতুন ওয়াক-ইন দর্শনার্থী')}
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          ⚠️ {error}
        </div>
      )}
      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {feedback}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs text-slate-500">{bi('Pre-Registered', 'পূর্ব-নিবন্ধিত')}</p>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {counts.preRegistered} {bi('visitors', 'জন')}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs">
          <p className="text-xs text-emerald-700">{bi('Currently on Campus', 'বর্তমানে ভেতরে')}</p>
          <p className="text-xl font-bold text-emerald-800 mt-1">
            {counts.checkedIn} {bi('visitors', 'জন')}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs text-slate-500">{bi('Checked Out', 'প্রস্থান করেছে')}</p>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {counts.checkedOut} {bi('visitors', 'জন')}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-xs">
          <p className="text-xs text-rose-700">{bi('Blacklisted / Blocked', 'কালোতালিকাভুক্ত')}</p>
          <p className="text-xl font-bold text-rose-800 mt-1">
            {counts.blocked} {bi('entries', 'জন')}
          </p>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="flex-1 max-w-md">
          <Input
            label={bi('Search Visitor', 'দর্শনার্থী খুঁজুন')}
            placeholder={bi(
              'Search by name, phone, or badge number...',
              'নাম, ফোন বা ব্যাজ নম্বর দিয়ে খুঁজুন...',
            )}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-52">
          <Select
            label={bi('Status Filter', 'অবস্থা ফিল্টার')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { label: bi('All', 'সকল'), value: 'ALL' },
              { label: bi('Pre-Registered', 'পূর্ব-নিবন্ধিত'), value: 'PRE_REGISTERED' },
              { label: bi('Checked In', 'ভেতরে'), value: 'CHECKED_IN' },
              { label: bi('Checked Out', 'প্রস্থান'), value: 'CHECKED_OUT' },
            ]}
          />
        </div>
      </div>

      {/* Visitors Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {bi('Loading visitor register...', 'দর্শনার্থী রেজিস্টার লোড হচ্ছে...')}
          </div>
        ) : filteredVisitors.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {bi(
              'No visitors recorded yet. Click "+ New Walk-in Visitor" to register a visitor.',
              'এখনো কোনো দর্শনার্থী নিবন্ধিত হয়নি। নতুন দর্শনার্থী যোগ করতে "+ নতুন ওয়াক-ইন দর্শনার্থী" ক্লিক করুন।',
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-3 px-4">{bi('Visitor Details', 'দর্শনার্থীর তথ্য')}</th>
                  <th className="py-3 px-4">{bi('Purpose & Department', 'উদ্দেশ্য ও বিভাগ')}</th>
                  <th className="py-3 px-4">{bi('Status', 'অবস্থা')}</th>
                  <th className="py-3 px-4">{bi('Badge ID', 'ব্যাজ আইডি')}</th>
                  <th className="py-3 px-4 text-right">{bi('Actions', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVisitors.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{v.visitorName}</p>
                      <p className="text-xs text-slate-500 font-mono">{v.phone}</p>
                      {v.idNumberMasked && (
                        <p className="text-[11px] text-slate-400">ID: {v.idNumberMasked}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-medium text-slate-800">{v.purpose}</p>
                      {v.hostDepartment && (
                        <p className="text-[11px] text-slate-500">{v.hostDepartment}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          v.status === 'CHECKED_IN'
                            ? 'bg-emerald-100 text-emerald-800'
                            : v.status === 'PRE_REGISTERED'
                              ? 'bg-amber-100 text-amber-800'
                              : v.status === 'DENIED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {v.status === 'CHECKED_IN'
                          ? bi('Checked In (Inside)', 'ভেতরে (Checked In)')
                          : v.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-xs text-slate-700">
                      {v.badgeNumber || bi('Not Issued', 'ইস্যু হয়নি')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {v.status === 'PRE_REGISTERED' && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            setCheckInTarget(v);
                            setBadgeNumberInput(`VIS-${Math.floor(100 + Math.random() * 900)}`);
                          }}
                        >
                          {bi('Check In', 'প্রবেশ করান')}
                        </Button>
                      )}
                      {v.status === 'CHECKED_IN' && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={submitting}
                          onClick={() => void handleCheckOut(v.id)}
                        >
                          {bi('Check Out', 'প্রস্থান করান')}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Walk-in / Pre-Register Modal */}
      {walkInOpen && (
        <Modal
          isOpen={walkInOpen}
          onClose={() => setWalkInOpen(false)}
          title={bi('Register New Visitor', 'নতুন দর্শনার্থী নিবন্ধন')}
        >
          <form onSubmit={(e) => void handleRegisterVisitor(e)} className="space-y-4">
            <Input
              label={bi('Visitor Name *', 'দর্শনার্থীর নাম *')}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
            />
            <Input
              label={bi('Mobile Number (11 digits) *', 'মোবাইল নম্বর (১১ ডিজিট) *')}
              placeholder="017XXXXXXXX"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              required
            />
            <Input
              label={bi('Purpose of Visit *', 'সাক্ষাতের উদ্দেশ্য *')}
              value={newPurpose}
              onChange={(e) => setNewPurpose(e.target.value)}
              required
            />
            <Input
              label={bi('Host / Department *', 'যার সাথে সাক্ষাৎ করবেন (হোস্ট) *')}
              placeholder={bi('e.g., Principal Office', 'যেমন: অধ্যক্ষের কার্যালয়')}
              value={newHostDept}
              onChange={(e) => setNewHostDept(e.target.value)}
            />
            <Input
              label={bi(
                'NID / Passport (Optional, Encrypted)',
                'এনআইডি / পাসপোর্ট (ঐচ্ছিক, এনক্রিপ্টেড)',
              )}
              value={newIdNumber}
              onChange={(e) => setNewIdNumber(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setWalkInOpen(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Registering...', 'নিবন্ধন হচ্ছে...')
                  : bi('Complete Registration', 'নিবন্ধন সম্পন্ন করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Gate Check-In Modal */}
      {checkInTarget && (
        <Modal
          isOpen={!!checkInTarget}
          onClose={() => setCheckInTarget(null)}
          title={bi('Gate Check-In & Badge Allocation', 'গেটে দর্শনার্থী প্রবেশ ও ব্যাজ বরাদ্দ')}
        >
          <form onSubmit={(e) => void handleConfirmCheckIn(e)} className="space-y-4">
            <p className="text-sm font-semibold text-slate-900">
              {checkInTarget.visitorName} ({checkInTarget.phone})
            </p>
            <Input
              label={bi('Badge Number', 'ব্যাজ নম্বর')}
              value={badgeNumberInput}
              onChange={(e) => setBadgeNumberInput(e.target.value)}
              required
            />
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={photoConsent}
                onChange={(e) => setPhotoConsent(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              {bi(
                'Visitor gave consent for gate photo log',
                'গেট ফটো লগের জন্য দর্শনার্থী সম্মতি দিয়েছেন',
              )}
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setCheckInTarget(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {bi('Confirm Check-In', 'প্রবেশ নিশ্চিত করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Blacklist Management Modal */}
      {blacklistModalOpen && (
        <Modal
          isOpen={blacklistModalOpen}
          onClose={() => setBlacklistModalOpen(false)}
          title={bi('Institutional Visitor Blacklist', 'প্রতিষ্ঠানের দর্শনার্থী কালোতালিকা')}
        >
          <div className="space-y-4">
            <form
              onSubmit={(e) => void handleAddBlacklist(e)}
              className="space-y-3 border-b border-slate-100 pb-4"
            >
              <Input
                label={bi('Name *', 'নাম *')}
                value={blName}
                onChange={(e) => setBlName(e.target.value)}
                required
              />
              <Input
                label={bi('Phone (Optional)', 'ফোন নম্বর (ঐচ্ছিক)')}
                placeholder="01XXXXXXXXX"
                value={blPhone}
                onChange={(e) => setBlPhone(e.target.value)}
              />
              <Input
                label={bi('Reason for Blacklisting *', 'কালোতালিকাভুক্তির কারণ *')}
                value={blReason}
                onChange={(e) => setBlReason(e.target.value)}
                required
              />
              <Button type="submit" variant="danger" size="sm" disabled={submitting}>
                {bi('Add to Blacklist', 'কালোতালিকায় যুক্ত করুন')}
              </Button>
            </form>

            {blacklist.length === 0 ? (
              <p className="text-xs text-slate-500">
                {bi('Blacklist is empty.', 'কালোতালিকা খালি।')}
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {blacklist.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs"
                  >
                    <p className="font-bold text-rose-900">
                      {b.visitorName} {b.phone ? `(${b.phone})` : ''}
                    </p>
                    <p className="text-rose-700">{b.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

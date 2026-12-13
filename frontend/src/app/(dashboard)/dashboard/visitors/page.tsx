'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import {
  VisitorBadgeModal,
  VisitorCheckInModal,
  VisitorWalkInModal,
} from './_components/VisitorModals';
import { VisitorsBlacklistTab } from './_components/VisitorsBlacklistTab';
import { VisitorsRegisterTab } from './_components/VisitorsRegisterTab';
import { VisitorsReportsTab } from './_components/VisitorsReportsTab';
import { VisitorsSummaryCards } from './_components/VisitorsSummaryCards';
import {
  extractArray,
  extractPaginated,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type BlacklistItem,
  type DailyVisitorReport,
  type StaffOption,
  type VisitorBadgeDetail,
  type VisitorIdTypeValue,
  type VisitorLogItem,
  type VisitorTab,
} from './_components/types';
import { getDhakaDateIso } from '@/lib/i18n/formatters';

export default function VisitorGatePage() {
  const { bi } = useDashboardI18n();
  const { hasAnyPermission } = useAuth();
  const canViewVisitors = hasAnyPermission(['visitor.log', 'visitor.manage']);

  const [activeTab, setActiveTab] = useState<VisitorTab>('register');

  const [visitors, setVisitors] = useState<VisitorLogItem[]>([]);
  const [totalVisitors, setTotalVisitors] = useState(0);
  const [blacklist, setBlacklist] = useState<BlacklistItem[]>([]);
  const [dailyReport, setDailyReport] = useState<DailyVisitorReport | null>(null);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);

  // Filters (applied on server-side API query)
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearchQuery, setAppliedSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [reportDate, setReportDate] = useState(getDhakaDateIso());

  // UI & Modals
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [blacklistAlert, setBlacklistAlert] = useState<{
    name: string;
    phone: string;
    reason?: string;
  } | null>(null);

  const [walkInOpen, setWalkInOpen] = useState(false);
  const [checkInTarget, setCheckInTarget] = useState<VisitorLogItem | null>(null);
  const [badgeNumberInput, setBadgeNumberInput] = useState('');
  const [photoConsent, setPhotoConsent] = useState(false);
  const [activeBadge, setActiveBadge] = useState<VisitorBadgeDetail | null>(null);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError
        ? err.userMessage
        : err instanceof Error
          ? err.message
          : fallback,
    [],
  );

  const showMessage = useCallback((type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setFeedback(msg);
      setError(null);
    } else {
      setError(msg);
      setFeedback(null);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({ limit: '50' });
    if (appliedSearchQuery.trim()) params.set('search', appliedSearchQuery.trim());
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (dateFilter) params.set('date', dateFilter);

    try {
      const [visRes, blRes, repRes, stRes] = await Promise.allSettled([
        apiClient.get<unknown>(`/api/v1/visitors?${params.toString()}`),
        apiClient.get<unknown>('/api/v1/visitors/blacklist'),
        apiClient.get<DailyVisitorReport>(
          `/api/v1/visitors/reports/daily?date=${encodeURIComponent(reportDate)}`,
        ),
        apiClient.get<unknown>('/api/v1/hr/staff?limit=100'),
      ]);

      if (visRes.status === 'fulfilled') {
        const parsed = extractPaginated<VisitorLogItem>(visRes.value);
        setVisitors(parsed.items);
        setTotalVisitors(parsed.total);
      } else {
        setError(
          errMsg(
            visRes.reason,
            bi('Failed to load visitor register.', 'দর্শনার্থী রেজিস্টার লোড ব্যর্থ হয়েছে।'),
          ),
        );
      }

      if (blRes.status === 'fulfilled') {
        setBlacklist(extractArray<BlacklistItem>(blRes.value));
      }

      if (
        repRes.status === 'fulfilled' &&
        repRes.value &&
        typeof repRes.value.totalVisitorsToday === 'number'
      ) {
        setDailyReport({
          ...repRes.value,
          overstayVisitors: Array.isArray(repRes.value.overstayVisitors)
            ? repRes.value.overstayVisitors
            : [],
        });
      }

      if (stRes.status === 'fulfilled') {
        setStaffList(extractArray<StaffOption>(stRes.value));
      }
    } finally {
      setLoading(false);
    }
  }, [appliedSearchQuery, statusFilter, dateFilter, reportDate, errMsg, bi]);

  useEffect(() => {
    if (!canViewVisitors) {
      setLoading(false);
      return;
    }
    void loadData();
  }, [canViewVisitors, loadData]);

  const handleRegisterVisitor = async (payload: {
    visitorName: string;
    phone: string;
    purpose: string;
    hostUserId?: string;
    hostDepartment?: string;
    idType?: VisitorIdTypeValue;
    idNumber?: string;
    scheduledArrival?: string;
    notes?: string;
  }) => {
    const matchedBl = blacklist.find((b) => b.phone && b.phone.trim() === payload.phone.trim());
    if (matchedBl) {
      setBlacklistAlert({
        name: payload.visitorName,
        phone: payload.phone,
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
      await apiClient.post('/api/v1/visitors/pre-register', payload);
      setWalkInOpen(false);
      showMessage(
        'success',
        bi('Visitor registered successfully!', 'দর্শনার্থী নিবন্ধন সফলভাবে সম্পন্ন হয়েছে!'),
      );
      await loadData();
    } catch (err) {
      const msg = errMsg(err, bi('Failed to register visitor.', 'দর্শনার্থী নিবন্ধন ব্যর্থ হয়েছে।'));
      if (msg.toLowerCase().includes('blacklist')) {
        setBlacklistAlert({ name: payload.visitorName, phone: payload.phone, reason: msg });
        setWalkInOpen(false);
      } else {
        showMessage('error', msg);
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
      showMessage(
        'success',
        bi('Visitor checked in and badge issued!', 'দর্শনার্থী প্রবেশ নিশ্চিত ও ব্যাজ বরাদ্দ হয়েছে!'),
      );
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Check-in failed.', 'প্রবেশ নিশ্চিত ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckOut = async (visitorId: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/visitors/${encodeURIComponent(visitorId)}/check-out`, {});
      showMessage(
        'success',
        bi('Visitor checked out successfully.', 'দর্শনার্থী প্রস্থান রেকর্ড হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Check-out failed.', 'প্রস্থান রেকর্ড ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelVisitor = async (visitorId: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/visitors/${encodeURIComponent(visitorId)}/cancel`, {});
      showMessage('success', bi('Visitor pass cancelled.', 'দর্শনার্থী পাস বাতিল হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to cancel visitor pass.', 'পাস বাতিল ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenBadge = async (visitorId: string) => {
    setSubmitting(true);
    try {
      const badge = await apiClient.get<VisitorBadgeDetail>(
        `/api/v1/visitors/${encodeURIComponent(visitorId)}/badge`,
      );
      setActiveBadge(badge);
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to load visitor badge.', 'ব্যাজ লোড ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddBlacklist = async (payload: {
    visitorName: string;
    phone?: string;
    idNumber?: string;
    reason: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/visitors/blacklist', payload);
      showMessage('success', bi('Added to institutional blacklist.', 'কালোতালিকায় যুক্ত করা হয়েছে।'));
      await loadData();
      return true;
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to add to blacklist.', 'কালোতালিকায় যুক্ত করা ব্যর্থ হয়েছে।')),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveBlacklist = async (id: string) => {
    setSubmitting(true);
    try {
      await apiClient.delete(`/api/v1/visitors/blacklist/${encodeURIComponent(id)}`);
      showMessage('success', bi('Removed from blacklist.', 'কালোতালিকা থেকে অপসারণ করা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to remove from blacklist.', 'অপসারণ ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      anyPermissions={['visitor.log', 'visitor.manage']}
      fallback={
        <div className="p-6 bg-white rounded-none border border-slate-200 text-sm text-rose-700">
          {bi(
            'You do not have permission to access Visitor & Gate Pass Management.',
            'দর্শনার্থী ও গেট পাস ব্যবস্থাপনা দেখার অনুমতি আপনার নেই।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Security Blacklist Alert Banner */}
        {blacklistAlert && (
          <div
            role="alert"
            className="p-4 rounded-none bg-rose-600 text-white border border-rose-700 flex items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangleIcon className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm">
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
            </div>
            <button
              type="button"
              onClick={() => setBlacklistAlert(null)}
              className="px-3 py-1.5 rounded-none bg-white text-rose-700 text-xs font-semibold cursor-pointer"
            >
              {bi('Dismiss', 'বন্ধ করুন')}
            </button>
          </div>
        )}

        {/* Header Bar */}
        <div className="bg-white rounded-none border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Visitor & Gate Pass Management', 'দর্শনার্থী ও গেট পাস ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'Main gate visitor verification, digital badge issuance, blacklist screening, and overstay monitoring.',
                'মূল ফটকে দর্শনার্থী যাচাই, ডিজিটাল ব্যাজ প্রদান, কালোতালিকা যাচাই এবং প্রবেশ-প্রস্থান লগ।',
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                clearApiCache('/api/v1/visitors');
                void loadData();
              }}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
            <Can anyPermissions={['visitor.manage']}>
              <button
                type="button"
                onClick={() => setActiveTab('blacklist')}
                className={OUTLINE_BTN_CLASS}
              >
                {bi(`Blacklist (${blacklist.length})`, `কালোতালিকা (${blacklist.length})`)}
              </button>
            </Can>
            <button type="button" onClick={() => setWalkInOpen(true)} className={PRIMARY_BTN_CLASS}>
              {bi('+ New Walk-in Visitor', '+ নতুন ওয়াক-ইন দর্শনার্থী')}
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <VisitorsSummaryCards
          loading={loading}
          visitors={visitors}
          totalVisitors={totalVisitors}
          blacklist={blacklist}
          dailyReport={dailyReport}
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
        {feedback && (
          <div className="bg-[#EDF7EE] border border-[#2E7D32]/30 rounded-none p-3.5 flex items-center justify-between gap-2 text-xs text-[#2E7D32]">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              {feedback}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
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
              { id: 'register', label: bi('Visitor Gate Register', 'দর্শনার্থী গেট রেজিস্টার') },
              {
                id: 'reports',
                label: bi('Daily Report & Overstays', 'দৈনিক রিপোর্ট ও ওভারস্টে'),
              },
              {
                id: 'blacklist',
                label: bi(
                  `Security Blacklist (${blacklist.length})`,
                  `নিরাপত্তা কালোতালিকা (${blacklist.length})`,
                ),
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
        {activeTab === 'register' && (
          <VisitorsRegisterTab
            visitors={visitors}
            loading={loading}
            submitting={submitting}
            searchQuery={searchInput}
            statusFilter={statusFilter}
            dateFilter={dateFilter}
            onSearchQueryChange={setSearchInput}
            onStatusFilterChange={setStatusFilter}
            onDateFilterChange={setDateFilter}
            onApplyFilters={() => setAppliedSearchQuery(searchInput)}
            onResetFilters={() => {
              setSearchInput('');
              setAppliedSearchQuery('');
              setStatusFilter('ALL');
              setDateFilter('');
            }}
            onOpenCheckIn={(v) => {
              setCheckInTarget(v);
              setBadgeNumberInput(`VIS-${Math.floor(100 + Math.random() * 900)}`);
            }}
            onCheckOut={handleCheckOut}
            onCancelVisitor={handleCancelVisitor}
            onOpenBadge={handleOpenBadge}
            bi={bi}
          />
        )}

        {activeTab === 'reports' && (
          <VisitorsReportsTab
            reportDate={reportDate}
            onReportDateChange={setReportDate}
            onRefreshReport={() => void loadData()}
            dailyReport={dailyReport}
            submitting={submitting}
            onCheckOut={handleCheckOut}
            bi={bi}
          />
        )}

        {activeTab === 'blacklist' && (
          <VisitorsBlacklistTab
            blacklist={blacklist}
            submitting={submitting}
            onAddBlacklist={handleAddBlacklist}
            onRemoveBlacklist={handleRemoveBlacklist}
            bi={bi}
          />
        )}

        {/* Modals */}
        <VisitorWalkInModal
          isOpen={walkInOpen}
          submitting={submitting}
          staffList={staffList}
          onClose={() => setWalkInOpen(false)}
          onSubmit={handleRegisterVisitor}
          bi={bi}
        />

        <VisitorCheckInModal
          target={checkInTarget}
          badgeNumber={badgeNumberInput}
          photoConsent={photoConsent}
          submitting={submitting}
          onBadgeNumberChange={setBadgeNumberInput}
          onPhotoConsentChange={setPhotoConsent}
          onClose={() => setCheckInTarget(null)}
          onSubmit={handleConfirmCheckIn}
          bi={bi}
        />

        <VisitorBadgeModal badge={activeBadge} onClose={() => setActiveBadge(null)} bi={bi} />
      </div>
    </Can>
  );
}

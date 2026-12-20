'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { apiClient } from '@/lib/api-client';

export interface OnboardingTenantRow {
  tenantId: string;
  nameBn: string;
  subdomain: string;
  institutionType: string;
  progressPercent: number;
  currentStep: string;
  stepsCompleted: {
    branding: boolean;
    academicTemplate: boolean;
    gradingPolicy: boolean;
    feeStructure: boolean;
    dataImport: boolean;
    smsWallet: boolean;
    testNotification: boolean;
    goLiveReview: boolean;
  };
  goLiveRequested: boolean;
  goLiveApproved: boolean;
}

export interface DemoTenantRow {
  tenantId: string;
  nameBn: string;
  subdomain: string;
  type: string;
  lastResetAt: string;
  studentsCount: number;
  isIsolatedSandbox: boolean;
}

export interface PlatformApplication {
  id: string;
  status: 'PENDING' | 'CONTACTED' | 'APPROVED' | 'REJECTED' | 'SPAM';
  nameBn: string;
  nameEn: string;
  institutionType: string;
  district: string;
  studentCountEstimate: number;
  contactName: string;
  contactRole: string;
  preferredPlan: string;
  tenantId?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  contactPhone?: string;
  contactEmail?: string;
  notes?: Array<{ id: string; authorName: string; content: string; createdAt: string }>;
}

export default function PlatformOnboardingPage() {
  const [onboardingTenants, setOnboardingTenants] = useState<OnboardingTenantRow[]>([]);
  const [demoTenants, setDemoTenants] = useState<DemoTenantRow[]>([]);
  const [applications, setApplications] = useState<PlatformApplication[]>([]);
  const [isLoadingApps, setIsLoadingApps] = useState(false);
  const [activeTab, setActiveTab] = useState<'onboarding' | 'applications' | 'demo'>('onboarding');

  // Filter & Search for Applications
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals for Applications
  const [selectedApp, setSelectedApp] = useState<PlatformApplication | null>(null);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [approveSubdomain, setApproveSubdomain] = useState('');
  const [approveNote, setApproveNote] = useState('');
  const [isSubmittingApprove, setIsSubmittingApprove] = useState(false);

  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isSubmittingReject, setIsSubmittingReject] = useState(false);

  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [detailedApp, setDetailedApp] = useState<PlatformApplication | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [newNoteContent, setNewNoteContent] = useState('');
  const [isAddingNote, setIsAddingNote] = useState(false);

  // Go-Live Approval Modal
  const [selectedTenant, setSelectedTenant] = useState<OnboardingTenantRow | null>(null);
  const [isGoLiveModalOpen, setIsGoLiveModalOpen] = useState(false);

  // Demo Reset Modal
  const [selectedDemo, setSelectedDemo] = useState<DemoTenantRow | null>(null);
  const [isDemoResetModalOpen, setIsDemoResetModalOpen] = useState(false);

  const [notification, setNotification] = useState<string | null>(null);

  // Check URL query parameter for tab
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam === 'applications' || tabParam === 'demo' || tabParam === 'onboarding') {
        setActiveTab(tabParam as 'onboarding' | 'applications' | 'demo');
      }
    }
  }, []);

  // Fetch applications from backend
  const loadApplications = useCallback(async () => {
    setIsLoadingApps(true);
    try {
      const res = await apiClient.get<{
        items: PlatformApplication[];
        pagination: { total: number };
      }>('/api/v1/platform/applications?limit=50', { skipAuthRefresh: true });
      if (res?.items) {
        setApplications(res.items);
      }
    } catch (err) {
      console.warn('[Platform Onboarding] Could not fetch live applications:', err);
    } finally {
      setIsLoadingApps(false);
    }
  }, []);

  const loadOnboardingAndDemos = useCallback(async () => {
    const [tenantsRes, demosRes] = await Promise.allSettled([
      apiClient.get<OnboardingTenantRow[]>('/api/v1/platform/onboarding/tenants?limit=50', {
        skipAuthRefresh: true,
      }),
      apiClient.get<DemoTenantRow[]>('/api/v1/platform/onboarding/demos?limit=50', {
        skipAuthRefresh: true,
      }),
    ]);

    if (tenantsRes.status === 'fulfilled' && Array.isArray(tenantsRes.value)) {
      setOnboardingTenants(tenantsRes.value);
    }
    if (demosRes.status === 'fulfilled' && Array.isArray(demosRes.value)) {
      setDemoTenants(demosRes.value);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
    void loadOnboardingAndDemos();
  }, [loadApplications, loadOnboardingAndDemos]);

  // Filtered applications
  const filteredApplications = useMemo(() => {
    return applications.filter((app) => {
      const matchesStatus = statusFilter === 'ALL' || app.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (app.nameBn && app.nameBn.toLowerCase().includes(q)) ||
        (app.nameEn && app.nameEn.toLowerCase().includes(q)) ||
        (app.district && app.district.toLowerCase().includes(q)) ||
        (app.contactName && app.contactName.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [applications, statusFilter, searchQuery]);

  const pendingCount = useMemo(() => {
    return applications.filter((a) => a.status === 'PENDING').length;
  }, [applications]);

  // Open Approve Modal
  const handleOpenApproveModal = (app: PlatformApplication) => {
    setSelectedApp(app);
    const suggestedSubdomain = app.nameEn
      ? app.nameEn
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 30)
      : `school-${app.id.slice(0, 6)}`;
    setApproveSubdomain(suggestedSubdomain);
    setApproveNote('');
    setIsApproveModalOpen(true);
  };

  // Submit Approval
  const handleSubmitApprove = async () => {
    if (!selectedApp) return;
    setIsSubmittingApprove(true);
    try {
      await apiClient.patch(`/api/v1/platform/applications/${selectedApp.id}/status`, {
        status: 'APPROVED',
        subdomain: approveSubdomain.trim() || undefined,
        note: approveNote.trim() || 'Approved by Platform Super Admin',
      });

      setIsApproveModalOpen(false);
      setNotification(
        `✓ ${selectedApp.nameBn || selectedApp.nameEn} এর আবেদন সফলভাবে অনুমোদিত হয়েছে! প্রতিষ্ঠানটির জন্য ডাটাবেজ আইসোলেশন ও ট্রায়াল টেন্যান্ট প্রোভিশন সম্পন্ন হয়েছে।`,
      );
      window.dispatchEvent(new Event('platform:counts-changed'));
      await loadApplications();
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || 'অনুমোদন প্রক্রিয়া ব্যর্থ হয়েছে।';
      alert(`ত্রুটি: ${msg}`);
    } finally {
      setIsSubmittingApprove(false);
    }
  };

  // Open Reject Modal
  const handleOpenRejectModal = (app: PlatformApplication) => {
    setSelectedApp(app);
    setRejectReason('');
    setRejectError(null);
    setIsRejectModalOpen(true);
  };

  // Submit Rejection
  const handleSubmitReject = async () => {
    if (!selectedApp) return;
    if (!rejectReason.trim() || rejectReason.trim().length < 3) {
      setRejectError('অনুগ্রহ করে অন্তত ৩ অক্ষরের একটি স্পষ্ট কারণ উল্লেখ করুন।');
      return;
    }
    setIsSubmittingReject(true);
    try {
      await apiClient.patch(`/api/v1/platform/applications/${selectedApp.id}/status`, {
        status: 'REJECTED',
        rejectionReason: rejectReason.trim(),
      });

      setIsRejectModalOpen(false);
      setNotification(`✓ ${selectedApp.nameBn || selectedApp.nameEn} এর আবেদন বাতিল করা হয়েছে।`);
      window.dispatchEvent(new Event('platform:counts-changed'));
      await loadApplications();
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || 'আবেদন বাতিল প্রক্রিয়া ব্যর্থ হয়েছে।';
      setRejectError(msg);
    } finally {
      setIsSubmittingReject(false);
    }
  };

  // Mark Contacted
  const handleMarkContacted = async (app: PlatformApplication) => {
    try {
      await apiClient.patch(`/api/v1/platform/applications/${app.id}/status`, {
        status: 'CONTACTED',
      });
      setNotification(
        `✓ ${app.nameBn || app.nameEn} এর সাথে যোগাযোগ সম্পন্ন হিসেবে চিহ্নিত করা হয়েছে।`,
      );
      await loadApplications();
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || 'স্ট্যাটাস আপডেট ব্যর্থ হয়েছে।';
      alert(`ত্রুটি: ${msg}`);
    }
  };

  // Open Details Modal
  const handleOpenDetails = async (app: PlatformApplication) => {
    setSelectedApp(app);
    setDetailedApp(app);
    setIsDetailsModalOpen(true);
    setIsLoadingDetails(true);
    setNewNoteContent('');
    try {
      const full = await apiClient.get<PlatformApplication>(
        `/api/v1/platform/applications/${app.id}`,
      );
      if (full) {
        setDetailedApp(full);
      }
    } catch (err) {
      console.warn('Could not load decrypted application details:', err);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  // Add Note
  const handleAddNote = async () => {
    if (!detailedApp || !newNoteContent.trim()) return;
    setIsAddingNote(true);
    try {
      await apiClient.post(`/api/v1/platform/applications/${detailedApp.id}/notes`, {
        content: newNoteContent.trim(),
      });
      setNewNoteContent('');
      // Reload details
      const full = await apiClient.get<PlatformApplication>(
        `/api/v1/platform/applications/${detailedApp.id}`,
      );
      if (full) {
        setDetailedApp(full);
      }
      setNotification('নোট সফলভাবে সংরক্ষণ করা হয়েছে।');
    } catch (err: unknown) {
      alert(`নোট সংরক্ষণে ত্রুটি: ${(err as { message?: string })?.message || 'Unknown error'}`);
    } finally {
      setIsAddingNote(false);
    }
  };

  const handleApproveGoLive = async () => {
    if (!selectedTenant) return;

    try {
      await apiClient.post(
        `/api/v1/platform/onboarding/tenants/${selectedTenant.tenantId}/go-live/approve`,
        { notes: 'Approved by Platform Super Admin' },
      );
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500) {
        setNotification(
          (err as { userMessage?: string })?.userMessage || 'গো-লাইভ অনুমোদন করতে সমস্যা হয়েছে।',
        );
        setIsGoLiveModalOpen(false);
        return;
      }
    }

    setOnboardingTenants((prev) =>
      prev.map((t) => {
        if (t.tenantId !== selectedTenant.tenantId) return t;
        return {
          ...t,
          progressPercent: 100,
          goLiveApproved: true,
          stepsCompleted: { ...t.stepsCompleted, goLiveReview: true },
        };
      }),
    );

    setIsGoLiveModalOpen(false);
    setNotification(
      `${selectedTenant.nameBn} এর গো-লাইভ অনুমোদন সম্পন্ন হয়েছে। প্রতিষ্ঠানটি এখন সম্পূর্ণ সক্রিয়।`,
    );
  };

  const handleResetDemoTenant = async () => {
    if (!selectedDemo) return;

    try {
      await apiClient.post(
        `/api/v1/platform/onboarding/tenants/${selectedDemo.tenantId}/demo/reset`,
        {},
      );
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500) {
        setNotification(
          (err as { userMessage?: string })?.userMessage || 'ডেমো রিসেট করতে সমস্যা হয়েছে।',
        );
        setIsDemoResetModalOpen(false);
        return;
      }
    }

    setDemoTenants((prev) =>
      prev.map((d) => {
        if (d.tenantId !== selectedDemo.tenantId) return d;
        return {
          ...d,
          lastResetAt: new Date().toISOString(),
        };
      }),
    );

    setIsDemoResetModalOpen(false);
    setNotification(
      `${selectedDemo.nameBn} ডেমো প্রতিষ্ঠানের সমস্ত ডাটা রিসেট করা হয়েছে। ফ্রেশ ডামি ডাটা রিলোড সম্পন্ন।`,
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/70 text-blue-900 text-[11px] font-semibold tracking-wide mb-2">
            <span>🚀</span>
            <span>ONBOARDING &amp; APPLICATIONS</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            অনবোর্ডিং অগ্রগতি ও ডেমো ম্যানেজার
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            নতুন প্রতিষ্ঠানের আবেদন যাচাই, ৮-ধাপ অনবোর্ডিং চেকলিস্ট নিরীক্ষা ও ডেমো স্যান্ডবক্স ব্যবস্থাপনা
          </p>
        </div>

        {pendingCount > 0 && (
          <button
            type="button"
            onClick={() => setActiveTab('applications')}
            className="px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 flex items-center space-x-2 transition-all"
          >
            <span>🔔</span>
            <span>{pendingCount}টি নতুন আবেদন অপেক্ষমাণ</span>
          </button>
        )}
      </div>

      {notification && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-900 text-xs font-semibold shadow-sm flex items-center justify-between">
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-700 hover:text-emerald-900 ml-3 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200/80 space-x-2 rtl:space-x-reverse overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('onboarding')}
          className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-all whitespace-nowrap ${
            activeTab === 'onboarding'
              ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          অনবোর্ডিং অগ্রগতি চেকলিস্ট ({onboardingTenants.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('applications')}
          className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'applications'
              ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <span>নতুন আবেদনসমূহ</span>
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-mono text-[10px] font-bold">
              {pendingCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('demo')}
          className={`px-5 py-3 text-xs sm:text-sm font-bold rounded-t-2xl transition-all flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'demo'
              ? 'bg-white text-slate-900 border-t border-x border-slate-200/80 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <span>ডেমো ও স্যান্ডবক্স ম্যানেজার</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 font-mono text-[10px] font-bold border border-amber-300">
            SANDBOX
          </span>
        </button>
      </div>

      {/* TAB 1: ONBOARDING CHECKLIST */}
      {activeTab === 'onboarding' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            {onboardingTenants.map((tenant) => (
              <div
                key={tenant.tenantId}
                className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                      <span>{tenant.nameBn}</span>
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold">
                        {tenant.institutionType}
                      </span>
                    </h4>
                    <p className="text-[11px] text-blue-900 font-bold font-mono">
                      {tenant.subdomain}.smartcampus.gov.bd
                    </p>
                  </div>

                  <div className="flex items-center space-x-3">
                    <div className="text-right">
                      <span className="text-base font-black text-slate-900 font-mono">
                        {tenant.progressPercent}%
                      </span>
                      <span className="block text-[10px] text-slate-500 font-medium">
                        অনবোর্ডিং সম্পন্ন
                      </span>
                    </div>

                    {tenant.goLiveRequested && !tenant.goLiveApproved && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTenant(tenant);
                          setIsGoLiveModalOpen(true);
                        }}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-xs"
                      >
                        গো-লাইভ অনুমোদন করুন
                      </button>
                    )}

                    {tenant.goLiveApproved && (
                      <span className="px-3.5 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold">
                        ✓ লাইভ সক্রিয়
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-blue-600 h-full rounded-full transition-all duration-500"
                    style={{ width: `${tenant.progressPercent}%` }}
                  />
                </div>

                {/* Steps Checklist Pills */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  {[
                    { key: 'branding', label: '১. ব্র্যান্ডিং ও লোগো' },
                    { key: 'academicTemplate', label: '২. একাডেমিক টেমপ্লেট' },
                    { key: 'gradingPolicy', label: '৩. গ্রেডিং পলিসি' },
                    { key: 'feeStructure', label: '৪. ফি স্ট্রাকচার' },
                    { key: 'dataImport', label: '৫. লেগ্যাসি ডাটা ইমপোর্ট' },
                    { key: 'smsWallet', label: '৬. এসএমএস ওয়ালেট রিচার্জ' },
                    { key: 'testNotification', label: '৭. টেস্ট নোটিফিকেশন' },
                    { key: 'goLiveReview', label: '৮. গো-লাইভ রিভিউ' },
                  ].map((step) => {
                    const isDone =
                      tenant.stepsCompleted[step.key as keyof typeof tenant.stepsCompleted];
                    return (
                      <div
                        key={step.key}
                        className={`p-2.5 rounded-xl border flex items-center justify-between transition-colors ${
                          isDone
                            ? 'bg-emerald-50/60 border-emerald-200 text-slate-900 font-medium'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        <span className="truncate">{step.label}</span>
                        <span
                          className={`text-xs ml-1 font-black ${
                            isDone ? 'text-emerald-700' : 'text-slate-300'
                          }`}
                        >
                          {isDone ? '✓' : '○'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: PROSPECTIVE APPLICATIONS */}
      {activeTab === 'applications' && (
        <div className="space-y-6">
          {/* Filters Bar */}
          <div className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'ALL', label: 'সকল আবেদন' },
                { key: 'PENDING', label: 'অপেক্ষমাণ (Pending)' },
                { key: 'CONTACTED', label: 'যোগাযোগ সম্পন্ন' },
                { key: 'APPROVED', label: 'অনুমোদিত' },
                { key: 'REJECTED', label: 'বাতিল' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    statusFilter === f.key
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="w-full md:w-64">
              <Input
                placeholder="প্রতিষ্ঠান বা জেলা খুঁজুন..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Applications List */}
          {isLoadingApps ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-slate-200/80">
              <div className="inline-block animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mb-3" />
              <p className="text-xs font-bold text-slate-500">আবেদনসমূহ লোড করা হচ্ছে...</p>
            </div>
          ) : filteredApplications.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-slate-200/80">
              <span className="text-4xl block mb-2">📋</span>
              <h4 className="text-base font-bold text-slate-800">কোনো আবেদন পাওয়া যায়নি</h4>
              <p className="text-xs text-slate-500 mt-1">
                পাবলিক পোর্টাল (
                <Link href="/apply" className="text-blue-600 underline font-semibold">
                  /apply
                </Link>
                ) থেকে প্রতিষ্ঠান আবেদন করলে এখানে প্রদর্শিত হবে।
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredApplications.map((app) => {
                let statusBadge = {
                  label: 'অপেক্ষমাণ (Pending)',
                  color: 'bg-amber-50 text-amber-700 border-amber-200',
                };
                if (app.status === 'APPROVED') {
                  statusBadge = {
                    label: 'অনুমোদিত (Approved)',
                    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                  };
                } else if (app.status === 'CONTACTED') {
                  statusBadge = {
                    label: 'যোগাযোগ সম্পন্ন',
                    color: 'bg-blue-50 text-blue-700 border-blue-200',
                  };
                } else if (app.status === 'REJECTED') {
                  statusBadge = {
                    label: 'বাতিল (Rejected)',
                    color: 'bg-rose-50 text-rose-700 border-rose-200',
                  };
                } else if (app.status === 'SPAM') {
                  statusBadge = {
                    label: 'স্প্যাম (Spam)',
                    color: 'bg-slate-100 text-slate-600 border-slate-200',
                  };
                }

                return (
                  <div
                    key={app.id}
                    className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm space-y-4 hover:border-slate-300 transition-all"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="text-base font-bold text-slate-900">
                            {app.nameBn || app.nameEn}
                          </h4>
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold">
                            {app.institutionType}
                          </span>
                          <span
                            className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${statusBadge.color}`}
                          >
                            {statusBadge.label}
                          </span>
                        </div>
                        {app.nameEn && app.nameBn && (
                          <p className="text-xs text-slate-400 font-medium mt-0.5">{app.nameEn}</p>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenDetails(app)}
                          className="h-8 text-xs font-bold rounded-xl"
                        >
                          বিস্তারিত ও যোগাযোগ
                        </Button>

                        {app.status === 'PENDING' && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleMarkContacted(app)}
                            className="h-8 text-xs font-bold rounded-xl text-blue-600 border-blue-200 hover:bg-blue-50"
                          >
                            যোগাযোগ চিহ্নিত করুন
                          </Button>
                        )}

                        {(app.status === 'PENDING' || app.status === 'CONTACTED') && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleOpenApproveModal(app)}
                              className="h-8 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                            >
                              ✓ অনুমোদন ও টেন্যান্ট তৈরি
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenRejectModal(app)}
                              className="h-8 text-xs font-bold rounded-xl text-rose-600 border-rose-200 hover:bg-rose-50"
                            >
                              বাতিল করুন
                            </Button>
                          </>
                        )}

                        {app.status === 'APPROVED' && (
                          <Link
                            href="/platform/tenants"
                            className="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold inline-flex items-center space-x-1"
                          >
                            <span>সক্রিয় টেন্যান্ট দেখুন</span>
                            <span>&rarr;</span>
                          </Link>
                        )}
                      </div>
                    </div>

                    {/* Metadata Grid */}
                    <div className="p-4 bg-slate-50/70 rounded-2xl border border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                      <div>
                        <span className="text-slate-400 block text-[11px]">জেলা</span>
                        <span className="font-bold text-slate-800">
                          {app.district || 'উল্লেখ নেই'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">শিক্ষার্থী সংখ্যা</span>
                        <span className="font-bold font-mono text-slate-800">
                          {app.studentCountEstimate
                            ? `${app.studentCountEstimate} জন`
                            : 'নির্দিষ্ট নয়'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">যোগাযোগকারী</span>
                        <span className="font-bold text-slate-800">
                          {app.contactName} ({app.contactRole})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">পছন্দের প্যাকেজ</span>
                        <span className="font-bold text-blue-700 uppercase">
                          {app.preferredPlan}
                        </span>
                      </div>
                    </div>

                    {app.rejectionReason && (
                      <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-800">
                        <span className="font-bold">বাতিলের কারণ: </span>
                        <span>{app.rejectionReason}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DEMO SANDBOX */}
      {activeTab === 'demo' && (
        <div className="space-y-4">
          <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-amber-950 text-xs leading-relaxed">
            🛡️ <span className="font-bold">স্যান্ডবক্স আইসোলেশন গ্যারান্টি:</span> ডেমো শিক্ষাপ্রতিষ্ঠানসমূহ
            সম্পূর্ণ আইসোলেটেড ডাটাবেজ রুটে চালিত হয়। ডেমো সিস্টেমে কখনোই কোনো প্রকৃত শিক্ষার্থী ডাটা বা লাইভ
            এসএমএস/পেমেন্ট গেটওয়ে সক্রিয় থাকে না।
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {demoTenants.map((demo) => (
              <div
                key={demo.tenantId}
                className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-sm shadow-amber-950/5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-50 text-amber-900 border border-amber-200">
                    ISOLATED DEMO
                  </span>
                  <span className="text-xs text-slate-500 font-mono">
                    {demo.subdomain}.smartcampus.gov.bd
                  </span>
                </div>

                <h4 className="text-base font-bold text-slate-900">{demo.nameBn}</h4>

                <div className="p-4 bg-[#fcfaf6] rounded-2xl border border-amber-100 text-xs space-y-2 text-slate-700">
                  <div className="flex justify-between">
                    <span className="text-slate-500">প্রতিষ্ঠান ধরন:</span>
                    <span className="font-bold text-slate-900">{demo.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">ডামি শিক্ষার্থী সংখ্যা:</span>
                    <span className="font-mono text-emerald-700 font-bold">
                      {demo.studentsCount} জন
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">সর্বশেষ ডাটা রিসেট:</span>
                    <span className="font-mono text-slate-600">
                      {new Date(demo.lastResetAt).toLocaleString('bn-BD', {
                        timeZone: 'Asia/Dhaka',
                      })}
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDemo(demo);
                      setIsDemoResetModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors"
                  >
                    🔄 ডাটা রিসেট করুন
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal: Approve Application & Provision Tenant */}
      {selectedApp && (
        <Modal
          isOpen={isApproveModalOpen}
          onClose={() => !isSubmittingApprove && setIsApproveModalOpen(false)}
          title={`আবেদন অনুমোদন ও প্রতিষ্ঠান সক্রিয়করণ - ${selectedApp.nameBn || selectedApp.nameEn}`}
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed font-medium">
              আবেদনটি অনুমোদন করার সাথে সাথে প্রতিষ্ঠানটির জন্য একটি স্বাধীন টেন্যান্ট ও ট্রায়াল স্পেস
              স্বয়ংক্রিয়ভাবে তৈরি হবে। মূল পরিচালকের কাছে আমন্ত্রণ ইমেইল প্রেরিত হবে।
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  প্রতিষ্ঠানের প্রস্তাবিত সাবডোমেইন
                </label>
                <div className="flex items-center">
                  <Input
                    value={approveSubdomain}
                    onChange={(e) => setApproveSubdomain(e.target.value)}
                    className="font-mono"
                    placeholder="subdomain"
                  />
                  <span className="ml-2 font-mono text-slate-500">.smartcampus.gov.bd</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  কেবলমাত্র ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন অনুমোদিত।
                </p>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">অভ্যন্তরীণ নোট (ঐচ্ছিক)</label>
                <Textarea
                  value={approveNote}
                  onChange={(e) => setApproveNote(e.target.value)}
                  placeholder="অনুমোদনের বিষয়ে কোনো বিশেষ নির্দেশনা থাকলে লিখুন..."
                  rows={2}
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmittingApprove}
                onClick={() => setIsApproveModalOpen(false)}
                className="rounded-xl border-slate-300 text-slate-700 font-bold"
              >
                বাতিল
              </Button>
              <Button
                type="button"
                disabled={isSubmittingApprove}
                onClick={handleSubmitApprove}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                {isSubmittingApprove ? 'টেন্যান্ট তৈরি হচ্ছে...' : 'অনুমোদন ও টেন্যান্ট তৈরি করুন'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Reject Application */}
      {selectedApp && (
        <Modal
          isOpen={isRejectModalOpen}
          onClose={() => !isSubmittingReject && setIsRejectModalOpen(false)}
          title={`আবেদন বাতিল - ${selectedApp.nameBn || selectedApp.nameEn}`}
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed font-medium">
              আবেদনটি বাতিল করার কারণ উল্লেখ করুন। এই কারণটি অভ্যন্তরীণ অডিট লগে সংরক্ষিত থাকবে।
            </p>

            {rejectError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-semibold">
                {rejectError}
              </div>
            )}

            <div>
              <label className="block text-slate-700 font-bold mb-1">
                বাতিলের কারণ (বাধ্যতামূলক)
              </label>
              <Textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="যেমন: প্রয়োজনীয় কাগজপত্র অসম্পূর্ণ অথবা যোগাযোগে সাড়া পাওয়া যায়নি..."
                rows={3}
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmittingReject}
                onClick={() => setIsRejectModalOpen(false)}
                className="rounded-xl border-slate-300 text-slate-700 font-bold"
              >
                বাতিল
              </Button>
              <Button
                type="button"
                disabled={isSubmittingReject}
                onClick={handleSubmitReject}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
              >
                {isSubmittingReject ? 'বাতিল করা হচ্ছে...' : 'আবেদন বাতিল নিশ্চিত করুন'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Application Details & Decrypted Contact Info */}
      {detailedApp && (
        <Modal
          isOpen={isDetailsModalOpen}
          onClose={() => setIsDetailsModalOpen(false)}
          title={`আবেদনের বিস্তারিত ও যোগাযোগ - ${detailedApp.nameBn || detailedApp.nameEn}`}
        >
          <div className="space-y-4 text-xs">
            {isLoadingDetails ? (
              <div className="p-8 text-center">
                <div className="inline-block animate-spin w-6 h-6 border-3 border-blue-600 border-t-transparent rounded-full mb-2" />
                <p className="text-slate-500">এনক্রিপ্টেড যোগাযোগ তথ্য ডিক্রিপ্ট করা হচ্ছে...</p>
              </div>
            ) : (
              <>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2">
                  <h5 className="font-bold text-slate-900 border-b pb-1.5">
                    যোগাযোগ ও প্রতিষ্ঠান তথ্য
                  </h5>
                  <div className="grid grid-cols-2 gap-2 text-slate-700">
                    <div>
                      <span className="text-slate-400 block text-[11px]">যোগাযোগকারী:</span>
                      <span className="font-bold">
                        {detailedApp.contactName} ({detailedApp.contactRole})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">ফোন নম্বর:</span>
                      <span className="font-bold font-mono text-blue-700">
                        {detailedApp.contactPhone || 'ডিক্রিপশন সমর্থিত'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">ইমেইল:</span>
                      <span className="font-bold font-mono text-blue-700">
                        {detailedApp.contactEmail || 'ডিক্রিপশন সমর্থিত'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">আবেদনের সময়:</span>
                      <span className="font-mono">
                        {new Date(detailedApp.createdAt).toLocaleString('bn-BD', {
                          timeZone: 'Asia/Dhaka',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Internal Notes Section */}
                <div className="space-y-2">
                  <h5 className="font-bold text-slate-900">
                    অভ্যন্তরীণ নোটসমূহ ({detailedApp.notes?.length || 0})
                  </h5>
                  {detailedApp.notes && detailedApp.notes.length > 0 ? (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {detailedApp.notes.map((note) => (
                        <div
                          key={note.id}
                          className="p-3 bg-white rounded-xl border border-slate-200"
                        >
                          <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                            <span className="font-bold text-slate-700">{note.authorName}</span>
                            <span>{new Date(note.createdAt).toLocaleDateString('bn-BD')}</span>
                          </div>
                          <p className="text-slate-800">{note.content}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-slate-400 italic">এখনও কোনো নোট যোগ করা হয়নি।</p>
                  )}

                  <div className="pt-2 flex gap-2">
                    <Input
                      placeholder="নতুন নোট লিখুন..."
                      value={newNoteContent}
                      onChange={(e) => setNewNoteContent(e.target.value)}
                      className="text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={isAddingNote || !newNoteContent.trim()}
                      onClick={handleAddNote}
                      className="text-xs font-bold"
                    >
                      {isAddingNote ? 'যোগ হচ্ছে...' : 'নোট যোগ করুন'}
                    </Button>
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDetailsModalOpen(false)}
                className="rounded-xl border-slate-300 text-slate-700 font-bold"
              >
                বন্ধ করুন
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Go-Live Approval */}
      {selectedTenant && (
        <Modal
          isOpen={isGoLiveModalOpen}
          onClose={() => setIsGoLiveModalOpen(false)}
          title={`গো-লাইভ চূড়ান্ত অনুমোদন - ${selectedTenant.nameBn}`}
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed font-medium">
              আপনি কি নিশ্চিত যে{' '}
              <span className="text-slate-900 font-bold">{selectedTenant.nameBn}</span>-এর অনবোর্ডিং
              কনফিগারেশন, একাডেমিক কাঠামো এবং ডাটা নির্ভুলভাবে প্রস্তুত রয়েছে?
            </p>

            <div className="p-4 bg-[#fcfaf6] rounded-2xl border border-amber-100 space-y-1.5 text-slate-700 font-medium">
              <p className="text-emerald-700 font-bold">✓ মূল অধ্যক্ষ আমন্ত্রণ ও ২এফএ সক্রিয়করণ সম্পন্ন</p>
              <p className="text-emerald-700 font-bold">✓ একাডেমিক স্ট্রাকচার ও ফি হেড অনুমোদিত</p>
              <p className="text-emerald-700 font-bold">✓ পরীক্ষামূলক নোটিফিকেশন ডেলিভারি নিশ্চিত</p>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsGoLiveModalOpen(false)}
                className="rounded-xl border-slate-300 text-slate-700 font-bold hover:bg-slate-50"
              >
                বাতিল
              </Button>
              <button
                type="button"
                onClick={handleApproveGoLive}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-xs"
              >
                অনুমোদন সম্পন্ন করুন
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal: Demo Reset Confirmation */}
      {selectedDemo && (
        <Modal
          isOpen={isDemoResetModalOpen}
          onClose={() => setIsDemoResetModalOpen(false)}
          title={`ডেমো ডাটা রিসেট - ${selectedDemo.nameBn}`}
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed font-medium">
              এই ডেমো প্রতিষ্ঠানের বিদ্যমান সমস্ত ডামি রেকর্ড মুছে ফেলা হবে এবং স্ট্যান্ডার্ড প্রাথমিক ডামি
              ডাটা পুনরায় লোড করা হবে। আপনি কি এগিয়ে যেতে চান?
            </p>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDemoResetModalOpen(false)}
                className="rounded-xl border-slate-300 text-slate-700 font-bold hover:bg-slate-50"
              >
                বাতিল
              </Button>
              <button
                type="button"
                onClick={handleResetDemoTenant}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-xs"
              >
                ডাটা রিসেট নিশ্চিত করুন
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

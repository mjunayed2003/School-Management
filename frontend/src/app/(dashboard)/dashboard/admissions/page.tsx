'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

type AdmissionTab = 'applications' | 'cycles' | 'merit' | 'enroll';

interface ApplicationItem {
  id: string;
  trackingCode: string;
  applicantName: string;
  appliedClass: string;
  guardianPhone: string;
  testScore: number;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'MERIT_LIST' | 'WAITING_LIST' | 'ENROLLED' | 'REJECTED';
  appliedDate: string;
}

export default function AdmissionsPage() {
  const [activeTab, setActiveTab] = useState<AdmissionTab>('applications');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const totalApplications = 35;

  // Mock Applications
  const [applications, setApplications] = useState<ApplicationItem[]>([
    {
      id: 'app-001',
      trackingCode: 'ADM-2026-8801',
      applicantName: 'তাহমিদ আলিম',
      appliedClass: 'ষষ্ঠ শ্রেণি (Class 6)',
      guardianPhone: '01712000001',
      testScore: 88,
      status: 'UNDER_REVIEW',
      appliedDate: '2026-11-10',
    },
    {
      id: 'app-002',
      trackingCode: 'ADM-2026-8802',
      applicantName: 'সাদিয়া জাহান',
      appliedClass: 'ষষ্ঠ শ্রেণি (Class 6)',
      guardianPhone: '01712000002',
      testScore: 94,
      status: 'MERIT_LIST',
      appliedDate: '2026-11-11',
    },
    {
      id: 'app-003',
      trackingCode: 'ADM-2026-8803',
      applicantName: 'মাহমুদুল হাসান',
      appliedClass: 'নবম শ্রেণি (Class 9)',
      guardianPhone: '01712000003',
      testScore: 72,
      status: 'SUBMITTED',
      appliedDate: '2026-11-12',
    },
    {
      id: 'app-004',
      trackingCode: 'ADM-2026-8804',
      applicantName: 'নুসরাত ফারিয়া',
      appliedClass: 'প্রথম শ্রেণি (Class 1)',
      guardianPhone: '01712000004',
      testScore: 91,
      status: 'MERIT_LIST',
      appliedDate: '2026-11-13',
    },
  ]);

  // Action Modals State
  const [selectedApp, setSelectedApp] = useState<ApplicationItem | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showFreezeMeritConfirm, setShowFreezeMeritConfirm] = useState(false);
  const [isFreezing, setIsFreezing] = useState(false);

  // Enroll Modal State
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrollSection, setEnrollSection] = useState('SEC-A');
  const [enrollRoll, setEnrollRoll] = useState('15');
  const [isEnrolling, setIsEnrolling] = useState(false);

  const handleUpdateStatus = (appId: string, newStatus: ApplicationItem['status']) => {
    setApplications((prev) => prev.map((a) => (a.id === appId ? { ...a, status: newStatus } : a)));
    setSuccessMessage(`আবেদনের স্ট্যাটাস পরিবর্তিত হয়েছে: ${newStatus}`);
  };

  const handleConfirmReject = () => {
    if (selectedApp) {
      handleUpdateStatus(selectedApp.id, 'REJECTED');
      setShowRejectModal(false);
      setSelectedApp(null);
    }
  };

  const handleFreezeMeritList = async () => {
    setIsFreezing(true);
    setErrorMessage(null);
    setTimeout(() => {
      setIsFreezing(false);
      setShowFreezeMeritConfirm(false);
      setSuccessMessage(
        'মেধাতালিকা সফলভাবে চূড়ান্ত (Frozen) করা হয়েছে। এখন ভর্তি প্রক্রিয়া শুরু করা যাবে।',
      );
    }, 700);
  };

  const handleConfirmEnroll = async () => {
    if (!selectedApp) return;
    setIsEnrolling(true);
    setTimeout(() => {
      handleUpdateStatus(selectedApp.id, 'ENROLLED');
      setIsEnrolling(false);
      setShowEnrollModal(false);
      setSuccessMessage(
        `শিক্ষার্থী "${selectedApp.applicantName}" সফলভাবে সেকশন ক (রোল ${enrollRoll})-এ ভর্তি করা হয়েছে!`,
      );
      setSelectedApp(null);
    }, 800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            ভর্তি কার্যক্রম ও আবেদন ব্যবস্থাপনা
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            ভর্তি সার্কুলার, আবেদন যাচাইকরণ, মেধাতালিকা প্রণয়ন ও শিক্ষার্থী চূড়ান্ত ভর্তি
          </p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm space-y-1"
        >
          <p className="font-semibold">{errorMessage}</p>
          {errorRequestId && (
            <p className="text-[11px] font-mono text-rose-600">
              অনুরোধ আইডি (Request ID): {errorRequestId}
            </p>
          )}
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
          {successMessage}
        </div>
      )}

      {/* Navigation Tabs - Mobile Scrollable */}
      <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('applications')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'applications'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          আবেদন তালিকা (Applications)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('cycles')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'cycles'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ভর্তি সেশন ও কোটা (Cycles)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('merit')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'merit'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          মেধাতালিকা ও ফ্রিজিং (Merit List)
        </button>
      </div>

      {/* Tab 1: Applications List */}
      {activeTab === 'applications' && (
        <Can
          permission="admission.read"
          fallback={<p className="text-slate-500 text-sm">আবেদন তালিকা দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                placeholder="ট্র্যাকিং কোড বা আবেদনকারীর নাম..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: '', label: 'সকল স্ট্যাটাস (All Statuses)' },
                  { value: 'SUBMITTED', label: 'দাখিলকৃত (Submitted)' },
                  { value: 'UNDER_REVIEW', label: 'যাচাইাধীন (Under Review)' },
                  { value: 'MERIT_LIST', label: 'মেধাতালিকায় নির্বাচিত' },
                  { value: 'ENROLLED', label: 'ভর্তিকৃত (Enrolled)' },
                  { value: 'REJECTED', label: 'বাতিল (Rejected)' },
                ]}
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-semibold">ট্র্যাকিং কোড</th>
                    <th className="py-3 px-4 font-semibold">আবেদনকারী</th>
                    <th className="py-3 px-4 font-semibold">আবেদিত শ্রেণি</th>
                    <th className="py-3 px-4 font-semibold">স্কোর</th>
                    <th className="py-3 px-4 font-semibold">স্ট্যাটাস</th>
                    <th className="py-3 px-4 font-semibold text-center">কার্যক্রম</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-mono font-medium text-slate-700">
                        {app.trackingCode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {app.applicantName}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{app.appliedClass}</td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-800">
                        {app.testScore}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                            app.status === 'MERIT_LIST'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : app.status === 'ENROLLED'
                                ? 'bg-blue-50 text-blue-800 border border-blue-200'
                                : app.status === 'REJECTED'
                                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1.5 rtl:space-x-reverse">
                          <Can permission="admission.review">
                            {app.status === 'SUBMITTED' && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleUpdateStatus(app.id, 'UNDER_REVIEW')}
                              >
                                যাচাই শুরু
                              </Button>
                            )}
                          </Can>

                          <Can permission="admission.enroll">
                            {app.status === 'MERIT_LIST' && (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  setSelectedApp(app);
                                  setShowEnrollModal(true);
                                }}
                              >
                                ভর্তি করুন
                              </Button>
                            )}
                          </Can>

                          <Can permission="admission.review">
                            {app.status !== 'REJECTED' && app.status !== 'ENROLLED' && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-rose-600 hover:text-rose-700"
                                onClick={() => {
                                  setSelectedApp(app);
                                  setShowRejectModal(true);
                                }}
                              >
                                বাতিল
                              </Button>
                            )}
                          </Can>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
              <p>মোট {totalApplications} টি আবেদনের মধ্যে ১-৪ দেখানো হচ্ছে</p>
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Button type="button" variant="outline" size="sm" disabled={currentPage <= 1}>
                  পূর্ববর্তী
                </Button>
                <span className="px-2 font-semibold">পৃষ্ঠা {currentPage}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage * pageSize >= totalApplications}
                >
                  পরবর্তী
                </Button>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 2: Admission Cycles */}
      {activeTab === 'cycles' && (
        <Can
          permission="admission.manage"
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900">
              ২০২৬ শিক্ষাবর্ষের সক্রিয় ভর্তি সার্কুলার
            </h2>
            <div className="p-5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm">সাধারণ ভর্তি কার্যক্রম ২০২৬</span>
                <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-1 rounded-full">
                  চলমান (Active)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-slate-600 pt-2">
                <div>
                  <span className="block text-slate-400">শুরুর তারিখ</span>
                  <span className="font-semibold text-slate-800">১ নভেম্বর ২০২৫</span>
                </div>
                <div>
                  <span className="block text-slate-400">শেষ তারিখ</span>
                  <span className="font-semibold text-slate-800">১৫ ডিসেম্বর ২০২৫</span>
                </div>
                <div>
                  <span className="block text-slate-400">আবেদন ফি</span>
                  <span className="font-semibold text-slate-800 font-mono">৳ ৫০০.০০</span>
                </div>
                <div>
                  <span className="block text-slate-400">মোট কোটা আসন</span>
                  <span className="font-semibold text-slate-800 font-mono">১২০ টি</span>
                </div>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 3: Merit List & Freeze */}
      {activeTab === 'merit' && (
        <Can
          permission="admission.manage"
          fallback={<p className="text-slate-500 text-sm">এই অংশ দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">স্বয়ংক্রিয় গণনাকৃত মেধা তালিকা</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ভর্তি পরীক্ষার প্রাপ্ত নম্বর ও বয়সের ভিত্তিতে মেধা বিন্যাস
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                onClick={() => setShowFreezeMeritConfirm(true)}
              >
                🔒 মেধাতালিকা ফ্রিজ (চূড়ান্ত) করুন
              </Button>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-3 bg-slate-50 font-bold text-xs text-slate-700 flex justify-between">
                <span>মেধাক্রম ও শিক্ষার্থী</span>
                <span>প্রাপ্ত স্কোর</span>
              </div>
              <div className="p-3 flex items-center justify-between">
                <div>
                  <span className="font-mono font-bold text-brand-primary mr-2">১.</span>
                  <span className="font-semibold text-slate-900 text-sm">সাদিয়া জাহান</span>
                  <span className="text-xs text-slate-500 ml-2">(ষষ্ঠ শ্রেণি)</span>
                </div>
                <span className="font-mono font-bold text-emerald-700">৯৪ / ১০০</span>
              </div>
              <div className="p-3 flex items-center justify-between">
                <div>
                  <span className="font-mono font-bold text-brand-primary mr-2">২.</span>
                  <span className="font-semibold text-slate-900 text-sm">নুসরাত ফারিয়া</span>
                  <span className="text-xs text-slate-500 ml-2">(প্রথম শ্রেণি)</span>
                </div>
                <span className="font-mono font-bold text-emerald-700">৯১ / ১০০</span>
              </div>
              <div className="p-3 flex items-center justify-between">
                <div>
                  <span className="font-mono font-bold text-brand-primary mr-2">৩.</span>
                  <span className="font-semibold text-slate-900 text-sm">তাহমিদ আলিম</span>
                  <span className="text-xs text-slate-500 ml-2">(ষষ্ঠ শ্রেণি)</span>
                </div>
                <span className="font-mono font-bold text-emerald-700">৮৮ / ১০০</span>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* Freeze Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showFreezeMeritConfirm}
        onCancel={() => setShowFreezeMeritConfirm(false)}
        onConfirm={handleFreezeMeritList}
        title="মেধাতালিকা ফ্রিজিং নিশ্চিতকরণ"
        message="মেধাতালিকা ফ্রিজ করার পর আবেদনকারীদের ক্রমতালিকা অপরিবর্তনীয় লক হয়ে যাবে এবং অভিভাবকগণ এসএমএস নোটিফিকেশন পাবেন। আপনি কি নিশ্চিত?"
        confirmLabel="হ্যাঁ, ফ্রিজ করুন"
        cancelLabel="বাতিল"
        isDestructive={false}
        isLoading={isFreezing}
      />

      {/* Reject Application Dialog */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => setShowRejectModal(false)}
        title="আবেদন বাতিলের কারণ উল্লেখ করুন"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="বাতিলের লিখিত কারণ (Reason for rejection)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="যেমন: বয়সসীমা অতিক্রান্ত বা অসম্পূর্ণ সনদ..."
            required
          />
          <div className="flex items-center justify-end space-x-2 rtl:space-x-reverse pt-2">
            <Button type="button" variant="outline" onClick={() => setShowRejectModal(false)}>
              ফিরে যান
            </Button>
            <Button type="button" variant="danger" onClick={handleConfirmReject}>
              আবেদন বাতিল করুন
            </Button>
          </div>
        </div>
      </Modal>

      {/* Enroll Applicant Modal */}
      <Modal
        isOpen={showEnrollModal}
        onClose={() => setShowEnrollModal(false)}
        title="শিক্ষার্থী হিসেবে চূড়ান্ত অন্তর্ভুক্তি ও রোল বরাদ্দ"
        size="md"
      >
        {selectedApp && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              আবেদনকারী:{' '}
              <span className="font-bold text-slate-900">{selectedApp.applicantName}</span> (
              {selectedApp.appliedClass})
            </p>
            <Select
              label="সেকশন নির্বাচন করুন"
              value={enrollSection}
              onChange={(e) => setEnrollSection(e.target.value)}
              options={[
                { value: 'SEC-A', label: 'ক (পদ্মা)' },
                { value: 'SEC-B', label: 'খ (মেঘনা)' },
              ]}
            />
            <Input
              label="শ্রেণি রোল নম্বর"
              type="number"
              value={enrollRoll}
              onChange={(e) => setEnrollRoll(e.target.value)}
              required
            />
            <div className="flex items-center justify-end space-x-2 rtl:space-x-reverse pt-2">
              <Button type="button" variant="outline" onClick={() => setShowEnrollModal(false)}>
                বাতিল
              </Button>
              <Button
                type="button"
                variant="primary"
                isLoading={isEnrolling}
                onClick={handleConfirmEnroll}
              >
                চূড়ান্ত ভর্তি সম্পন্ন করুন
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

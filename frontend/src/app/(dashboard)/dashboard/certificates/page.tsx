'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  LockIcon,
  SettingsIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { CertificateTemplatesTab } from './_components/CertificateTemplatesTab';
import { CertificatesIssuedTab } from './_components/CertificatesIssuedTab';
import { CertificatesQueueTab } from './_components/CertificatesQueueTab';
import { CertificatesSummaryCards } from './_components/CertificatesSummaryCards';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  extractArray,
  type CertificateRecord,
  type CertificateTemplateData,
  type CertificateTypeCode,
  type CertificatesTab,
  type StudentOption,
} from './_components/types';

export default function CertificatesPage() {
  const { bi } = useDashboardI18n();
  const { user, hasAnyPermission, hasPermission } = useAuth();
  const canAccess = hasAnyPermission([
    'certificate.approve',
    'certificate.issue',
    'certificate.request',
  ]);
  const canApprove = hasPermission('certificate.approve');

  const [activeTab, setActiveTab] = useState<CertificatesTab>('queue');

  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [selectedTemplateType, setSelectedTemplateType] =
    useState<CertificateTypeCode>('TESTIMONIAL');
  const [templateData, setTemplateData] = useState<CertificateTemplateData | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingTemplate, setLoadingTemplate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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
      err instanceof ApiClientError
        ? err.userMessage
        : err instanceof Error
          ? err.message
          : fallback,
    [],
  );

  const loadData = useCallback(async () => {
    if (!canAccess) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/certificates?limit=100'),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
      ]);

      if (cRes.status === 'fulfilled') {
        setCertificates(extractArray<CertificateRecord>(cRes.value));
      } else {
        showMessage(
          'error',
          errMsg(
            cRes.reason,
            bi('Failed to load certificates.', 'সার্টিফিকেট তালিকা লোড করতে ব্যর্থ হয়েছে।'),
          ),
        );
      }

      if (sRes.status === 'fulfilled') {
        setStudents(extractArray<StudentOption>(sRes.value));
      }
    } finally {
      setLoading(false);
    }
  }, [bi, canAccess, errMsg, showMessage]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (activeTab !== 'templates' || !canApprove) return;
    let active = true;
    setLoadingTemplate(true);
    apiClient
      .get<CertificateTemplateData | null>(`/api/v1/certificates/templates/${selectedTemplateType}`)
      .then((res) => {
        if (active) setTemplateData(res);
      })
      .catch(() => {
        if (active) setTemplateData(null);
      })
      .finally(() => {
        if (active) setLoadingTemplate(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, canApprove, selectedTemplateType]);

  const handleCreateRequest = async (payload: {
    studentId: string;
    typeCode: CertificateTypeCode;
    reason: string;
  }) => {
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/certificates/requests', {
        studentId: payload.studentId,
        typeCode: payload.typeCode,
        ...(payload.reason ? { reason: payload.reason } : {}),
      });
      showMessage('success', bi('Certificate request created.', 'সার্টিফিকেট আবেদন তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to create request.', 'আবেদন তৈরি ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (id: string) => {
    setBusyId(id);
    try {
      await apiClient.post(`/api/v1/certificates/${id}/approve`, {});
      showMessage(
        'success',
        bi('Certificate request approved.', 'সার্টিফিকেট আবেদন অনুমোদিত হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to approve request.', 'অনুমোদন ব্যর্থ হয়েছে।')));
    } finally {
      setBusyId(null);
    }
  };

  const handleIssue = async (id: string, isDuplicate = false) => {
    setBusyId(id);
    try {
      await apiClient.post(`/api/v1/certificates/${id}/issue`, { isDuplicate });
      showMessage(
        'success',
        isDuplicate
          ? bi('Duplicate certificate copy issued.', 'সার্টিফিকেটের অনুলিপি ইস্যু সম্পন্ন হয়েছে!')
          : bi('Certificate issued with serial number!', 'সার্টিফিকেট ইস্যু সম্পন্ন হয়েছে!'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to issue certificate.', 'সার্টিফিকেট ইস্যু ব্যর্থ হয়েছে।')),
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (id: string, reason: string) => {
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/certificates/${id}/revoke`, { reason });
      showMessage('success', bi('Certificate revoked.', 'সার্টিফিকেট বাতিল করা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage('error', errMsg(err, bi('Failed to revoke certificate.', 'বাতিল ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveTemplate = async (payload: CertificateTemplateData) => {
    setSubmitting(true);
    try {
      const saved = await apiClient.post<CertificateTemplateData>(
        '/api/v1/certificates/templates',
        payload,
      );
      setTemplateData(saved);
      showMessage(
        'success',
        bi('Certificate template saved.', 'সার্টিফিকেট টেমপ্লেট সংরক্ষণ করা হয়েছে।'),
      );
    } catch (err) {
      showMessage(
        'error',
        errMsg(err, bi('Failed to save template.', 'টেমপ্লেট সংরক্ষণ ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const queueList = certificates.filter((c) =>
    ['REQUESTED', 'PENDING', 'REVIEWED', 'APPROVED'].includes(c.status),
  );
  const issuedList = certificates.filter((c) => ['ISSUED', 'REVOKED'].includes(c.status));

  return (
    <Can
      anyPermissions={['certificate.approve', 'certificate.issue', 'certificate.request']}
      fallback={
        <div className={`${CARD_CLASS} p-10 text-center space-y-3`}>
          <div className="w-12 h-12 mx-auto bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
            <LockIcon className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            {bi('Certificates Access Restricted', 'সার্টিফিকেট প্রবেশাধিকার সংরক্ষিত')}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {bi(
              'You do not have permission to view, approve, or issue institutional certificates.',
              'সার্টিফিকেট দেখা বা ইস্যু করার অনুমতি আপনার নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* PeopleDesk Page Header */}
        <div
          className={`${CARD_CLASS} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/25 flex items-center justify-center text-[#2E7D32] shrink-0">
              <FileTextIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi('Certificates & Testimonials Management', 'সার্টিফিকেট ও প্রশংসাপত্র ব্যবস্থাপনা')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Request, approve (maker-checker), issue sequential gap-free TC/Testimonials/Bonafide PDFs, and manage bilingual templates.',
                  'টিসি, প্রশংসাপত্র, চরিত্রগত ও প্রত্যয়নপত্র আবেদন, অনুমোদন, ইস্যু এবং টেমপ্লেট পরিচালনা করুন।',
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              clearApiCache('/api/v1/certificates');
              clearApiCache('/api/v1/students');
              void loadData();
            }}
            className={OUTLINE_BTN_CLASS}
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {/* Summary Cards */}
        <CertificatesSummaryCards certificates={certificates} bi={bi} />

        {/* Feedback / Error Banners */}
        {error && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between text-xs text-rose-800"
          >
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError(null)} className="cursor-pointer">
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="bg-[#EDF7EE] border border-[#2E7D32]/30 px-4 py-3 flex items-center justify-between text-xs font-medium text-[#2E7D32]"
          >
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
            <button type="button" onClick={() => setSuccess(null)} className="cursor-pointer">
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="border-b border-slate-200 flex overflow-x-auto gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'queue'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <ShieldCheckIcon className="w-4 h-4" />
            {bi(
              `Request & Approval Queue (${queueList.length})`,
              `আবেদন ও অনুমোদন (${queueList.length})`,
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('issued')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'issued'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileTextIcon className="w-4 h-4" />
            {bi(
              `Issued Registry (${issuedList.length})`,
              `ইস্যুকৃত সার্টিফিকেট (${issuedList.length})`,
            )}
          </button>

          {canApprove && (
            <button
              type="button"
              onClick={() => setActiveTab('templates')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'templates'
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <SettingsIcon className="w-4 h-4" />
              {bi('Bilingual Templates', 'সার্টিফিকেট টেমপ্লেট')}
            </button>
          )}
        </div>

        {/* Active View */}
        {activeTab === 'queue' && (
          <CertificatesQueueTab
            students={students}
            queueList={queueList}
            loading={loading}
            submitting={submitting}
            busyId={busyId}
            currentUserId={user?.id}
            onCreateRequest={handleCreateRequest}
            onApprove={handleApprove}
            onIssue={handleIssue}
            bi={bi}
          />
        )}

        {activeTab === 'issued' && (
          <CertificatesIssuedTab
            issuedList={issuedList}
            submitting={submitting}
            busyId={busyId}
            onIssueDuplicate={(id) => handleIssue(id, true)}
            onRevoke={handleRevoke}
            bi={bi}
          />
        )}

        {activeTab === 'templates' && canApprove && (
          <CertificateTemplatesTab
            selectedType={selectedTemplateType}
            onSelectType={setSelectedTemplateType}
            templateData={templateData}
            loading={loadingTemplate}
            submitting={submitting}
            onSaveTemplate={handleSaveTemplate}
            bi={bi}
          />
        )}
      </div>
    </Can>
  );
}

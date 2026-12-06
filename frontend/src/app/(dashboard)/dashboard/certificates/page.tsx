'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Modal } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type CertificateTypeCode =
  | 'TRANSFER_CERTIFICATE'
  | 'TESTIMONIAL'
  | 'CHARACTER_CERTIFICATE'
  | 'BONAFIDE'
  | 'STUDY_CERTIFICATE';

interface CertificateRecord {
  id: string;
  certificateNumber?: string | null;
  verificationCode?: string | null;
  typeCode: string;
  status: string;
  reason?: string | null;
  createdAt?: string;
  issuedAt?: string | null;
  student?: { nameEn?: string; nameBn?: string; studentCode?: string } | null;
  studentId?: string;
}

interface StudentOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  studentCode?: string;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export default function CertificatesPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'queue' | 'issued'>('queue');

  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // New Request Form
  const [reqStudentId, setReqStudentId] = useState('');
  const [reqTypeCode, setReqTypeCode] = useState<CertificateTypeCode>('TESTIMONIAL');
  const [reqReason, setReqReason] = useState('');

  // Revoke Modal
  const [revokeTarget, setRevokeTarget] = useState<CertificateRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  const showMessage = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
    } else {
      setError(msg);
      setSuccess(null);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, sRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/certificates?limit=100'),
        apiClient.get<unknown>('/api/v1/students?limit=100'),
      ]);

      if (cRes.status === 'fulfilled') setCertificates(extractArray<CertificateRecord>(cRes.value));
      if (sRes.status === 'fulfilled') {
        const list = extractArray<StudentOption>(sRes.value);
        setStudents(list);
        if (list.length > 0 && !reqStudentId) setReqStudentId(list[0]!.id);
      }
    } finally {
      setLoading(false);
    }
  }, [reqStudentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // 1. Create Certificate Request
  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqStudentId) return;
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/certificates/requests', {
        studentId: reqStudentId,
        typeCode: reqTypeCode,
        ...(reqReason.trim() ? { reason: reqReason.trim() } : {}),
      });
      setReqReason('');
      showMessage('success', bi('Certificate request created.', 'সার্টিফিকেট আবেদন তৈরি হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to create request.', 'আবেদন তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Approve Request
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
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to approve request.', 'অনুমোদন ব্যর্থ হয়েছে।'),
      );
    } finally {
      setBusyId(null);
    }
  };

  // 3. Issue Certificate
  const handleIssue = async (id: string) => {
    setBusyId(id);
    try {
      await apiClient.post(`/api/v1/certificates/${id}/issue`, { isDuplicate: false });
      showMessage(
        'success',
        bi('Certificate issued with serial number!', 'সার্টিফিকেট ইস্যু সম্পন্ন হয়েছে!'),
      );
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to issue certificate.', 'সার্টিফিকেট ইস্যু ব্যর্থ হয়েছে।'),
      );
    } finally {
      setBusyId(null);
    }
  };

  // 4. Revoke Certificate
  const handleRevoke = async () => {
    if (!revokeTarget || revokeReason.trim().length < 5) return;
    setSubmitting(true);
    try {
      await apiClient.post(`/api/v1/certificates/${revokeTarget.id}/revoke`, {
        reason: revokeReason.trim(),
      });
      setRevokeTarget(null);
      setRevokeReason('');
      showMessage('success', bi('Certificate revoked.', 'সার্টিফিকেট বাতিল করা হয়েছে।'));
      await loadData();
    } catch (err) {
      showMessage(
        'error',
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to revoke certificate.', 'বাতিল ব্যর্থ হয়েছে।'),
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
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to view Certificates.', 'সার্টিফিকেট দেখার অনুমতি নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        <LiveApiSyncBadge endpoint="/api/v1/certificates" label="Certificates Registry API" />

        {/* Header */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Certificates & Testimonials Management', 'সার্টিফিকেট ও প্রশংসাপত্র ব্যবস্থাপনা')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Request, approve, issue sequential serial TC/Testimonials/Bonafide certificates, and download signed PDFs.',
                'টিসি, প্রশংসাপত্র, চরিত্রগত ও প্রত্যয়নপত্র আবেদন, অনুমোদন, ইস্যু এবং পিডিএফ ডাউনলোড করুন।',
              )}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant={activeTab === 'queue' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('queue')}
            >
              {bi(
                `Request & Approval Queue (${queueList.length})`,
                `আবেদন ও অনুমোদন (${queueList.length})`,
              )}
            </Button>
            <Button
              variant={activeTab === 'issued' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('issued')}
            >
              {bi(
                `Issued Certificates (${issuedList.length})`,
                `ইস্যুকৃত সার্টিফিকেট (${issuedList.length})`,
              )}
            </Button>
          </div>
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

        {/* New Certificate Request Form */}
        <form
          onSubmit={handleCreateRequest}
          className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Create New Certificate Request', 'নতুন সার্টিফিকেট আবেদন তৈরি করুন')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
              </label>
              <select
                required
                value={reqStudentId}
                onChange={(e) => setReqStudentId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {students.length === 0 ? (
                  <option value="">{bi('No students found', 'কোনো শিক্ষার্থী নেই')}</option>
                ) : (
                  students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameEn || s.nameBn} {s.studentCode ? `(${s.studentCode})` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Certificate Type *', 'সার্টিফিকেটের ধরন *')}
              </label>
              <select
                value={reqTypeCode}
                onChange={(e) => setReqTypeCode(e.target.value as CertificateTypeCode)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="TESTIMONIAL">{bi('Testimonial', 'প্রশংসাপত্র (Testimonial)')}</option>
                <option value="TRANSFER_CERTIFICATE">
                  {bi('Transfer Certificate (TC)', 'ছাড়পত্র (Transfer Certificate)')}
                </option>
                <option value="CHARACTER_CERTIFICATE">
                  {bi('Character Certificate', 'চরিত্রগত সনদপত্র')}
                </option>
                <option value="BONAFIDE">{bi('Bonafide Certificate', 'বোনাফাইড সনদপত্র')}</option>
                <option value="STUDY_CERTIFICATE">{bi('Study Certificate', 'অধ্যয়ন সনদপত্র')}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Reason / Purpose (Optional)', 'কারণ / উদ্দেশ্য (ঐচ্ছিক)')}
              </label>
              <input
                type="text"
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                placeholder={bi('e.g. College admission', 'যেমন: কলেজ ভর্তির জন্য')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={submitting}
            disabled={!reqStudentId}
          >
            {bi('+ Submit Request', '+ আবেদন জমা দিন')}
          </Button>
        </form>

        {/* Queue Tab */}
        {activeTab === 'queue' && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <h2 className="text-sm font-bold text-slate-900 mb-3">
              {bi('Certificate Request Queue', 'সার্টিফিকেট আবেদন তালিকা')}
            </h2>
            {loading ? (
              <p className="text-xs text-slate-400">{bi('Loading...', 'লোড হচ্ছে...')}</p>
            ) : queueList.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200 rounded-xl">
                {bi(
                  'No pending certificate requests in the database.',
                  'ডাটাবেসে কোনো অপেক্ষমাণ আবেদন নেই।',
                )}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b">
                    <tr>
                      <th className="py-2.5 px-3">{bi('Student', 'শিক্ষার্থী')}</th>
                      <th className="py-2.5 px-3">{bi('Type', 'ধরন')}</th>
                      <th className="py-2.5 px-3">{bi('Reason', 'কারণ')}</th>
                      <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                      <th className="py-2.5 px-3 text-right">{bi('Action', 'অ্যাকশন')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {queueList.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {c.student?.nameEn || c.student?.nameBn || c.studentId}
                        </td>
                        <td className="py-2.5 px-3">{c.typeCode}</td>
                        <td className="py-2.5 px-3 text-slate-600">{c.reason || '-'}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-2">
                          {(c.status === 'REQUESTED' ||
                            c.status === 'PENDING' ||
                            c.status === 'REVIEWED') && (
                            <Button
                              size="sm"
                              variant="outline"
                              isLoading={busyId === c.id}
                              onClick={() => void handleApprove(c.id)}
                            >
                              {bi('Approve', 'অনুমোদন')}
                            </Button>
                          )}
                          {c.status === 'APPROVED' && (
                            <Button
                              size="sm"
                              variant="primary"
                              isLoading={busyId === c.id}
                              onClick={() => void handleIssue(c.id)}
                            >
                              {bi('Issue & Print', 'ইস্যু করুন')}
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
        )}

        {/* Issued Tab */}
        {activeTab === 'issued' && (
          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <h2 className="text-sm font-bold text-slate-900 mb-3">
              {bi('Issued Certificates Registry', 'ইস্যুকৃত সার্টিফিকেট রেজিস্টার')}
            </h2>
            {issuedList.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200 rounded-xl">
                {bi('No certificates issued yet.', 'এখনও কোনো সার্টিফিকেট ইস্যু হয়নি।')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b">
                    <tr>
                      <th className="py-2.5 px-3">{bi('Serial No', 'ক্রমিক নং')}</th>
                      <th className="py-2.5 px-3">{bi('Student', 'শিক্ষার্থী')}</th>
                      <th className="py-2.5 px-3">{bi('Type', 'ধরন')}</th>
                      <th className="py-2.5 px-3">{bi('Status', 'স্ট্যাটাস')}</th>
                      <th className="py-2.5 px-3 text-right">{bi('Action', 'অ্যাকশন')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {issuedList.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5 px-3 font-mono font-semibold">
                          {c.certificateNumber || c.id.slice(0, 8)}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {c.student?.nameEn || c.student?.nameBn || c.studentId}
                        </td>
                        <td className="py-2.5 px-3">{c.typeCode}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-2">
                          <a
                            href={`/api/v1/certificates/${c.id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center px-2.5 py-1 rounded-lg bg-brand-primary text-white text-[11px] font-semibold"
                          >
                            {bi('Download PDF', 'PDF ডাউনলোড')}
                          </a>
                          {c.status === 'ISSUED' && (
                            <Button size="sm" variant="outline" onClick={() => setRevokeTarget(c)}>
                              {bi('Revoke', 'বাতিল')}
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
        )}

        {/* Revoke Modal */}
        {revokeTarget && (
          <Modal
            isOpen={Boolean(revokeTarget)}
            onClose={() => setRevokeTarget(null)}
            title={bi('Revoke Issued Certificate', 'ইস্যুকৃত সার্টিফিকেট বাতিল করুন')}
          >
            <div className="space-y-4">
              <Input
                label={bi('Reason for Revocation *', 'বাতিলের কারণ *')}
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder={bi('Minimum 5 characters...', 'কমপক্ষে ৫ অক্ষর লিখুন...')}
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setRevokeTarget(null)}>
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button
                  variant="primary"
                  isLoading={submitting}
                  disabled={revokeReason.trim().length < 5}
                  onClick={() => void handleRevoke()}
                >
                  {bi('Confirm Revoke', 'বাতিল নিশ্চিত করুন')}
                </Button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </Can>
  );
}

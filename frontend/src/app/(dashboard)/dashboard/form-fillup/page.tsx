'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Select } from '@/components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface SubjectCombination {
  id: string;
  code: string;
  name: string;
  stream: string;
  compulsoryCount?: number;
  minElectives?: number;
  maxElectives?: number;
  requiresFourthSubject?: boolean;
}

interface FormFillupWindow {
  id: string;
  title: string;
  examType: string;
  status?: string;
}

interface FormFillupItem {
  id: string;
  studentId: string;
  windowId?: string;
  studentName?: string;
  studentCode?: string;
  student?: { nameBn?: string; nameEn?: string; studentCode?: string };
  examType?: string;
  attendancePercentage?: number;
  duesCleared?: boolean;
  feeAmountMinorUnits?: number;
  feeAmount?: number;
  paymentStatus?: string;
  status: string;
  rejectionReason?: string | null;
  admitCard?: { id: string; admitCardNumber?: string } | null;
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

export default function FormFillupDashboardPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'review' | 'admit' | 'combinations' | 'export'>(
    'review',
  );

  const [forms, setForms] = useState<FormFillupItem[]>([]);
  const [combinations, setCombinations] = useState<SubjectCombination[]>([]);
  const [windows, setWindows] = useState<FormFillupWindow[]>([]);
  const [selectedWindowId, setSelectedWindowId] = useState('');
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [formsRes, combRes, winRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/form-fillup/forms'),
        apiClient.get<unknown>('/api/v1/form-fillup/combinations').catch(() => []),
        apiClient.get<unknown>('/api/v1/form-fillup/windows').catch(() => []),
      ]);
      setForms(unwrapArray<FormFillupItem>(formsRes));
      setCombinations(unwrapArray<SubjectCombination>(combRes));
      const winList = unwrapArray<FormFillupWindow>(winRes);
      setWindows(winList);
      if (winList.length > 0 && !selectedWindowId) setSelectedWindowId(winList[0]!.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load form fill-up records');
    } finally {
      setLoading(false);
    }
  }, [selectedWindowId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleReview = async (id: string, approved: boolean) => {
    setSubmittingId(id);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/form-fillup/forms/${encodeURIComponent(id)}/review`, {
        approved,
        ...(!approved ? { rejectionReason: 'Rejected during staff eligibility review' } : {}),
      });
      setFeedback(
        approved
          ? bi('Application approved successfully!', 'আবেদন অনুমোদিত হয়েছে!')
          : bi('Application rejected.', 'আবেদন প্রত্যাখ্যাত হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to review application');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleIssueAdmit = async (formFillupId: string) => {
    setSubmittingId(formFillupId);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/form-fillup/admit-cards', { formFillupId });
      setFeedback(bi('Admit card issued successfully!', 'প্রবেশপত্র সফলভাবে ইস্যু হয়েছে!'));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue admit card');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleDownloadBoardExport = (format: 'CSV' | 'XLSX') => {
    if (!selectedWindowId) {
      setError(
        bi('Please select a Form Fill-up Window first.', 'প্রথমে একটি ফরম ফিলাপ উইন্ডো নির্বাচন করুন।'),
      );
      return;
    }
    const url = `/api/v1/form-fillup/export/board-submission?windowId=${encodeURIComponent(selectedWindowId)}&format=${format}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const pendingCount = forms.filter((f) => f.status === 'SUBMITTED').length;

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint="/api/v1/form-fillup/windows"
        label="Board Form Fill-up Windows API"
      />

      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {bi(
            'Board & Annual Exam Form Fill-Up (Form Fill-Up & Exam Entry)',
            'বোর্ড ও বার্ষিক পরীক্ষা ফরম ফিলাপ ও বিষয় নির্বাচন',
          )}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {bi(
            'Subject combinations, eligibility check, staff approval queue, batch admit cards, and board export.',
            'বিষয় কম্বিনেশন, যোগ্যতা যাচাই, অনুমোদন কিউ, প্রবেশপত্র ইস্যু ও বোর্ড সাবমিশন এক্সপোর্ট।',
          )}
        </p>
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <Button
          size="sm"
          variant={activeTab === 'review' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('review')}
        >
          {bi(
            `Form Fill-Up Review Queue (${pendingCount})`,
            `ফরম ফিলাপ রিভিউ কিউ (${pendingCount})`,
          )}
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'admit' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('admit')}
        >
          {bi('Admit Card Batch', 'প্রবেশপত্র ব্যাচ')}
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'combinations' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('combinations')}
        >
          {bi('Subject Selection Setup', 'বিষয় কম্বিনেশন সেটআপ')}
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'export' ? 'primary' : 'outline'}
          onClick={() => setActiveTab('export')}
        >
          {bi('Board Submission Export', 'বোর্ড সাবমিশন এক্সপোর্ট')}
        </Button>
      </div>

      {activeTab === 'review' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              {bi('Application Approval Queue', 'আবেদন অনুমোদন তালিকা')}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'Verify student attendance (minimum 75%) and fee clearance before approving or rejecting.',
                'অনুমোদনের পূর্বে শিক্ষার্থীর উপস্থিতি (ন্যূনতম ৭৫%) ও ফি ক্লিয়ারেন্স যাচাই করুন।',
              )}
            </p>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {bi('Loading applications...', 'আবেদনসমূহ লোড হচ্ছে...')}
            </div>
          ) : forms.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {bi(
                'No form fill-up applications submitted yet.',
                'এখনো কোনো ফরম ফিলাপের আবেদন জমা পড়েনি।',
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                  <tr>
                    <th className="py-3 px-4">{bi('Student', 'শিক্ষার্থী')}</th>
                    <th className="py-3 px-4">{bi('Attendance %', 'উপস্থিতি %')}</th>
                    <th className="py-3 px-4">{bi('Fee Status', 'ফি অবস্থা')}</th>
                    <th className="py-3 px-4">{bi('Application Status', 'আবেদনের অবস্থা')}</th>
                    <th className="py-3 px-4 text-right">{bi('Action', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {forms.map((f) => {
                    const name =
                      f.student?.nameBn ||
                      f.student?.nameEn ||
                      f.studentName ||
                      f.studentId.slice(0, 8);
                    const code = f.student?.studentCode || f.studentCode || '';
                    const att = Number(f.attendancePercentage ?? 0);
                    return (
                      <tr key={f.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900">{name}</p>
                          <p className="text-xs text-slate-500 font-mono">{code}</p>
                        </td>
                        <td className="py-3 px-4 font-bold">
                          <span className={att >= 75 ? 'text-emerald-700' : 'text-rose-600'}>
                            {att}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          {f.paymentStatus || (f.duesCleared ? 'PAID' : 'UNPAID')}
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800">
                            {f.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          {f.status === 'SUBMITTED' && (
                            <Can permission="formfillup.review">
                              <Button
                                size="sm"
                                variant="primary"
                                disabled={submittingId === f.id}
                                onClick={() => void handleReview(f.id, true)}
                              >
                                {bi('Approve', 'অনুমোদন')}
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                disabled={submittingId === f.id}
                                onClick={() => void handleReview(f.id, false)}
                              >
                                {bi('Reject', 'প্রত্যাখ্যান')}
                              </Button>
                            </Can>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'admit' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            {bi('Admit Card Issuance', 'প্রবেশপত্র ইস্যু ও ডাউনলোড')}
          </h2>
          {forms.filter(
            (f) => f.status === 'APPROVED' || f.status === 'PAID' || f.status === 'ADMIT_ISSUED',
          ).length === 0 ? (
            <p className="text-sm text-slate-500">
              {bi(
                'No approved applications ready for admit card issuance.',
                'প্রবেশপত্র ইস্যুর জন্য কোনো অনুমোদিত আবেদন নেই।',
              )}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {forms
                .filter((f) => ['APPROVED', 'PAID', 'ADMIT_ISSUED'].includes(f.status))
                .map((f) => (
                  <div key={f.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-sm text-slate-900">
                        {f.student?.nameBn || f.student?.nameEn || f.studentId.slice(0, 8)}
                      </p>
                      <p className="text-xs text-slate-500">{f.status}</p>
                    </div>
                    <div className="flex gap-2">
                      {f.admitCard?.id ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            window.open(
                              `/api/v1/form-fillup/admit-cards/${encodeURIComponent(f.admitCard!.id)}/pdf`,
                              '_blank',
                              'noopener,noreferrer',
                            )
                          }
                        >
                          {bi('Download PDF', 'PDF ডাউনলোড')}
                        </Button>
                      ) : (
                        <Can permission="admitcard.issue">
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={submittingId === f.id}
                            onClick={() => void handleIssueAdmit(f.id)}
                          >
                            {bi('Issue Admit Card', 'প্রবেশপত্র ইস্যু করুন')}
                          </Button>
                        </Can>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'combinations' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            {bi('Configured Subject Combinations', 'কনফিগারকৃত বিষয় কম্বিনেশনসমূহ')}
          </h2>
          {combinations.length === 0 ? (
            <p className="text-sm text-slate-500">
              {bi(
                'No subject combinations configured yet.',
                'এখনো কোনো বিষয় কম্বিনেশন কনফিগার করা হয়নি।',
              )}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {combinations.map((c) => (
                <div key={c.id} className="p-4 rounded-xl border border-slate-200 space-y-1">
                  <p className="text-xs font-mono font-bold text-brand-primary">{c.code}</p>
                  <p className="font-bold text-slate-900 text-sm">{c.name}</p>
                  <p className="text-xs text-slate-500">{c.stream}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'export' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
            <p className="font-bold">
              🛡️{' '}
              {bi(
                'Export Audit & Watermark Notice (Security Notice)',
                'এক্সপোর্ট অডিট ও ওয়াটারমার্ক নোটিশ (Security Notice)',
              )}
            </p>
            <p>
              {bi(
                'Board submission exports contain sensitive student registration data. Every download is digitally watermarked with SHA-256 hash and permanently logged in the audit trail.',
                'শিক্ষা বোর্ড এক্সপোর্টে শিক্ষার্থীদের সংবেদনশীল রেজিস্ট্রেশন তথ্য অন্তর্ভুক্ত থাকে। প্রতিটি ডাউনলোড ডিজিটাল ওয়াটারমার্কসহ স্থায়ী অডিট লগে সংরক্ষিত হয়।',
              )}
            </p>
          </div>

          <div className="max-w-md">
            <Select
              label={bi('Select Form Fill-up Window *', 'ফরম ফিলাপ উইন্ডো নির্বাচন করুন *')}
              value={selectedWindowId}
              onChange={(e) => setSelectedWindowId(e.target.value)}
              options={[
                { label: bi('-- Select Window --', '-- উইন্ডো নির্বাচন করুন --'), value: '' },
                ...windows.map((w) => ({ value: w.id, label: `${w.title} (${w.examType})` })),
              ]}
            />
          </div>

          <div className="flex gap-3">
            <Can permission="formfillup.export">
              <Button
                variant="primary"
                disabled={!selectedWindowId}
                onClick={() => handleDownloadBoardExport('CSV')}
              >
                {bi('Export Board CSV (Watermarked)', 'বোর্ড CSV এক্সপোর্ট')}
              </Button>
              <Button
                variant="outline"
                disabled={!selectedWindowId}
                onClick={() => handleDownloadBoardExport('XLSX')}
              >
                {bi('Export Board XLSX (Watermarked)', 'বোর্ড XLSX এক্সপোর্ট')}
              </Button>
            </Can>
          </div>
        </div>
      )}
    </div>
  );
}

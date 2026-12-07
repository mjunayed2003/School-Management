'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { Button, Input, Select, Textarea, Modal } from '@/components/ui/index';

type WelfareTab = 'health' | 'certificates' | 'discipline';

type CertificateTypeCode =
  | 'TESTIMONIAL'
  | 'TRANSFER_CERTIFICATE'
  | 'CHARACTER_CERTIFICATE'
  | 'BONAFIDE'
  | 'STUDY_CERTIFICATE';

interface StudentHealthRecord {
  id: string;
  studentId: string;
  bloodGroup?: string | null;
  allergies?: string | null;
  chronicConditions?: string | null;
  medications?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
}

interface HealthUpdateRequestItem {
  id: string;
  createdAt?: string;
  proposedChanges: string;
  reason?: string | null;
  status: string;
}

interface CertificateRecordItem {
  id: string;
  typeCode: CertificateTypeCode;
  status: string;
  reason?: string | null;
  certificateNumber?: string | null;
  createdAt?: string;
}

interface DisciplineNoticeItem {
  id: string;
  incidentNumber: string;
  incidentDate: string;
  title: string;
  actionTaken: string;
  followUp?: string | null;
  severity?: string;
}

const CERTIFICATE_TYPE_LABELS: Record<string, string> = {
  TRANSFER_CERTIFICATE: 'ছাড়পত্র (Transfer Certificate)',
  TESTIMONIAL: 'প্রশংসাপত্র (Testimonial)',
  CHARACTER_CERTIFICATE: 'চারিত্রিক সনদ (Character Certificate)',
  BONAFIDE: 'অধ্যয়ন প্রত্যয়নপত্র (Bonafide Certificate)',
  STUDY_CERTIFICATE: 'অধ্যয়ন সনদ (Study Certificate)',
};

function formatDate(iso?: string | null): string {
  if (!iso) return '-';
  return iso.split('T')[0] ?? iso;
}

function formatEmergencyContact(record: StudentHealthRecord): string {
  const parts: string[] = [];
  if (record.emergencyContactName) {
    const relation = record.emergencyContactRelation ? ` (${record.emergencyContactRelation})` : '';
    parts.push(`${record.emergencyContactName}${relation}`);
  }
  if (record.emergencyContactPhone) {
    parts.push(record.emergencyContactPhone);
  }
  return parts.length > 0 ? parts.join(' - ') : 'তথ্য যুক্ত করা হয়নি';
}

export default function GuardianWelfarePage() {
  const { activeChild, isLoading: isChildLoading } = usePortalChild();
  const [activeTab, setActiveTab] = useState<WelfareTab>('health');

  // Loading & Error States
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Certificate Request Form State
  const [certType, setCertType] = useState<CertificateTypeCode>('TESTIMONIAL');
  const [certPurpose, setCertPurpose] = useState('');
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [isSubmittingCert, setIsSubmittingCert] = useState(false);

  // Health Update Request Form State
  const [healthModalOpen, setHealthModalOpen] = useState(false);
  const [proposedAllergies, setProposedAllergies] = useState('');
  const [healthReason, setHealthReason] = useState('');
  const [isSubmittingHealth, setIsSubmittingHealth] = useState(false);

  // Data scoped strictly to activeChild
  const [healthRecord, setHealthRecord] = useState<StudentHealthRecord | null>(null);
  const [healthRequests, setHealthRequests] = useState<HealthUpdateRequestItem[]>([]);
  const [certificateRequests, setCertificateRequests] = useState<CertificateRecordItem[]>([]);
  const [sharedDisciplineNotices, setSharedDisciplineNotices] = useState<DisciplineNoticeItem[]>(
    [],
  );

  const loadWelfareData = useCallback(async (studentId: string) => {
    setIsLoadingData(true);
    setPageError(null);

    const [healthRes, certsRes, disciplineRes] = await Promise.allSettled([
      apiClient.get<StudentHealthRecord>(`/api/v1/health/students/${studentId}`),
      apiClient.get<{ data?: CertificateRecordItem[] } | CertificateRecordItem[]>(
        `/api/v1/certificates?studentId=${studentId}&limit=50`,
      ),
      apiClient.get<{ data?: DisciplineNoticeItem[] } | DisciplineNoticeItem[]>(
        `/api/v1/discipline?studentId=${studentId}&limit=50`,
      ),
    ]);

    const errors: string[] = [];

    if (healthRes.status === 'fulfilled') {
      setHealthRecord(healthRes.value);
    } else {
      setHealthRecord(null);
      const err = healthRes.reason;
      if (err instanceof ApiClientError && err.status !== 404) {
        errors.push(err.userMessage);
      }
    }

    if (certsRes.status === 'fulfilled') {
      const payload = certsRes.value;
      const items = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : [];
      setCertificateRequests(items);
    } else {
      setCertificateRequests([]);
      const err = certsRes.reason;
      if (err instanceof ApiClientError && err.status !== 404) {
        errors.push(err.userMessage);
      }
    }

    if (disciplineRes.status === 'fulfilled') {
      const payload = disciplineRes.value;
      const items = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : [];
      setSharedDisciplineNotices(items);
    } else {
      setSharedDisciplineNotices([]);
      const err = disciplineRes.reason;
      if (err instanceof ApiClientError && err.status !== 404) {
        errors.push(err.userMessage);
      }
    }

    if (errors.length > 0) {
      setPageError(errors[0] ?? 'তথ্য লোড করতে সমস্যা হয়েছে।');
    }

    setIsLoadingData(false);
  }, []);

  useEffect(() => {
    if (!activeChild?.id) {
      setHealthRecord(null);
      setHealthRequests([]);
      setCertificateRequests([]);
      setSharedDisciplineNotices([]);
      return;
    }
    setHealthRequests([]);
    void loadWelfareData(activeChild.id);
  }, [activeChild?.id, loadWelfareData]);

  const handleRequestCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild?.id || !certPurpose.trim()) return;

    setIsSubmittingCert(true);
    setActionError(null);
    setFeedback(null);
    try {
      const created = await apiClient.post<CertificateRecordItem>('/api/v1/certificates/requests', {
        studentId: activeChild.id,
        typeCode: certType,
        reason: certPurpose.trim(),
      });
      setCertificateRequests((prev) => [created, ...prev]);
      setCertModalOpen(false);
      setCertPurpose('');
      setFeedback('সনদপত্রের আবেদন সফলভাবে জমা হয়েছে। প্রশাসন অনুমোদন করলে অবহিত করা হবে।');
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'সনদপত্রের আবেদন জমা দিতে সমস্যা হয়েছে।',
      );
    } finally {
      setIsSubmittingCert(false);
    }
  };

  const handleRequestHealthUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild?.id || !proposedAllergies.trim() || !healthReason.trim()) return;
    if (healthReason.trim().length < 5) {
      setActionError('তথ্য পরিবর্তনের কারণ কমপক্ষে ৫ অক্ষরের হতে হবে।');
      return;
    }

    setIsSubmittingHealth(true);
    setActionError(null);
    setFeedback(null);
    try {
      const res = await apiClient.post<{ id?: string; status?: string; createdAt?: string }>(
        `/api/v1/health/students/${activeChild.id}/request-update`,
        {
          proposedChanges: {
            allergies: proposedAllergies.trim(),
          },
          reason: healthReason.trim(),
        },
      );
      const newReq: HealthUpdateRequestItem = {
        id: res?.id ?? `req-${Date.now()}`,
        createdAt: res?.createdAt ?? new Date().toISOString(),
        proposedChanges: proposedAllergies.trim(),
        reason: healthReason.trim(),
        status: res?.status ?? 'PENDING',
      };
      setHealthRequests((prev) => [newReq, ...prev]);
      setHealthModalOpen(false);
      setProposedAllergies('');
      setHealthReason('');
      setFeedback('স্বাস্থ্য তথ্য সংশোধনের আবেদন জমা হয়েছে। স্কুল স্বাস্থ্য কর্মকর্তা যাচাইপূর্বক আপডেট করবেন।');
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError
          ? err.userMessage
          : 'স্বাস্থ্য তথ্য সংশোধনের আবেদন জমা দিতে সমস্যা হয়েছে।',
      );
    } finally {
      setIsSubmittingHealth(false);
    }
  };

  if (isChildLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 text-center text-sm text-slate-500">
        শিক্ষার্থীর তথ্য লোড হচ্ছে...
      </div>
    );
  }

  if (!activeChild) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="p-8 text-center text-sm text-slate-500 bg-white rounded-2xl border border-slate-200">
          কোনো লিংককৃত শিক্ষার্থী পাওয়া যায়নি।
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            স্বাস্থ্য, সনদ ও আচরণিক বিজ্ঞপ্তি (Welfare & Certificates)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            সন্তান: <strong>{activeChild.nameBn || activeChild.nameEn || 'নির্বাচন করুন'}</strong>
          </p>
        </div>
      </div>

      {pageError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm">
          ⚠️ {pageError}
        </div>
      )}

      {actionError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm">
          ⚠️ {actionError}
        </div>
      )}

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-medium">
          ✅ {feedback}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('health')}
          className={`py-2.5 px-4 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'health'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          🏥 স্বাস্থ্য কার্ড ও আপডেট
        </button>
        <button
          onClick={() => setActiveTab('certificates')}
          className={`py-2.5 px-4 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'certificates'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          🎓 সনদপত্র আবেদন
        </button>
        <button
          onClick={() => setActiveTab('discipline')}
          className={`py-2.5 px-4 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'discipline'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          📋 আচরণিক নোটিশ ({sharedDisciplineNotices.length})
        </button>
      </div>

      {/* Tab 1: Health Record & Update Request */}
      {activeTab === 'health' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">সন্তানের বর্তমান স্বাস্থ্য প্রোফাইল</h2>
              <Button size="sm" variant="outline" onClick={() => setHealthModalOpen(true)}>
                ✏️ তথ্য সংশোধনের আবেদন
              </Button>
            </div>

            {isLoadingData ? (
              <p className="text-xs text-slate-500 py-4 text-center">স্বাস্থ্য প্রোফাইল লোড হচ্ছে...</p>
            ) : !healthRecord ? (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                এই শিক্ষার্থীর কোনো স্বাস্থ্য প্রোফাইল এখনও সংরক্ষিত হয়নি। উপরের বাটন থেকে তথ্য যুক্ত/সংশোধনের
                আবেদন করতে পারেন।
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-slate-500 font-medium">রক্তের গ্রুপ:</span>
                    <p className="text-base font-bold text-rose-600 mt-0.5">
                      🩸 {healthRecord.bloodGroup || 'অনির্ধারিত'}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-slate-500 font-medium">জরুরি অভিভাবক যোগাযোগ:</span>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {formatEmergencyContact(healthRecord)}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-950">
                  <span className="font-bold block text-amber-900">
                    ⚠️ জ্ঞাত এলার্জি সংক্রান্ত তথ্য:
                  </span>
                  <p className="mt-1 font-semibold">
                    {healthRecord.allergies || 'কোনো এলার্জি নথিভুক্ত নেই'}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Pending Health Update Requests */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900">স্বাস্থ্য তথ্য সংশোধনের আবেদনের তালিকা</h3>
            {healthRequests.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {healthRequests.map((req) => (
                  <div key={req.id} className="py-3 text-xs sm:text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-900">{req.proposedChanges}</span>
                      <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                        {req.status === 'PENDING' ? 'যাচাই চলছে (Pending)' : req.status}
                      </span>
                    </div>
                    <p className="text-slate-500 text-xs">
                      কারণ: {req.reason || '-'} • আবেদন: {formatDate(req.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">কোনো অপেক্ষমাণ আবেদন নেই।</p>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Certificate Request */}
      {activeTab === 'certificates' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex justify-between items-center">
            <div>
              <h2 className="text-base font-bold text-slate-900">সনদপত্র ও প্রত্যয়ন আবেদন</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                সন্তানের জন্য প্রশংসাপত্র বা ছাড়পত্রের জন্য সরাসরি আবেদন করুন।
              </p>
            </div>
            <Button variant="primary" onClick={() => setCertModalOpen(true)}>
              + নতুন সনদ আবেদন
            </Button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-slate-100 font-semibold text-sm text-slate-900">
              আবেদনসমূহের ইতিহাস
            </div>

            {isLoadingData ? (
              <p className="p-6 text-center text-xs text-slate-500">সনদের তালিকা লোড হচ্ছে...</p>
            ) : certificateRequests.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                এখনও কোনো সনদপত্রের আবেদন করা হয়নি।
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {certificateRequests.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 sm:p-6 flex justify-between items-center text-xs sm:text-sm"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {CERTIFICATE_TYPE_LABELS[c.typeCode] ?? c.typeCode}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        উদ্দেশ্য: {c.reason || '-'} • তারিখ: {formatDate(c.createdAt)}
                      </p>
                      {c.certificateNumber && (
                        <p className="text-xs font-mono font-bold text-brand-primary mt-1">
                          সনদ নং: {c.certificateNumber}
                        </p>
                      )}
                    </div>
                    <div>
                      {c.status === 'ISSUED' ? (
                        <span className="inline-flex px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                          ইস্যুকৃত (Issued)
                        </span>
                      ) : c.status === 'REVOKED' ? (
                        <span className="inline-flex px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                          বাতিল (Revoked)
                        </span>
                      ) : (
                        <span className="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                          প্রক্রিয়াধীন ({c.status})
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Shared Discipline Notices */}
      {activeTab === 'discipline' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            ℹ️ শুধুমাত্র বিদ্যালয় কর্তৃপক্ষ কর্তৃক আপনার সাথে শেয়ারকৃত প্রাতিষ্ঠানিক আচরণিক নোটিশসমূহ এখানে
            প্রদর্শিত হচ্ছে। অভ্যন্তরীণ স্টাফ নোট কখনোই প্রকাশিত হয় না।
          </div>

          {isLoadingData ? (
            <p className="p-6 text-center text-xs text-slate-500">আচরণিক নোটিশ লোড হচ্ছে...</p>
          ) : sharedDisciplineNotices.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
              কোনো আচরণিক নোটিশ নেই।
            </div>
          ) : (
            sharedDisciplineNotices.map((n) => (
              <div
                key={n.id}
                className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono text-xs text-brand-primary font-bold">
                      {n.incidentNumber}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{n.title}</h3>
                    <span className="text-xs text-slate-400">
                      তারিখ: {formatDate(n.incidentDate)}
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800">
                    সতর্কবার্তা
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs sm:text-sm space-y-1">
                  <span className="font-semibold text-slate-700">গৃহীত পদক্ষেপ:</span>
                  <p className="text-slate-800">{n.actionTaken}</p>
                </div>

                {n.followUp && (
                  <p className="text-xs text-slate-500">
                    <strong>ফলো-আপ:</strong> {n.followUp}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Certificate Request Modal */}
      {certModalOpen && (
        <Modal
          isOpen={certModalOpen}
          onClose={() => setCertModalOpen(false)}
          title="নতুন সনদপত্রের আবেদন"
        >
          <form onSubmit={(e) => void handleRequestCertificate(e)} className="space-y-4">
            <Select
              label="সনদের ধরন নির্বাচন *"
              value={certType}
              onChange={(e) => setCertType(e.target.value as CertificateTypeCode)}
              options={[
                { label: 'প্রশংসাপত্র (Testimonial)', value: 'TESTIMONIAL' },
                { label: 'ছাড়পত্র (Transfer Certificate / TC)', value: 'TRANSFER_CERTIFICATE' },
                { label: 'চারিত্রিক সনদ (Character Certificate)', value: 'CHARACTER_CERTIFICATE' },
                { label: 'অধ্যয়নরত প্রত্যয়নপত্র (Bonafide Certificate)', value: 'BONAFIDE' },
              ]}
            />
            <Textarea
              label="আবেদনের সুনির্দিষ্ট উদ্দেশ্য / কারণ *"
              placeholder="যেমন: অন্য শিক্ষাপ্রতিষ্ঠানে ভর্তি বা পাসপোর্ট আবেদনের জন্য..."
              value={certPurpose}
              onChange={(e) => setCertPurpose(e.target.value)}
              rows={3}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" type="button" onClick={() => setCertModalOpen(false)}>
                বাতিল
              </Button>
              <Button type="submit" variant="primary" isLoading={isSubmittingCert}>
                আবেদন জমা দিন
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Health Update Request Modal */}
      {healthModalOpen && (
        <Modal
          isOpen={healthModalOpen}
          onClose={() => setHealthModalOpen(false)}
          title="স্বাস্থ্য তথ্য সংশোধনের আবেদন"
        >
          <form onSubmit={(e) => void handleRequestHealthUpdate(e)} className="space-y-4">
            <Textarea
              label="প্রস্তাবিত নতুন তথ্য / এলার্জি *"
              placeholder="যেমন: সম্প্রতি অ্যালার্জি টেস্টে চিনাবাদাম ছাড়াও ডিমে অ্যালার্জি ধরা পড়েছে..."
              value={proposedAllergies}
              onChange={(e) => setProposedAllergies(e.target.value)}
              rows={3}
              required
            />
            <Input
              label="তথ্য পরিবর্তনের কারণ বা রেফারেন্স *"
              placeholder="যেমন: ডাক্তারের পরামর্শ অনুযায়ী..."
              value={healthReason}
              onChange={(e) => setHealthReason(e.target.value)}
              required
            />
            <p className="text-[11px] text-slate-500">
              🔒 আপনার আবেদনটি বিদ্যালয়ের স্বাস্থ্য কর্মকর্তার অনুমোদনের পর সন্তানের স্থায়ী রেকর্ডে যুক্ত হবে।
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" type="button" onClick={() => setHealthModalOpen(false)}>
                বাতিল
              </Button>
              <Button type="submit" variant="primary" isLoading={isSubmittingHealth}>
                আবেদন প্রেরণ করুন
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

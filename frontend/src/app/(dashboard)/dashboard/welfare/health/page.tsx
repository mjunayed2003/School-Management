'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Textarea, Modal } from '@/components/ui/index';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface StudentDirectoryItem {
  id: string;
  studentCode?: string;
  nameEn?: string;
  nameBn?: string;
  rollNumber?: string | number | null;
  bloodGroup?: string | null;
}

interface EmergencyHealthSummary {
  studentId: string;
  studentName: string;
  allergies: string | null;
  bloodGroup: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
}

interface FullHealthRecordForm {
  studentId: string;
  studentName: string;
  bloodGroup: string;
  allergies: string;
  chronicConditions: string;
  medications: string;
  vaccinationRecords: string;
  disabilitiesSpecialNeeds: string;
  doctorInfo: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
}

interface HealthRequestItem {
  id: string;
  studentId: string;
  studentName: string;
  requestedByName: string;
  proposedChanges: Record<string, unknown>;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNotes?: string | null;
  createdAt: string;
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

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

export default function HealthRecordsPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'emergency' | 'editor' | 'requests'>('emergency');
  const [searchQuery, setSearchQuery] = useState('');

  const [students, setStudents] = useState<StudentDirectoryItem[]>([]);
  const [emergencyCards, setEmergencyCards] = useState<Record<string, EmergencyHealthSummary>>({});
  const [loadingEmergencyId, setLoadingEmergencyId] = useState<string | null>(null);
  const [guardianRequests, setGuardianRequests] = useState<HealthRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ en: string; bn: string } | null>(null);

  const [selectedStudentForEdit, setSelectedStudentForEdit] = useState<FullHealthRecordForm | null>(
    null,
  );
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stuRes, reqRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/students?limit=100'),
        apiClient.get<unknown>('/api/v1/health/requests?limit=50').catch(() => []),
      ]);
      setStudents(unwrapArray<StudentDirectoryItem>(stuRes));
      setGuardianRequests(unwrapArray<HealthRequestItem>(reqRes));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load student directory'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => {
      const name = `${s.nameBn ?? ''} ${s.nameEn ?? ''}`.toLowerCase();
      const code = (s.studentCode ?? '').toLowerCase();
      const roll = String(s.rollNumber ?? '').toLowerCase();
      return name.includes(q) || code.includes(q) || roll.includes(q);
    });
  }, [students, searchQuery]);

  const handleLoadEmergencyCard = async (studentId: string) => {
    setLoadingEmergencyId(studentId);
    setError(null);
    try {
      const summary = await apiClient.get<EmergencyHealthSummary>(
        `/api/v1/health/students/${encodeURIComponent(studentId)}/emergency-summary`,
      );
      setEmergencyCards((prev) => ({ ...prev, [studentId]: summary }));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load emergency health card'));
    } finally {
      setLoadingEmergencyId(null);
    }
  };

  const handleOpenFullEditor = async (student: StudentDirectoryItem) => {
    const displayName = student.nameBn || student.nameEn || student.studentCode || 'Student';
    setLoadingEditId(student.id);
    setError(null);
    try {
      const record = await apiClient.get<{
        bloodGroup?: string | null;
        allergies?: string | null;
        chronicConditions?: string | null;
        medications?: string | null;
        vaccinationRecords?: string | null;
        disabilitiesSpecialNeeds?: string | null;
        doctorInfo?: string | null;
        emergencyContactName?: string | null;
        emergencyContactPhone?: string | null;
        emergencyContactRelation?: string | null;
      }>(`/api/v1/health/students/${encodeURIComponent(student.id)}?reasonCode=CARE`);

      setSelectedStudentForEdit({
        studentId: student.id,
        studentName: displayName,
        bloodGroup: record.bloodGroup ?? student.bloodGroup ?? '',
        allergies: record.allergies ?? '',
        chronicConditions: record.chronicConditions ?? '',
        medications: record.medications ?? '',
        vaccinationRecords: record.vaccinationRecords ?? '',
        disabilitiesSpecialNeeds: record.disabilitiesSpecialNeeds ?? '',
        doctorInfo: record.doctorInfo ?? '',
        emergencyContactName: record.emergencyContactName ?? '',
        emergencyContactPhone: record.emergencyContactPhone ?? '',
        emergencyContactRelation: record.emergencyContactRelation ?? '',
      });
    } catch {
      // No existing health record yet — open blank editor to create via PUT upsert
      setSelectedStudentForEdit({
        studentId: student.id,
        studentName: displayName,
        bloodGroup: student.bloodGroup ?? '',
        allergies: '',
        chronicConditions: '',
        medications: '',
        vaccinationRecords: '',
        disabilitiesSpecialNeeds: '',
        doctorInfo: '',
        emergencyContactName: '',
        emergencyContactPhone: '',
        emergencyContactRelation: '',
      });
    } finally {
      setLoadingEditId(null);
    }
  };

  const handleSaveHealthRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForEdit) return;

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const payload: Record<string, string> = {};
      if (selectedStudentForEdit.bloodGroup.trim())
        payload.bloodGroup = selectedStudentForEdit.bloodGroup.trim();
      if (selectedStudentForEdit.allergies.trim())
        payload.allergies = selectedStudentForEdit.allergies.trim();
      if (selectedStudentForEdit.chronicConditions.trim())
        payload.chronicConditions = selectedStudentForEdit.chronicConditions.trim();
      if (selectedStudentForEdit.medications.trim())
        payload.medications = selectedStudentForEdit.medications.trim();
      if (selectedStudentForEdit.vaccinationRecords.trim())
        payload.vaccinationRecords = selectedStudentForEdit.vaccinationRecords.trim();
      if (selectedStudentForEdit.disabilitiesSpecialNeeds.trim())
        payload.disabilitiesSpecialNeeds = selectedStudentForEdit.disabilitiesSpecialNeeds.trim();
      if (selectedStudentForEdit.doctorInfo.trim())
        payload.doctorInfo = selectedStudentForEdit.doctorInfo.trim();
      if (selectedStudentForEdit.emergencyContactName.trim())
        payload.emergencyContactName = selectedStudentForEdit.emergencyContactName.trim();
      if (selectedStudentForEdit.emergencyContactPhone.trim())
        payload.emergencyContactPhone = selectedStudentForEdit.emergencyContactPhone.trim();
      if (selectedStudentForEdit.emergencyContactRelation.trim())
        payload.emergencyContactRelation = selectedStudentForEdit.emergencyContactRelation.trim();

      await apiClient.put(
        `/api/v1/health/students/${encodeURIComponent(selectedStudentForEdit.studentId)}`,
        payload,
      );

      setFeedback({
        en: `Health record for ${selectedStudentForEdit.studentName} encrypted and saved successfully!`,
        bn: `${selectedStudentForEdit.studentName}-এর স্বাস্থ্য রেকর্ড সফলভাবে এনক্রিপ্ট ও সংরক্ষণ করা হয়েছে!`,
      });
      const editedId = selectedStudentForEdit.studentId;
      setSelectedStudentForEdit(null);
      if (emergencyCards[editedId]) {
        await handleLoadEmergencyCard(editedId);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save health record'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewRequest = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post(`/api/v1/health/requests/${encodeURIComponent(id)}/review`, {
        status,
      });
      setFeedback({
        en:
          status === 'APPROVED'
            ? 'Guardian update request approved and merged into the encrypted health record.'
            : 'Guardian update request rejected.',
        bn:
          status === 'APPROVED'
            ? 'অভিভাবকের তথ্য সংশোধনের আবেদন অনুমোদিত হয়েছে এবং এনক্রিপ্টেড রেকর্ডে সংযুক্ত হয়েছে।'
            : 'অভিভাবকের আবেদন প্রত্যাখ্যান করা হয়েছে।',
      });
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to review health update request'));
    } finally {
      setSubmitting(false);
    }
  };

  const pendingRequestCount = guardianRequests.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint="/api/v1/students?limit=100"
        label="Student Health Directory API"
      />

      {/* Audit Access Notice Banner */}
      <SensitiveAccessNotice
        moduleName={bi('Health & Medical', 'স্বাস্থ্য ও চিকিৎসা (Health Records)')}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {bi(
              'Student Health & Emergency Medical Cards',
              'শিক্ষার্থী স্বাস্থ্য ও জরুরি চিকিৎসা কার্ড (Health Records)',
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Emergency allergy & blood group preview, full nurse/doctor clinical records, and guardian update queue.',
              'জরুরি এলার্জি ও রক্তের গ্রুপ প্রিভিউ, নার্স/ডাক্তার কর্তৃক সম্পূর্ণ রেকর্ড ও অভিভাবকের আপডেট কিউ।',
            )}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={activeTab === 'emergency' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('emergency')}
          >
            {bi('🚨 Emergency Summary Cards', '🚨 জরুরি সারাংশ কার্ড (Emergency)')}
          </Button>
          <Can permission="health.write">
            <Button
              variant={activeTab === 'editor' ? 'primary' : 'outline'}
              onClick={() => setActiveTab('editor')}
            >
              {bi('📋 Full Record Editor (Staff Only)', '📋 সম্পূর্ণ রেকর্ড এডিটর (Staff Only)')}
            </Button>
            <Button
              variant={activeTab === 'requests' ? 'primary' : 'outline'}
              onClick={() => setActiveTab('requests')}
            >
              {bi(
                `Guardian Requests (${pendingRequestCount})`,
                `অভিভাবক আবেদন (${pendingRequestCount})`,
              )}
            </Button>
          </Can>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          ⚠️ {error}
        </div>
      )}

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {bi(feedback.en, feedback.bn)}
        </div>
      )}

      {/* Tab 1: Emergency Summary Card (Audited On-Demand Triage) */}
      {activeTab === 'emergency' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-start sm:items-end justify-between">
            <div className="w-full sm:w-80">
              <Input
                label={bi('Search Student (Name / Code / Roll)', 'শিক্ষার্থী খুঁজুন (নাম / কোড / রোল)')}
                placeholder={bi('Search by roll, code, or name...', 'রোল, কোড বা নাম দিয়ে খুঁজুন...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <p className="text-xs text-slate-500">
              {bi(
                '⚡ Each emergency card view is audited in the welfare access log (allergies & emergency contacts only).',
                '⚡ প্রতিটি জরুরি কার্ড দেখা ওয়েলফেয়ার অডিট লগে রেকর্ড হয় (শুধু এলার্জি ও জরুরি যোগাযোগ)।',
              )}
            </p>
          </div>

          {loading ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
              {bi('Loading students...', 'শিক্ষার্থী তালিকা লোড হচ্ছে...')}
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
              {bi('No students found.', 'কোনো শিক্ষার্থী পাওয়া যায়নি।')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredStudents.map((stu) => {
                const displayName = stu.nameBn || stu.nameEn || stu.studentCode || 'Student';
                const card = emergencyCards[stu.id];
                const isLoadingCard = loadingEmergencyId === stu.id;

                return (
                  <div
                    key={stu.id}
                    className="bg-white rounded-2xl border-2 border-slate-200 hover:border-brand-primary/40 p-5 shadow-xs space-y-4 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{displayName}</h3>
                        <p className="text-xs text-slate-500 font-medium">
                          {stu.studentCode ? `${bi('ID:', 'আইডি:')} ${stu.studentCode}` : ''}
                          {stu.rollNumber ? ` • ${bi('Roll:', 'রোল:')} #${stu.rollNumber}` : ''}
                        </p>
                      </div>
                      <div className="px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-bold text-sm flex items-center gap-1">
                        🩸 {card?.bloodGroup || stu.bloodGroup || 'N/A'}
                      </div>
                    </div>

                    {card ? (
                      <>
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                          <span className="text-[11px] font-bold text-amber-900 uppercase flex items-center gap-1">
                            {bi('⚠️ Emergency Allergy Alert:', '⚠️ জরুরি এলার্জি সতর্কতা:')}
                          </span>
                          <p className="text-sm font-semibold text-amber-950 mt-1 leading-snug">
                            {card.allergies ||
                              bi('No known allergies recorded', 'কোনো এলার্জি নথিভুক্ত নেই')}
                          </p>
                        </div>

                        <div className="pt-1">
                          <p className="text-xs text-slate-500 mb-1 font-medium">
                            {bi('Emergency Guardian Contact:', 'জরুরি অভিভাবক যোগাযোগ:')}{' '}
                            <strong>
                              {card.emergencyContactName || bi('Not set', 'সংযুক্ত নয়')}
                            </strong>
                            {card.emergencyContactRelation
                              ? ` (${card.emergencyContactRelation})`
                              : ''}
                          </p>
                          {card.emergencyContactPhone ? (
                            <a
                              href={`tel:${card.emergencyContactPhone}`}
                              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition-colors"
                            >
                              {bi('📞 Call Now:', '📞 কল করুন:')} {card.emergencyContactPhone}
                            </a>
                          ) : (
                            <p className="text-xs text-slate-400">
                              {bi(
                                'No emergency phone number on file.',
                                'কোনো জরুরি ফোন নম্বর সংরক্ষিত নেই।',
                              )}
                            </p>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="pt-1">
                        <Button
                          variant="outline"
                          className="w-full"
                          disabled={isLoadingCard}
                          onClick={() => void handleLoadEmergencyCard(stu.id)}
                        >
                          {isLoadingCard
                            ? bi('Decrypting Emergency Card...', 'জরুরি কার্ড লোড হচ্ছে...')
                            : bi('🚨 Load Emergency Card (Audited)', '🚨 জরুরি কার্ড দেখুন (অডিটেড)')}
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Full Health Record Editor (Restricted to Nurse/Principal/Admin) */}
      {activeTab === 'editor' && (
        <Can
          permission="health.write"
          fallback={
            <div className="p-8 text-center text-rose-600 bg-rose-50 rounded-2xl border border-rose-200 text-sm font-semibold">
              {bi(
                '🔒 Full health records are accessible only to authorized health officers and administration.',
                '🔒 সম্পূর্ণ স্বাস্থ্য রেকর্ড শুধুমাত্র অনুমোদিত স্বাস্থ্য কর্মকর্তা ও প্রশাসন দ্বারা প্রবেশযোগ্য।',
              )}
            </div>
          }
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {bi(
                    'Full Clinical Health Record Register',
                    'সম্পূর্ণ ক্লিনিক্যাল হেলথ রেকর্ড রেজিস্টার',
                  )}
                </h2>
                <p className="text-xs text-slate-500">
                  {bi(
                    'All allergies, chronic conditions, medications, and doctor details are encrypted with AES-256-GCM.',
                    'সকল এলার্জি, দীর্ঘমেয়াদী রোগ, ওষুধ ও চিকিৎসকের তথ্য AES-256-GCM দ্বারা এনক্রিপ্ট থাকে।',
                  )}
                </p>
              </div>
              <div className="w-full sm:w-64">
                <Input
                  label={bi('Filter Students', 'শিক্ষার্থী ফিল্টার')}
                  placeholder={bi('Search name or ID...', 'নাম বা আইডি খুঁজুন...')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left rtl:text-right border-collapse text-sm">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                  <tr>
                    <th className="py-3 px-4">{bi('Student ID', 'শিক্ষার্থী আইডি')}</th>
                    <th className="py-3 px-4">{bi('Student Name', 'শিক্ষার্থীর নাম')}</th>
                    <th className="py-3 px-4">{bi('Blood Group', 'রক্তের গ্রুপ')}</th>
                    <th className="py-3 px-4 text-center">
                      {bi('Clinical Record', 'ক্লিনিক্যাল রেকর্ড')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {filteredStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-bold text-brand-primary">
                        {s.studentCode || s.id.slice(0, 8)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {s.nameBn || s.nameEn || 'Student'}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">{s.bloodGroup || '—'}</td>
                      <td className="py-3 px-4 text-center">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={loadingEditId === s.id}
                          onClick={() => void handleOpenFullEditor(s)}
                        >
                          {loadingEditId === s.id
                            ? bi('Decrypting...', 'লোড হচ্ছে...')
                            : bi('Open & Edit Record ✏️', 'রেকর্ড খুলুন ও সম্পাদনা করুন ✏️')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 3: Guardian Update Requests */}
      {activeTab === 'requests' && (
        <Can permission="health.write">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                {bi(
                  'Guardian Health Information Update Requests',
                  'অভিভাবকের স্বাস্থ্য তথ্য সংশোধনের আবেদনসমূহ',
                )}
              </h2>
              <p className="text-xs text-slate-500">
                {bi(
                  'Information submitted by guardians is not added directly to the database; it updates only after verification and approval by health staff.',
                  'অভিভাবকের পাঠানো তথ্য সরাসরি ডাটাবেজে যুক্ত হয় না; স্বাস্থ্য স্টাফদের যাচাই ও অনুমোদনের পরই আপডেট হবে।',
                )}
              </p>
            </div>

            {guardianRequests.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {bi(
                  'No guardian health update requests submitted yet.',
                  'এখনো কোনো অভিভাবকের স্বাস্থ্য তথ্য সংশোধনের আবেদন জমা পড়েনি।',
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {guardianRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-6 flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900">{req.studentName}</span>
                        <span className="text-xs text-slate-500">
                          ({req.requestedByName} • {req.createdAt.split('T')[0]})
                        </span>
                      </div>
                      {Object.keys(req.proposedChanges).length > 0 && (
                        <div className="text-xs text-amber-900 bg-amber-50 p-2.5 rounded-lg border border-amber-200 space-y-1">
                          {Object.entries(req.proposedChanges).map(([k, v]) => (
                            <p key={k}>
                              <strong className="capitalize">{k}:</strong> {String(v)}
                            </p>
                          ))}
                        </div>
                      )}
                      {req.reviewNotes && (
                        <p className="text-xs text-slate-600">
                          {bi('Reason / Notes:', 'কারণ / নোট:')} {req.reviewNotes}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      {req.status === 'PENDING' ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={submitting}
                            onClick={() => void handleReviewRequest(req.id, 'REJECTED')}
                          >
                            {bi('Reject', 'প্রত্যাখ্যান')}
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={submitting}
                            onClick={() => void handleReviewRequest(req.id, 'APPROVED')}
                          >
                            {bi('Approve & Update Record', 'অনুমোদন ও রেকর্ড আপডেট')}
                          </Button>
                        </>
                      ) : (
                        <span
                          className={`text-xs font-bold px-3 py-1 rounded-full border ${
                            req.status === 'APPROVED'
                              ? 'text-emerald-600 bg-emerald-50 border-emerald-200'
                              : 'text-rose-600 bg-rose-50 border-rose-200'
                          }`}
                        >
                          {req.status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Can>
      )}

      {/* Edit Health Profile Modal */}
      {selectedStudentForEdit && (
        <Modal
          isOpen={!!selectedStudentForEdit}
          onClose={() => setSelectedStudentForEdit(null)}
          title={bi(
            `Edit Health Record: ${selectedStudentForEdit.studentName}`,
            `স্বাস্থ্য রেকর্ড সম্পাদন: ${selectedStudentForEdit.studentName}`,
          )}
        >
          <form onSubmit={(e) => void handleSaveHealthRecord(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label={bi('Blood Group', 'রক্তের গ্রুপ')}
                value={selectedStudentForEdit.bloodGroup}
                onChange={(e) =>
                  setSelectedStudentForEdit({
                    ...selectedStudentForEdit,
                    bloodGroup: e.target.value,
                  })
                }
                options={[
                  {
                    label: bi('-- Select Blood Group --', '-- রক্তের গ্রুপ নির্বাচন করুন --'),
                    value: '',
                  },
                  { label: 'A+ (A Positive)', value: 'A+' },
                  { label: 'A- (A Negative)', value: 'A-' },
                  { label: 'B+ (B Positive)', value: 'B+' },
                  { label: 'B- (B Negative)', value: 'B-' },
                  { label: 'O+ (O Positive)', value: 'O+' },
                  { label: 'O- (O Negative)', value: 'O-' },
                  { label: 'AB+ (AB Positive)', value: 'AB+' },
                  { label: 'AB- (AB Negative)', value: 'AB-' },
                ]}
              />
              <Input
                label={bi('Emergency Contact Name', 'জরুরি যোগাযোগের নাম')}
                placeholder={bi('e.g., Md. Rafiqul Islam', 'যেমন: মোঃ রফিকুল ইসলাম')}
                value={selectedStudentForEdit.emergencyContactName}
                onChange={(e) =>
                  setSelectedStudentForEdit({
                    ...selectedStudentForEdit,
                    emergencyContactName: e.target.value,
                  })
                }
              />
              <Input
                label={bi('Emergency Phone Number', 'জরুরি ফোন নম্বর')}
                placeholder="017XXXXXXXX"
                value={selectedStudentForEdit.emergencyContactPhone}
                onChange={(e) =>
                  setSelectedStudentForEdit({
                    ...selectedStudentForEdit,
                    emergencyContactPhone: e.target.value,
                  })
                }
              />
              <Input
                label={bi('Relationship', 'সম্পর্ক')}
                placeholder={bi('e.g., Father / Mother', 'যেমন: পিতা / মাতা')}
                value={selectedStudentForEdit.emergencyContactRelation}
                onChange={(e) =>
                  setSelectedStudentForEdit({
                    ...selectedStudentForEdit,
                    emergencyContactRelation: e.target.value,
                  })
                }
              />
            </div>

            <Textarea
              label={bi('Allergy Information (Encrypted)', 'এলার্জি সংক্রান্ত তথ্য (এনক্রিপ্টেড)')}
              value={selectedStudentForEdit.allergies}
              onChange={(e) =>
                setSelectedStudentForEdit({
                  ...selectedStudentForEdit,
                  allergies: e.target.value,
                })
              }
              rows={2}
            />

            <Textarea
              label={bi(
                'Chronic Conditions (Encrypted)',
                'দীর্ঘমেয়াদী রোগসমূহ (Chronic Conditions - এনক্রিপ্টেড)',
              )}
              value={selectedStudentForEdit.chronicConditions}
              onChange={(e) =>
                setSelectedStudentForEdit({
                  ...selectedStudentForEdit,
                  chronicConditions: e.target.value,
                })
              }
              rows={2}
            />

            <Textarea
              label={bi('Regular or Required Medications', 'নিয়মিত বা প্রয়োজনীয় ওষুধ (Medications)')}
              value={selectedStudentForEdit.medications}
              onChange={(e) =>
                setSelectedStudentForEdit({
                  ...selectedStudentForEdit,
                  medications: e.target.value,
                })
              }
              rows={2}
            />

            <Textarea
              label={bi('Vaccination Records (Encrypted)', 'টিকাদান রেকর্ড (এনক্রিপ্টেড)')}
              value={selectedStudentForEdit.vaccinationRecords}
              onChange={(e) =>
                setSelectedStudentForEdit({
                  ...selectedStudentForEdit,
                  vaccinationRecords: e.target.value,
                })
              }
              rows={2}
            />

            <Textarea
              label={bi(
                'Disabilities / Special Needs (Encrypted)',
                'বিশেষ চাহিদা / প্রতিবন্ধকতা (এনক্রিপ্টেড)',
              )}
              value={selectedStudentForEdit.disabilitiesSpecialNeeds}
              onChange={(e) =>
                setSelectedStudentForEdit({
                  ...selectedStudentForEdit,
                  disabilitiesSpecialNeeds: e.target.value,
                })
              }
              rows={2}
            />

            <Input
              label={bi('Primary Physician & Clinic', 'প্রাথমিক চিকিৎসক ও ক্লিনিক')}
              value={selectedStudentForEdit.doctorInfo}
              onChange={(e) =>
                setSelectedStudentForEdit({
                  ...selectedStudentForEdit,
                  doctorInfo: e.target.value,
                })
              }
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => setSelectedStudentForEdit(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Encrypting & Saving...', 'এনক্রিপ্ট ও সংরক্ষণ হচ্ছে...')
                  : bi('🔒 Encrypt & Save', '🔒 এনক্রিপ্ট ও সংরক্ষণ করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

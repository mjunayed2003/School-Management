'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  LockIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { HealthEditModal } from './_components/HealthEditModal';
import { HealthEditorTab } from './_components/HealthEditorTab';
import { HealthEmergencyTab } from './_components/HealthEmergencyTab';
import { HealthRequestsTab } from './_components/HealthRequestsTab';
import { HealthSummaryCards } from './_components/HealthSummaryCards';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  extractArray,
  type EmergencyHealthSummary,
  type FullHealthRecordForm,
  type HealthRequestItem,
  type HealthTab,
  type StudentDirectoryItem,
} from './_components/types';

export default function HealthRecordsPage() {
  const { bi } = useDashboardI18n();
  const { hasPermission } = useAuth();
  const canAccessModule =
    hasPermission('health.read') ||
    hasPermission('health.emergency') ||
    hasPermission('health.write') ||
    hasPermission('student.read');
  const canWrite = hasPermission('health.write');

  const [activeTab, setActiveTab] = useState<HealthTab>('emergency');
  const [searchQuery, setSearchQuery] = useState('');

  const [students, setStudents] = useState<StudentDirectoryItem[]>([]);
  const [emergencyCards, setEmergencyCards] = useState<Record<string, EmergencyHealthSummary>>({});
  const [loadingEmergencyId, setLoadingEmergencyId] = useState<string | null>(null);
  const [guardianRequests, setGuardianRequests] = useState<HealthRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [selectedStudentForEdit, setSelectedStudentForEdit] = useState<FullHealthRecordForm | null>(
    null,
  );
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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
    if (!canAccessModule) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [stuRes, reqRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/students?limit=100'),
        canWrite
          ? apiClient.get<unknown>('/api/v1/health/requests?limit=50').catch(() => [])
          : Promise.resolve([]),
      ]);
      setStudents(extractArray<StudentDirectoryItem>(stuRes));
      setGuardianRequests(extractArray<HealthRequestItem>(reqRes));
    } catch (err) {
      setError(
        errMsg(err, bi('Failed to load student directory', 'শিক্ষার্থী তালিকা লোড ব্যর্থ হয়েছে')),
      );
    } finally {
      setLoading(false);
    }
  }, [bi, canAccessModule, canWrite, errMsg]);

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
        { bypassCache: true },
      );
      setEmergencyCards((prev) => ({ ...prev, [studentId]: summary }));
    } catch (err) {
      setError(
        errMsg(err, bi('Failed to load emergency health card', 'জরুরি স্বাস্থ্য কার্ড লোড ব্যর্থ হয়েছে')),
      );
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
      }>(`/api/v1/health/students/${encodeURIComponent(student.id)}?reasonCode=CARE`, {
        bypassCache: true,
      });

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
    } catch (err) {
      // Only open a blank initial record when none exists yet (404)
      if (err instanceof ApiClientError && err.status !== 404) {
        setError(err.userMessage);
      } else {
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
      }
    } finally {
      setLoadingEditId(null);
    }
  };

  const handleSaveHealthRecord = async (form: FullHealthRecordForm) => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.put(`/api/v1/health/students/${encodeURIComponent(form.studentId)}`, {
        bloodGroup: form.bloodGroup.trim(),
        allergies: form.allergies.trim(),
        chronicConditions: form.chronicConditions.trim(),
        medications: form.medications.trim(),
        vaccinationRecords: form.vaccinationRecords.trim(),
        disabilitiesSpecialNeeds: form.disabilitiesSpecialNeeds.trim(),
        doctorInfo: form.doctorInfo.trim(),
        emergencyContactName: form.emergencyContactName.trim(),
        emergencyContactPhone: form.emergencyContactPhone.trim(),
        emergencyContactRelation: form.emergencyContactRelation.trim(),
      });

      setSuccess(
        bi(
          `Health record for ${form.studentName} encrypted and saved.`,
          `${form.studentName}-এর স্বাস্থ্য রেকর্ড এনক্রিপ্ট ও সংরক্ষণ সম্পন্ন হয়েছে।`,
        ),
      );
      setSelectedStudentForEdit(null);
      if (emergencyCards[form.studentId]) {
        await handleLoadEmergencyCard(form.studentId);
      }
    } catch (err) {
      setError(errMsg(err, bi('Failed to save health record', 'স্বাস্থ্য রেকর্ড সংরক্ষণ ব্যর্থ হয়েছে')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewRequest = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post(`/api/v1/health/requests/${encodeURIComponent(id)}/review`, { status });
      setSuccess(
        bi(
          status === 'APPROVED'
            ? 'Guardian update request approved and merged.'
            : 'Guardian update request rejected.',
          status === 'APPROVED'
            ? 'অভিভাবকের আবেদন অনুমোদন ও রেকর্ডে সংযুক্ত হয়েছে।'
            : 'অভিভাবকের আবেদন প্রত্যাখ্যান করা হয়েছে।',
        ),
      );
      await loadData();
    } catch (err) {
      setError(errMsg(err, bi('Failed to review health request', 'আবেদন পর্যালোচনা ব্যর্থ হয়েছে')));
    } finally {
      setSubmitting(false);
    }
  };

  const pendingRequestCount = guardianRequests.filter((r) => r.status === 'PENDING').length;

  return (
    <Can
      anyPermissions={['health.read', 'health.emergency', 'health.write', 'student.read']}
      fallback={
        <div className={`${CARD_CLASS} p-8 text-center space-y-2`}>
          <LockIcon className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            {bi('Health Records Access Restricted', 'স্বাস্থ্য রেকর্ড অ্যাক্সেস সংরক্ষিত')}
          </h2>
          <p className="text-xs text-slate-500">
            {bi(
              'You do not have permission to view student emergency or clinical health records.',
              'শিক্ষার্থীদের জরুরি বা ক্লিনিক্যাল স্বাস্থ্য রেকর্ড দেখার অনুমতি আপনার অ্যাকাউন্টে নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        <SensitiveAccessNotice
          moduleName={bi('Health & Medical', 'স্বাস্থ্য ও চিকিৎসা (Health Records)')}
        />

        {/* Header */}
        <div
          className={`${CARD_CLASS} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/25 flex items-center justify-center text-[#2E7D32] shrink-0">
              <ShieldCheckIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi(
                  'Student Health & Emergency Medical Cards',
                  'শিক্ষার্থী স্বাস্থ্য ও জরুরি চিকিৎসা কার্ড',
                )}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Emergency allergy & contact triage, encrypted clinical records, and guardian update approvals.',
                  'জরুরি এলার্জি ও যোগাযোগ কার্ড, এনক্রিপ্টেড ক্লিনিক্যাল রেকর্ড এবং অভিভাবক আপডেট অনুমোদন।',
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              clearApiCache('/api/v1/health');
              clearApiCache('/api/v1/students');
              void loadData();
            }}
            className={OUTLINE_BTN_CLASS}
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        <HealthSummaryCards
          studentsCount={students.length}
          loadedEmergencyCount={Object.keys(emergencyCards).length}
          pendingRequestsCount={pendingRequestCount}
          canWrite={canWrite}
          bi={bi}
        />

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
            onClick={() => setActiveTab('emergency')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'emergency'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <AlertTriangleIcon className="w-4 h-4" />
            {bi('Emergency Summary Cards', 'জরুরি সারাংশ কার্ড')}
          </button>

          <Can permission="health.write">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'editor'
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <FileTextIcon className="w-4 h-4" />
              {bi('Full Record Editor', 'সম্পূর্ণ রেকর্ড এডিটর')}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'requests'
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <CheckCircleIcon className="w-4 h-4" />
              {bi(
                `Guardian Requests (${pendingRequestCount})`,
                `অভিভাবক আবেদন (${pendingRequestCount})`,
              )}
            </button>
          </Can>
        </div>

        {/* Active View */}
        {activeTab === 'emergency' && (
          <HealthEmergencyTab
            students={filteredStudents}
            searchQuery={searchQuery}
            loading={loading}
            loadingEmergencyId={loadingEmergencyId}
            emergencyCards={emergencyCards}
            onSearchChange={setSearchQuery}
            onLoadEmergencyCard={handleLoadEmergencyCard}
            bi={bi}
          />
        )}

        {activeTab === 'editor' && (
          <Can permission="health.write">
            <HealthEditorTab
              students={filteredStudents}
              searchQuery={searchQuery}
              loadingEditId={loadingEditId}
              onSearchChange={setSearchQuery}
              onOpenEditor={handleOpenFullEditor}
              bi={bi}
            />
          </Can>
        )}

        {activeTab === 'requests' && (
          <Can permission="health.write">
            <HealthRequestsTab
              requests={guardianRequests}
              submitting={submitting}
              onReview={handleReviewRequest}
              bi={bi}
            />
          </Can>
        )}

        {selectedStudentForEdit && (
          <HealthEditModal
            initialRecord={selectedStudentForEdit}
            submitting={submitting}
            onClose={() => setSelectedStudentForEdit(null)}
            onSave={handleSaveHealthRecord}
            bi={bi}
          />
        )}
      </div>
    </Can>
  );
}

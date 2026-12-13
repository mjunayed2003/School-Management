'use client';

import React, { useCallback, useEffect, useState } from 'react';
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
import { DisciplineDetailModal } from './_components/DisciplineDetailModal';
import { DisciplineEntryTab } from './_components/DisciplineEntryTab';
import { DisciplineRegisterTab } from './_components/DisciplineRegisterTab';
import { DisciplineSummaryCards } from './_components/DisciplineSummaryCards';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  extractArray,
  normalizeIncidentsResponse,
  type DisciplineIncidentDetail,
  type DisciplineIncidentSummary,
  type DisciplinePaginationMeta,
  type DisciplineSeverity,
  type DisciplineTab,
  type IncidentType,
  type StudentOption,
} from './_components/types';

export default function DisciplinePage() {
  const { bi } = useDashboardI18n();
  const { hasPermission } = useAuth();
  const canRead = hasPermission('discipline.read');

  const [activeTab, setActiveTab] = useState<DisciplineTab>('register');
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  const [incidents, setIncidents] = useState<DisciplineIncidentSummary[]>([]);
  const [meta, setMeta] = useState<DisciplinePaginationMeta>({
    page: 1,
    limit: 20,
    totalItems: 0,
    totalPages: 1,
  });
  const [students, setStudents] = useState<StudentOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<DisciplineIncidentDetail | null>(null);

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
    if (!canRead) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (filterSeverity !== 'ALL') {
        params.set('severity', filterSeverity);
      }
      if (searchQuery.trim()) {
        params.set('search', searchQuery.trim());
      }

      const [incRes, stuRes] = await Promise.all([
        apiClient.get<unknown>(`/api/v1/discipline?${params.toString()}`),
        apiClient.get<unknown>('/api/v1/students?limit=100').catch(() => []),
      ]);

      const normalized = normalizeIncidentsResponse(incRes, 20);
      setIncidents(normalized.data);
      setMeta(normalized.meta);
      setStudents(extractArray<StudentOption>(stuRes));
    } catch (err) {
      setError(
        errMsg(err, bi('Failed to load discipline incidents', 'শৃঙ্খলাভঙ্গ রেকর্ড লোড ব্যর্থ হয়েছে')),
      );
    } finally {
      setLoading(false);
    }
  }, [bi, canRead, errMsg, filterSeverity, page, searchQuery]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOpenDetail = async (id: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      // Decrypted welfare records bypass GET cache so every read writes an audit entry
      const detail = await apiClient.get<DisciplineIncidentDetail>(
        `/api/v1/discipline/${encodeURIComponent(id)}?reasonCode=CARE`,
        { bypassCache: true },
      );
      setSelectedIncident(detail);
    } catch (err) {
      setError(
        errMsg(
          err,
          bi('Failed to decrypt incident details.', 'ঘটনার এনক্রিপ্টেড বিবরণ লোড ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateIncident = async (payload: {
    studentId: string;
    incidentDate: string;
    incidentType: IncidentType;
    severity: DisciplineSeverity;
    title: string;
    description: string;
    actionTaken: string;
    followUp?: string;
    internalNotes?: string;
    notifyGuardian: boolean;
  }): Promise<boolean> => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiClient.post<{ incidentNumber?: string }>('/api/v1/discipline', payload);
      const refNo = res?.incidentNumber ?? 'NEW';
      setSuccess(
        bi(
          `Discipline record (${refNo}) encrypted and saved.`,
          `শৃঙ্খলাভঙ্গ রেকর্ড (${refNo}) এনক্রিপ্ট ও সংরক্ষণ সম্পন্ন হয়েছে।`,
        ),
      );
      setActiveTab('register');
      setPage(1);
      await loadData();
      return true;
    } catch (err) {
      setError(
        errMsg(
          err,
          bi('Failed to record discipline incident.', 'শৃঙ্খলাভঙ্গ ঘটনা সংরক্ষণ ব্যর্থ হয়েছে।'),
        ),
      );
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateIncident = async (
    id: string,
    payload: {
      actionTaken?: string;
      followUp?: string;
      internalNotes?: string;
      notifyGuardian: boolean;
    },
  ) => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.put(`/api/v1/discipline/${encodeURIComponent(id)}`, payload);
      setSuccess(
        bi('Incident updates saved and re-encrypted.', 'ঘটনার আপডেট এনক্রিপ্ট করে সংরক্ষণ করা হয়েছে।'),
      );
      setSelectedIncident(null);
      await loadData();
    } catch (err) {
      setError(errMsg(err, bi('Failed to update incident.', 'ঘটনা আপডেট ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteIncident = async (id: string, refNo: string) => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.delete(`/api/v1/discipline/${encodeURIComponent(id)}`);
      setSuccess(
        bi(
          `Incident ${refNo} archived (soft-deleted).`,
          `ঘটনা ${refNo} আর্কাইভ (সফট-ডিলিট) সম্পন্ন হয়েছে।`,
        ),
      );
      setSelectedIncident(null);
      await loadData();
    } catch (err) {
      setError(errMsg(err, bi('Failed to archive incident.', 'ঘটনা আর্কাইভ ব্যর্থ হয়েছে।')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Can
      permission="discipline.read"
      fallback={
        <div className={`${CARD_CLASS} p-8 text-center space-y-2`}>
          <LockIcon className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            {bi('Discipline Access Restricted', 'শৃঙ্খলা ও আচরণিক অ্যাক্সেস সংরক্ষিত')}
          </h2>
          <p className="text-xs text-slate-500">
            {bi(
              'You do not have permission to view student discipline and welfare incident records.',
              'শিক্ষার্থীদের শৃঙ্খলা ও আচরণিক রেকর্ড দেখার অনুমতি আপনার অ্যাকাউন্টে নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Mandatory Restricted-Class Welfare Access Notice Banner */}
        <SensitiveAccessNotice
          moduleName={bi('Discipline & Behavior', 'শৃঙ্খলা ও আচরণিক (Discipline)')}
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
                {bi('Discipline & Behavioral Incident Management', 'শৃঙ্খলাভঙ্গ ও আচরণিক ব্যবস্থাপনা')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Need-to-know behavioral tracking with field-level AES-256-GCM encryption and immutable access logs.',
                  'প্রয়োজনভিত্তিক অ্যাক্সেস, AES-256-GCM এনক্রিপশন ও স্থায়ী অডিট লগসহ আচরণিক নথি ব্যবস্থাপনা।',
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              clearApiCache('/api/v1/discipline');
              clearApiCache('/api/v1/students');
              void loadData();
            }}
            className={OUTLINE_BTN_CLASS}
          >
            {bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {/* Summary KPI Cards */}
        <DisciplineSummaryCards
          incidents={incidents}
          totalIncidents={meta.totalItems}
          studentsCount={students.length}
          bi={bi}
        />

        {/* Alerts */}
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
            onClick={() => setActiveTab('register')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'register'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileTextIcon className="w-4 h-4" />
            {bi(`Incident Register (${meta.totalItems})`, `ঘটনার তালিকা (${meta.totalItems})`)}
          </button>

          <Can permission="discipline.write">
            <button
              type="button"
              onClick={() => setActiveTab('entry')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-none border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'entry'
                  ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <LockIcon className="w-4 h-4" />
              {bi('New Incident Entry', 'নতুন ঘটনা এন্ট্রি')}
            </button>
          </Can>
        </div>

        {/* Active View */}
        {activeTab === 'register' ? (
          <DisciplineRegisterTab
            incidents={incidents}
            meta={meta}
            loading={loading}
            detailLoading={detailLoading}
            severityFilter={filterSeverity}
            searchQuery={searchQuery}
            onSeverityChange={(sev) => {
              setFilterSeverity(sev);
              setPage(1);
            }}
            onSearchChange={(q) => {
              setSearchQuery(q);
              setPage(1);
            }}
            onPageChange={setPage}
            onOpenDetail={handleOpenDetail}
            bi={bi}
          />
        ) : (
          <Can permission="discipline.write">
            <DisciplineEntryTab
              students={students}
              submitting={submitting}
              onCancel={() => setActiveTab('register')}
              onCreate={handleCreateIncident}
              bi={bi}
            />
          </Can>
        )}

        {/* Decrypted Detail & Management Modal */}
        {selectedIncident && (
          <DisciplineDetailModal
            incident={selectedIncident}
            submitting={submitting}
            onClose={() => setSelectedIncident(null)}
            onUpdate={handleUpdateIncident}
            onDelete={handleDeleteIncident}
            bi={bi}
          />
        )}
      </div>
    </Can>
  );
}

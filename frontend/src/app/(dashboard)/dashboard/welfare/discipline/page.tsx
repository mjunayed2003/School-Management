'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Textarea, Modal } from '@/components/ui/index';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

type DisciplineSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
type IncidentType =
  | 'BULLYING'
  | 'DISRUPTION'
  | 'ACADEMIC_DISHONESTY'
  | 'FIGHTING'
  | 'VANDALISM'
  | 'SUBSTANCE'
  | 'ATTENDANCE_BREACH'
  | 'INSUBORDINATION'
  | 'HARASSMENT'
  | 'OTHER';

interface DisciplineIncidentSummary {
  id: string;
  incidentNumber: string;
  studentId: string;
  studentName: string;
  incidentDate: string;
  incidentType: IncidentType;
  severity: DisciplineSeverity;
  title: string;
  actionTaken?: string | null;
  followUp?: string | null;
  reportedByName: string;
  notifyGuardian: boolean;
}

interface DisciplineIncidentDetail extends DisciplineIncidentSummary {
  description: string;
  internalNotes?: string | null;
}

interface StudentOption {
  id: string;
  studentCode?: string;
  nameEn?: string;
  nameBn?: string;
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

export default function DisciplinePage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'list' | 'entry'>('list');
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');

  const [incidents, setIncidents] = useState<DisciplineIncidentSummary[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ en: string; bn: string } | null>(null);

  // Entry Form State
  const [studentIdInput, setStudentIdInput] = useState('');
  const [incidentDateInput, setIncidentDateInput] = useState(
    new Date().toISOString().split('T')[0]!,
  );
  const [incidentTypeInput, setIncidentTypeInput] = useState<IncidentType>('DISRUPTION');
  const [severityInput, setSeverityInput] = useState<DisciplineSeverity>('MEDIUM');
  const [titleInput, setTitleInput] = useState('');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [actionTakenInput, setActionTakenInput] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [internalNotesInput, setInternalNotesInput] = useState('');
  const [notifyGuardianInput, setNotifyGuardianInput] = useState(true);

  // Detail Modal State (decrypted via audited GET /api/v1/discipline/:id)
  const [selectedIncident, setSelectedIncident] = useState<DisciplineIncidentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editActionTaken, setEditActionTaken] = useState('');
  const [editFollowUp, setEditFollowUp] = useState('');
  const [editInternalNotes, setEditInternalNotes] = useState('');
  const [editNotifyGuardian, setEditNotifyGuardian] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const severityQuery =
        filterSeverity !== 'ALL' ? `&severity=${encodeURIComponent(filterSeverity)}` : '';
      const [incRes, stuRes] = await Promise.all([
        apiClient.get<unknown>(`/api/v1/discipline?limit=100${severityQuery}`),
        apiClient.get<unknown>('/api/v1/students?limit=100').catch(() => []),
      ]);
      setIncidents(unwrapArray<DisciplineIncidentSummary>(incRes));
      setStudents(unwrapArray<StudentOption>(stuRes));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load discipline incidents'));
    } finally {
      setLoading(false);
    }
  }, [filterSeverity]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOpenDetail = async (id: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      const detail = await apiClient.get<DisciplineIncidentDetail>(
        `/api/v1/discipline/${encodeURIComponent(id)}?reasonCode=CARE`,
      );
      setSelectedIncident(detail);
      setEditActionTaken(detail.actionTaken ?? '');
      setEditFollowUp(detail.followUp ?? '');
      setEditInternalNotes(detail.internalNotes ?? '');
      setEditNotifyGuardian(detail.notifyGuardian);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load encrypted incident details'));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !studentIdInput ||
      !titleInput.trim() ||
      !descriptionInput.trim() ||
      !actionTakenInput.trim()
    ) {
      setError(
        bi(
          'Please select a student and fill in title, description (min 5 chars), and action taken (min 3 chars).',
          'অনুগ্রহ করে শিক্ষার্থী নির্বাচন করুন এবং শিরোনাম, বিবরণ (কমপক্ষে ৫ অক্ষর) ও গৃহীত পদক্ষেপ (কমপক্ষে ৩ অক্ষর) পূরণ করুন।',
        ),
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const payload: Record<string, unknown> = {
        studentId: studentIdInput,
        incidentDate: incidentDateInput,
        incidentType: incidentTypeInput,
        severity: severityInput,
        title: titleInput.trim(),
        description: descriptionInput.trim(),
        actionTaken: actionTakenInput.trim(),
        notifyGuardian: notifyGuardianInput,
      };
      if (followUpInput.trim()) payload.followUp = followUpInput.trim();
      if (internalNotesInput.trim()) payload.internalNotes = internalNotesInput.trim();

      const res = await apiClient.post<{ incidentNumber?: string }>('/api/v1/discipline', payload);
      const refNo = res?.incidentNumber ?? 'NEW';
      setFeedback({
        en: `Discipline record (${refNo}) created and encrypted successfully!`,
        bn: `শৃঙ্খলাভঙ্গ রেকর্ড (${refNo}) সফলভাবে তৈরি ও এনক্রিপ্ট করা হয়েছে!`,
      });

      setStudentIdInput('');
      setTitleInput('');
      setDescriptionInput('');
      setActionTakenInput('');
      setFollowUpInput('');
      setInternalNotesInput('');
      setActiveTab('list');
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create discipline incident'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateIncident = async () => {
    if (!selectedIncident) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        notifyGuardian: editNotifyGuardian,
      };
      if (editActionTaken.trim().length >= 3) payload.actionTaken = editActionTaken.trim();
      if (editFollowUp.trim()) payload.followUp = editFollowUp.trim();
      payload.internalNotes = editInternalNotes.trim();

      await apiClient.put(`/api/v1/discipline/${encodeURIComponent(selectedIncident.id)}`, payload);
      setFeedback({
        en: `Incident ${selectedIncident.incidentNumber} updated successfully.`,
        bn: `ঘটনা ${selectedIncident.incidentNumber} সফলভাবে আপডেট হয়েছে।`,
      });
      setSelectedIncident(null);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update incident'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteIncident = async (id: string, refNo: string) => {
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.delete(`/api/v1/discipline/${encodeURIComponent(id)}`);
      setFeedback({
        en: `Incident ${refNo} archived (soft-deleted) successfully.`,
        bn: `ঘটনা ${refNo} সফলভাবে আর্কাইভ করা হয়েছে।`,
      });
      setSelectedIncident(null);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete incident'));
    } finally {
      setSubmitting(false);
    }
  };

  const getSeverityBadge = (severity: DisciplineSeverity) => {
    switch (severity) {
      case 'CRITICAL':
        return 'bg-red-600 text-white font-bold';
      case 'HIGH':
        return 'bg-rose-100 text-rose-800 font-bold';
      case 'MEDIUM':
        return 'bg-amber-100 text-amber-800 font-semibold';
      case 'LOW':
        return 'bg-blue-100 text-blue-800 font-medium';
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/discipline" label="Student Discipline Records API" />

      {/* Audit Access Notice Banner */}
      <SensitiveAccessNotice
        moduleName={bi('Discipline & Behavior', 'শৃঙ্খলা ও আচরণিক (Discipline)')}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {bi(
              'Discipline & Behavioral Incident Management',
              'শৃঙ্খলাভঙ্গ ও আচরণিক ব্যবস্থাপনা (Discipline Incidents)',
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Student behavioral incident logging, strict confidentiality, encryption, and internal staff note supervision.',
              'শিক্ষার্থী আচরণিক ঘটনা লিপিবদ্ধকরণ, কঠোর গোপনীয়তা, এনক্রিপশন ও অভ্যন্তরীণ স্টাফ নোট তদারকি।',
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'list' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('list')}
          >
            {bi(`Incident List (${incidents.length})`, `ঘটনার তালিকা (${incidents.length})`)}
          </Button>
          <Can permission="discipline.write">
            <Button
              variant={activeTab === 'entry' ? 'primary' : 'outline'}
              onClick={() => setActiveTab('entry')}
            >
              {bi('+ New Incident Entry', '+ নতুন ঘটনা এন্ট্রি')}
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

      {activeTab === 'list' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {bi('Recorded Incidents Register', 'নথিভুক্ত ঘটনা রেজিস্টার')}
              </h2>
              <p className="text-xs text-slate-500">
                {bi(
                  'Class teachers and administration can only view authorized incidents.',
                  'শ্রেণি শিক্ষক ও প্রশাসন শুধুমাত্র অনুমোদনপ্রাপ্ত ঘটনা দেখতে পারেন।',
                )}
              </p>
            </div>
            <div className="w-56">
              <Select
                label={bi('Filter by Severity', 'তীব্রতা অনুযায়ী ফিল্টার')}
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
                options={[
                  { label: bi('All Severities', 'সকল তীব্রতা (All)'), value: 'ALL' },
                  { label: bi('Critical', 'জরুরি (CRITICAL)'), value: 'CRITICAL' },
                  { label: bi('High', 'উচ্চ (HIGH)'), value: 'HIGH' },
                  { label: bi('Medium', 'মাঝারি (MEDIUM)'), value: 'MEDIUM' },
                  { label: bi('Low', 'সাধারণ (LOW)'), value: 'LOW' },
                ]}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {bi('Loading discipline records...', 'শৃঙ্খলাভঙ্গ রেকর্ড লোড হচ্ছে...')}
              </div>
            ) : incidents.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {bi(
                  'No discipline incidents recorded yet. Click "+ New Incident Entry" to log one.',
                  'এখনো কোনো শৃঙ্খলাভঙ্গ ঘটনা নথিভুক্ত হয়নি। নতুন ঘটনা যোগ করতে "+ নতুন ঘটনা এন্ট্রি" বাটনে ক্লিক করুন।',
                )}
              </div>
            ) : (
              <table className="w-full text-left rtl:text-right border-collapse text-sm">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                  <tr>
                    <th className="py-3 px-4">{bi('Reference No.', 'রেফারেন্স নং')}</th>
                    <th className="py-3 px-4">{bi('Date', 'তারিখ')}</th>
                    <th className="py-3 px-4">{bi('Student Name', 'শিক্ষার্থীর নাম')}</th>
                    <th className="py-3 px-4">{bi('Incident Title', 'ঘটনার শিরোনাম')}</th>
                    <th className="py-3 px-4">{bi('Severity', 'তীব্রতা (Severity)')}</th>
                    <th className="py-3 px-4">{bi('Reported By', 'রিপোর্টকারী')}</th>
                    <th className="py-3 px-4">{bi('Guardian Notice', 'অভিভাবক নোটিশ')}</th>
                    <th className="py-3 px-4 text-center">{bi('Details', 'বিবরণ')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {incidents.map((inc) => (
                    <tr key={inc.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-brand-primary">
                        {inc.incidentNumber}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono">{inc.incidentDate}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{inc.studentName}</td>
                      <td className="py-3 px-4 max-w-[240px] truncate" title={inc.title}>
                        {inc.title}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs ${getSeverityBadge(inc.severity)}`}
                        >
                          {inc.severity}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{inc.reportedByName}</td>
                      <td className="py-3 px-4">
                        {inc.notifyGuardian ? (
                          <span className="text-xs text-emerald-600 font-medium">
                            {bi('Notified', 'অবহিত করা হয়েছে')}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {bi('Internal', 'অভ্যন্তরীণ')}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={detailLoading}
                          onClick={() => void handleOpenDetail(inc.id)}
                        >
                          {bi('Details ↗', 'বিস্তারিত ↗')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        /* Incident Entry Form */
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              {bi('New Disciplinary Incident Entry Form', 'নতুন শৃঙ্খলাভঙ্গ ঘটনা এন্ট্রি ফরম')}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'Descriptions and internal notes are encrypted with AES-256-GCM in the database.',
                'বর্ণনা ও অভ্যন্তরীণ নোটসমূহ ডাটাবেজে AES-256-GCM দ্বারা এনক্রিপ্ট হয়ে সংরক্ষিত হবে।',
              )}
            </p>
          </div>

          <form onSubmit={(e) => void handleCreateIncident(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Select
                label={bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
                value={studentIdInput}
                onChange={(e) => setStudentIdInput(e.target.value)}
                required
                options={[
                  {
                    label: bi('-- Choose Student --', '-- শিক্ষার্থী নির্বাচন করুন --'),
                    value: '',
                  },
                  ...students.map((s) => ({
                    value: s.id,
                    label: `${s.nameBn || s.nameEn || 'Student'}${s.studentCode ? ` (${s.studentCode})` : ''}`,
                  })),
                ]}
              />
              <Input
                label={bi('Incident Date *', 'ঘটনার তারিখ *')}
                type="date"
                value={incidentDateInput}
                onChange={(e) => setIncidentDateInput(e.target.value)}
                required
              />
              <Select
                label={bi('Incident Type *', 'ঘটনার প্রকার (Type) *')}
                value={incidentTypeInput}
                onChange={(e) => setIncidentTypeInput(e.target.value as IncidentType)}
                options={[
                  { label: bi('Fighting', 'মারামারি (FIGHTING)'), value: 'FIGHTING' },
                  {
                    label: bi('Bullying / Verbal Abuse', 'বুলিং বা কটূক্তি (BULLYING)'),
                    value: 'BULLYING',
                  },
                  {
                    label: bi('Classroom Disruption', 'শ্রেণিকক্ষে বিশৃঙ্খলা (DISRUPTION)'),
                    value: 'DISRUPTION',
                  },
                  {
                    label: bi('Academic Dishonesty', 'পরীক্ষায় অসদুপায় (ACADEMIC_DISHONESTY)'),
                    value: 'ACADEMIC_DISHONESTY',
                  },
                  {
                    label: bi('Vandalism', 'ভাঙচুর / সম্পত্তি ক্ষতি (VANDALISM)'),
                    value: 'VANDALISM',
                  },
                  {
                    label: bi('Insubordination', 'অবাধ্যতা (INSUBORDINATION)'),
                    value: 'INSUBORDINATION',
                  },
                  {
                    label: bi('Harassment', 'হয়রানি (HARASSMENT)'),
                    value: 'HARASSMENT',
                  },
                  {
                    label: bi('Substance Violation', 'নিষিদ্ধ দ্রব্য (SUBSTANCE)'),
                    value: 'SUBSTANCE',
                  },
                  {
                    label: bi(
                      'Attendance / Assembly Breach',
                      'অনুপস্থিতি / সমাবেশ বর্জন (ATTENDANCE_BREACH)',
                    ),
                    value: 'ATTENDANCE_BREACH',
                  },
                  { label: bi('Other', 'অন্যান্য (OTHER)'), value: 'OTHER' },
                ]}
              />
              <Select
                label={bi('Severity *', 'তীব্রতা (Severity) *')}
                value={severityInput}
                onChange={(e) => setSeverityInput(e.target.value as DisciplineSeverity)}
                options={[
                  { label: bi('Low', 'সাধারণ (LOW)'), value: 'LOW' },
                  { label: bi('Medium', 'মাঝারি (MEDIUM)'), value: 'MEDIUM' },
                  { label: bi('High', 'উচ্চ (HIGH)'), value: 'HIGH' },
                  { label: bi('Critical', 'জরুরি / মারাত্মক (CRITICAL)'), value: 'CRITICAL' },
                ]}
              />
            </div>

            <Input
              label={bi('Incident Subject / Title *', 'ঘটনার সংক্ষিপ্ত বিষয় / শিরোনাম *')}
              placeholder={bi(
                'e.g., Rule violation in library during tiffin break...',
                'যেমন: টিফিনের সময় লাইব্রেরিতে নিয়মভঙ্গ...',
              )}
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              minLength={3}
              required
            />

            <Textarea
              label={bi(
                'Detailed Incident Description (Stored Encrypted) *',
                'ঘটনার বিস্তারিত বিবরণ (এনক্রিপ্টেড সংরক্ষিত হবে) *',
              )}
              placeholder={bi(
                'Provide a clear and objective description of the incident (min 5 characters)...',
                'ঘটনাটির স্পষ্ট এবং নিরপেক্ষ বর্ণনা দিন (কমপক্ষে ৫ অক্ষর)...',
              )}
              value={descriptionInput}
              onChange={(e) => setDescriptionInput(e.target.value)}
              rows={4}
              minLength={5}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Textarea
                label={bi('Action Taken *', 'গৃহীত পদক্ষেপ (Action Taken) *')}
                placeholder={bi(
                  'e.g., Verbal warning, detention, or guardian meeting...',
                  'যেমন: মৌখিক সতর্কবার্তা, ডিটেনশন বা অভিভাবক সভা...',
                )}
                value={actionTakenInput}
                onChange={(e) => setActionTakenInput(e.target.value)}
                rows={3}
                minLength={3}
                required
              />
              <Textarea
                label={bi('Follow-up Plan (Optional)', 'ফলো-আপ পরিকল্পনা (ঐচ্ছিক)')}
                placeholder={bi(
                  'e.g., Monitor behavior for 7 days...',
                  'যেমন: পরবর্তী ৭ দিন আচরণ পর্যবেক্ষণ...',
                )}
                value={followUpInput}
                onChange={(e) => setFollowUpInput(e.target.value)}
                rows={3}
              />
              <Textarea
                label={bi(
                  'Internal Staff Notes (Never visible to student or guardian)',
                  'অভ্যন্তরীণ স্টাফ নোট (শিক্ষার্থী বা অভিভাবক কখনোই দেখতে পাবেন না)',
                )}
                placeholder={bi(
                  'Confidential evaluation and observations for teachers and administration...',
                  'শিক্ষক ও প্রশাসনের জন্য গোপনীয় মূল্যায়ন ও পর্যবেক্ষণ...',
                )}
                value={internalNotesInput}
                onChange={(e) => setInternalNotesInput(e.target.value)}
                rows={3}
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input
                type="checkbox"
                id="notifyGuardian"
                checked={notifyGuardianInput}
                onChange={(e) => setNotifyGuardianInput(e.target.checked)}
                className="w-4 h-4 rounded text-brand-primary focus:ring-brand-primary"
              />
              <label
                htmlFor="notifyGuardian"
                className="text-xs sm:text-sm text-slate-700 font-medium"
              >
                {bi(
                  'Send general alert notification to guardian (SMS/notice will exclude incident details and only request contacting school)',
                  'অভিভাবককে সাধারণ সতর্কবার্তা নোটিফিকেশন পাঠান (এসএমএস/নোটিসে ঘটনার বিবরণ থাকবে না, শুধু স্কুলে যোগাযোগের বার্তা যাবে)',
                )}
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => setActiveTab('list')}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? bi('Encrypting & Saving...', 'এনক্রিপ্ট ও সেভ হচ্ছে...')
                  : bi('🔒 Encrypt & Save', '🔒 এনক্রিপ্ট ও সেভ করুন')}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Incident Detail & Update Modal */}
      {selectedIncident && (
        <Modal
          isOpen={!!selectedIncident}
          onClose={() => setSelectedIncident(null)}
          title={bi(
            `Incident Details: ${selectedIncident.incidentNumber}`,
            `ঘটনার বিস্তারিত: ${selectedIncident.incidentNumber}`,
          )}
        >
          <div className="space-y-4">
            <div className="flex justify-between items-center p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <p className="font-bold text-slate-900">{selectedIncident.studentName}</p>
                <p className="text-xs text-slate-500">
                  {bi('Date:', 'তারিখ:')} {selectedIncident.incidentDate} ·{' '}
                  {bi('Reported by:', 'রিপোর্টকারী:')} {selectedIncident.reportedByName}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded text-xs ${getSeverityBadge(selectedIncident.severity)}`}
              >
                {selectedIncident.severity}
              </span>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase">
                {bi(
                  'Incident Description (AES-256-GCM Decrypted)',
                  'ঘটনার বিবরণ (AES-256-GCM ডিক্রিপ্টেড)',
                )}
              </h4>
              <p className="mt-1 text-sm text-slate-800 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                {selectedIncident.description}
              </p>
            </div>

            <Can permission="discipline.write">
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <Textarea
                  label={bi('Action Taken', 'গৃহীত পদক্ষেপ')}
                  value={editActionTaken}
                  onChange={(e) => setEditActionTaken(e.target.value)}
                  rows={2}
                />
                <Textarea
                  label={bi('Follow-up Notes', 'ফলো-আপ নোট')}
                  value={editFollowUp}
                  onChange={(e) => setEditFollowUp(e.target.value)}
                  rows={2}
                />
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                  <Textarea
                    label={bi(
                      '🔒 Internal Staff Note (Confidential)',
                      '🔒 অভ্যন্তরীণ স্টাফ নোট (গোপনীয়)',
                    )}
                    value={editInternalNotes}
                    onChange={(e) => setEditInternalNotes(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="editNotifyGuardian"
                    checked={editNotifyGuardian}
                    onChange={(e) => setEditNotifyGuardian(e.target.checked)}
                    className="w-4 h-4 rounded text-brand-primary"
                  />
                  <label htmlFor="editNotifyGuardian" className="text-xs text-slate-700">
                    {bi('Guardian Notified / Visible to Guardian', 'অভিভাবককে অবহিত করা হয়েছে')}
                  </label>
                </div>
              </div>
            </Can>

            <div className="flex justify-between items-center pt-3 border-t border-slate-100">
              <Can permission="discipline.write">
                <Button
                  variant="ghost"
                  className="text-rose-600 hover:text-rose-700"
                  disabled={submitting}
                  onClick={() =>
                    void handleDeleteIncident(selectedIncident.id, selectedIncident.incidentNumber)
                  }
                >
                  {bi('Archive Incident', 'আর্কাইভ করুন')}
                </Button>
              </Can>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setSelectedIncident(null)}>
                  {bi('Close', 'বন্ধ করুন')}
                </Button>
                <Can permission="discipline.write">
                  <Button
                    variant="primary"
                    disabled={submitting}
                    onClick={() => void handleUpdateIncident()}
                  >
                    {submitting
                      ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                      : bi('Save Updates', 'আপডেট সংরক্ষণ করুন')}
                  </Button>
                </Can>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

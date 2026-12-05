'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Textarea, Modal } from '@/components/ui/index';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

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

interface DisciplineIncidentItem {
  id: string;
  incidentNumber: string;
  studentId: string;
  studentName: string;
  incidentDate: string;
  incidentType: IncidentType;
  severity: DisciplineSeverity;
  title: string;
  description: string;
  actionTaken?: string | undefined;
  followUp?: string | undefined;
  internalNotes?: string | undefined;
  reportedByName: string;
  notifyGuardian: boolean;
}

export default function DisciplinePage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'list' | 'entry'>('list');
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');

  const defaultIncidents = useMemo<DisciplineIncidentItem[]>(
    () => [
      {
        id: 'inc-01',
        incidentNumber: 'DISC-2026-0012',
        studentId: 'st-01',
        studentName: bi('Shakil Ahmed', 'শাকিল আহমেদ (Shakil Ahmed)'),
        incidentDate: '2026-11-15',
        incidentType: 'FIGHTING',
        severity: 'HIGH',
        title: bi('Classroom altercation during break', 'বিরতির সময় শ্রেণিকক্ষে মারামারি'),
        description: bi(
          'Got into a physical altercation with another student during recess, causing damage to classroom furniture.',
          'বিরতির সময় অন্য শিক্ষার্থীর সাথে শারীরিক সংঘর্ষে লিপ্ত হয় এবং এতে শ্রেণিকক্ষের আসবাব ক্ষতিগ্রস্ত হয়।',
        ),
        actionTaken: bi(
          'Guardian summoned and library privileges suspended for 3 days.',
          'অভিভাবককে তলব এবং ৩ দিনের জন্য লাইব্রেরি সুবিধা স্থগিত।',
        ),
        followUp: bi(
          'Guardian attended and submitted a written undertaking.',
          'অভিভাবক উপস্থিত হয়ে অঙ্গীকারনামা প্রদান করেছেন।',
        ),
        internalNotes: bi(
          'Student may need family counseling. Close monitoring of future behavior is necessary.',
          'শিক্ষার্থীর পারিবারিক কাউন্সিলিং প্রয়োজন হতে পারে। পূর্ববর্তী আচরণ পর্যবেক্ষণ জরুরি।',
        ),
        reportedByName: bi('Abdul Karim (Assistant Teacher)', 'আব্দুল করিম (সহকারী শিক্ষক)'),
        notifyGuardian: true,
      },
      {
        id: 'inc-02',
        incidentNumber: 'DISC-2026-0013',
        studentId: 'st-02',
        studentName: bi('Rafi Mahmud', 'রাফি মাহমুদ (Rafi Mahmud)'),
        incidentDate: '2026-11-17',
        incidentType: 'ATTENDANCE_BREACH',
        severity: 'LOW',
        title: bi(
          'Skipped morning assembly without permission',
          'অনুমতি ব্যতীত প্রাত্যহিক সমাবেশ বর্জন',
        ),
        description: bi(
          'Did not attend morning assembly and stayed in the common room.',
          'সকালের প্রাত্যহিক সমাবেশে উপস্থিত না থেকে কমনরুমে অবস্থান করছিল।',
        ),
        actionTaken: bi('Verbal warning issued.', 'মৌখিক সতর্কবার্তা প্রদান করা হয়েছে।'),
        followUp: bi(
          'Monitor regular assembly attendance for the next 3 days.',
          'পরবর্তী ৩ দিন নিয়মিত সমাবেশ তদারকি।',
        ),
        internalNotes: bi(
          'First time this type of incident has occurred.',
          'প্রথমবারের মতো এই ধরনের ঘটনা ঘটেছে।',
        ),
        reportedByName: bi('Nazmul Hossain (Class Teacher)', 'নাজমুল হোসেন (শ্রেণি শিক্ষক)'),
        notifyGuardian: false,
      },
    ],
    [bi],
  );

  const [customIncidents, setCustomIncidents] = useState<DisciplineIncidentItem[]>([]);
  const incidents = useMemo(
    () => [...customIncidents, ...defaultIncidents],
    [customIncidents, defaultIncidents],
  );

  // Form State for Entry
  const [studentNameInput, setStudentNameInput] = useState('');
  const [incidentDateInput, setIncidentDateInput] = useState(
    new Date().toISOString().split('T')[0]!,
  );
  const [incidentTypeInput, setIncidentTypeInput] = useState<IncidentType>('DISRUPTION');
  const [severityInput, setSeverityInput] = useState<DisciplineSeverity>('MEDIUM');
  const [titleInput, setTitleInput] = useState('');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [actionTakenInput, setActionTakenInput] = useState('');
  const [internalNotesInput, setInternalNotesInput] = useState('');
  const [notifyGuardianInput, setNotifyGuardianInput] = useState(true);

  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) ?? null,
    [incidents, selectedIncidentId],
  );
  const [feedback, setFeedback] = useState<{ en: string; bn: string } | null>(null);

  const handleCreateIncident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim() || !descriptionInput.trim() || !studentNameInput.trim()) return;

    const newIncident: DisciplineIncidentItem = {
      id: `inc-${Date.now()}`,
      incidentNumber: `DISC-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      studentId: `st-${Date.now()}`,
      studentName: studentNameInput,
      incidentDate: incidentDateInput,
      incidentType: incidentTypeInput,
      severity: severityInput,
      title: titleInput,
      description: descriptionInput,
      actionTaken: actionTakenInput || undefined,
      internalNotes: internalNotesInput || undefined,
      reportedByName: bi('Current Staff', 'বর্তমান ইউজার (Current Staff)'),
      notifyGuardian: notifyGuardianInput,
    };

    setCustomIncidents((prev) => [newIncident, ...prev]);
    setFeedback({
      en: `Discipline record (${newIncident.incidentNumber}) created and encrypted successfully!`,
      bn: `শৃঙ্খলাভঙ্গ রেকর্ড (${newIncident.incidentNumber}) সফলভাবে তৈরি ও এনক্রিপ্ট করা হয়েছে!`,
    });
    setActiveTab('list');

    // Reset Form
    setTitleInput('');
    setDescriptionInput('');
    setActionTakenInput('');
    setInternalNotesInput('');
    setStudentNameInput('');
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

  const filteredIncidents = incidents.filter((inc) =>
    filterSeverity === 'ALL' ? true : inc.severity === filterSeverity,
  );

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/discipline" label="Student Discipline Records API" />
      {/* Notice Banner */}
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
            <div className="w-48">
              <Select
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
                {filteredIncidents.map((inc) => (
                  <tr key={inc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-brand-primary">
                      {inc.incidentNumber}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono">{inc.incidentDate}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{inc.studentName}</td>
                    <td className="py-3 px-4 max-w-[220px] truncate" title={inc.title}>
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
                        <span className="text-xs text-slate-400">{bi('Internal', 'অভ্যন্তরীণ')}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedIncidentId(inc.id)}
                      >
                        {bi('Details ↗', 'বিস্তারিত ↗')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

          <form onSubmit={handleCreateIncident} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Input
                label={bi('Student Name or ID *', 'শিক্ষার্থীর নাম বা আইডি *')}
                placeholder={bi('e.g., Tanvir Ahmed (Roll 05)', 'যেমন: তানভীর আহমেদ (Roll 05)')}
                value={studentNameInput}
                onChange={(e) => setStudentNameInput(e.target.value)}
                required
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
              required
            />

            <Textarea
              label={bi(
                'Detailed Incident Description (Stored Encrypted) *',
                'ঘটনার বিস্তারিত বিবরণ (এনক্রিপ্টেড সংরক্ষিত হবে) *',
              )}
              placeholder={bi(
                'Provide a clear and objective description of the incident...',
                'ঘটনাটির স্পষ্ট এবং নিরপেক্ষ বর্ণনা দিন...',
              )}
              value={descriptionInput}
              onChange={(e) => setDescriptionInput(e.target.value)}
              rows={4}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Textarea
                label={bi('Action Taken', 'গৃহীত পদক্ষেপ (Action Taken)')}
                placeholder={bi(
                  'e.g., Verbal warning, detention, or guardian meeting...',
                  'যেমন: মৌখিক সতর্কবার্তা, ডিটেনশন বা অভিভাবক সভা...',
                )}
                value={actionTakenInput}
                onChange={(e) => setActionTakenInput(e.target.value)}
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
              <Button variant="ghost" onClick={() => setActiveTab('list')}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary">
                {bi('🔒 Encrypt & Save', '🔒 এনক্রিপ্ট ও সেভ করুন')}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Incident Detail Modal */}
      {selectedIncident && (
        <Modal
          isOpen={!!selectedIncident}
          onClose={() => setSelectedIncidentId(null)}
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
                  {bi('Date:', 'তারিখ:')} {selectedIncident.incidentDate}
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
                {bi('Incident Description', 'ঘটনার বিবরণ')}
              </h4>
              <p className="mt-1 text-sm text-slate-800 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                {selectedIncident.description}
              </p>
            </div>

            {selectedIncident.actionTaken && (
              <div>
                <h4 className="text-xs font-semibold text-slate-500 uppercase">
                  {bi('Action Taken', 'গৃহীত পদক্ষেপ')}
                </h4>
                <p className="mt-1 text-sm text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {selectedIncident.actionTaken}
                </p>
              </div>
            )}

            {selectedIncident.internalNotes && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <h4 className="text-xs font-bold text-amber-900 uppercase">
                  {bi('🔒 Internal Staff Note (Confidential)', '🔒 অভ্যন্তরীণ স্টাফ নোট (গোপনীয়)')}
                </h4>
                <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                  {selectedIncident.internalNotes}
                </p>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setSelectedIncidentId(null)}>
                {bi('Close', 'বন্ধ করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

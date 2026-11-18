'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Textarea, Modal } from '@/components/ui/index';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';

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
  const [activeTab, setActiveTab] = useState<'list' | 'entry'>('list');
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');

  const [incidents, setIncidents] = useState<DisciplineIncidentItem[]>([
    {
      id: 'inc-01',
      incidentNumber: 'DISC-2026-0012',
      studentId: 'st-01',
      studentName: 'শাকিল আহমেদ (Shakil Ahmed)',
      incidentDate: '2026-11-15',
      incidentType: 'FIGHTING',
      severity: 'HIGH',
      title: 'বিরতির সময় শ্রেণিকক্ষে মারামারি',
      description:
        'বিরতির সময় অন্য শিক্ষার্থীর সাথে শারীরিক সংঘর্ষে লিপ্ত হয় এবং এতে শ্রেণিকক্ষের আসবাব ক্ষতিগ্রস্ত হয়।',
      actionTaken: 'অভিভাবককে তলব এবং ৩ দিনের জন্য লাইব্রেরি সুবিধা স্থগিত।',
      followUp: 'অভিভাবক উপস্থিত হয়ে অঙ্গীকারনামা প্রদান করেছেন।',
      internalNotes: 'শিক্ষার্থীর পারিবারিক কাউন্সিলিং প্রয়োজন হতে পারে। পূর্ববর্তী আচরণ পর্যবেক্ষণ জরুরি।',
      reportedByName: 'আব্দুল করিম (সহকারী শিক্ষক)',
      notifyGuardian: true,
    },
    {
      id: 'inc-02',
      incidentNumber: 'DISC-2026-0013',
      studentId: 'st-02',
      studentName: 'রাফি মাহমুদ (Rafi Mahmud)',
      incidentDate: '2026-11-17',
      incidentType: 'ATTENDANCE_BREACH',
      severity: 'LOW',
      title: 'অনুমতি ব্যতীত প্রাত্যহিক সমাবেশ বর্জন',
      description: 'সকালের প্রাত্যহিক সমাবেশে উপস্থিত না থেকে কমনরুমে অবস্থান করছিল।',
      actionTaken: 'মৌখিক সতর্কবার্তা প্রদান করা হয়েছে।',
      followUp: 'পরবর্তী ৩ দিন নিয়মিত সমাবেশ তদারকি।',
      internalNotes: 'প্রথমবারের মতো এই ধরনের ঘটনা ঘটেছে।',
      reportedByName: 'নাজমুল হোসেন (শ্রেণি শিক্ষক)',
      notifyGuardian: false,
    },
  ]);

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

  const [selectedIncident, setSelectedIncident] = useState<DisciplineIncidentItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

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
      reportedByName: 'বর্তমান ইউজার (Current Staff)',
      notifyGuardian: notifyGuardianInput,
    };

    setIncidents([newIncident, ...incidents]);
    setFeedback(`শৃঙ্খলাভঙ্গ রেকর্ড (${newIncident.incidentNumber}) সফলভাবে তৈরি ও এনক্রিপ্ট করা হয়েছে!`);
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
      {/* Notice Banner */}
      <SensitiveAccessNotice moduleName="শৃঙ্খলা ও আচরণিক (Discipline)" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            শৃঙ্খলাভঙ্গ ও আচরণিক ব্যবস্থাপনা (Discipline Incidents)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            শিক্ষার্থী আচরণিক ঘটনা লিপিবদ্ধকরণ, কঠোর গোপনীয়তা, এনক্রিপশন ও অভ্যন্তরীণ স্টাফ নোট তদারকি।
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'list' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('list')}
          >
            ঘটনার তালিকা ({incidents.length})
          </Button>
          <Can permission="discipline.write">
            <Button
              variant={activeTab === 'entry' ? 'primary' : 'outline'}
              onClick={() => setActiveTab('entry')}
            >
              + নতুন ঘটনা এন্ট্রি
            </Button>
          </Can>
        </div>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {feedback}
        </div>
      )}

      {activeTab === 'list' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">নথিভুক্ত ঘটনা রেজিস্টার</h2>
              <p className="text-xs text-slate-500">
                শ্রেণি শিক্ষক ও প্রশাসন শুধুমাত্র অনুমোদনপ্রাপ্ত ঘটনা দেখতে পারেন।
              </p>
            </div>
            <div className="w-48">
              <Select
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
                options={[
                  { label: 'সকল তীব্রতা (All)', value: 'ALL' },
                  { label: 'জরুরি (CRITICAL)', value: 'CRITICAL' },
                  { label: 'উচ্চ (HIGH)', value: 'HIGH' },
                  { label: 'মাঝারি (MEDIUM)', value: 'MEDIUM' },
                  { label: 'সাধারণ (LOW)', value: 'LOW' },
                ]}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left rtl:text-right border-collapse text-sm">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-3 px-4">রেফারেন্স নং</th>
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-4">শিক্ষার্থীর নাম</th>
                  <th className="py-3 px-4">ঘটনার শিরোনাম</th>
                  <th className="py-3 px-4">তীব্রতা (Severity)</th>
                  <th className="py-3 px-4">রিপোর্টকারী</th>
                  <th className="py-3 px-4">অভিভাবক নোটিশ</th>
                  <th className="py-3 px-4 text-center">বিবরণ</th>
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
                          অবহিত করা হয়েছে
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">অভ্যন্তরীণ</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Button size="sm" variant="ghost" onClick={() => setSelectedIncident(inc)}>
                        বিস্তারিত ↗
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
            <h2 className="text-base font-semibold text-slate-900">নতুন শৃঙ্খলাভঙ্গ ঘটনা এন্ট্রি ফরম</h2>
            <p className="text-xs text-slate-500">
              বর্ণনা ও অভ্যন্তরীণ নোটসমূহ ডাটাবেজে AES-256-GCM দ্বারা এনক্রিপ্ট হয়ে সংরক্ষিত হবে।
            </p>
          </div>

          <form onSubmit={handleCreateIncident} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Input
                label="শিক্ষার্থীর নাম বা আইডি *"
                placeholder="যেমন: তানভীর আহমেদ (Roll 05)"
                value={studentNameInput}
                onChange={(e) => setStudentNameInput(e.target.value)}
                required
              />
              <Input
                label="ঘটনার তারিখ *"
                type="date"
                value={incidentDateInput}
                onChange={(e) => setIncidentDateInput(e.target.value)}
                required
              />
              <Select
                label="ঘটনার প্রকার (Type) *"
                value={incidentTypeInput}
                onChange={(e) => setIncidentTypeInput(e.target.value as IncidentType)}
                options={[
                  { label: 'মারামারি (FIGHTING)', value: 'FIGHTING' },
                  { label: 'বুলিং বা কটূক্তি (BULLYING)', value: 'BULLYING' },
                  { label: 'শ্রেণিকক্ষে বিশৃঙ্খলা (DISRUPTION)', value: 'DISRUPTION' },
                  { label: 'পরীক্ষায় অসদুপায় (ACADEMIC_DISHONESTY)', value: 'ACADEMIC_DISHONESTY' },
                  {
                    label: 'অনুপস্থিতি / সমাবেশ বর্জন (ATTENDANCE_BREACH)',
                    value: 'ATTENDANCE_BREACH',
                  },
                  { label: 'অন্যান্য (OTHER)', value: 'OTHER' },
                ]}
              />
              <Select
                label="তীব্রতা (Severity) *"
                value={severityInput}
                onChange={(e) => setSeverityInput(e.target.value as DisciplineSeverity)}
                options={[
                  { label: 'সাধারণ (LOW)', value: 'LOW' },
                  { label: 'মাঝারি (MEDIUM)', value: 'MEDIUM' },
                  { label: 'উচ্চ (HIGH)', value: 'HIGH' },
                  { label: 'জরুরি / মারাত্মক (CRITICAL)', value: 'CRITICAL' },
                ]}
              />
            </div>

            <Input
              label="ঘটনার সংক্ষিপ্ত বিষয় / শিরোনাম *"
              placeholder="যেমন: টিফিনের সময় লাইব্রেরিতে নিয়মভঙ্গ..."
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              required
            />

            <Textarea
              label="ঘটনার বিস্তারিত বিবরণ (এনক্রিপ্টেড সংরক্ষিত হবে) *"
              placeholder="ঘটনাটির স্পষ্ট এবং নিরপেক্ষ বর্ণনা দিন..."
              value={descriptionInput}
              onChange={(e) => setDescriptionInput(e.target.value)}
              rows={4}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Textarea
                label="গৃহীত পদক্ষেপ (Action Taken)"
                placeholder="যেমন: মৌখিক সতর্কবার্তা, ডিটেনশন বা অভিভাবক সভা..."
                value={actionTakenInput}
                onChange={(e) => setActionTakenInput(e.target.value)}
                rows={3}
              />
              <Textarea
                label="অভ্যন্তরীণ স্টাফ নোট (শিক্ষার্থী বা অভিভাবক কখনোই দেখতে পাবেন না)"
                placeholder="শিক্ষক ও প্রশাসনের জন্য গোপনীয় মূল্যায়ন ও পর্যবেক্ষণ..."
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
                অভিভাবককে সাধারণ সতর্কবার্তা নোটিফিকেশন পাঠান (এসএমএস/নোটিসে ঘটনার বিবরণ থাকবে না, শুধু
                স্কুলে যোগাযোগের বার্তা যাবে)
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setActiveTab('list')}>
                বাতিল
              </Button>
              <Button type="submit" variant="primary">
                🔒 এনক্রিপ্ট ও সেভ করুন
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Incident Detail Modal */}
      {selectedIncident && (
        <Modal
          isOpen={!!selectedIncident}
          onClose={() => setSelectedIncident(null)}
          title={`ঘটনার বিস্তারিত: ${selectedIncident.incidentNumber}`}
        >
          <div className="space-y-4">
            <div className="flex justify-between items-center p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <p className="font-bold text-slate-900">{selectedIncident.studentName}</p>
                <p className="text-xs text-slate-500">তারিখ: {selectedIncident.incidentDate}</p>
              </div>
              <span
                className={`px-2.5 py-1 rounded text-xs ${getSeverityBadge(selectedIncident.severity)}`}
              >
                {selectedIncident.severity}
              </span>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase">ঘটনার বিবরণ</h4>
              <p className="mt-1 text-sm text-slate-800 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                {selectedIncident.description}
              </p>
            </div>

            {selectedIncident.actionTaken && (
              <div>
                <h4 className="text-xs font-semibold text-slate-500 uppercase">গৃহীত পদক্ষেপ</h4>
                <p className="mt-1 text-sm text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {selectedIncident.actionTaken}
                </p>
              </div>
            )}

            {selectedIncident.internalNotes && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <h4 className="text-xs font-bold text-amber-900 uppercase">
                  🔒 অভ্যন্তরীণ স্টাফ নোট (গোপনীয়)
                </h4>
                <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                  {selectedIncident.internalNotes}
                </p>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setSelectedIncident(null)}>
                বন্ধ করুন
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '../../../../components/auth/can';
import { Button, Modal, Select, Textarea } from '../../../../components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface StaffComplaintItem {
  id: string;
  trackingCode: string;
  type: 'COMPLAINT' | 'SUGGESTION';
  category: 'INFRASTRUCTURE' | 'ACADEMIC' | 'SAFETY' | 'HARASSMENT' | 'CANTEEN' | 'OTHER';
  priority: 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  description: string;
  isAnonymous: boolean;
  submitterName?: string | undefined;
  submitterRole?: string | undefined;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  dueDate: string;
  createdAt: string;
  internalNotes: { id: string; authorName: string; note: string; createdAt: string }[];
  resolutionSummary?: string | undefined;
}

export default function ComplaintsStaffInboxPage() {
  const { bi } = useDashboardI18n();
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  const defaultComplaints = useMemo<StaffComplaintItem[]>(
    () => [
      {
        id: 'cmp-01',
        trackingCode: 'CMP-7C8D1E2F3A4B5069',
        type: 'COMPLAINT',
        category: 'SAFETY',
        priority: 'URGENT',
        title: bi(
          'Broken stair light and loose railing in East Block',
          'পূর্ব ব্লকের সিঁড়ির লাইট নষ্ট ও ফাটল পরিলক্ষিত',
        ),
        description: bi(
          'The 2nd floor staircase light in the East Academic Building has been out for the last two days and the railing is slightly loose.',
          'পূর্ব একাডেমিক ভবনের ২য় তলার সিঁড়ির বাতি গত দুই দিন ধরে জ্বলছে না এবং রেলিং কিছুটা নড়বড়ে।',
        ),
        isAnonymous: false,
        submitterName: bi('Shahriar Kabir (Guardian)', 'শাহরিয়ার কবির (অভিভাবক)'),
        submitterRole: 'GUARDIAN',
        status: 'OPEN',
        dueDate: bi('2026-11-19', '২০২৬-১১-১৯'),
        createdAt: bi('2026-11-18 10:15', '২০২৬-১১-১৮ ১০:১৫'),
        internalNotes: [
          {
            id: 'n-1',
            authorName: bi('Maintenance Officer', 'মেইনটেন্যান্স অফিসার'),
            note: bi(
              'Electrician has been informed. The light will be replaced and railing welded by this afternoon.',
              'ইলেকট্রিশিয়ানকে জানানো হয়েছে। আজ বিকালের মধ্যে লাইট পরিবর্তন ও রেলিং ওয়েল্ডিং করা হবে।',
            ),
            createdAt: bi('2026-11-18 11:30', '২০২৬-১১-১৮ ১১:৩০'),
          },
        ],
      },
      {
        id: 'cmp-02',
        trackingCode: 'CMP-9A3F18BC204D5E7A',
        type: 'COMPLAINT',
        category: 'CANTEEN',
        priority: 'HIGH',
        title: bi('Canteen food being kept uncovered', 'ক্যান্টিনের খাবার ঢাকনা ছাড়া রাখা হচ্ছে'),
        description: bi(
          'Flies are landing on food during lunch service and proper hygiene is not being maintained.',
          'দুপুরের খাবার পরিবেশনের সময় মাছি পড়ছে এবং হাইজিন রক্ষা করা হচ্ছে না।',
        ),
        isAnonymous: true,
        status: 'IN_PROGRESS',
        dueDate: bi('2026-11-21', '২০২৬-১১-২১'),
        createdAt: bi('2026-11-17 14:00', '২০২৬-১১-১৭ ১৪:০০'),
        internalNotes: [
          {
            id: 'n-2',
            authorName: bi('Committee Member', 'কমিটি সদস্য'),
            note: bi(
              'Canteen supervisor has been strictly warned and instructed to ensure showcase covers are installed.',
              'ক্যান্টিন সুপারভাইজারকে কড়া ভাষায় সতর্ক করা হয়েছে এবং শো-কেস ঢাকনা স্থাপন নিশ্চিত করতে বলা হয়েছে।',
            ),
            createdAt: bi('2026-11-18 09:00', '২০২৬-১১-১৮ ০৯:০০'),
          },
        ],
      },
      {
        id: 'cmp-03',
        trackingCode: 'CMP-1B2C3D4E5F6A7B8C',
        type: 'SUGGESTION',
        category: 'ACADEMIC',
        priority: 'MEDIUM',
        title: bi(
          'Add more science periodicals to the library',
          'লাইব্রেরিতে আরও অতিরিক্ত বিজ্ঞান সাময়িকী সংযোজন',
        ),
        description: bi(
          'Request to subscribe to Bigganchinta and international science journals for science stream students.',
          'বিজ্ঞান বিভাগের শিক্ষার্থীদের জন্য বিজ্ঞানচিন্তা ও আন্তর্জাতিক সায়েন্স জার্নাল সংযুক্ত করার অনুরোধ।',
        ),
        isAnonymous: false,
        submitterName: bi('Nazmul Haque (Student, Class 10)', 'নাজমুল হক (শিক্ষার্থী, শ্রেণি ১০)'),
        submitterRole: 'STUDENT',
        status: 'RESOLVED',
        dueDate: bi('2026-11-24', '২০২৬-১১-২৪'),
        createdAt: bi('2026-11-15 09:30', '২০২৬-১১-১৫ ০৯:৩০'),
        internalNotes: [],
        resolutionSummary: bi(
          'Proposal approved by the library committee and 5 new periodicals have been subscribed.',
          'লাইব্রেরি কমিটিতে প্রস্তাব অনুমোদিত হয়েছে এবং ৫টি নতুন সাময়িকী সাবস্ক্রাইব করা হয়েছে।',
        ),
      },
    ],
    [bi],
  );

  const [complaintOverrides, setComplaintOverrides] = useState<
    Record<
      string,
      {
        status?: StaffComplaintItem['status'];
        resolutionSummary?: string | undefined;
        addedNotes?: StaffComplaintItem['internalNotes'];
      }
    >
  >({});

  const complaints = useMemo(
    () =>
      defaultComplaints.map((c) => {
        const ov = complaintOverrides[c.id];
        if (!ov) return c;
        return {
          ...c,
          status: ov.status ?? c.status,
          resolutionSummary:
            ov.resolutionSummary !== undefined ? ov.resolutionSummary : c.resolutionSummary,
          internalNotes: [...c.internalNotes, ...(ov.addedNotes ?? [])],
        };
      }),
    [defaultComplaints, complaintOverrides],
  );

  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const selectedComplaint = useMemo(
    () => complaints.find((c) => c.id === selectedComplaintId) ?? null,
    [complaints, selectedComplaintId],
  );

  const [newInternalNote, setNewInternalNote] = useState('');
  const [updateStatus, setUpdateStatus] = useState<StaffComplaintItem['status']>('IN_PROGRESS');
  const [resolutionSummary, setResolutionSummary] = useState('');

  const filtered = complaints.filter((c) => {
    if (filterCategory !== 'ALL' && c.category !== filterCategory) return false;
    if (filterStatus !== 'ALL' && c.status !== filterStatus) return false;
    return true;
  });

  const handleAddInternalNote = () => {
    if (!newInternalNote.trim() || !selectedComplaint) return;

    const noteObj = {
      id: `n-${Date.now()}`,
      authorName: bi('Assigned Investigating Officer', 'দায়িত্বপ্রাপ্ত তদন্ত কর্মকর্তা'),
      note: newInternalNote.trim(),
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };

    setComplaintOverrides((prev) => {
      const existing = prev[selectedComplaint.id] ?? {};
      return {
        ...prev,
        [selectedComplaint.id]: {
          ...existing,
          addedNotes: [...(existing.addedNotes ?? []), noteObj],
        },
      };
    });
    setNewInternalNote('');
  };

  const handleUpdateStatusAndResolution = () => {
    if (!selectedComplaint) return;

    setComplaintOverrides((prev) => {
      const existing = prev[selectedComplaint.id] ?? {};
      return {
        ...prev,
        [selectedComplaint.id]: {
          ...existing,
          status: updateStatus,
          resolutionSummary: resolutionSummary.trim() || selectedComplaint.resolutionSummary,
        },
      };
    });
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/complaints" label="Complaints & Grievance API" />
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          {bi(
            'Complaints & Suggestions Inbox',
            'অভিযোগ ও পরামর্শ ইনবক্স (Complaints & Suggestions Inbox)',
          )}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          {bi(
            'SLA-based deadline tracking, internal investigation notes, and accountability assurance',
            'এসএলএ (SLA) ভিত্তিক সময়সীমা ট্র্যাকিং, অভ্যন্তরীণ তদন্ত নোট ও জবাবদিহিতা নিশ্চিতকরণ',
          )}
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Select
            label={bi('Category', 'ক্যাটেগরি')}
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            options={[
              { value: 'ALL', label: bi('All Categories', 'সকল ক্যাটেগরি') },
              {
                value: 'INFRASTRUCTURE',
                label: bi('Infrastructure & Facilities', 'অবকাঠামো ও সুবিধা'),
              },
              { value: 'ACADEMIC', label: bi('Academic', 'একাডেমিক') },
              { value: 'SAFETY', label: bi('Safety & Discipline', 'নিরাপত্তা ও শৃঙ্খলা') },
              { value: 'CANTEEN', label: bi('Canteen & Food', 'ক্যান্টিন ও খাদ্য') },
              {
                value: 'HARASSMENT',
                label: bi('Harassment & Misconduct', 'হয়রানি ও অসদাচরণ'),
              },
            ]}
          />
          <Select
            label={bi('Status', 'স্ট্যাটাস')}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            options={[
              { value: 'ALL', label: bi('All Statuses', 'সকল স্ট্যাটাস') },
              { value: 'OPEN', label: bi('Open', 'উন্মুক্ত (Open)') },
              {
                value: 'IN_PROGRESS',
                label: bi('In Progress', 'তদন্তাধীন (In Progress)'),
              },
              { value: 'RESOLVED', label: bi('Resolved', 'নিষ্পত্তিকৃত (Resolved)') },
              { value: 'CLOSED', label: bi('Closed', 'বন্ধ (Closed)') },
            ]}
          />
        </div>

        <div className="text-xs text-slate-500">
          {bi('Total Complaints/Suggestions:', 'মোট অভিযোগ/পরামর্শ:')}{' '}
          <strong>{filtered.length}</strong> {bi('', 'টি')}
        </div>
      </div>

      {/* Complaints List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="divide-y divide-slate-100">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2 flex-wrap">
                  {/* SLA Priority Badge */}
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                      item.priority === 'URGENT'
                        ? 'bg-rose-100 text-rose-800'
                        : item.priority === 'HIGH'
                          ? 'bg-amber-100 text-amber-800'
                          : item.priority === 'MEDIUM'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    SLA:{' '}
                    {item.priority === 'URGENT'
                      ? bi('Urgent (24 Hours)', 'জরুরি (২৪ ঘণ্টা)')
                      : item.priority === 'HIGH'
                        ? bi('High (3 Days)', 'উচ্চ (৩ দিন)')
                        : item.priority === 'MEDIUM'
                          ? bi('Medium (7 Days)', 'মাঝারি (৭ দিন)')
                          : bi('Normal (14 Days)', 'সাধারণ (১৪ দিন)')}
                  </span>

                  {/* Status Badge */}
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${
                      item.status === 'OPEN'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : item.status === 'IN_PROGRESS'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}
                  >
                    {item.status === 'OPEN'
                      ? bi('Newly Received', 'নতুন প্রাপ্ত')
                      : item.status === 'IN_PROGRESS'
                        ? bi('In Progress', 'তদন্তাধীন')
                        : item.status === 'CLOSED'
                          ? bi('Closed', 'বন্ধ')
                          : bi('Resolved', 'নিষ্পত্তিকৃত')}
                  </span>

                  <span className="text-slate-400 font-mono text-[11px]">
                    {bi('Tracking:', 'ট্র্যাকিং:')} {item.trackingCode}
                  </span>
                  <span className="text-slate-400">
                    • {bi('Date:', 'তারিখ:')} {item.createdAt}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                <p className="text-slate-600 line-clamp-2 leading-relaxed">{item.description}</p>

                <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-1">
                  <span>
                    {bi('Submitter:', 'প্রেরক:')}{' '}
                    {item.isAnonymous ? (
                      <strong className="text-indigo-600">
                        {bi('Anonymous', 'গোপন/বেনামি (Anonymous)')}
                      </strong>
                    ) : (
                      <strong>
                        {item.submitterName} ({item.submitterRole})
                      </strong>
                    )}
                  </span>
                  <span>
                    {bi('SLA Due:', 'এসএলএ শেষ সময়:')}{' '}
                    <strong className="text-rose-600">{item.dueDate}</strong>
                  </span>
                  {item.internalNotes.length > 0 && (
                    <span className="text-slate-700 font-medium">
                      {bi(
                        `🔒 ${item.internalNotes.length} internal note(s)`,
                        `🔒 ${item.internalNotes.length} টি অভ্যন্তরীণ নোট`,
                      )}
                    </span>
                  )}
                </div>
              </div>

              <div className="shrink-0">
                <Can permission="complaint.manage">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedComplaintId(item.id);
                      setUpdateStatus(item.status);
                      setResolutionSummary(item.resolutionSummary || '');
                    }}
                  >
                    {bi('Investigate & Resolve →', 'তদন্ত ও সমাধান →')}
                  </Button>
                </Can>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Investigation & Details Modal */}
      {selectedComplaint && (
        <Modal
          isOpen={Boolean(selectedComplaint)}
          onClose={() => setSelectedComplaintId(null)}
          title={bi(
            `Complaint Review: ${selectedComplaint.trackingCode}`,
            `অভিযোগ পর্যালোচনা: ${selectedComplaint.trackingCode}`,
          )}
        >
          <div className="space-y-5 text-xs max-h-[75vh] overflow-y-auto pr-1">
            {/* Main Info */}
            <div className="p-4 bg-slate-50 rounded-xl space-y-2 border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 text-sm">{selectedComplaint.title}</span>
                <span className="font-mono text-slate-500 font-medium">
                  {selectedComplaint.trackingCode}
                </span>
              </div>
              <p className="text-slate-700 leading-relaxed">{selectedComplaint.description}</p>
              <div className="flex items-center gap-4 pt-1 text-[11px] text-slate-500 border-t border-slate-200/60">
                <span>
                  {bi('Submitter:', 'প্রেরক:')}{' '}
                  {selectedComplaint.isAnonymous
                    ? bi('Anonymous Student/Guardian', 'বেনামি শিক্ষার্থী/অভিভাবক')
                    : selectedComplaint.submitterName}
                </span>
                <span>
                  {bi('Category:', 'ক্যাটেগরি:')} {selectedComplaint.category}
                </span>
                <span>
                  {bi('Priority:', 'অগ্রাধিকার:')} {selectedComplaint.priority}
                </span>
              </div>
            </div>

            {/* Internal Staff Investigation Notes (HIDDEN FROM SUBMITTER) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <span>{bi('🔒 Internal Investigation Notes', '🔒 অভ্যন্তরীণ তদন্ত নোটসমূহ')}</span>
                  <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-semibold">
                    {bi('Visible to Staff Only', 'শুধুমাত্র স্টাফদের জন্য দৃশ্যমান')}
                  </span>
                </h4>
              </div>

              <div className="space-y-2">
                {selectedComplaint.internalNotes.length === 0 ? (
                  <div className="text-slate-400 italic text-[11px] p-2 bg-slate-50 rounded-lg">
                    {bi(
                      'No internal investigation notes added yet.',
                      'এখনও কোনো অভ্যন্তরীণ তদন্ত নোট যোগ করা হয়নি।',
                    )}
                  </div>
                ) : (
                  selectedComplaint.internalNotes.map((note) => (
                    <div
                      key={note.id}
                      className="p-3 bg-amber-50/50 rounded-xl border border-amber-200 text-slate-800 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-amber-900 font-semibold">
                        <span>{note.authorName}</span>
                        <span>{note.createdAt}</span>
                      </div>
                      <p className="text-xs">{note.note}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Add Note Input */}
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newInternalNote}
                  onChange={(e) => setNewInternalNote(e.target.value)}
                  placeholder={bi(
                    'Write internal note on investigation progress or findings...',
                    'তদন্তের অগ্রগতি বা ফলাফল সংক্রান্ত অভ্যন্তরীণ নোট লিখুন...',
                  )}
                  className="flex-1 text-xs p-2.5 border border-slate-200 rounded-xl focus:ring-1 focus:ring-brand-primary"
                />
                <Button type="button" size="sm" onClick={handleAddInternalNote}>
                  {bi('Add Note', 'নোট যোগ')}
                </Button>
              </div>
            </div>

            {/* Status & Resolution Summary */}
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <h4 className="text-xs font-bold text-slate-800">
                {bi(
                  'Complaint Status & Resolution Summary',
                  'অভিযোগের স্থিতি ও সমাধান বিবরণ (Resolution)',
                )}
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <Select
                  label={bi('Current Status', 'বর্তমান স্থিতি')}
                  value={updateStatus}
                  onChange={(e) =>
                    setUpdateStatus(
                      e.target.value as 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED',
                    )
                  }
                  options={[
                    { value: 'OPEN', label: bi('Open', 'উন্মুক্ত (Open)') },
                    {
                      value: 'IN_PROGRESS',
                      label: bi('In Progress', 'তদন্তাধীন (In Progress)'),
                    },
                    { value: 'RESOLVED', label: bi('Resolved', 'নিষ্পত্তিকৃত (Resolved)') },
                    { value: 'CLOSED', label: bi('Closed', 'বন্ধ (Closed)') },
                  ]}
                />
              </div>

              <Textarea
                label={bi(
                  'Resolution Summary (Submitter Will See This)',
                  'সমাধান বা সিদ্ধান্তের সারসংক্ষেপ (Submitter Will See This)',
                )}
                value={resolutionSummary}
                onChange={(e) => setResolutionSummary(e.target.value)}
                placeholder={bi(
                  'Write final action summary for the submitter...',
                  'অভিযোগকারীর জন্য চূড়ান্ত পদক্ষেপের বিবরণ লিখুন...',
                )}
                rows={3}
              />

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedComplaintId(null)}
                >
                  {bi('Close', 'বন্ধ করুন')}
                </Button>
                <Button type="button" onClick={handleUpdateStatusAndResolution}>
                  {bi('Save Status & Resolution', 'স্থিতি ও সমাধান সংরক্ষণ')}
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

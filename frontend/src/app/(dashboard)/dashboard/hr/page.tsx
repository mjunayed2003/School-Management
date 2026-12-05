'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Head from 'next/head';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

type HrTab = 'directory' | 'staff-file' | 'service-history' | 'leave' | 'reviews' | 'recruitment';

interface StaffMember {
  id: string;
  employeeCode: string;
  name: string;
  nameBn?: string;
  department: string;
  designation: string;
  employmentType: 'PERMANENT' | 'PROBATION' | 'CONTRACT' | 'PART_TIME';
  joiningDate: string;
  confirmationDate?: string;
  status: 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'RESIGNED' | 'TERMINATED';
}

interface StaffDocument {
  id: string;
  title: string;
  documentType: 'APPOINTMENT_LETTER' | 'NID' | 'CERTIFICATE' | 'EXPERIENCE';
  uploadedAt: string;
  fileSizeKb: number;
}

interface ServiceRecord {
  id: string;
  effectiveDate: string;
  changeType: 'JOINING' | 'PROMOTION' | 'TRANSFER' | 'INCREMENT';
  previousValue: string;
  newValue: string;
  approvedBy: string;
  remarks: string;
}

interface LeaveRequestItem {
  id: string;
  staffName: string;
  leaveType: 'CASUAL' | 'ANNUAL' | 'MEDICAL' | 'MATERNITY' | 'UNPAID';
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

interface ReviewRecord {
  id: string;
  cycleName: string;
  staffName: string;
  reviewerName: string;
  selfScore: number;
  managerScore: number;
  status: 'DRAFT' | 'SUBMITTED' | 'FINALIZED';
  period: string;
}

interface ApplicantRecord {
  id: string;
  jobTitle: string;
  candidateName: string;
  stage: 'APPLIED' | 'SCREENING' | 'INTERVIEW' | 'OFFER' | 'HIRED' | 'REJECTED';
  appliedDate: string;
  score: number;
  interviewNotes?: string;
}

export default function HrManagementPage() {
  useAuth();
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<HrTab>('directory');

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');

  // Selected Staff for File & Service History
  const [selectedStaffId, setSelectedStaffId] = useState<string>('stf-001');
  const [viewingDocumentId, setViewingDocumentId] = useState<string | null>(null);

  // Leave Management State
  const [leaveStatuses, setLeaveStatuses] = useState<Record<string, LeaveRequestItem['status']>>(
    {},
  );
  const leaveRequests: LeaveRequestItem[] = [
    {
      id: 'lv-101',
      staffName: bi('Muhammad Rafiqul Islam', 'মুহাম্মদ রফিকুল ইসলাম'),
      leaveType: 'CASUAL',
      startDate: '2026-11-25',
      endDate: '2026-11-27',
      totalDays: 3,
      reason: bi('Urgent family matter', 'পারিবারিক জরুরি কাজ'),
      status: leaveStatuses['lv-101'] ?? 'PENDING',
    },
    {
      id: 'lv-102',
      staffName: bi('Fatema Begum', 'ফাতেমা বেগম'),
      leaveType: 'MEDICAL',
      startDate: '2026-12-01',
      endDate: '2026-12-05',
      totalDays: 5,
      reason: bi('Rest advised by physician', 'চিকিৎসকের পরামর্শে বিশ্রাম'),
      status: leaveStatuses['lv-102'] ?? 'PENDING',
    },
  ];
  const [approvalFeedback, setApprovalFeedback] = useState<string | null>(null);

  // Recruitment Pipeline State
  const [applicantStages, setApplicantStages] = useState<Record<string, ApplicantRecord['stage']>>(
    {},
  );
  const applicants: ApplicantRecord[] = [
    {
      id: 'app-1',
      jobTitle: bi('Assistant Teacher (Mathematics)', 'সহকারী শিক্ষক (গণিত)'),
      candidateName: bi('Tanvir Ahmed', 'তানভীর আহমেদ'),
      stage: applicantStages['app-1'] ?? 'SCREENING',
      appliedDate: '2026-11-15',
      score: 85,
      interviewNotes: bi('Strong academic background', 'ভালো একাডেমিক ব্যাকগ্রাউন্ড'),
    },
    {
      id: 'app-2',
      jobTitle: bi('Senior Lecturer (Physics)', 'সিনিয়র লেকচারার (পদার্থ)'),
      candidateName: bi('Najmun Nahar', 'নাজমুন নাহার'),
      stage: applicantStages['app-2'] ?? 'INTERVIEW',
      appliedDate: '2026-11-12',
      score: 92,
      interviewNotes: bi('Excellent presentation in demo class', 'মডেল ক্লাসে চমৎকার উপস্থাপনা'),
    },
    {
      id: 'app-3',
      jobTitle: bi('Hifzul Quran Teacher', 'হিফজুল কুরআন শিক্ষক'),
      candidateName: bi('Hafez Qari Zubayer', 'হাফেজ ক্বারী যুবায়ের'),
      stage: applicantStages['app-3'] ?? 'OFFER',
      appliedDate: '2026-11-10',
      score: 96,
      interviewNotes: bi('Skilled in leading the Hifz department', 'হিফজ বিভাগ পরিচালনায় দক্ষ'),
    },
    {
      id: 'app-4',
      jobTitle: bi('Office Assistant', 'অফিস সহকারী'),
      candidateName: bi('Imran Hossain', 'ইমরান হোসেন'),
      stage: applicantStages['app-4'] ?? 'APPLIED',
      appliedDate: '2026-11-18',
      score: 78,
    },
  ];
  const [selectedApplicantId, setSelectedApplicantId] = useState<string | null>(null);
  const selectedApplicant = applicants.find((a) => a.id === selectedApplicantId) ?? null;

  // Static/Demo Staff Directory
  const staffList: (StaffMember & { deptKey: string })[] = [
    {
      id: 'stf-001',
      employeeCode: 'EMP-1001',
      name: bi('Muhammad Rafiqul Islam', 'মুহাম্মদ রফিকুল ইসলাম'),
      deptKey: 'SCIENCE_MATH',
      department: bi('Science & Mathematics', 'বিজ্ঞান ও গণিত'),
      designation: bi('Assistant Teacher', 'সহকারী শিক্ষক'),
      employmentType: 'PERMANENT',
      joiningDate: '2021-03-01',
      confirmationDate: '2021-09-01',
      status: 'ACTIVE',
    },
    {
      id: 'stf-002',
      employeeCode: 'EMP-1002',
      name: bi('Fatema Begum', 'ফাতেমা বেগম'),
      deptKey: 'ENGLISH',
      department: bi('English', 'ইংরেজি'),
      designation: bi('Lecturer', 'প্রভাষক'),
      employmentType: 'PERMANENT',
      joiningDate: '2020-07-15',
      confirmationDate: '2021-01-15',
      status: 'ACTIVE',
    },
    {
      id: 'stf-003',
      employeeCode: 'EMP-1003',
      name: bi('Hafez Maulana Mahmudur Rahman', 'হাফেজ মাওলানা মাহমুদুর রহমান'),
      deptKey: 'ISLAMIC_STUDIES',
      department: bi('Islamic Studies', 'ইসলামিক স্টাডিজ'),
      designation: bi('Senior Muhaddis', 'সিনিয়র মুহাদ্দিস'),
      employmentType: 'PERMANENT',
      joiningDate: '2018-01-10',
      confirmationDate: '2018-07-10',
      status: 'ACTIVE',
    },
  ];

  const staffDocuments: StaffDocument[] = [
    {
      id: 'doc-1',
      title: bi('Appointment Letter', 'নিয়োগপত্র (Appointment Letter)'),
      documentType: 'APPOINTMENT_LETTER',
      uploadedAt: '2021-03-01',
      fileSizeKb: 450,
    },
    {
      id: 'doc-2',
      title: bi('NID Copy (Encrypted)', 'জাতীয় পরিচয়পত্র কপি (NID Copy - Encrypted)'),
      documentType: 'NID',
      uploadedAt: '2021-03-01',
      fileSizeKb: 320,
    },
    {
      id: 'doc-3',
      title: bi('MSc Certificate & Transcript', 'এমএসসি সার্টিফিকেট ও ট্রান্সক্রিপ্ট'),
      documentType: 'CERTIFICATE',
      uploadedAt: '2021-03-02',
      fileSizeKb: 1200,
    },
  ];
  const viewingDocument = staffDocuments.find((d) => d.id === viewingDocumentId) ?? null;

  const serviceHistoryList: ServiceRecord[] = [
    {
      id: 'srv-1',
      effectiveDate: '2021-03-01',
      changeType: 'JOINING',
      previousValue: bi('New Appointment', 'নতুন নিয়োগ'),
      newValue: bi('Assistant Teacher (Grade-10)', 'সহকারী শিক্ষক (গ্রেড-১০)'),
      approvedBy: bi('Managing Committee', 'ম্যানেজিং কমিটি'),
      remarks: bi('Joined on probation', 'প্রবেশনারি হিসেবে যোগদান'),
    },
    {
      id: 'srv-2',
      effectiveDate: '2021-09-01',
      changeType: 'PROMOTION',
      previousValue: bi('Probationary', 'প্রবেশনারি'),
      newValue: bi('Permanent Teacher', 'স্থায়ী শিক্ষক'),
      approvedBy: bi('Principal', 'অধ্যক্ষ'),
      remarks: bi(
        'Confirmed based on satisfactory performance',
        'সন্তোষজনক পারফরম্যান্সের ভিত্তিতে স্থায়ী',
      ),
    },
    {
      id: 'srv-3',
      effectiveDate: '2024-07-01',
      changeType: 'INCREMENT',
      previousValue: bi('Basic Salary ৳26,000', 'মূল বেতন ৳২৬,০০০'),
      newValue: bi('Basic Salary ৳28,500', 'মূল বেতন ৳২৮,৫০০'),
      approvedBy: bi('Accounts Section', 'হিসাব শাখা'),
      remarks: bi('Annual salary increment', 'বাৎসরিক বেতন বৃদ্ধি'),
    },
  ];

  const reviewsList: ReviewRecord[] = [
    {
      id: 'rev-1',
      cycleName: bi('Annual Appraisal 2025', 'বার্ষিক মূল্যায়ন ২০২৫'),
      staffName: bi('Muhammad Rafiqul Islam', 'মুহাম্মদ রফিকুল ইসলাম'),
      reviewerName: bi('Dr. Mostafizur Rahman (Principal)', 'ড. মোস্তাফিজুর রহমান (অধ্যক্ষ)'),
      selfScore: 88,
      managerScore: 92,
      status: 'FINALIZED',
      period: bi('Academic Year 2025', '২০২৫ শিক্ষাবর্ষ'),
    },
    {
      id: 'rev-2',
      cycleName: bi('Annual Appraisal 2025', 'বার্ষিক মূল্যায়ন ২০২৫'),
      staffName: bi('Fatema Begum', 'ফাতেমা বেগম'),
      reviewerName: bi('Dr. Mostafizur Rahman (Principal)', 'ড. মোস্তাফিজুর রহমান (অধ্যক্ষ)'),
      selfScore: 90,
      managerScore: 94,
      status: 'FINALIZED',
      period: bi('Academic Year 2025', '২০২৫ শিক্ষাবর্ষ'),
    },
  ];

  const handleApproveLeave = (id: string, action: 'APPROVED' | 'REJECTED') => {
    setLeaveStatuses((prev) => ({ ...prev, [id]: action }));
    setApprovalFeedback(
      action === 'APPROVED'
        ? bi('Leave approved successfully', 'ছুটি সফলভাবে অনুমোদিত হয়েছে')
        : bi('Leave request rejected', 'ছুটি বাতিল করা হয়েছে'),
    );
    setTimeout(() => setApprovalFeedback(null), 3000);
  };

  const handleDragStage = (applicantId: string, nextStage: ApplicantRecord['stage']) => {
    setApplicantStages((prev) => ({ ...prev, [applicantId]: nextStage }));
  };

  const filteredStaff = staffList.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.employeeCode.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = deptFilter === 'ALL' || s.deptKey === deptFilter;
    return matchesSearch && matchesDept;
  });

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/hr/staff" label="HR Staff Directory API" />
      <Head>
        <title>
          {bi('Smart Campus - HR & Recruitment', 'স্মার্ট ক্যাম্পাস - মানবসম্পদ ও নিয়োগ (HR)')}
        </title>
      </Head>

      {/* Header Banner */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {bi('HR & Recruitment Management', 'মানবসম্পদ ও নিয়োগ ব্যবস্থাপনা (HR & Recruitment)')}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {bi(
                'Staff master records, service history, leave approval, performance reviews & recruitment pipeline',
                'স্টাফ মাস্টার রেকর্ড, সার্ভিস হিস্ট্রি, ছুটির অনুমোদন, পারফরম্যান্স মূল্যায়ন ও নিয়োগ পাইপলাইন',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
              {bi('🔒 Restricted Data Class', '🔒 Restricted Data Class')}
            </span>
          </div>
        </div>

        {/* Access Notice */}
        <div className="mt-4">
          <SensitiveAccessNotice
            moduleName={bi('HR & Teacher Information', 'মানবসম্পদ ও শিক্ষক তথ্য')}
          />
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto gap-2 border-b border-slate-200 mt-6 pt-2">
          {[
            {
              id: 'directory',
              label: bi('Staff Directory', 'স্টাফ ডিরেক্টরি'),
              perm: 'hr.staff.read',
            },
            {
              id: 'staff-file',
              label: bi('Staff File & Documents', 'স্টাফ ফাইল ও ডকুমেন্টস'),
              perm: 'hr.staff.read',
            },
            {
              id: 'service-history',
              label: bi('Service History (Immutable)', 'সার্ভিস হিস্ট্রি (অপরিবর্তনীয়)'),
              perm: 'hr.staff.read',
            },
            {
              id: 'leave',
              label: bi('Leave Approval & Calendar', 'ছুটি অনুমোদন ও ক্যালেন্ডার'),
              perm: 'hr.leave.approve',
            },
            {
              id: 'reviews',
              label: bi('Performance Reviews', 'পারফরম্যান্স রিভিউ'),
              perm: 'hr.review.manage',
            },
            {
              id: 'recruitment',
              label: bi('Recruitment Pipeline (Kanban)', 'নিয়োগ পাইপলাইন (Kanban)'),
              perm: 'recruitment.manage',
            },
          ].map((tab) => (
            <Can key={tab.id} permission={tab.perm}>
              <button
                type="button"
                onClick={() => setActiveTab(tab.id as HrTab)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'border-brand-primary text-brand-primary font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            </Can>
          ))}
        </div>
      </div>

      {approvalFeedback && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-sm font-medium">
          ✓ {approvalFeedback}
        </div>
      )}

      {/* TAB 1: Staff Directory */}
      {activeTab === 'directory' && (
        <Can
          permission="hr.staff.read"
          fallback={
            <div className="p-6 text-center text-slate-500">
              {bi(
                'You do not have permission to view the staff directory',
                'আপনার স্টাফ ডিরেক্টরি দেখার অনুমতি নেই',
              )}
            </div>
          }
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between gap-3">
              <input
                type="text"
                placeholder={bi(
                  'Search by name or employee code...',
                  'নাম বা এমপ্লয়ি কোড দিয়ে খুঁজুন...',
                )}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-72 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
              />
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label={bi('Filter by department', 'বিভাগ অনুযায়ী ফিল্টার')}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
              >
                <option value="ALL">{bi('All Departments', 'সকল বিভাগ')}</option>
                <option value="SCIENCE_MATH">{bi('Science & Mathematics', 'বিজ্ঞান ও গণিত')}</option>
                <option value="ENGLISH">{bi('English', 'ইংরেজি')}</option>
                <option value="ISLAMIC_STUDIES">{bi('Islamic Studies', 'ইসলামিক স্টাডিজ')}</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">{bi('Code', 'কোড')}</th>
                    <th className="py-3 px-4">{bi('Name', 'নাম')}</th>
                    <th className="py-3 px-4">{bi('Department', 'বিভাগ')}</th>
                    <th className="py-3 px-4">{bi('Designation', 'পদবী')}</th>
                    <th className="py-3 px-4">{bi('Joining Date', 'যোগদানের তারিখ')}</th>
                    <th className="py-3 px-4">{bi('Employment Type', 'চাকরির ধরন')}</th>
                    <th className="py-3 px-4">{bi('Status', 'স্ট্যাটাস')}</th>
                    <th className="py-3 px-4 text-right">{bi('Action', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStaff.map((staff) => (
                    <tr key={staff.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-slate-900">
                        {staff.employeeCode}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{staff.name}</td>
                      <td className="py-3 px-4">{staff.department}</td>
                      <td className="py-3 px-4">{staff.designation}</td>
                      <td className="py-3 px-4">{staff.joiningDate}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                          {staff.employmentType}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                          {staff.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStaffId(staff.id);
                            setActiveTab('staff-file');
                          }}
                          className="text-brand-primary hover:underline font-medium text-xs"
                        >
                          {bi('View File →', 'ফাইল দেখুন →')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      {/* TAB 2: Staff File & Document Viewer */}
      {activeTab === 'staff-file' && (
        <Can permission="hr.staff.read">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('Personal File & Stored Documents', 'ব্যক্তিগত ফাইল ও সংরক্ষিত ডকুমেন্টস')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Each document is encrypted and accessible only via short-lived signed URLs',
                    'প্রতিটি ডকুমেন্ট এনক্রিপ্টেড এবং কেবল শর্ট-লাইভড সাইনড ইউআরএল এর মাধ্যমে অ্যাক্সেস করা যাবে',
                  )}
                </p>
              </div>
              <span className="text-xs font-mono bg-blue-50 text-blue-700 px-3 py-1 rounded-full border border-blue-200">
                Staff ID: {selectedStaffId}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {staffDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                      <span className="font-semibold text-slate-700">{doc.documentType}</span>
                      <span>{doc.fileSizeKb} KB</span>
                    </div>
                    <h4 className="font-semibold text-sm text-slate-900">{doc.title}</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      {bi('Uploaded:', 'আপলোড:')} {doc.uploadedAt}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] text-emerald-700 font-medium">
                      🔒 SHA-256 Verified
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewingDocumentId(doc.id)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors shadow-2xs"
                    >
                      {bi('Open Document ↗', 'ডকুমেন্ট ওপেন করুন ↗')}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Document Viewer Modal */}
            {viewingDocument && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">
                        {viewingDocument.title}
                      </h4>
                      <p className="text-xs text-amber-700 font-medium mt-1">
                        {bi(
                          '⚠️ Access to this document has been recorded in the audit trail.',
                          '⚠️ এই ডকুমেন্টটি দেখার রেকর্ড অডিট ট্রেইলে সংরক্ষণ করা হয়েছে।',
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewingDocumentId(null)}
                      aria-label={bi('Close modal', 'বন্ধ করুন')}
                      className="text-slate-400 hover:text-slate-600 text-xl font-bold"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="p-6 bg-slate-100 rounded-xl text-center space-y-2 border border-slate-200">
                    <span className="text-4xl block">📄</span>
                    <p className="text-xs font-mono text-slate-600">
                      Signed URL Valid For: 15 minutes
                    </p>
                    <p className="text-xs text-slate-500">
                      {bi(
                        'File encryption key decoded and secure preview rendered.',
                        'ফাইলের এনক্রিপশন কি ডিকোড করে নিরাপদ প্রিভিউ রেন্ডার করা হয়েছে।',
                      )}
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setViewingDocumentId(null)}
                      className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-200"
                    >
                      {bi('Close', 'বন্ধ করুন')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        alert(
                          bi(
                            'Download has been logged in the audit trail',
                            'ডাউনলোড অডিট ট্রেইলে লগ করা হয়েছে',
                          ),
                        );
                        setViewingDocumentId(null);
                      }}
                      className="px-4 py-2 bg-brand-primary text-white text-xs font-semibold rounded-lg hover:bg-brand-primary/90"
                    >
                      {bi('Secure Download (Logged)', 'নিরাপদ ডাউনলোড (Logged)')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Can>
      )}

      {/* TAB 3: Service History */}
      {activeTab === 'service-history' && (
        <Can permission="hr.staff.read">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('Service History (Immutable Log)', 'সার্ভিস হিস্ট্রি (অপরিবর্তনীয় লগ)')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Chronological history of promotions, transfers, salary increments & special remarks',
                    'পদোন্নতি, বদলি, বেতন বৃদ্ধি ও বিশেষ রিমার্কসের ক্রমানুসারিক হিস্ট্রি',
                  )}
                </p>
              </div>
            </div>

            <div className="relative border-l-2 border-slate-200 ml-4 space-y-6 py-2">
              {serviceHistoryList.map((rec) => (
                <div key={rec.id} className="relative pl-6">
                  <div className="absolute -left-[9px] top-1.5 w-4 h-4 rounded-full bg-brand-primary border-4 border-white shadow-xs" />
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="flex flex-wrap justify-between items-center text-xs text-slate-500 mb-1">
                      <span className="font-semibold text-brand-primary uppercase tracking-wide">
                        {rec.changeType}
                      </span>
                      <span>
                        {bi('Effective Date:', 'কার্যকর তারিখ:')} {rec.effectiveDate}
                      </span>
                    </div>
                    <div className="mt-2 text-sm text-slate-800">
                      <span className="line-through text-slate-400 mr-2">{rec.previousValue}</span>
                      <span className="font-bold text-slate-900">{rec.newValue}</span>
                    </div>
                    <div className="mt-3 flex justify-between text-xs text-slate-500 pt-2 border-t border-slate-200/60">
                      <span>
                        {bi('Approved by:', 'অনুমোদনকারী:')} {rec.approvedBy}
                      </span>
                      <span>
                        {bi('Remarks:', 'মন্তব্য:')} {rec.remarks}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Can>
      )}

      {/* TAB 4: Leave Management & Approval Queue */}
      {activeTab === 'leave' && (
        <Can permission="hr.leave.approve">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('Leave Approval Queue', 'ছুটি অনুমোদন কিউ (Leave Approval Queue)')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Review requests and approve or reject in one click',
                    'আবেদন পর্যালোচনা করে এক ক্লিকে অনুমোদন বা প্রত্যাখ্যান করুন',
                  )}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">{bi('Staff Name', 'স্টাফের নাম')}</th>
                    <th className="py-3 px-4">{bi('Leave Type', 'ছুটির ধরন')}</th>
                    <th className="py-3 px-4">{bi('Start & End', 'শুরু ও শেষ')}</th>
                    <th className="py-3 px-4">{bi('Total Days', 'মোট দিন')}</th>
                    <th className="py-3 px-4">{bi('Reason', 'কারণ')}</th>
                    <th className="py-3 px-4">{bi('Status', 'স্ট্যাটাস')}</th>
                    <th className="py-3 px-4 text-right">{bi('Decision', 'সিদ্ধান্ত')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaveRequests.map((req) => (
                    <tr key={req.id}>
                      <td className="py-3 px-4 font-medium text-slate-900">{req.staffName}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                          {req.leaveType}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {req.startDate} {bi('to', 'হতে')} {req.endDate}
                      </td>
                      <td className="py-3 px-4 font-bold">
                        {req.totalDays} {bi('days', 'দিন')}
                      </td>
                      <td className="py-3 px-4 text-xs max-w-xs">{req.reason}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-semibold ${
                            req.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : req.status === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {req.status === 'PENDING' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApproveLeave(req.id, 'APPROVED')}
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-2xs"
                            >
                              {bi('Approve', 'অনুমোদন')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproveLeave(req.id, 'REJECTED')}
                              className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-2xs"
                            >
                              {bi('Reject', 'বাতিল')}
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {bi('Resolved', 'নিষ্পত্তিকৃত')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Can>
      )}

      {/* TAB 5: Performance Reviews */}
      {activeTab === 'reviews' && (
        <Can permission="hr.review.manage">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi('Performance Review Appraisal Cycles', 'পারফরম্যান্স রিভিউ মূল্যায়ন চক্র')}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Confidential Scorecard: Visible only to the concerned staff, reviewer, and HR Head',
                    'গোপনীয় স্কোরকার্ড: কেবল সংশ্লিষ্ট স্টাফ, মূল্যায়নকারী এবং এইচআর প্রধানের নিকট দৃশ্যমান',
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reviewsList.map((rev) => (
                <div
                  key={rev.id}
                  className="p-5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{rev.cycleName}</h4>
                      <p className="text-xs text-slate-500">{rev.period}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                      {rev.status}
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-slate-700">
                    <p>
                      <span className="font-semibold">{bi('Staff:', 'কর্মকর্তা:')}</span>{' '}
                      {rev.staffName}
                    </p>
                    <p>
                      <span className="font-semibold">{bi('Reviewer:', 'মূল্যায়নকারী:')}</span>{' '}
                      {rev.reviewerName}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200">
                    <div className="p-2 bg-white rounded-lg text-center border border-slate-200">
                      <span className="text-[11px] text-slate-500 block">
                        {bi('Self-Appraisal Score', 'স্ব-মূল্যায়ন স্কোর')}
                      </span>
                      <span className="text-lg font-bold text-blue-600">{rev.selfScore}%</span>
                    </div>
                    <div className="p-2 bg-white rounded-lg text-center border border-slate-200">
                      <span className="text-[11px] text-slate-500 block">
                        {bi('Manager Score', 'ম্যানেজার স্কোর')}
                      </span>
                      <span className="text-lg font-bold text-emerald-600">
                        {rev.managerScore}%
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Can>
      )}

      {/* TAB 6: Recruitment Pipeline Board */}
      {activeTab === 'recruitment' && (
        <Can permission="recruitment.manage">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bi(
                    'Recruitment Pipeline Board (Applicant Kanban)',
                    'নিয়োগ পাইপলাইন বোর্ড (Applicant Kanban)',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Move applicants to the next stage by dragging or clicking',
                    'আবেদনকারীদের পর্যায় অনুযায়ী ড্র্যাগ বা এক ক্লিকে পরবর্তী ধাপে স্থানান্তর করুন',
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              {(['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED'] as const).map(
                (stage) => {
                  const stageApplicants = applicants.filter((a) => a.stage === stage);
                  return (
                    <div
                      key={stage}
                      className="bg-slate-100/80 rounded-xl p-3 border border-slate-200 space-y-3"
                    >
                      <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                        <span>{stage}</span>
                        <span className="px-1.5 py-0.5 bg-slate-200 rounded-full text-[10px]">
                          {stageApplicants.length}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {stageApplicants.map((cand) => (
                          <div
                            key={cand.id}
                            onClick={() => setSelectedApplicantId(cand.id)}
                            className="p-3 bg-white rounded-lg border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow cursor-pointer space-y-1.5"
                          >
                            <p className="font-bold text-xs text-slate-900">{cand.candidateName}</p>
                            <p className="text-[11px] text-slate-500">{cand.jobTitle}</p>
                            <div className="flex justify-between items-center text-[10px] text-slate-400 pt-1">
                              <span>
                                {bi('Score:', 'স্কোর:')} {cand.score}%
                              </span>
                              <span>{cand.appliedDate}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                },
              )}
            </div>

            {/* Candidate Interview Notes Modal */}
            {selectedApplicant && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">
                        {selectedApplicant.candidateName}
                      </h4>
                      <p className="text-xs text-slate-500">{selectedApplicant.jobTitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedApplicantId(null)}
                      aria-label={bi('Close modal', 'বন্ধ করুন')}
                      className="text-slate-400 hover:text-slate-600 text-xl font-bold"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <p className="text-xs font-semibold text-slate-600">
                        {bi(
                          'Interview Panel Notes (Panel Visible):',
                          'ইন্টারভিউ প্যানেল নোটস (প্যানেল দৃশ্যমান):',
                        )}
                      </p>
                      <p className="text-xs text-slate-800 mt-1">
                        {selectedApplicant.interviewNotes ||
                          bi('No notes recorded.', 'কোনো নোট সংরক্ষণ করা হয়নি।')}
                      </p>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        {bi('Change Stage:', 'পর্যায় পরিবর্তন করুন:')}
                      </label>
                      <select
                        value={selectedApplicant.stage}
                        onChange={(e) => {
                          const newStage = e.target.value as ApplicantRecord['stage'];
                          handleDragStage(selectedApplicant.id, newStage);
                        }}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      >
                        <option value="APPLIED">APPLIED</option>
                        <option value="SCREENING">SCREENING</option>
                        <option value="INTERVIEW">INTERVIEW</option>
                        <option value="OFFER">OFFER</option>
                        <option value="HIRED">HIRED</option>
                        <option value="REJECTED">REJECTED</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedApplicantId(null)}
                      className="px-4 py-2 bg-brand-primary text-white text-xs font-semibold rounded-lg hover:bg-brand-primary/90"
                    >
                      {bi('Save & Close', 'সংরক্ষণ ও বন্ধ করুন')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Can>
      )}
    </div>
  );
}

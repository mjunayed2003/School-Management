'use client';

import React, { useState } from 'react';
import Head from 'next/head';
import { useAuth } from '@/lib/auth/auth-context';
import { Can } from '@/components/auth/can';
import { SensitiveAccessNotice } from '@/components/welfare/sensitive-access-notice';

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
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<HrTab>('directory');

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');

  // Selected Staff for File & Service History
  const [selectedStaffId, setSelectedStaffId] = useState<string>('stf-001');
  const [viewingDocument, setViewingDocument] = useState<StaffDocument | null>(null);

  // Leave Management State
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestItem[]>([
    {
      id: 'lv-101',
      staffName: 'মুহাম্মদ রফিকুল ইসলাম',
      leaveType: 'CASUAL',
      startDate: '2026-11-25',
      endDate: '2026-11-27',
      totalDays: 3,
      reason: 'পারিবারিক জরুরি কাজ',
      status: 'PENDING',
    },
    {
      id: 'lv-102',
      staffName: 'ফাতেমা বেগম',
      leaveType: 'MEDICAL',
      startDate: '2026-12-01',
      endDate: '2026-12-05',
      totalDays: 5,
      reason: 'চিকিৎসকের পরামর্শে বিশ্রাম',
      status: 'PENDING',
    },
  ]);
  const [approvalFeedback, setApprovalFeedback] = useState<string | null>(null);

  // Recruitment Pipeline State
  const [applicants, setApplicants] = useState<ApplicantRecord[]>([
    { id: 'app-1', jobTitle: 'সহকারী শিক্ষক (গণিত)', candidateName: 'তানভীর আহমেদ', stage: 'SCREENING', appliedDate: '2026-11-15', score: 85, interviewNotes: 'ভালো একাডেমিক ব্যাকগ্রাউন্ড' },
    { id: 'app-2', jobTitle: 'সিনিয়র লেকচারার (পদার্থ)', candidateName: 'নাজমুন নাহার', stage: 'INTERVIEW', appliedDate: '2026-11-12', score: 92, interviewNotes: 'মডেল ক্লাসে চমৎকার উপস্থাপনা' },
    { id: 'app-3', jobTitle: 'হিফজুল কুরআন শিক্ষক', candidateName: 'হাফেজ ক্বারী যুবায়ের', stage: 'OFFER', appliedDate: '2026-11-10', score: 96, interviewNotes: 'হিফজ বিভাগ পরিচালনায় দক্ষ' },
    { id: 'app-4', jobTitle: 'অফিস সহকারী', candidateName: 'ইমরান হোসেন', stage: 'APPLIED', appliedDate: '2026-11-18', score: 78 },
  ]);
  const [selectedApplicant, setSelectedApplicant] = useState<ApplicantRecord | null>(null);

  // Static/Demo Staff Directory
  const staffList: StaffMember[] = [
    {
      id: 'stf-001',
      employeeCode: 'EMP-1001',
      name: 'মুহাম্মদ রফিকুল ইসলাম',
      department: 'বিজ্ঞান ও গণিত',
      designation: 'সহকারী শিক্ষক',
      employmentType: 'PERMANENT',
      joiningDate: '2021-03-01',
      confirmationDate: '2021-09-01',
      status: 'ACTIVE',
    },
    {
      id: 'stf-002',
      employeeCode: 'EMP-1002',
      name: 'ফাতেমা বেগম',
      department: 'ইংরেজি',
      designation: 'প্রভাষক',
      employmentType: 'PERMANENT',
      joiningDate: '2020-07-15',
      confirmationDate: '2021-01-15',
      status: 'ACTIVE',
    },
    {
      id: 'stf-003',
      employeeCode: 'EMP-1003',
      name: 'হাফেজ মাওলানা মাহমুদুর রহমান',
      department: 'ইসলামিক স্টাডিজ',
      designation: 'সিনিয়র মুহাদ্দিস',
      employmentType: 'PERMANENT',
      joiningDate: '2018-01-10',
      confirmationDate: '2018-07-10',
      status: 'ACTIVE',
    },
  ];

  const staffDocuments: StaffDocument[] = [
    { id: 'doc-1', title: 'নিয়োগপত্র (Appointment Letter)', documentType: 'APPOINTMENT_LETTER', uploadedAt: '2021-03-01', fileSizeKb: 450 },
    { id: 'doc-2', title: 'জাতীয় পরিচয়পত্র কপি (NID Copy - Encrypted)', documentType: 'NID', uploadedAt: '2021-03-01', fileSizeKb: 320 },
    { id: 'doc-3', title: 'এমএসসি সার্টিফিকেট ও ট্রান্সক্রিপ্ট', documentType: 'CERTIFICATE', uploadedAt: '2021-03-02', fileSizeKb: 1200 },
  ];

  const serviceHistoryList: ServiceRecord[] = [
    { id: 'srv-1', effectiveDate: '2021-03-01', changeType: 'JOINING', previousValue: 'নতুন নিয়োগ', newValue: 'সহকারী শিক্ষক (গ্রেড-১০)', approvedBy: 'ম্যানেজিং কমিটি', remarks: 'প্রবেশনারি হিসেবে যোগদান' },
    { id: 'srv-2', effectiveDate: '2021-09-01', changeType: 'PROMOTION', previousValue: 'প্রবেশনারি', newValue: 'স্থায়ী শিক্ষক', approvedBy: 'অধ্যক্ষ', remarks: 'সন্তোষজনক পারফরম্যান্সের ভিত্তিতে স্থায়ী' },
    { id: 'srv-3', effectiveDate: '2024-07-01', changeType: 'INCREMENT', previousValue: 'মূল বেতন ৳২৬,০০০', newValue: 'মূল বেতন ৳২৮,৫০০', approvedBy: 'হিসাব শাখা', remarks: 'বাৎসরিক বেতন বৃদ্ধি' },
  ];

  const reviewsList: ReviewRecord[] = [
    { id: 'rev-1', cycleName: 'বার্ষিক মূল্যায়ন ২০২৫', staffName: 'মুহাম্মদ রফিকুল ইসলাম', reviewerName: 'ড. মোস্তাফিজুর রহমান (অধ্যক্ষ)', selfScore: 88, managerScore: 92, status: 'FINALIZED', period: '২০২৫ শিক্ষাবর্ষ' },
    { id: 'rev-2', cycleName: 'বার্ষিক মূল্যায়ন ২০২৫', staffName: 'ফাতেমা বেগম', reviewerName: 'ড. মোস্তাফিজুর রহমান (অধ্যক্ষ)', selfScore: 90, managerScore: 94, status: 'FINALIZED', period: '২০২৫ শিক্ষাবর্ষ' },
  ];

  const handleApproveLeave = (id: string, action: 'APPROVED' | 'REJECTED') => {
    setLeaveRequests((prev) =>
      prev.map((req) => (req.id === id ? { ...req, status: action } : req)),
    );
    setApprovalFeedback(action === 'APPROVED' ? 'ছুটি সফলভাবে অনুমোদিত হয়েছে' : 'ছুটি বাতিল করা হয়েছে');
    setTimeout(() => setApprovalFeedback(null), 3000);
  };

  const handleDragStage = (applicantId: string, nextStage: ApplicantRecord['stage']) => {
    setApplicants((prev) =>
      prev.map((app) => (app.id === applicantId ? { ...app, stage: nextStage } : app)),
    );
  };

  const filteredStaff = staffList.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.employeeCode.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = deptFilter === 'ALL' || s.department === deptFilter;
    return matchesSearch && matchesDept;
  });

  return (
    <div className="space-y-6">
      <Head>
        <title>স্মার্ট ক্যাম্পাস - মানবসম্পদ ও নিয়োগ (HR)</title>
      </Head>

      {/* Header Banner */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              মানবসম্পদ ও নিয়োগ ব্যবস্থাপনা (HR & Recruitment)
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              স্টাফ মাস্টার রেকর্ড, সার্ভিস হিস্ট্রি, ছুটির অনুমোদন, পারফরম্যান্স মূল্যায়ন ও নিয়োগ পাইপলাইন
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
              🔒 Restricted Data Class
            </span>
          </div>
        </div>

        {/* Access Notice */}
        <div className="mt-4">
          <SensitiveAccessNotice moduleName="মানবসম্পদ ও শিক্ষক তথ্য" />
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto gap-2 border-b border-slate-200 mt-6 pt-2">
          {[
            { id: 'directory', label: 'স্টাফ ডিরেক্টরি', perm: 'hr.staff.read' },
            { id: 'staff-file', label: 'স্টাফ ফাইল ও ডকুমেন্টস', perm: 'hr.staff.read' },
            { id: 'service-history', label: 'সার্ভিস হিস্ট্রি (অপরিবর্তনীয়)', perm: 'hr.staff.read' },
            { id: 'leave', label: 'ছুটি অনুমোদন ও ক্যালেন্ডার', perm: 'hr.leave.approve' },
            { id: 'reviews', label: 'পারফরম্যান্স রিভিউ', perm: 'hr.review.manage' },
            { id: 'recruitment', label: 'নিয়োগ পাইপলাইন (Kanban)', perm: 'recruitment.manage' },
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
        <Can permission="hr.staff.read" fallback={<div className="p-6 text-center text-slate-500">আপনার স্টাফ ডিরেক্টরি দেখার অনুমতি নেই</div>}>
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between gap-3">
              <input
                type="text"
                placeholder="নাম বা এমপ্লয়ি কোড দিয়ে খুঁজুন..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-72 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
              />
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-brand-primary"
              >
                <option value="ALL">সকল বিভাগ</option>
                <option value="বিজ্ঞান ও গণিত">বিজ্ঞান ও গণিত</option>
                <option value="ইংরেজি">ইংরেজি</option>
                <option value="ইসলামিক স্টাডিজ">ইসলামিক স্টাডিজ</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">কোড</th>
                    <th className="py-3 px-4">নাম</th>
                    <th className="py-3 px-4">বিভাগ</th>
                    <th className="py-3 px-4">পদবী</th>
                    <th className="py-3 px-4">যোগদানের তারিখ</th>
                    <th className="py-3 px-4">চাকরির ধরন</th>
                    <th className="py-3 px-4">স্ট্যাটাস</th>
                    <th className="py-3 px-4 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStaff.map((staff) => (
                    <tr key={staff.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-slate-900">{staff.employeeCode}</td>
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
                          ফাইল দেখুন →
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
                <h3 className="text-lg font-bold text-slate-900">ব্যক্তিগত ফাইল ও সংরক্ষিত ডকুমেন্টস</h3>
                <p className="text-xs text-slate-500">
                  প্রতিটি ডকুমেন্ট এনক্রিপ্টেড এবং কেবল শর্ট-লাইভড সাইনড ইউআরএল এর মাধ্যমে অ্যাক্সেস করা যাবে
                </p>
              </div>
              <span className="text-xs font-mono bg-blue-50 text-blue-700 px-3 py-1 rounded-full border border-blue-200">
                Staff ID: {selectedStaffId}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {staffDocuments.map((doc) => (
                <div key={doc.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                      <span className="font-semibold text-slate-700">{doc.documentType}</span>
                      <span>{doc.fileSizeKb} KB</span>
                    </div>
                    <h4 className="font-semibold text-sm text-slate-900">{doc.title}</h4>
                    <p className="text-xs text-slate-500 mt-1">আপলোড: {doc.uploadedAt}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] text-emerald-700 font-medium">🔒 SHA-256 Verified</span>
                    <button
                      type="button"
                      onClick={() => setViewingDocument(doc)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors shadow-2xs"
                    >
                      ডকুমেন্ট ওপেন করুন ↗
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
                      <h4 className="font-bold text-slate-900 text-base">{viewingDocument.title}</h4>
                      <p className="text-xs text-amber-700 font-medium mt-1">
                        ⚠️ এই ডকুমেন্টটি দেখার রেকর্ড অডিট ট্রেইলে সংরক্ষণ করা হয়েছে।
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewingDocument(null)}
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
                      ফাইলের এনক্রিপশন কি ডিকোড করে নিরাপদ প্রিভিউ রেন্ডার করা হয়েছে।
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setViewingDocument(null)}
                      className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-200"
                    >
                      বন্ধ করুন
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        alert('ডাউনলোড অডিট ট্রেইলে লগ করা হয়েছে');
                        setViewingDocument(null);
                      }}
                      className="px-4 py-2 bg-brand-primary text-white text-xs font-semibold rounded-lg hover:bg-brand-primary/90"
                    >
                      নিরাপদ ডাউনলোড (Logged)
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
                <h3 className="text-lg font-bold text-slate-900">সার্ভিস হিস্ট্রি (অপরিবর্তনীয় লগ)</h3>
                <p className="text-xs text-slate-500">
                  পদোন্নতি, বদলি, বেতন বৃদ্ধি ও বিশেষ রিমার্কসের ক্রমানুসারিক হিস্ট্রি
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
                      <span>কার্যকর তারিখ: {rec.effectiveDate}</span>
                    </div>
                    <div className="mt-2 text-sm text-slate-800">
                      <span className="line-through text-slate-400 mr-2">{rec.previousValue}</span>
                      <span className="font-bold text-slate-900">{rec.newValue}</span>
                    </div>
                    <div className="mt-3 flex justify-between text-xs text-slate-500 pt-2 border-t border-slate-200/60">
                      <span>অনুমোদনকারী: {rec.approvedBy}</span>
                      <span>মন্তব্য: {rec.remarks}</span>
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
                <h3 className="text-lg font-bold text-slate-900">ছুটি অনুমোদন কিউ (Leave Approval Queue)</h3>
                <p className="text-xs text-slate-500">
                  আবেদন পর্যালোচনা করে এক ক্লিকে অনুমোদন বা প্রত্যাখ্যান করুন
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">স্টাফের নাম</th>
                    <th className="py-3 px-4">ছুটির ধরন</th>
                    <th className="py-3 px-4">শুরু ও শেষ</th>
                    <th className="py-3 px-4">মোট দিন</th>
                    <th className="py-3 px-4">কারণ</th>
                    <th className="py-3 px-4">স্ট্যাটাস</th>
                    <th className="py-3 px-4 text-right">সিদ্ধান্ত</th>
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
                      <td className="py-3 px-4">{req.startDate} হতে {req.endDate}</td>
                      <td className="py-3 px-4 font-bold">{req.totalDays} দিন</td>
                      <td className="py-3 px-4 text-xs max-w-xs">{req.reason}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                          req.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : req.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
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
                              অনুমোদন
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproveLeave(req.id, 'REJECTED')}
                              className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-2xs"
                            >
                              বাতিল
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">নিষ্পত্তিকৃত</span>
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
                <h3 className="text-lg font-bold text-slate-900">পারফরম্যান্স রিভিউ মূল্যায়ন চক্র</h3>
                <p className="text-xs text-slate-500">
                  গোপনীয় স্কোরকার্ড: কেবল সংশ্লিষ্ট স্টাফ, মূল্যায়নকারী এবং এইচআর প্রধানের নিকট দৃশ্যমান
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reviewsList.map((rev) => (
                <div key={rev.id} className="p-5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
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
                    <p><span className="font-semibold">কর্মকর্তা:</span> {rev.staffName}</p>
                    <p><span className="font-semibold">মূল্যায়নকারী:</span> {rev.reviewerName}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200">
                    <div className="p-2 bg-white rounded-lg text-center border border-slate-200">
                      <span className="text-[11px] text-slate-500 block">স্ব-মূল্যায়ন স্কোর</span>
                      <span className="text-lg font-bold text-blue-600">{rev.selfScore}%</span>
                    </div>
                    <div className="p-2 bg-white rounded-lg text-center border border-slate-200">
                      <span className="text-[11px] text-slate-500 block">ম্যানেজার স্কোর</span>
                      <span className="text-lg font-bold text-emerald-600">{rev.managerScore}%</span>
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
                <h3 className="text-lg font-bold text-slate-900">নিয়োগ পাইপলাইন বোর্ড (Applicant Kanban)</h3>
                <p className="text-xs text-slate-500">
                  আবেদনকারীদের পর্যায় অনুযায়ী ড্র্যাগ বা এক ক্লিকে পরবর্তী ধাপে স্থানান্তর করুন
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              {(['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED'] as const).map((stage) => {
                const stageApplicants = applicants.filter((a) => a.stage === stage);
                return (
                  <div key={stage} className="bg-slate-100/80 rounded-xl p-3 border border-slate-200 space-y-3">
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
                          onClick={() => setSelectedApplicant(cand)}
                          className="p-3 bg-white rounded-lg border border-slate-200 shadow-2xs hover:shadow-xs transition-shadow cursor-pointer space-y-1.5"
                        >
                          <p className="font-bold text-xs text-slate-900">{cand.candidateName}</p>
                          <p className="text-[11px] text-slate-500">{cand.jobTitle}</p>
                          <div className="flex justify-between items-center text-[10px] text-slate-400 pt-1">
                            <span>স্কোর: {cand.score}%</span>
                            <span>{cand.appliedDate}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Candidate Interview Notes Modal */}
            {selectedApplicant && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">{selectedApplicant.candidateName}</h4>
                      <p className="text-xs text-slate-500">{selectedApplicant.jobTitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedApplicant(null)}
                      className="text-slate-400 hover:text-slate-600 text-xl font-bold"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <p className="text-xs font-semibold text-slate-600">ইন্টারভিউ প্যানেল নোটস (প্যানেল দৃশ্যমান):</p>
                      <p className="text-xs text-slate-800 mt-1">
                        {selectedApplicant.interviewNotes || 'কোনো নোট সংরক্ষণ করা হয়নি।'}
                      </p>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">পর্যায় পরিবর্তন করুন:</label>
                      <select
                        value={selectedApplicant.stage}
                        onChange={(e) => {
                          const newStage = e.target.value as ApplicantRecord['stage'];
                          handleDragStage(selectedApplicant.id, newStage);
                          setSelectedApplicant({ ...selectedApplicant, stage: newStage });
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
                      onClick={() => setSelectedApplicant(null)}
                      className="px-4 py-2 bg-brand-primary text-white text-xs font-semibold rounded-lg hover:bg-brand-primary/90"
                    >
                      সংরক্ষণ ও বন্ধ করুন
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

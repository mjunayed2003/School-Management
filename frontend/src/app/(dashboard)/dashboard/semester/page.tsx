'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface Program {
  id: string;
  code: string;
  primaryName: string;
  secondaryName: string | null;
  degreeType: string;
  totalCredits: number;
}

interface Course {
  id: string;
  code: string;
  primaryTitle: string;
  secondaryTitle: string | null;
  credits: number;
  type: string;
  prerequisiteCode?: string;
}

interface Registration {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  courseCode: string;
  courseTitle: string;
  status: string;
  duesCleared: boolean;
  isOverridden: boolean;
  overrideReason?: string;
}

interface StudentResult {
  studentId: string;
  studentName: string;
  studentCode: string;
  sgpa: number;
  cgpa: number;
  earnedCredits: number;
  standing: string;
  status: 'DRAFT' | 'PUBLISHED';
}

export default function SemesterManagementPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<
    'programs' | 'offerings' | 'registrations' | 'results' | 'transcripts'
  >('programs');

  // Programs state
  const programs = useMemo<Program[]>(
    () => [
      {
        id: 'p-1',
        code: 'BBA',
        primaryName: bi('Bachelor of Business Administration', 'ব্যাচেলর অব বিজনেস অ্যাডমিনিস্ট্রেশন'),
        secondaryName: locale === 'bn' ? 'Bachelor of Business Administration' : null,
        degreeType: 'HONOURS',
        totalCredits: 124,
      },
      {
        id: 'p-2',
        code: 'DIP-CSE',
        primaryName: bi('Diploma in Computer Technology', 'ডিপ্লোমা ইন কম্পিউটার টেকনোলজি'),
        secondaryName: locale === 'bn' ? 'Diploma in Computer Technology' : null,
        degreeType: 'DIPLOMA',
        totalCredits: 148,
      },
    ],
    [locale, bi],
  );

  // Courses state
  const courses = useMemo<Course[]>(
    () => [
      {
        id: 'c-1',
        code: 'CSE-111',
        primaryTitle: bi('Structured Programming Language', 'স্ট্রাকচার্ড প্রোগ্রামিং ল্যাঙ্গুয়েজ'),
        secondaryTitle: locale === 'bn' ? 'Structured Programming Language' : null,
        credits: 3.0,
        type: 'THEORY',
      },
      {
        id: 'c-2',
        code: 'CSE-211',
        primaryTitle: bi('Data Structures', 'ডাটা স্ট্রাকচারস'),
        secondaryTitle: locale === 'bn' ? 'Data Structures' : null,
        credits: 3.0,
        type: 'THEORY',
        prerequisiteCode: 'CSE-111',
      },
      {
        id: 'c-3',
        code: 'CSE-212',
        primaryTitle: bi('Data Structures Lab', 'ডাটা স্ট্রাকচারস ল্যাব'),
        secondaryTitle: locale === 'bn' ? 'Data Structures Lab' : null,
        credits: 1.5,
        type: 'PRACTICAL',
        prerequisiteCode: 'CSE-111',
      },
    ],
    [locale, bi],
  );

  // Registration overrides state
  const seedRegistrations = useMemo<Registration[]>(
    () => [
      {
        id: 'reg-1',
        studentId: 'stu-101',
        studentName: bi('Rakibul Hasan', 'রাকিবুল হাসান (Rakibul Hasan)'),
        studentCode: 'BBA-2026-001',
        courseCode: 'CSE-211',
        courseTitle: 'Data Structures',
        status: 'BLOCKED_DUES',
        duesCleared: false,
        isOverridden: false,
      },
      {
        id: 'reg-2',
        studentId: 'stu-102',
        studentName: bi('Mahiya Sultana', 'মাহিয়া সুলতানা (Mahiya Sultana)'),
        studentCode: 'BBA-2026-002',
        courseCode: 'CSE-211',
        courseTitle: 'Data Structures',
        status: 'REGISTERED',
        duesCleared: true,
        isOverridden: false,
      },
    ],
    [bi],
  );

  const [regOverrides, setRegOverrides] = useState<
    Record<string, { status: string; isOverridden: boolean; overrideReason?: string }>
  >({});

  const registrations = useMemo(
    () => seedRegistrations.map((r) => (regOverrides[r.id] ? { ...r, ...regOverrides[r.id] } : r)),
    [seedRegistrations, regOverrides],
  );

  const [selectedRegId, setSelectedRegId] = useState<string | null>(null);
  const selectedReg = registrations.find((r) => r.id === selectedRegId) || null;
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideNoticeType, setOverrideNoticeType] = useState<'SUCCESS' | null>(null);

  // Results state
  const [resultsPublished, setResultsPublished] = useState(false);
  const results = useMemo<StudentResult[]>(
    () => [
      {
        studentId: 'stu-101',
        studentName: bi('Rakibul Hasan', 'রাকিবুল হাসান'),
        studentCode: 'BBA-2026-001',
        sgpa: 3.65,
        cgpa: 3.52,
        earnedCredits: 18.0,
        standing: 'GOOD_STANDING',
        status: resultsPublished ? 'PUBLISHED' : 'DRAFT',
      },
      {
        studentId: 'stu-102',
        studentName: bi('Mahiya Sultana', 'মাহিয়া সুলতানা'),
        studentCode: 'BBA-2026-002',
        sgpa: 3.85,
        cgpa: 3.78,
        earnedCredits: 18.0,
        standing: 'EXCELLENT',
        status: resultsPublished ? 'PUBLISHED' : 'DRAFT',
      },
    ],
    [bi, resultsPublished],
  );

  const [publishMessageType, setPublishMessageType] = useState<'PUBLISHED' | 'AMENDMENT' | null>(
    null,
  );
  const [amendModalOpen, setAmendModalOpen] = useState(false);
  const [amendReason, setAmendReason] = useState('');

  // Transcript state
  const [transcriptStudentCode, setTranscriptStudentCode] = useState('');
  const [transcriptIssued, setTranscriptIssued] = useState(false);

  const handleOverrideRegistration = (regId: string) => {
    if (!overrideReason.trim()) {
      alert(
        bi(
          'Mandatory override reason required',
          'ম্যান্ডেটরি কারণ উল্লেখ করুন (Mandatory override reason required)',
        ),
      );
      return;
    }

    setRegOverrides((prev) => ({
      ...prev,
      [regId]: {
        status: 'REGISTERED',
        isOverridden: true,
        overrideReason: overrideReason.trim(),
      },
    }));

    setOverrideNoticeType('SUCCESS');
    setSelectedRegId(null);
    setOverrideReason('');
  };

  const handlePublishResults = () => {
    setResultsPublished(true);
    setPublishMessageType('PUBLISHED');
  };

  const handleRequestAmendment = () => {
    if (!amendReason.trim()) {
      alert(bi('Please specify the reason for amendment', 'সংশোধনের সুনির্দিষ্ট কারণ লিখুন'));
      return;
    }
    setPublishMessageType('AMENDMENT');
    setAmendModalOpen(false);
    setAmendReason('');
  };

  const handleIssueTranscript = () => {
    if (!transcriptStudentCode.trim()) {
      alert(bi('Please enter the student ID code', 'শিক্ষার্থীর আইডি কোড প্রদান করুন'));
      return;
    }
    setTranscriptIssued(true);
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint="/api/v1/semester-system/programs"
        label="Semester & Programs API"
      />
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {bi(
              'Semester & Higher Education Management (Semester & Course Hub)',
              'সেমিস্টার সিস্টেম ও উচ্চশিক্ষা ব্যবস্থাপনা (Semester & Course Hub)',
            )}
          </h1>
          <p className="text-sm text-slate-500">
            {bi(
              'Programs, curriculum, course registration overrides, grade calculation, and official transcripts',
              'প্রোগ্রাম, কারিকুলাম, কোর্স রেজিস্ট্রেশন ওভাররাইড, ফলাফল গণনা ও অফিসিয়াল ট্রান্সক্রিপ্ট',
            )}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto space-x-2">
        <button
          onClick={() => setActiveTab('programs')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'programs'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Programs & Curriculum', 'প্রোগ্রাম ও কারিকুলাম')}
        </button>
        <button
          onClick={() => setActiveTab('offerings')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'offerings'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Course Offerings', 'কোর্স অফারিং')}
        </button>
        <button
          onClick={() => setActiveTab('registrations')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'registrations'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Registration Management & Override', 'রেজিস্ট্রেশন ম্যানেজমেন্ট ও ওভাররাইড')}
        </button>
        <button
          onClick={() => setActiveTab('results')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'results'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Result Calculation & Publish', 'ফলাফল গণনা ও প্রকাশ')}
        </button>
        <button
          onClick={() => setActiveTab('transcripts')}
          className={`py-2 px-4 text-sm font-medium border-b-2 whitespace-nowrap ${
            activeTab === 'transcripts'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          {bi('Official Transcripts', 'অফিসিয়াল ট্রান্সক্রিপ্ট')}
        </button>
      </div>

      {/* Tab 1: Programs & Curriculum */}
      {activeTab === 'programs' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-lg border border-slate-200">
            <h2 className="text-lg font-semibold text-slate-800 mb-3">
              {bi('Academic Programs', 'অ্যাকাডেমিক প্রোগ্রামসমূহ (Academic Programs)')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {programs.map((p) => (
                <div key={p.id} className="p-4 border border-slate-200 rounded-md bg-slate-50">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="inline-block px-2 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-800 rounded">
                        {p.code}
                      </span>
                      <h3 className="font-bold text-slate-800 mt-1">{p.primaryName}</h3>
                      {p.secondaryName && (
                        <p className="text-xs text-slate-500">{p.secondaryName}</p>
                      )}
                    </div>
                    <span className="text-xs bg-slate-200 px-2 py-1 rounded text-slate-700">
                      {p.degreeType}
                    </span>
                  </div>
                  <div className="mt-3 text-xs text-slate-600">
                    {bi('Total Credits:', 'মোট ক্রেডিট:')}{' '}
                    <span className="font-semibold">{p.totalCredits}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-5 rounded-lg border border-slate-200">
            <h2 className="text-lg font-semibold text-slate-800 mb-3">
              {bi(
                'Curriculum Courses & Prerequisites',
                'কারিকুলাম কোর্স ও পূর্বশর্ত (Curriculum Courses & Prerequisites)',
              )}
            </h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-slate-600">
                      {bi('Course Code', 'কোর্স কোড')}
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-slate-600">
                      {bi('Course Title', 'কোর্সের শিরোনাম')}
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-slate-600">
                      {bi('Type', 'টাইপ')}
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-slate-600">
                      {bi('Credits', 'ক্রেডিট')}
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-slate-600">
                      {bi('Prerequisite', 'পূর্বশর্ত (Prerequisite)')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {courses.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2 font-mono font-semibold text-slate-800">{c.code}</td>
                      <td className="px-4 py-2">
                        <div>{c.primaryTitle}</div>
                        {c.secondaryTitle && (
                          <div className="text-xs text-slate-400">{c.secondaryTitle}</div>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`px-2 py-0.5 text-xs rounded ${c.type === 'PRACTICAL' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}
                        >
                          {c.type}
                        </span>
                      </td>
                      <td className="px-4 py-2 font-semibold">{c.credits}</td>
                      <td className="px-4 py-2 text-xs">
                        {c.prerequisiteCode ? (
                          <span className="text-rose-600 font-semibold">{c.prerequisiteCode}</span>
                        ) : (
                          <span className="text-slate-400">
                            {bi('No prerequisite', 'কোনো পূর্বশর্ত নেই')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Course Offerings */}
      {activeTab === 'offerings' && (
        <div className="bg-white p-5 rounded-lg border border-slate-200">
          <h2 className="text-lg font-semibold text-slate-800 mb-3">
            {bi(
              'Current Term Course Offerings & Seat Capacity',
              'চলতি টার্ম কোর্স অফারিং ও আসন সংখ্যা',
            )}
          </h2>
          <div className="space-y-3">
            <div className="p-3 border rounded-md flex justify-between items-center bg-slate-50">
              <div>
                <span className="font-mono font-bold text-slate-800">CSE-111 (Section A)</span>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Instructor: Dr. Tanvir Ahmed | Capacity: 40 students',
                    'শিক্ষক: ড. তানভীর আহমেদ | ধারণক্ষমতা: ৪০ জন',
                  )}
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded">
                  {bi('Enrolled: 35 / 40 (5 seats remaining)', 'নিবন্ধিত: ৩৫ / ৪০ (৫ আসন অবশিষ্ট)')}
                </span>
              </div>
            </div>
            <div className="p-3 border rounded-md flex justify-between items-center bg-slate-50">
              <div>
                <span className="font-mono font-bold text-slate-800">CSE-211 (Section A)</span>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Instructor: Engr. Farhana Haque | Capacity: 35 students',
                    'শিক্ষক: ইঞ্জিনিয়ার ফারহানা হক | ধারণক্ষমতা: ৩৫ জন',
                  )}
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-1 rounded">
                  {bi('Enrolled: 35 / 35 (Full)', 'নিবন্ধিত: ৩৫ / ৩৫ (আসন পূর্ণ)')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Registration Management & Override */}
      {activeTab === 'registrations' && (
        <div className="space-y-4">
          {overrideNoticeType === 'SUCCESS' && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded">
              {bi(
                'Registration overridden successfully. Reason recorded in audit log.',
                'রেজিস্ট্রেশন সফলভাবে ওভাররাইড করা হয়েছে। কারণ অডিট লগ-এ রেকর্ড করা হয়েছে।',
              )}
            </div>
          )}

          <div className="bg-white p-5 rounded-lg border border-slate-200">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">
                  {bi(
                    'Student Course Registration Review & Override',
                    'শিক্ষার্থী কোর্স রেজিস্ট্রেশন রিভিউ ও ওভাররাইড',
                  )}
                </h2>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Advisor/Admin approval with mandatory audit reason for unpaid dues or special circumstances',
                    'বকেয়া বা বিশেষ পরিস্থিতিতে অ্যাডভাইজার/অ্যাডমিন কর্তৃক ম্যান্ডেটরি অডিট কারণসহ অনুমোদন',
                  )}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-slate-600">
                      {bi('Student', 'শিক্ষার্থী')}
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-slate-600">
                      {bi('Course', 'কোর্স')}
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-slate-600">
                      {bi('Fee Status', 'ফি স্ট্যাটাস')}
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-slate-600">
                      {bi('Status', 'স্ট্যাটাস')}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-slate-600">
                      {bi('Action', 'অ্যাকশন')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registrations.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2">
                        <div className="font-semibold text-slate-800">{r.studentName}</div>
                        <div className="text-xs text-slate-400">{r.studentCode}</div>
                      </td>
                      <td className="px-4 py-2">
                        <span className="font-mono font-medium">{r.courseCode}</span> -{' '}
                        {r.courseTitle}
                      </td>
                      <td className="px-4 py-2">
                        {r.duesCleared ? (
                          <span className="text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-semibold">
                            {bi('Cleared', 'পরিশোধিত (Cleared)')}
                          </span>
                        ) : (
                          <span className="text-xs text-rose-700 bg-rose-50 px-2 py-0.5 rounded font-semibold">
                            {bi('Unpaid Dues', 'বকেয়া রয়েছে (Unpaid Dues)')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`text-xs px-2 py-0.5 rounded font-semibold ${
                            r.status === 'REGISTERED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {r.status}
                          {r.isOverridden && bi(' (Overridden)', ' (ওভাররাইডেড)')}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        {r.status !== 'REGISTERED' ? (
                          <Can permission="registration.manage">
                            <button
                              onClick={() => {
                                setSelectedRegId(r.id);
                                setOverrideReason('');
                              }}
                              className="px-3 py-1 bg-amber-600 text-white rounded text-xs hover:bg-amber-700"
                            >
                              {bi('Approve Override', 'ওভাররাইড অনুমোদন')}
                            </button>
                          </Can>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {bi('Registered', 'নিবন্ধিত')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Override Modal */}
          {selectedReg && (
            <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-lg p-5 max-w-md w-full space-y-4">
                <h3 className="text-base font-bold text-slate-800">
                  {bi(
                    'Course Registration Override (Mandatory Reason)',
                    'কোর্স রেজিস্ট্রেশন ওভাররাইড (Mandatory Reason)',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi('Enter reason to approve registration of', 'শিক্ষার্থী')}{' '}
                  <span className="font-semibold">{selectedReg.studentName}</span>{' '}
                  {bi('for course', 'এর')}{' '}
                  <span className="font-mono font-semibold">{selectedReg.courseCode}</span>{' '}
                  {bi(
                    '. This will be recorded in the immutable audit log.',
                    'রেজিস্ট্রেশন অনুমোদনের কারণ লিখুন। এটি অপরিবর্তনীয় অডিট লগে সেভ হবে।',
                  )}
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Override Reason *', 'ওভাররাইডের কারণ (Reason) *')}
                  </label>
                  <textarea
                    rows={3}
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder={bi(
                      'e.g., Financial waiver approved by special recommendation of Department Head...',
                      'যেমন: বিভাগীয় প্রধানের বিশেষ সুপারিশক্রমে আর্থিক ছাড় প্রদান...',
                    )}
                    className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <button
                    onClick={() => setSelectedRegId(null)}
                    className="px-3 py-1.5 border border-slate-300 rounded text-xs text-slate-600"
                  >
                    {bi('Cancel', 'বাতিল')}
                  </button>
                  <button
                    onClick={() => handleOverrideRegistration(selectedReg.id)}
                    className="px-4 py-1.5 bg-emerald-600 text-white rounded text-xs font-semibold hover:bg-emerald-700"
                  >
                    {bi('Confirm Override', 'নিশ্চিত করুন (Confirm Override)')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Results & Amendments */}
      {activeTab === 'results' && (
        <div className="space-y-4">
          {publishMessageType && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded">
              {publishMessageType === 'PUBLISHED'
                ? bi(
                    'Semester results have been published successfully and marked immutable.',
                    'সেমিস্টার ফলাফল সফলভাবে প্রকাশিত হয়েছে এবং অপরিবর্তনীয় ঘোষণা করা হয়েছে।',
                  )
                : bi(
                    'Result amendment request submitted for Principal approval (Two-Person Approval Required).',
                    'ফলাফল সংশোধনের আবেদন প্রধান শিক্ষকের অনুমোদনের জন্য জমা দেওয়া হয়েছে (Two-Person Approval Required)।',
                  )}
            </div>
          )}

          <div className="bg-white p-5 rounded-lg border border-slate-200">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">
                  {bi(
                    'Semester Result Calculation Preview (SGPA & CGPA Engine)',
                    'সেমিস্টার রেজাল্ট গণনা প্রিভিউ (SGPA & CGPA Engine)',
                  )}
                </h2>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Verify and publish official results per National University & BTEB grading scales',
                    'জাতীয় বিশ্ববিদ্যালয় ও বিটিইবি স্কেল অনুযায়ী ফলাফল যাচাই ও অফিশিয়াল প্রকাশ',
                  )}
                </p>
              </div>
              <div className="flex space-x-2">
                <Can permission="semester.results.publish">
                  <button
                    onClick={handlePublishResults}
                    className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded hover:bg-emerald-700"
                  >
                    {bi('Publish Official Results', 'অফিসিয়াল ফলাফল প্রকাশ করুন')}
                  </button>
                  <button
                    onClick={() => setAmendModalOpen(true)}
                    className="px-4 py-2 bg-slate-700 text-white text-xs font-semibold rounded hover:bg-slate-800"
                  >
                    {bi('Request Amendment', 'সংশোধনের আবেদন (Amend)')}
                  </button>
                </Can>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-slate-600">
                      {bi('Student', 'শিক্ষার্থী')}
                    </th>
                    <th className="px-4 py-2 text-center font-medium text-slate-600">
                      {bi('Earned Credits', 'অর্জিত ক্রেডিট')}
                    </th>
                    <th className="px-4 py-2 text-center font-medium text-slate-600">
                      {bi('Term SGPA', 'টার্ম SGPA')}
                    </th>
                    <th className="px-4 py-2 text-center font-medium text-slate-600">
                      {bi('Cumulative CGPA', 'ক্রমযোজিত CGPA')}
                    </th>
                    <th className="px-4 py-2 text-center font-medium text-slate-600">
                      {bi('Standing', 'স্ট্যান্ডিং')}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-slate-600">
                      {bi('Status', 'স্ট্যাটাস')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {results.map((r) => (
                    <tr key={r.studentId}>
                      <td className="px-4 py-2">
                        <div className="font-semibold text-slate-800">{r.studentName}</div>
                        <div className="text-xs text-slate-400">{r.studentCode}</div>
                      </td>
                      <td className="px-4 py-2 text-center font-semibold">{r.earnedCredits}</td>
                      <td className="px-4 py-2 text-center font-bold text-emerald-700">
                        {r.sgpa.toFixed(2)}
                      </td>
                      <td className="px-4 py-2 text-center font-bold text-indigo-700">
                        {r.cgpa.toFixed(2)}
                      </td>
                      <td className="px-4 py-2 text-center">
                        <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                          {r.standing}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <span
                          className={`text-xs px-2 py-0.5 rounded font-semibold ${
                            r.status === 'PUBLISHED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Amendment Modal */}
          {amendModalOpen && (
            <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-lg p-5 max-w-md w-full space-y-4">
                <h3 className="text-base font-bold text-slate-800">
                  {bi(
                    'Published Result Amendment Request (Two-Person Amendment)',
                    'প্রকাশিত ফলাফল সংশোধনের আবেদন (Two-Person Amendment)',
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  {bi(
                    'Published results cannot be modified directly. Submit an amendment request with specific reasons and re-evaluation evidence.',
                    'প্রকাশিত ফলাফল সরাসরি পরিবর্তনযোগ্য নয়। সংশোধনের জন্য নির্দিষ্ট কারণ ও নম্বর পুনর্নিরীক্ষণ প্রমাণপত্র সহ আবেদন করতে হবে।',
                  )}
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bi('Amendment Details & Reason *', 'সংশোধনের বিবরণ ও কারণ *')}
                  </label>
                  <textarea
                    rows={3}
                    value={amendReason}
                    onChange={(e) => setAmendReason(e.target.value)}
                    placeholder={bi(
                      'e.g., Correcting totaling error on script: obtained marks 82 instead of 72...',
                      'যেমন: খাতায় গণনার ভুল সংশোধন পূর্বক প্রাপ্ত নম্বর ৭২ এর স্থলে ৮২...',
                    )}
                    className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <button
                    onClick={() => setAmendModalOpen(false)}
                    className="px-3 py-1.5 border border-slate-300 rounded text-xs text-slate-600"
                  >
                    {bi('Cancel', 'বাতিল')}
                  </button>
                  <button
                    onClick={handleRequestAmendment}
                    className="px-4 py-1.5 bg-rose-600 text-white rounded text-xs font-semibold hover:bg-rose-700"
                  >
                    {bi('Submit Request', 'আবেদন প্রেরণ করুন')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Transcripts */}
      {activeTab === 'transcripts' && (
        <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              {bi('Issue Official Academic Transcript', 'অফিসিয়াল অ্যাকাডেমিক ট্রান্সক্রিপ্ট ইস্যু')}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'Automatically verify graduation requirements and generate bilingual (Bangla & English) transcripts with verification QR code',
                'গ্র্যাজুয়েশন শর্তাবলি স্বয়ংক্রিয়ভাবে যাচাইপূর্বক দ্বৈত ভাষায় (বাংলা ও ইংরেজি) কিউআর কোডসহ ট্রান্সক্রিপ্ট প্রস্তুতকরণ',
              )}
            </p>
          </div>

          {transcriptIssued && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded">
              {bi(
                'Academic transcript generated successfully (Serial: TR-2026-000042) with authentic verification QR code attached.',
                'অ্যাকাডেমিক ট্রান্সক্রিপ্ট সফলভাবে প্রস্তুত হয়েছে (ক্রমিক নং: TR-2026-000042) এবং অরিজিনাল ভেরিফিকেশন কিউআর কোড যুক্ত হয়েছে।',
              )}
            </div>
          )}

          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={transcriptStudentCode}
              onChange={(e) => setTranscriptStudentCode(e.target.value)}
              placeholder={bi(
                'Student ID Code (e.g., BBA-2026-001)',
                'শিক্ষার্থীর আইডি কোড (যেমন: BBA-2026-001)',
              )}
              className="flex-1 text-sm p-2 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500"
            />
            <Can permission="transcript.issue">
              <button
                onClick={handleIssueTranscript}
                className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded hover:bg-emerald-700"
              >
                {bi('Issue Transcript', 'ট্রান্সক্রিপ্ট ইস্যু করুন')}
              </button>
            </Can>
          </div>
        </div>
      )}
    </div>
  );
}

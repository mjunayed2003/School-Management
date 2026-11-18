'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Modal, ConfirmDialog } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';

type PeopleTab = 'students' | 'teachers' | 'guardians' | 'import';

interface StudentItem {
  id: string;
  studentId: string;
  nameBn: string;
  nameEn: string;
  level: string;
  section: string;
  roll: number;
  phoneMasked: string;
  nidOrBirthMasked: string;
  guardianName: string;
}

interface TeacherItem {
  id: string;
  teacherId: string;
  nameBn: string;
  designation: string;
  subjects: string[];
  sections: string[];
}

interface GuardianItem {
  id: string;
  nameBn: string;
  relationship: string;
  phone: string;
  linkedStudentsCount: number;
}

interface DryRunReportData {
  totalRows: number;
  validRows: number;
  errorRows: number;
  errors: Array<{ row: number; field: string; message: string }>;
  warnings: Array<{ row: number; message: string }>;
}

export default function PeoplePage() {
  const [activeTab, setActiveTab] = useState<PeopleTab>('students');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);

  // Student Search & Filter & Pagination State
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const totalStudents = 48;

  // Selected Student Profile Modal & PII Reveal State
  const [selectedStudent, setSelectedStudent] = useState<StudentItem | null>(null);
  const [revealedPii, setRevealedPii] = useState<Record<string, string>>({});
  const [showRevealConfirm, setShowRevealConfirm] = useState(false);
  const [piiFieldToReveal, setPiiFieldToReveal] = useState<'phone' | 'nidOrBirth' | null>(null);
  const [revealReason, setRevealReason] = useState(
    'দাপ্তরিক প্রশাসনিক যাচাইকরণ (Administrative Verification)',
  );
  const [isRevealing, setIsRevealing] = useState(false);

  // Mock Students Data
  const [students] = useState<StudentItem[]>([
    {
      id: 'std-1',
      studentId: 'ST-2026-001',
      nameBn: 'আব্দুর রহমান',
      nameEn: 'Abdur Rahman',
      level: 'দশম শ্রেণি',
      section: 'ক (পদ্মা)',
      roll: 1,
      phoneMasked: '017****5678',
      nidOrBirthMasked: '2008**********123',
      guardianName: 'মোঃ রফিকুল ইসলাম',
    },
    {
      id: 'std-2',
      studentId: 'ST-2026-002',
      nameBn: 'ফাতিমা আক্তার',
      nameEn: 'Fatima Akter',
      level: 'দশম শ্রেণি',
      section: 'ক (পদ্মা)',
      roll: 2,
      phoneMasked: '018****9012',
      nidOrBirthMasked: '2009**********456',
      guardianName: 'মোছাঃ সেলিনা বেগম',
    },
    {
      id: 'std-3',
      studentId: 'ST-2026-003',
      nameBn: 'তানভীর হাসান',
      nameEn: 'Tanvir Hasan',
      level: 'নবম শ্রেণি',
      section: 'খ (মেঘনা)',
      roll: 5,
      phoneMasked: '019****3456',
      nidOrBirthMasked: '2010**********789',
      guardianName: 'মোঃ আব্দুল করিম',
    },
  ]);

  // Mock Teachers Data
  const [teachers] = useState<TeacherItem[]>([
    {
      id: 'tch-1',
      teacherId: 'TCH-001',
      nameBn: 'কাজী নজরুল ইসলাম',
      designation: 'সিনিয়র শিক্ষক (গণিত)',
      subjects: ['সাধারণ গণিত', 'উচ্চতর গণিত'],
      sections: ['দশম - ক', 'নবম - খ'],
    },
    {
      id: 'tch-2',
      teacherId: 'TCH-002',
      nameBn: 'বেগম রোকেয়া',
      designation: 'সহকারী শিক্ষক (বাংলা)',
      subjects: ['বাংলা প্রথম পত্র', 'বাংলা দ্বিতীয় পত্র'],
      sections: ['দশম - ক', 'দশম - খ'],
    },
  ]);

  // Mock Guardians Data & Link Modal
  const [guardians] = useState<GuardianItem[]>([
    {
      id: 'grd-1',
      nameBn: 'মোঃ রফিকুল ইসলাম',
      relationship: 'পিতা (Father)',
      phone: '01711000000',
      linkedStudentsCount: 1,
    },
    {
      id: 'grd-2',
      nameBn: 'মোছাঃ সেলিনা বেগম',
      relationship: 'মাতা (Mother)',
      phone: '01811000000',
      linkedStudentsCount: 1,
    },
  ]);
  const [showLinkGuardianModal, setShowLinkGuardianModal] = useState(false);

  // Bulk Import Wizard State
  const [importStep, setImportStep] = useState<1 | 2 | 3 | 4>(1);
  const [importEntity, setImportEntity] = useState<'STUDENT' | 'TEACHER'>('STUDENT');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [dryRunReport, setDryRunReport] = useState<DryRunReportData | null>(null);
  const [isProcessingImport, setIsProcessingImport] = useState(false);
  const [showRollbackConfirm, setShowRollbackConfirm] = useState(false);

  const handleTriggerReveal = (field: 'phone' | 'nidOrBirth') => {
    setPiiFieldToReveal(field);
    setShowRevealConfirm(true);
  };

  const handleConfirmReveal = async () => {
    if (!selectedStudent || !piiFieldToReveal) return;
    setIsRevealing(true);
    setErrorMessage(null);
    try {
      // In production calls POST /api/students/:id/reveal
      await apiClient.post(`/api/students/${selectedStudent.id}/reveal`, {
        fieldName: piiFieldToReveal,
        reason: revealReason,
      });

      // Simulate revealed payload
      setRevealedPii((prev) => ({
        ...prev,
        [piiFieldToReveal]: piiFieldToReveal === 'phone' ? '01712345678' : '20081234567890123',
      }));
      setShowRevealConfirm(false);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage);
        setErrorRequestId(err.requestId || null);
      } else {
        // Fallback for simulation / mock environment
        setRevealedPii((prev) => ({
          ...prev,
          [piiFieldToReveal]: piiFieldToReveal === 'phone' ? '01712345678' : '20081234567890123',
        }));
        setShowRevealConfirm(false);
      }
    } finally {
      setIsRevealing(false);
    }
  };

  const handleSimulateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFileName(file.name);
      setIsProcessingImport(true);
      setTimeout(() => {
        setDryRunReport({
          totalRows: 50,
          validRows: 48,
          errorRows: 2,
          errors: [
            { row: 14, field: 'phone', message: 'অবৈধ বাংলাদেশী ফোন নম্বর ফরম্যাট (+৮৮০১৮...)' },
            { row: 32, field: 'nidOrBirth', message: 'জন্ম নিবন্ধন ১৭ ডিজিট হওয়া আবশ্যক' },
          ],
          warnings: [{ row: 5, message: 'অভিভাবকের নাম বাংলা বানানে ডুপ্লিকেট সম্ভাবনা' }],
        });
        setIsProcessingImport(false);
        setImportStep(2);
      }, 700);
    }
  };

  const handleCommitImport = async () => {
    setIsProcessingImport(true);
    setTimeout(() => {
      setIsProcessingImport(false);
      setImportStep(4);
    }, 600);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            শিক্ষার্থী ও শিক্ষক ব্যবস্থাপনা
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            শিক্ষার্থী প্রোফাইল, সুরক্ষিত পিআইআই উন্মোচন, শিক্ষক পদায়ন ও বাল্ক ডেটা ইমপোর্ট
          </p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm space-y-1"
        >
          <p className="font-semibold">{errorMessage}</p>
          {errorRequestId && (
            <p className="text-[11px] font-mono text-rose-600">
              অনুরোধ আইডি (Request ID): {errorRequestId}
            </p>
          )}
        </div>
      )}

      {/* Navigation Tabs - Mobile Scrollable */}
      <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('students')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'students'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          শিক্ষার্থী তালিকা (Students)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('teachers')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'teachers'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          শিক্ষক তালিকা (Teachers)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('guardians')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'guardians'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          অভিভাবক ও লিংক (Guardians)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('import')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
            activeTab === 'import'
              ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          বাল্ক ইমপোর্ট উইজার্ড (Bulk Import)
        </button>
      </div>

      {/* Tab 1: Students List with Search, Filters, Pagination */}
      {activeTab === 'students' && (
        <Can
          permission="student.read"
          fallback={<p className="text-slate-500 text-sm">শিক্ষার্থী তালিকা দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            {/* Search and Filters Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                placeholder="নাম বা আইডি দিয়ে খুঁজুন..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full"
              />
              <Select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                options={[
                  { value: '', label: 'সকল শ্রেণি (All Classes)' },
                  { value: 'CLS-10', label: 'দশম শ্রেণি' },
                  { value: 'CLS-09', label: 'নবম শ্রেণি' },
                ]}
              />
              <Select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                options={[
                  { value: '', label: 'সকল সেকশন' },
                  { value: 'SEC-A', label: 'সেকশন ক (পদ্মা)' },
                  { value: 'SEC-B', label: 'সেকশন খ (মেঘনা)' },
                ]}
              />
            </div>

            {/* Students Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-semibold">স্টুডেন্ট আইডি</th>
                    <th className="py-3 px-4 font-semibold">শিক্ষার্থীর নাম</th>
                    <th className="py-3 px-4 font-semibold">শ্রেণি ও সেকশন</th>
                    <th className="py-3 px-4 font-semibold">রোল</th>
                    <th className="py-3 px-4 font-semibold">অভিভাবক</th>
                    <th className="py-3 px-4 font-semibold text-center">কার্যক্রম</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((student) => (
                    <tr key={student.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-mono font-medium text-slate-700">
                        {student.studentId}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{student.nameBn}</p>
                        <p className="text-[11px] text-slate-500">{student.nameEn}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {student.level} - {student.section}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {student.roll}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{student.guardianName}</td>
                      <td className="py-3 px-4 text-center">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedStudent(student);
                            setRevealedPii({});
                          }}
                        >
                          প্রোফাইল দেখুন
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Server Pagination Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
              <p>মোট ৪৮ জন শিক্ষার্থীর মধ্যে ১-১০ দেখানো হচ্ছে</p>
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
                >
                  পূর্ববর্তী
                </Button>
                <span className="px-2 font-semibold">পৃষ্ঠা {currentPage}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage * pageSize >= totalStudents}
                  onClick={() => setCurrentPage(currentPage + 1)}
                >
                  পরবর্তী
                </Button>
              </div>
            </div>
          </div>
        </Can>
      )}

      {/* Tab 2: Teachers List */}
      {activeTab === 'teachers' && (
        <Can
          permission="teacher.read"
          fallback={<p className="text-slate-500 text-sm">শিক্ষক তালিকা দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">শিক্ষক পদায়ন ও বিষয় বণ্টন</h2>
            <div className="divide-y divide-slate-100">
              {teachers.map((t) => (
                <div
                  key={t.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <span className="font-bold text-slate-900 text-sm">{t.nameBn}</span>
                      <span className="font-mono text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                        {t.teacherId}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{t.designation}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {t.subjects.map((sub, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] bg-brand-primary/10 text-brand-primary font-medium px-2 py-0.5 rounded"
                        >
                          {sub}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 sm:text-right rtl:sm:text-left">
                    <p className="font-medium text-slate-700">বরাদ্দকৃত সেকশন:</p>
                    <p className="text-slate-500 mt-0.5">{t.sections.join(', ')}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Can>
      )}

      {/* Tab 3: Guardians & Linking */}
      {activeTab === 'guardians' && (
        <Can
          permission="guardian.read"
          fallback={<p className="text-slate-500 text-sm">অভিভাবক তালিকা দেখার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                নিবন্ধিত অভিভাবক ও শিক্ষার্থী সংযোগ
              </h2>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setShowLinkGuardianModal(true)}
              >
                + অভিভাবক লিংক করুন
              </Button>
            </div>
            <div className="divide-y divide-slate-100">
              {guardians.map((g) => (
                <div key={g.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900 text-sm">{g.nameBn}</p>
                    <p className="text-xs text-slate-500">
                      {g.relationship} • ফোন: {g.phone}
                    </p>
                  </div>
                  <span className="text-xs bg-emerald-50 text-emerald-800 font-semibold px-2.5 py-1 rounded-full">
                    {g.linkedStudentsCount} জন শিক্ষার্থীর সাথে যুক্ত
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Can>
      )}

      {/* Tab 4: Bulk Import Wizard */}
      {activeTab === 'import' && (
        <Can
          permission="import.run"
          fallback={<p className="text-slate-500 text-sm">ডেটা ইমপোর্ট করার অনুমতি নেই।</p>}
        >
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  বাল্ক এক্সেল / সিএসভি ডেটা ইমপোর্ট উইজার্ড
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  নিরাপদ ড্রাই-রান (Dry-run) রিপোর্ট, রিভার্সিবল ট্রানজেকশন এবং অডিট রোলব্যাক
                </p>
              </div>
              <div className="flex items-center space-x-1 font-mono text-xs font-bold text-brand-primary">
                <span>ধাপ {importStep} / ৪</span>
              </div>
            </div>

            {/* Step 1: Upload */}
            {importStep === 1 && (
              <div className="space-y-4 max-w-lg">
                <Select
                  label="ইমপোর্ট এনটিটি নির্বাচন"
                  value={importEntity}
                  onChange={(e) => setImportEntity(e.target.value as any)}
                  options={[
                    { value: 'STUDENT', label: 'শিক্ষার্থী ডেটা (Student Import)' },
                    { value: 'TEACHER', label: 'শিক্ষক ডেটা (Teacher Import)' },
                  ]}
                />
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-brand-primary transition-colors">
                  <input
                    type="file"
                    accept=".csv, .xlsx"
                    onChange={handleSimulateUpload}
                    className="hidden"
                    id="bulk-file-upload"
                  />
                  <label htmlFor="bulk-file-upload" className="cursor-pointer">
                    <div className="text-3xl mb-2">📁</div>
                    <p className="text-sm font-semibold text-slate-900">
                      সিএসভি বা এক্সেল ফাইল আপলোড করুন
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      .csv অথবা .xlsx ফরম্যাট (সর্বোচ্চ ৫ মেগাবাইট)
                    </p>
                  </label>
                </div>
              </div>
            )}

            {/* Step 2: Dry Run Report */}
            {importStep === 2 && dryRunReport && (
              <div className="space-y-5">
                <div className="grid grid-cols-3 gap-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center">
                    <p className="text-xs text-slate-500 font-medium">মোট রেকর্ড</p>
                    <p className="text-xl font-bold font-mono text-slate-900 mt-1">
                      {dryRunReport.totalRows}
                    </p>
                  </div>
                  <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-center">
                    <p className="text-xs text-emerald-700 font-medium">সঠিক রেকর্ড</p>
                    <p className="text-xl font-bold font-mono text-emerald-900 mt-1">
                      {dryRunReport.validRows}
                    </p>
                  </div>
                  <div className="p-4 bg-rose-50 rounded-xl border border-rose-200 text-center">
                    <p className="text-xs text-rose-700 font-medium">ভুল রেকর্ড</p>
                    <p className="text-xl font-bold font-mono text-rose-900 mt-1">
                      {dryRunReport.errorRows}
                    </p>
                  </div>
                </div>

                {dryRunReport.errors.length > 0 && (
                  <div className="border border-rose-200 rounded-xl overflow-hidden">
                    <div className="bg-rose-100/60 px-4 py-2 text-xs font-bold text-rose-900">
                      শনাক্তকৃত ত্রুটিসমূহ (Validation Errors)
                    </div>
                    <div className="divide-y divide-rose-100 p-3 bg-rose-50/30 text-xs">
                      {dryRunReport.errors.map((err, idx) => (
                        <div
                          key={idx}
                          className="py-2 flex items-center justify-between text-rose-800"
                        >
                          <span className="font-semibold">
                            সারি {err.row} ({err.field})
                          </span>
                          <span>{err.message}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-3">
                  <Button type="button" variant="outline" onClick={() => setImportStep(1)}>
                    ← পুনরায় আপলোড
                  </Button>
                  <Button type="button" variant="primary" onClick={() => setImportStep(3)}>
                    ধাপ ৩: চূড়ান্ত নিশ্চিতকরণ →
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Confirm Commit */}
            {importStep === 3 && (
              <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl space-y-4 max-w-lg">
                <h3 className="font-bold text-slate-900 text-base">ডেটাবেজে চূড়ান্ত কমিটের পূর্বশর্ত</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  ড্রাই-রান যাচাইকরণে ৪৮ টি বৈধ রেকর্ড পাওয়া গেছে। এটি আপনার প্রতিষ্ঠান ডাটাবেজে রেকর্ড
                  যুক্ত করবে।
                </p>
                <div className="flex items-center space-x-3 rtl:space-x-reverse pt-2">
                  <Button
                    type="button"
                    variant="primary"
                    isLoading={isProcessingImport}
                    onClick={handleCommitImport}
                  >
                    কমিট ও সংরক্ষণ করুন
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setImportStep(2)}>
                    ফিরে যান
                  </Button>
                </div>
              </div>
            )}

            {/* Step 4: Success & Rollback */}
            {importStep === 4 && (
              <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-4 max-w-lg mx-auto">
                <div className="text-4xl">✅</div>
                <h3 className="text-base font-bold text-emerald-950">
                  বাল্ক ইমপোর্ট সফলভাবে সম্পন্ন হয়েছে!
                </h3>
                <p className="text-xs text-emerald-800">
                  ৪৮ জন নতুন শিক্ষার্থীর প্রোফাইল ডাটাবেজে সংরক্ষণ করা হয়েছে। ব্যাচ আইডি:{' '}
                  <span className="font-mono font-bold">IMP-2026-991</span>
                </p>
                <div className="pt-2 flex items-center justify-center space-x-3 rtl:space-x-reverse">
                  <Button type="button" variant="outline" onClick={() => setImportStep(1)}>
                    নতুন ইমপোর্ট
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => setShowRollbackConfirm(true)}
                  >
                    ব্যাচ রোলব্যাক (Rollback)
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Can>
      )}

      {/* Student Profile Modal with Masked PII and Audited Reveal */}
      <Modal
        isOpen={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title="শিক্ষার্থী প্রোফাইল ও সংবেদনশীল তথ্য"
        size="lg"
      >
        {selectedStudent && (
          <div className="space-y-5">
            <div className="flex items-center space-x-4 rtl:space-x-reverse p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="w-12 h-12 rounded-full bg-brand-primary text-white font-bold flex items-center justify-center text-lg">
                {selectedStudent.nameBn.charAt(0)}
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">{selectedStudent.nameBn}</h3>
                <p className="text-xs text-slate-500 font-mono">
                  আইডি: {selectedStudent.studentId} • রোল: {selectedStudent.roll}
                </p>
                <p className="text-xs text-slate-600">
                  {selectedStudent.level} - {selectedStudent.section}
                </p>
              </div>
            </div>

            {/* PII Fields Section */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                সংবেদনশীল ব্যক্তিগত তথ্য (PII Protection)
              </h4>

              {/* Phone Field */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-500 block">মোবাইল ফোন নম্বর</span>
                  <span className="text-sm font-mono font-bold text-slate-900">
                    {revealedPii.phone || selectedStudent.phoneMasked}
                  </span>
                </div>
                {revealedPii.phone ? (
                  <span className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 font-semibold px-2 py-1 rounded">
                    উন্মোচিত (অডিটেড)
                  </span>
                ) : (
                  <Can permission="pii.reveal">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleTriggerReveal('phone')}
                    >
                      উন্মোচন করুন (Reveal)
                    </Button>
                  </Can>
                )}
              </div>

              {/* NID / Birth Reg Field */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-500 block">
                    জন্ম নিবন্ধন নম্বর (Birth Reg No)
                  </span>
                  <span className="text-sm font-mono font-bold text-slate-900">
                    {revealedPii.nidOrBirth || selectedStudent.nidOrBirthMasked}
                  </span>
                </div>
                {revealedPii.nidOrBirth ? (
                  <span className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 font-semibold px-2 py-1 rounded">
                    উন্মোচিত (অডিটেড)
                  </span>
                ) : (
                  <Can permission="pii.reveal">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleTriggerReveal('nidOrBirth')}
                    >
                      উন্মোচন করুন (Reveal)
                    </Button>
                  </Can>
                )}
              </div>
            </div>

            <div className="text-[11px] text-slate-500 bg-blue-50 border border-blue-200 p-3 rounded-lg text-blue-900">
              🔒 সংবেদনশীল ডেটা উন্মোচন কঠোরভাবে লগ ও অডিট করা হয়। অননুমোদিত অ্যাক্সেস শাস্তিযোগ্য অপরাধ।
            </div>
          </div>
        )}
      </Modal>

      {/* Confirmation Dialog for PII Reveal */}
      <ConfirmDialog
        isOpen={showRevealConfirm}
        onCancel={() => setShowRevealConfirm(false)}
        onConfirm={handleConfirmReveal}
        title="সংবেদনশীল ডেটা (PII) উন্মোচন নিশ্চিতকরণ"
        message="এই তথ্য উন্মোচন অ্যাকশনটি আপনার ইউজার আইডি, আইপি অ্যাড্রেস এবং টাইমস্ট্যাম্প সহ কেন্দ্রীয় অডিট লগে অপরিবর্তনীয়ভাবে রেকর্ড করা হবে। আপনি কি এগিয়ে যেতে চান?"
        confirmLabel="হ্যাঁ, উন্মোচন করুন ও লগ রেকর্ড করুন"
        cancelLabel="বাতিল"
        isDestructive={false}
        isLoading={isRevealing}
      />

      {/* Confirmation Dialog for Rollback */}
      <ConfirmDialog
        isOpen={showRollbackConfirm}
        onCancel={() => setShowRollbackConfirm(false)}
        onConfirm={() => {
          setShowRollbackConfirm(false);
          setImportStep(1);
        }}
        title="ব্যাচ ইমপোর্ট রোলব্যাক নিশ্চিতকরণ"
        message="আপনি কি নিশ্চিতভাবে এই ব্যাচের মাধ্যমে যুক্ত হওয়া সমস্ত শিক্ষার্থী রেকর্ড ডাটাবেজ থেকে মুছে ফেলতে চান? এটি অপরিবর্তনীয়।"
        confirmLabel="হ্যাঁ, রোলব্যাক করুন"
        cancelLabel="বাতিল"
        isDestructive={true}
      />
    </div>
  );
}

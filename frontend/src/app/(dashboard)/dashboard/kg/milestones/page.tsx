'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/auth/can';
import { KgMilestoneModal, MilestoneEvaluationData } from '@/components/kg/kg-milestone-modal';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface StudentMilestoneRow {
  id: string;
  name: string;
  nameBn?: string;
  roll: number;
  section: string;
  sectionBn?: string;
  languageRating: string;
  numeracyRating: string;
  motorRating: string;
  socialRating: string;
  creativeRating: string;
  lastAssessed: string;
}

export default function KgMilestonesPage() {
  const { locale, bi } = useDashboardI18n();
  const [selectedStudent, setSelectedStudent] = useState<StudentMilestoneRow | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [students, setStudents] = useState<StudentMilestoneRow[]>([
    {
      id: 'stu-1',
      name: 'Afrin Jahan Mehjabin',
      nameBn: 'আফরিন জাহান মেহজাবিন',
      roll: 1,
      section: 'Playgroup (Rose)',
      sectionBn: 'প্লে-গ্রুপ (গোলাপ)',
      languageRating: 'ACHIEVED',
      numeracyRating: 'DEVELOPING',
      motorRating: 'ACHIEVED',
      socialRating: 'ACHIEVED',
      creativeRating: 'ACHIEVED',
      lastAssessed: '2025-01-15',
    },
    {
      id: 'stu-2',
      name: 'Tahmid Hasan Arham',
      nameBn: 'তাহমিদ হাসান আরহাম',
      roll: 2,
      section: 'Playgroup (Rose)',
      sectionBn: 'প্লে-গ্রুপ (গোলাপ)',
      languageRating: 'DEVELOPING',
      numeracyRating: 'DEVELOPING',
      motorRating: 'DEVELOPING',
      socialRating: 'EMERGING',
      creativeRating: 'DEVELOPING',
      lastAssessed: '2025-01-14',
    },
    {
      id: 'stu-3',
      name: 'Sumaiya Akter',
      nameBn: 'সুমাইয়া আক্তার',
      roll: 3,
      section: 'Playgroup (Rose)',
      sectionBn: 'প্লে-গ্রুপ (গোলাপ)',
      languageRating: 'ACHIEVED',
      numeracyRating: 'ACHIEVED',
      motorRating: 'ACHIEVED',
      socialRating: 'ACHIEVED',
      creativeRating: 'DEVELOPING',
      lastAssessed: '2025-01-10',
    },
  ]);

  const handleSaveEvaluation = async (data: MilestoneEvaluationData) => {
    const today = new Date().toISOString().split('T')[0] ?? '';
    setStudents((prev) =>
      prev.map((s) =>
        s.id === data.studentId
          ? {
              ...s,
              lastAssessed: today,
            }
          : s,
      ),
    );
  };

  const handleDownloadPdf = async (studentId: string, termName: string) => {
    // In production this calls GET /api/v1/kg/milestones/students/:id/report-pdf
    alert(
      bi(
        `Generating progress report PDF (${termName})... Download will start shortly.`,
        `প্রগ্রেস রিপোর্ট PDF জেনারেট হচ্ছে (${termName})... ডাউনলোড শুরু হবে।`,
      ),
    );
  };

  const renderBadge = (rating: string) => {
    switch (rating) {
      case 'ACHIEVED':
        return (
          <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded">
            Achieved
          </span>
        );
      case 'DEVELOPING':
        return (
          <span className="bg-blue-100 text-blue-800 text-[11px] font-bold px-2 py-0.5 rounded">
            Developing
          </span>
        );
      case 'EMERGING':
        return (
          <span className="bg-amber-100 text-amber-800 text-[11px] font-bold px-2 py-0.5 rounded">
            Emerging
          </span>
        );
      default:
        return null;
    }
  };

  const resolveName = (s: StudentMilestoneRow) => (locale === 'bn' ? (s.nameBn ?? s.name) : s.name);
  const resolveSection = (s: StudentMilestoneRow) =>
    locale === 'bn' ? (s.sectionBn ?? s.section) : s.section;

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/kg/milestones/domains" label="KG Milestones API" />
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/kg" className="text-slate-400 hover:text-slate-600 text-sm">
              {bi('KG Dashboard', 'কেজি ড্যাশবোর্ড')}
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              {bi('Milestone & Skill Assessment', 'মাইলস্টোন ও দক্ষতা মূল্যায়ন (Milestone Assessment)')}
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'At the pre-primary stage, progress is assessed through qualitative developmental observation rather than numeric marks or GPA.',
              'প্রাক-প্রাথমিক স্তরে মেধা যাচাই কোনো নম্বর বা জিপিএ দ্বারা নয়, বরং গুণগত বিকাশ পর্যবেক্ষণে সম্পন্ন হয়।',
            )}
          </p>
        </div>
      </div>

      {/* Info Card */}
      <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-4 rounded-xl text-xs flex justify-between items-center">
        <div>
          <p className="font-bold">
            {bi('5 Developmental Domains:', '৫টি বিকাশমূলক ডোমেইন (5 Developmental Domains):')}
          </p>
          <p className="text-emerald-800 mt-0.5">
            {bi(
              '1. Language & Communication | 2. Early Numeracy | 3. Motor & Physical Skills | 4. Social & Emotional | 5. Creativity',
              '১. ভাষা ও যোগাযোগ | ২. প্রাথমিক সংখ্যাজ্ঞান | ৩. শারীরিক ও মোটর দক্ষতা | ৪. সামাজিক ও আবেগীয় | ৫. সৃজনশীলতা',
            )}
          </p>
        </div>
        <span className="bg-emerald-200 text-emerald-900 px-2.5 py-1 rounded text-xs font-bold whitespace-nowrap">
          {bi('Qualitative Scale', 'গুণগত স্কেল')}
        </span>
      </div>

      {/* Matrix Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50 text-slate-700 uppercase tracking-wider font-semibold border-b border-slate-200">
            <tr>
              <th className="p-3">{bi('Roll & Name', 'রোল ও নাম')}</th>
              <th className="p-3">{bi('Section', 'শাখা')}</th>
              <th className="p-3">{bi('Language', 'ভাষা')}</th>
              <th className="p-3">{bi('Numeracy', 'সংখ্যাজ্ঞান')}</th>
              <th className="p-3">{bi('Motor', 'শারীরিক')}</th>
              <th className="p-3">{bi('Social', 'সামাজিক')}</th>
              <th className="p-3">{bi('Creative', 'সৃজনশীল')}</th>
              <th className="p-3">{bi('Assessed Date', 'মূল্যায়ন তারিখ')}</th>
              <th className="p-3 text-right">{bi('Actions', 'পদক্ষেপ')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {students.map((student) => (
              <tr key={student.id} className="hover:bg-slate-50/70 transition">
                <td className="p-3 font-bold text-slate-900">
                  {bi(`Roll ${student.roll}`, `রোল ${student.roll}`)} - {resolveName(student)}
                </td>
                <td className="p-3 text-slate-600">{resolveSection(student)}</td>
                <td className="p-3">{renderBadge(student.languageRating)}</td>
                <td className="p-3">{renderBadge(student.numeracyRating)}</td>
                <td className="p-3">{renderBadge(student.motorRating)}</td>
                <td className="p-3">{renderBadge(student.socialRating)}</td>
                <td className="p-3">{renderBadge(student.creativeRating)}</td>
                <td className="p-3 text-slate-500">{student.lastAssessed}</td>
                <td className="p-3 text-right">
                  <Can permission="kg.assess">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedStudent(student);
                        setIsModalOpen(true);
                      }}
                      className="text-xs"
                    >
                      {bi('Assess', 'মূল্যায়ন করুন')}
                    </Button>
                  </Can>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Evaluation Modal */}
      {isModalOpen && selectedStudent && (
        <KgMilestoneModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedStudent(null);
          }}
          studentId={selectedStudent.id}
          studentName={resolveName(selectedStudent)}
          studentRoll={selectedStudent.roll}
          onSubmit={handleSaveEvaluation}
          onDownloadReportPdf={handleDownloadPdf}
        />
      )}
    </div>
  );
}

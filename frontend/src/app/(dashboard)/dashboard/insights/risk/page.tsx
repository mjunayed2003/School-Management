'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface RiskFactor {
  factor: 'ATTENDANCE_DROP' | 'MARKS_DROP' | 'DUES_OVERDUE' | 'HOMEWORK_INCOMPLETE';
  descriptionBn: string;
  descriptionEn: string;
  impactScore: number;
}

interface StudentRiskItem {
  id: string;
  studentId: string;
  studentName: string;
  studentNameEn: string;
  studentCode: string;
  grade: string;
  gradeEn: string;
  section: string;
  sectionEn: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  score: number;
  factors: RiskFactor[];
  lastCalculatedAt: string;
}

export default function StudentRiskInsightsPage() {
  const { locale, bi } = useDashboardI18n();
  const [selectedClass, setSelectedClass] = useState('CLASS_10');
  const [selectedSection, setSelectedSection] = useState('A');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Fixture risk snapshot data (strictly non-sensitive factors: attendance, marks, dues, homework)
  const [students, _setStudents] = useState<StudentRiskItem[]>([
    {
      id: 'risk-snap-1',
      studentId: 'std-101',
      studentName: 'রাকিবুল হাসান',
      studentNameEn: 'Rakibul Hasan',
      studentCode: 'STD-10024',
      grade: '১০ম শ্রেণি',
      gradeEn: 'Class 10',
      section: 'ক (বিজ্ঞান)',
      sectionEn: 'A (Science)',
      riskLevel: 'HIGH',
      score: 74,
      factors: [
        {
          factor: 'ATTENDANCE_DROP',
          descriptionBn: 'উপস্থিতি গত ৪ সপ্তাহে ১৮% হ্রাস পেয়েছে (বর্তমান: ৫৭%)',
          descriptionEn: 'Attendance dropped by 18% over the past 4 weeks (current: 57%)',
          impactScore: 35,
        },
        {
          factor: 'MARKS_DROP',
          descriptionBn: 'গত ২টি সাময়িক পরীক্ষায় গণিত ও বিজ্ঞানের গড় নম্বরে ২৫% অবনতি',
          descriptionEn:
            'Average marks in Math & Science declined by 25% across the last 2 term exams',
          impactScore: 24,
        },
        {
          factor: 'HOMEWORK_INCOMPLETE',
          descriptionBn: 'বিগত ৩০ দিনে ৬টি হোমওয়ার্কের মধ্যে ৪টি জমা দেয়নি',
          descriptionEn: '4 out of 6 homework assignments not submitted in the past 30 days',
          impactScore: 15,
        },
      ],
      lastCalculatedAt: '2026-11-21T08:00:00Z',
    },
    {
      id: 'risk-snap-2',
      studentId: 'std-102',
      studentName: 'মাহিয়া রহমান',
      studentNameEn: 'Mahiya Rahman',
      studentCode: 'STD-10031',
      grade: '১০ম শ্রেণি',
      gradeEn: 'Class 10',
      section: 'ক (বিজ্ঞান)',
      sectionEn: 'A (Science)',
      riskLevel: 'MEDIUM',
      score: 48,
      factors: [
        {
          factor: 'ATTENDANCE_DROP',
          descriptionBn: 'উপস্থিতি সামান্য হ্রাস পেয়েছে (৮০% থেকে ৭০%)',
          descriptionEn: 'Attendance declined slightly (from 80% to 70%)',
          impactScore: 18,
        },
        {
          factor: 'DUES_OVERDUE',
          descriptionBn: '২ মাসের টিউশন ফি বকেয়া রয়েছে (৪৫ দিন অতিক্রান্ত)',
          descriptionEn: '2 months of tuition fees overdue (45 days past due)',
          impactScore: 20,
        },
        {
          factor: 'HOMEWORK_INCOMPLETE',
          descriptionBn: 'গত সপ্তাহে ২টি অ্যাসাইনমেন্ট জমা বাকি',
          descriptionEn: '2 assignments pending submission from last week',
          impactScore: 10,
        },
      ],
      lastCalculatedAt: '2026-11-21T08:00:00Z',
    },
    {
      id: 'risk-snap-3',
      studentId: 'std-103',
      studentName: 'তানভীর আহমেদ',
      studentNameEn: 'Tanvir Ahmed',
      studentCode: 'STD-10045',
      grade: '১০ম শ্রেণি',
      gradeEn: 'Class 10',
      section: 'ক (বিজ্ঞান)',
      sectionEn: 'A (Science)',
      riskLevel: 'LOW',
      score: 18,
      factors: [
        {
          factor: 'HOMEWORK_INCOMPLETE',
          descriptionBn: '১টি হোমওয়ার্ক জমা বিলম্বিত হয়েছে',
          descriptionEn: '1 homework submission was delayed',
          impactScore: 10,
        },
      ],
      lastCalculatedAt: '2026-11-21T08:00:00Z',
    },
  ]);

  const filteredStudents = students.filter((s) => {
    if (riskFilter !== 'ALL' && s.riskLevel !== riskFilter) return false;
    if (
      searchQuery &&
      !s.studentName.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !s.studentNameEn.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !s.studentCode.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <Can permission="insights.read">
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        <LiveApiSyncBadge endpoint="/api/v1/ai/settings" label="Student Risk & Insights API" />
        {/* Header */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-2 bg-amber-100 text-amber-700 rounded-xl text-lg font-bold">
                  📊
                </span>
                <h1 className="text-2xl font-bold text-slate-900">
                  {bi(
                    'Student Progress & Risk Insights',
                    'শিক্ষার্থী অগ্রগতি ও ঝুঁকি সূচক (Student Risk Insights)',
                  )}
                </h1>
              </div>
              <p className="text-sm text-slate-500 mt-1">
                {bi(
                  'Rule-based statistical early-warning dashboard for class teachers and counselors.',
                  'শ্রেণি শিক্ষক ও কাউন্সিলরদের জন্য নিয়ম-ভিত্তিক পরিসংখ্যানগত আর্লি-ওয়ার্নিং ড্যাশবোর্ড।',
                )}
              </p>
            </div>
            {/* Prominent Mandatory Advisory Label */}
            <div className="flex items-center gap-2">
              <span className="px-3.5 py-1.5 bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold">
                {bi('⚠️ Advisory Indicator (Advisory Only)', '⚠️ উপদেষ্টা নির্দেশক (Advisory Only)')}
              </span>
            </div>
          </div>

          {/* Privacy & Governance Notice Banner */}
          <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed space-y-1">
            <p className="font-semibold text-slate-900">
              {bi(
                '📋 Usage Policy & Data Protection Guidelines:',
                '📋 ব্যবহারের নীতিমালা ও ডেটা প্রটেকশন গাইডলাইন:',
              )}
            </p>
            <p>
              {locale === 'bn' ? (
                <>
                  ১. এটি শুধুমাত্র শিক্ষকদের সহায়ক <strong>উপদেষ্টা তথ্য (Advisory)</strong>। এর ভিত্তিতে
                  কোনো শিক্ষার্থীকে স্বয়ংক্রিয় শাস্তি বা গ্রেড কর্তন করা আইনত ও প্রাতিষ্ঠানিকভাবে নিষিদ্ধ।
                </>
              ) : (
                <>
                  1. This is strictly <strong>Advisory</strong> information to assist teachers.
                  Automated penalties or grade deductions based on this indicator are legally and
                  institutionally prohibited.
                </>
              )}
            </p>
            <p>
              {bi(
                '2. No personal data is sent to any external AI (External LLM) model; these are internal statistics derived from the institution’s own attendance, exam results, and fee records. Religion, health, behavioral notes, or family data are never included.',
                '২. কোনো বহিরাগত এআই (External LLM) মডেলের কাছে কোনো ব্যক্তিগত তথ্য পাঠানো হয় না; এটি প্রতিষ্ঠানের নিজস্ব ডেটাবেজের উপস্থিতি, ফলাফল ও ফির অভ্যন্তরীণ পরিসংখ্যান। ধর্ম, স্বাস্থ্য, আচরণগত নোট বা পারিবারিক তথ্য কখনোই এতে অন্তর্ভুক্ত নয়।',
              )}
            </p>
            <p>
              {bi(
                '3. These statistics are never visible on the student or guardian portal.',
                '৩. শিক্ষার্থী বা অভিভাবক পোর্টালে এই পরিসংখ্যান কখনোই দৃশ্যমান হবে না।',
              )}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-4">
          <div className="w-48">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Class', 'শ্রেণি')}
            </label>
            <Select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
              <option value="CLASS_9">{bi('Class 9', '৯ম শ্রেণি')}</option>
              <option value="CLASS_10">{bi('Class 10', '১০ম শ্রেণি')}</option>
              <option value="ALIM">{bi('Alim', 'আলিম')}</option>
            </Select>
          </div>

          <div className="w-36">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Section', 'শাখা / সেকশন')}
            </label>
            <Select value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)}>
              <option value="A">{bi('Section A', 'ক শাখা')}</option>
              <option value="B">{bi('Section B', 'খ শাখা')}</option>
            </Select>
          </div>

          <div className="w-48">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Risk Level', 'ঝুঁকির মাত্রা')}
            </label>
            <Select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as typeof riskFilter)}
            >
              <option value="ALL">{bi('All Students', 'সকল শিক্ষার্থী')}</option>
              <option value="HIGH">{bi('High Risk (High)', 'উচ্চ ঝুঁকি (High)')}</option>
              <option value="MEDIUM">{bi('Medium Risk (Medium)', 'মাঝারি ঝুঁকি (Medium)')}</option>
              <option value="LOW">
                {bi('Normal / Low Risk (Low)', 'স্বাভাবিক / কম ঝুঁকি (Low)')}
              </option>
            </Select>
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Search', 'অনুসন্ধান')}
            </label>
            <Input
              placeholder={bi(
                'Search by student name or ID...',
                'শিক্ষার্থীর নাম বা আইডি দিয়ে খুঁজুন...',
              )}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Students Risk List */}
        <div className="space-y-4">
          {filteredStudents.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <p className="text-slate-500 text-sm">
                {bi('No student records found.', 'কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি।')}
              </p>
            </div>
          ) : (
            filteredStudents.map((student) => (
              <div
                key={student.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all space-y-4"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">
                        {locale === 'bn' ? student.studentName : student.studentNameEn}
                      </h3>
                      <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                        {student.studentCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {locale === 'bn' ? student.grade : student.gradeEn} •{' '}
                      {bi('Section:', 'শাখা:')}{' '}
                      {locale === 'bn' ? student.section : student.sectionEn}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-xs text-slate-400 block">
                        {bi('Risk Score', 'ঝুঁকি স্কোর')}
                      </span>
                      <span className="text-lg font-black text-slate-900">
                        {bi(`${student.score}/100`, `${student.score}/১০০`)}
                      </span>
                    </div>

                    <span
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        student.riskLevel === 'HIGH'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : student.riskLevel === 'MEDIUM'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {student.riskLevel === 'HIGH'
                        ? bi('High Risk (HIGH)', 'উচ্চ ঝুঁকি (HIGH)')
                        : student.riskLevel === 'MEDIUM'
                          ? bi('Medium (MEDIUM)', 'মাঝারি (MEDIUM)')
                          : bi('Normal (LOW)', 'স্বাভাবিক (LOW)')}
                    </span>
                  </div>
                </div>

                {/* Explainable Factors */}
                <div>
                  <h4 className="text-xs font-bold text-slate-700 mb-2">
                    {bi(
                      'Detected Factors (Explainable Factors):',
                      'সনাক্তকৃত প্রভাবকসমূহ (Explainable Factors):',
                    )}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {student.factors.map((factor, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-800"
                      >
                        <span className="text-amber-500 mt-0.5 font-bold">●</span>
                        <div className="flex-1">
                          <p className="font-medium">
                            {locale === 'bn' ? factor.descriptionBn : factor.descriptionEn}
                          </p>
                          <span className="text-[10px] text-slate-400 block mt-0.5">
                            {bi(
                              `Score impact: +${factor.impactScore} points`,
                              `স্কোর প্রভাব: +${factor.impactScore} পয়েন্ট`,
                            )}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {bi('Last calculated:', 'সর্বশেষ গণনা:')}{' '}
                    {new Date(student.lastCalculatedAt).toLocaleDateString(
                      locale === 'bn' ? 'bn-BD' : 'en-US',
                    )}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary">
                      {bi('Add Counseling Note', 'কাউন্সেলিং নোট যোগ করুন')}
                    </Button>
                    <Button size="sm" variant="outline">
                      {bi('Request Guardian Meeting', 'অভিভাবকের সাথে আলোচনার অনুরোধ')}
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Can>
  );
}

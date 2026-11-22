'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';

interface RiskFactor {
  factor: 'ATTENDANCE_DROP' | 'MARKS_DROP' | 'DUES_OVERDUE' | 'HOMEWORK_INCOMPLETE';
  descriptionBn: string;
  impactScore: number;
}

interface StudentRiskItem {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  grade: string;
  section: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  score: number;
  factors: RiskFactor[];
  lastCalculatedAt: string;
}

export default function StudentRiskInsightsPage() {
  const [selectedClass, setSelectedClass] = useState('CLASS_10');
  const [selectedSection, setSelectedSection] = useState('A');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Fixture risk snapshot data (strictly non-sensitive factors: attendance, marks, dues, homework)
  const [students, setStudents] = useState<StudentRiskItem[]>([
    {
      id: 'risk-snap-1',
      studentId: 'std-101',
      studentName: 'রাকিবুল হাসান',
      studentCode: 'STD-10024',
      grade: '১০ম শ্রেণি',
      section: 'ক (বিজ্ঞান)',
      riskLevel: 'HIGH',
      score: 74,
      factors: [
        {
          factor: 'ATTENDANCE_DROP',
          descriptionBn: 'উপস্থিতি গত ৪ সপ্তাহে ১৮% হ্রাস পেয়েছে (বর্তমান: ৫৭%)',
          impactScore: 35,
        },
        {
          factor: 'MARKS_DROP',
          descriptionBn: 'গত ২টি সাময়িক পরীক্ষায় গণিত ও বিজ্ঞানের গড় নম্বরে ২৫% অবনতি',
          impactScore: 24,
        },
        {
          factor: 'HOMEWORK_INCOMPLETE',
          descriptionBn: 'বিগত ৩০ দিনে ৬টি হোমওয়ার্কের মধ্যে ৪টি জমা দেয়নি',
          impactScore: 15,
        },
      ],
      lastCalculatedAt: '2026-11-21T08:00:00Z',
    },
    {
      id: 'risk-snap-2',
      studentId: 'std-102',
      studentName: 'মাহিয়া রহমান',
      studentCode: 'STD-10031',
      grade: '১০ম শ্রেণি',
      section: 'ক (বিজ্ঞান)',
      riskLevel: 'MEDIUM',
      score: 48,
      factors: [
        {
          factor: 'ATTENDANCE_DROP',
          descriptionBn: 'উপস্থিতি সামান্য হ্রাস পেয়েছে (৮০% থেকে ৭০%)',
          impactScore: 18,
        },
        {
          factor: 'DUES_OVERDUE',
          descriptionBn: '২ মাসের টিউশন ফি বকেয়া রয়েছে (৪৫ দিন অতিক্রান্ত)',
          impactScore: 20,
        },
        {
          factor: 'HOMEWORK_INCOMPLETE',
          descriptionBn: 'গত সপ্তাহে ২টি অ্যাসাইনমেন্ট জমা বাকি',
          impactScore: 10,
        },
      ],
      lastCalculatedAt: '2026-11-21T08:00:00Z',
    },
    {
      id: 'risk-snap-3',
      studentId: 'std-103',
      studentName: 'তানভীর আহমেদ',
      studentCode: 'STD-10045',
      grade: '১০ম শ্রেণি',
      section: 'ক (বিজ্ঞান)',
      riskLevel: 'LOW',
      score: 18,
      factors: [
        {
          factor: 'HOMEWORK_INCOMPLETE',
          descriptionBn: '১টি হোমওয়ার্ক জমা বিলম্বিত হয়েছে',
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
      !s.studentCode.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <Can permission="insights.read">
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        {/* Header */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-2 bg-amber-100 text-amber-700 rounded-xl text-lg font-bold">📊</span>
                <h1 className="text-2xl font-bold text-slate-900">শিক্ষার্থী অগ্রগতি ও ঝুঁকি সূচক (Student Risk Insights)</h1>
              </div>
              <p className="text-sm text-slate-500 mt-1">
                শ্রেণি শিক্ষক ও কাউন্সিলরদের জন্য নিয়ম-ভিত্তিক পরিসংখ্যানগত আর্লি-ওয়ার্নিং ড্যাশবোর্ড।
              </p>
            </div>
            {/* Prominent Mandatory Advisory Label */}
            <div className="flex items-center gap-2">
              <span className="px-3.5 py-1.5 bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold">
                ⚠️ উপদেষ্টা নির্দেশক (Advisory Only)
              </span>
            </div>
          </div>

          {/* Privacy & Governance Notice Banner */}
          <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed space-y-1">
            <p className="font-semibold text-slate-900">
              📋 ব্যবহারের নীতিমালা ও ডেটা প্রটেকশন গাইডলাইন:
            </p>
            <p>
              ১. এটি শুধুমাত্র শিক্ষকদের সহায়ক <strong>উপদেষ্টা তথ্য (Advisory)</strong>। এর ভিত্তিতে কোনো শিক্ষার্থীকে স্বয়ংক্রিয় শাস্তি বা গ্রেড কর্তন করা আইনত ও প্রাতিষ্ঠানিকভাবে নিষিদ্ধ।
            </p>
            <p>
              ২. কোনো বহিরাগত এআই (External LLM) মডেলের কাছে কোনো ব্যক্তিগত তথ্য পাঠানো হয় না; এটি প্রতিষ্ঠানের নিজস্ব ডেটাবেজের উপস্থিতি, ফলাফল ও ফির অভ্যন্তরীণ পরিসংখ্যান। ধর্ম, স্বাস্থ্য, আচরণগত নোট বা পারিবারিক তথ্য কখনোই এতে অন্তর্ভুক্ত নয়।
            </p>
            <p>
              ৩. শিক্ষার্থী বা অভিভাবক পোর্টালে এই পরিসংখ্যান কখনোই দৃশ্যমান হবে না।
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-4">
          <div className="w-48">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">শ্রেণি</label>
            <Select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
              <option value="CLASS_9">৯ম শ্রেণি</option>
              <option value="CLASS_10">১০ম শ্রেণি</option>
              <option value="ALIM">আলিম</option>
            </Select>
          </div>

          <div className="w-36">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">শাখা / সেকশন</label>
            <Select value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)}>
              <option value="A">ক শাখা</option>
              <option value="B">খ শাখা</option>
            </Select>
          </div>

          <div className="w-48">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">ঝুঁকির মাত্রা</label>
            <Select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value as any)}>
              <option value="ALL">সকল শিক্ষার্থী</option>
              <option value="HIGH">উচ্চ ঝুঁকি (High)</option>
              <option value="MEDIUM">মাঝারি ঝুঁকি (Medium)</option>
              <option value="LOW">স্বাভাবিক / কম ঝুঁকি (Low)</option>
            </Select>
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">অনুসন্ধান</label>
            <Input
              placeholder="শিক্ষার্থীর নাম বা আইডি দিয়ে খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Students Risk List */}
        <div className="space-y-4">
          {filteredStudents.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <p className="text-slate-500 text-sm">কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি।</p>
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
                      <h3 className="text-base font-bold text-slate-900">{student.studentName}</h3>
                      <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                        {student.studentCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {student.grade} • শাখা: {student.section}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-xs text-slate-400 block">ঝুঁকি স্কোর</span>
                      <span className="text-lg font-black text-slate-900">{student.score}/১০০</span>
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
                        ? 'উচ্চ ঝুঁকি (HIGH)'
                        : student.riskLevel === 'MEDIUM'
                        ? 'মাঝারি (MEDIUM)'
                        : 'স্বাভাবিক (LOW)'}
                    </span>
                  </div>
                </div>

                {/* Explainable Factors */}
                <div>
                  <h4 className="text-xs font-bold text-slate-700 mb-2">সনাক্তকৃত প্রভাবকসমূহ (Explainable Factors):</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {student.factors.map((factor, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-800"
                      >
                        <span className="text-amber-500 mt-0.5 font-bold">●</span>
                        <div className="flex-1">
                          <p className="font-medium">{factor.descriptionBn}</p>
                          <span className="text-[10px] text-slate-400 block mt-0.5">
                            স্কোর প্রভাব: +{factor.impactScore} পয়েন্ট
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>সর্বশেষ গণনা: {new Date(student.lastCalculatedAt).toLocaleDateString('bn-BD')}</span>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary">
                      কাউন্সেলিং নোট যোগ করুন
                    </Button>
                    <Button size="sm" variant="outline">
                      অভিভাবকের সাথে আলোচনার অনুরোধ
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

'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/auth/can';
import { HifzDailyEntryModal, DailyHifzData } from '@/components/madrasa/hifz-daily-entry-modal';
import { HijriDateToggle } from '@/components/madrasa/hijri-date-toggle';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface StudentHifzProgress {
  id: string;
  name: string;
  nameBn?: string;
  roll: number;
  halaqaName: string;
  halaqaNameBn?: string;
  totalCompletedParas: number;
  currentPara: number;
  currentSurah: string;
  currentSurahBn?: string;
  currentSurahAr: string;
  currentAyah: number;
  lastRating: string;
  lastRecordDate: string;
  isStruggling?: boolean;
}

export default function MadrasaHifzPage() {
  const { locale, bi } = useDashboardI18n();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<StudentHifzProgress | null>(null);

  const [students, setStudents] = useState<StudentHifzProgress[]>([
    {
      id: 'stu-m1',
      name: 'Muhammad Abdullah',
      nameBn: 'মুহাম্মদ আব্দুল্লাহ',
      roll: 1,
      halaqaName: 'Halaqa 1 (Ustad Abdur Rahman)',
      halaqaNameBn: 'হালকা ১ (উস্তাদ আব্দুর রহমান)',
      totalCompletedParas: 18,
      currentPara: 19,
      currentSurah: 'Surah Al-Furqan',
      currentSurahBn: 'সূরা আল-ফুরকান',
      currentSurahAr: 'سورة الفرقان',
      currentAyah: 32,
      lastRating: 'MUMTAZ',
      lastRecordDate: '2025-01-15',
    },
    {
      id: 'stu-m2',
      name: 'Ahmed Zubair',
      nameBn: 'আহমেদ জুবায়ের',
      roll: 2,
      halaqaName: 'Halaqa 1 (Ustad Abdur Rahman)',
      halaqaNameBn: 'হালকা ১ (উস্তাদ আব্দুর রহমান)',
      totalCompletedParas: 5,
      currentPara: 6,
      currentSurah: 'Surah Al-Maida',
      currentSurahBn: 'সূরা আল-মায়েদা',
      currentSurahAr: 'سورة المائدة',
      currentAyah: 10,
      lastRating: 'JAYYID_JIDDAN',
      lastRecordDate: '2025-01-15',
    },
    {
      id: 'stu-m3',
      name: 'Mahmudul Hasan',
      nameBn: 'মাহমুদুল হাসান',
      roll: 3,
      halaqaName: 'Halaqa 2 (Ustad Maulana Ibrahim)',
      halaqaNameBn: 'হালকা ২ (উস্তাদ মাওলানা ইব্রাহীম)',
      totalCompletedParas: 2,
      currentPara: 3,
      currentSurah: 'Surah Al-Imran',
      currentSurahBn: 'সূরা আল-ইমরান',
      currentSurahAr: 'سورة آل عمران',
      currentAyah: 45,
      lastRating: 'DAIF',
      lastRecordDate: '2025-01-14',
      isStruggling: true,
    },
  ]);

  const handleSaveHifzRecord = async (data: DailyHifzData) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === data.studentId
          ? {
              ...s,
              currentPara: data.sabaqPara || s.currentPara,
              currentSurah: data.sabaqSurah || s.currentSurah,
              currentSurahBn: data.sabaqSurah || s.currentSurahBn || s.currentSurah,
              currentSurahAr: data.sabaqSurahAr || s.currentSurahAr,
              currentAyah: data.sabaqAyahEnd || s.currentAyah,
              lastRating: data.sabaqRating,
              lastRecordDate: data.recordDate,
              isStruggling: data.sabaqRating === 'DAIF',
            }
          : s,
      ),
    );
  };

  const getRatingBadge = (rating: string) => {
    switch (rating) {
      case 'MUMTAZ':
        return (
          <span className="bg-emerald-100 text-emerald-800 text-xs px-2 py-0.5 rounded font-bold">
            {bi('ممتاز (Excellent)', 'ممتاز (চমৎকার)')}
          </span>
        );
      case 'JAYYID_JIDDAN':
        return (
          <span className="bg-teal-100 text-teal-800 text-xs px-2 py-0.5 rounded font-bold">
            {bi('جيد جداً (Very Good)', 'جيد جداً (উত্তম)')}
          </span>
        );
      case 'JAYYID':
        return (
          <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded font-bold">
            {bi('جيد (Good)', 'جيد (ভালো)')}
          </span>
        );
      case 'MAQBOOL':
        return (
          <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded font-bold">
            {bi('مقبول (Acceptable)', 'مقبول (গ্রহণযোগ্য)')}
          </span>
        );
      case 'DAIF':
        return (
          <span className="bg-rose-100 text-rose-800 text-xs px-2 py-0.5 rounded font-bold">
            {bi('ضعيف (Needs Revision)', 'ضعيف (পুনরাবৃত্তি প্রয়োজন)')}
          </span>
        );
      default:
        return null;
    }
  };

  const resolveField = (enVal: string, bnVal?: string) =>
    locale === 'bn' ? (bnVal ?? enVal) : enVal;

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/madrasa/halaqat" label="Hifz Progress API" />
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/madrasa" className="text-slate-400 hover:text-slate-600 text-sm">
              {bi('Madrasa Dashboard', 'মাদরাসা ড্যাশবোর্ড')}
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              {bi('Hifz & Nazera Daily Progress', 'হিফজ ও নাজেরা দৈনিক অগ্রগতি (Hifz Progress)')}
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Student Sabaq, Sabqi & Manzil progress monitoring and Halaqa-based dashboard.',
              'শিক্ষার্থীদের ছবক, ছবকী ও মঞ্জিল অগ্রগতি মনিটরিং এবং হালকা ভিত্তিক ড্যাশবোর্ড।',
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <HijriDateToggle showToggle={false} />
        </div>
      </div>

      {/* Progress Metric Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center text-xl">
            🏆
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">
              {bi('Average Memorized Para', 'গড় মুখস্থ পারা')}
            </span>
            <p className="text-lg font-bold text-slate-900">
              {bi('8.3 Para / Student', '৮.৩ পারা / শিক্ষার্থী')}
            </p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center text-xl">
            📖
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium">
              {bi('Active Halaqat & Ustads', 'সক্রিয় হালকা ও উস্তাদ')}
            </span>
            <p className="text-lg font-bold text-slate-900">
              {bi('4 Halaqat (85 Students)', '৪ টি হালকা (৮৫ জন ছাত্র)')}
            </p>
          </div>
        </div>

        <div className="bg-rose-50 p-4 rounded-xl border border-rose-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-rose-200 text-rose-800 flex items-center justify-center text-xl">
            ⚠️
          </div>
          <div>
            <span className="text-xs text-rose-700 font-bold">
              {bi('Needs Attention (Revision Required)', 'বিশেষ নজরে (পুনরাবৃত্তি প্রয়োজন)')}
            </span>
            <p className="text-lg font-bold text-rose-900">
              {bi(
                `${students.filter((s) => s.isStruggling).length} Students`,
                `${students.filter((s) => s.isStruggling).length} জন শিক্ষার্থী`,
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Students Progress Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50 text-slate-700 uppercase tracking-wider font-semibold border-b border-slate-200">
            <tr>
              <th className="p-3">{bi('Roll & Name', 'রোল ও নাম')}</th>
              <th className="p-3">{bi('Halaqa', 'হালকা')}</th>
              <th className="p-3">{bi('Completed Paras', 'সম্পূর্ণ পারা (Completed)')}</th>
              <th className="p-3">
                {bi('Current Sabaq (Surah & Ayah)', 'বর্তমান ছবক (সূরা ও আয়াত)')}
              </th>
              <th className="p-3">{bi('Latest Tajweed Rating', 'সর্বশেষ তাজবীদ মান')}</th>
              <th className="p-3">{bi('Record Date', 'রেকর্ড তারিখ')}</th>
              <th className="p-3 text-right">{bi('Actions', 'পদক্ষেপ')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {students.map((student) => {
              const progressPercent = Math.round((student.totalCompletedParas / 30) * 100);
              const displayName = resolveField(student.name, student.nameBn);
              const displayHalaqa = resolveField(student.halaqaName, student.halaqaNameBn);
              const displaySurah = resolveField(student.currentSurah, student.currentSurahBn);

              return (
                <tr key={student.id} className="hover:bg-slate-50/70 transition">
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {bi(`Roll ${student.roll}`, `রোল ${student.roll}`)} - {displayName}
                      </span>
                      {student.isStruggling && (
                        <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-1.5 py-0.5 rounded">
                          {bi('Attention', 'বিশেষ দৃষ্টি')}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3 text-slate-600">{displayHalaqa}</td>
                  <td className="p-3">
                    <div className="w-36">
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="font-bold text-emerald-800">
                          {bi(
                            `${student.totalCompletedParas} / 30 Para`,
                            `${student.totalCompletedParas} / ৩০ পারা`,
                          )}
                        </span>
                        <span className="text-slate-500 font-semibold">{progressPercent}%</span>
                      </div>
                      <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                          style={{ width: `${progressPercent}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {bi(`Para ${student.currentPara}`, `পারা ${student.currentPara}`)}:{' '}
                        {displaySurah} (
                        {bi(`Ayah ${student.currentAyah}`, `আয়াত ${student.currentAyah}`)})
                      </p>
                      <p className="text-[11px] text-emerald-700 font-arabic" dir="rtl">
                        {student.currentSurahAr}
                      </p>
                    </div>
                  </td>
                  <td className="p-3">{getRatingBadge(student.lastRating)}</td>
                  <td className="p-3 text-slate-500">{student.lastRecordDate}</td>
                  <td className="p-3 text-right">
                    <Can permission="madrasa.hifz.write">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setSelectedStudent(student);
                          setIsModalOpen(true);
                        }}
                        className="text-xs bg-emerald-700 hover:bg-emerald-800 text-white"
                      >
                        {bi('+ Daily Sabaq Entry', '+ দৈনিক ছবক এন্ট্রি')}
                      </Button>
                    </Can>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Daily Entry Modal */}
      {isModalOpen && selectedStudent && (
        <HifzDailyEntryModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedStudent(null);
          }}
          studentId={selectedStudent.id}
          studentName={resolveField(selectedStudent.name, selectedStudent.nameBn)}
          halaqaName={resolveField(selectedStudent.halaqaName, selectedStudent.halaqaNameBn)}
          onSubmit={handleSaveHifzRecord}
        />
      )}
    </div>
  );
}

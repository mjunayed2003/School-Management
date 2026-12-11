'use client';

import React from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select } from '@/components/ui/index';
import { ShieldCheckIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { AcademicLevel, AcademicSection, StudentItem } from './types';

interface StudentsDirectoryTabProps {
  students: StudentItem[];
  totalStudents: number;
  isLoadingStudents: boolean;
  levels: AcademicLevel[];
  sections: AcademicSection[];
  searchQuery: string;
  levelFilter: string;
  sectionFilter: string;
  currentPage: number;
  pageSize: number;
  onSearchChange: (value: string) => void;
  onLevelFilterChange: (value: string) => void;
  onSectionFilterChange: (value: string) => void;
  onPageChange: (page: number) => void;
  onOpenProfile: (student: StudentItem) => void;
  isTeacher?: boolean;
}

export function StudentsDirectoryTab({
  students,
  totalStudents,
  isLoadingStudents,
  levels,
  sections,
  searchQuery,
  levelFilter,
  sectionFilter,
  currentPage,
  pageSize,
  onSearchChange,
  onLevelFilterChange,
  onSectionFilterChange,
  onPageChange,
  onOpenProfile,
  isTeacher = false,
}: StudentsDirectoryTabProps) {
  const { locale, bi } = useDashboardI18n();
  const pickName = (en?: string | null, bn?: string | null, fallback = '') =>
    locale === 'bn' ? bn || en || fallback : en || bn || fallback;

  return (
    <Can
      permission="student.read"
      fallback={
        <p className="text-slate-500 text-sm">
          {bi(
            'You do not have permission to view the student list.',
            'শিক্ষার্থী তালিকা দেখার অনুমতি নেই।',
          )}
        </p>
      }
    >
      <div className="bg-white rounded-none border border-slate-200 p-5 space-y-4">
        {/* Search and Filters Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            placeholder={bi('Search by name or ID...', 'নাম বা আইডি দিয়ে খুঁজুন...')}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full"
          />
          <Select
            value={levelFilter}
            onChange={(e) => onLevelFilterChange(e.target.value)}
            options={[
              { value: '', label: bi('All Classes', 'সকল শ্রেণি (All Classes)') },
              ...levels.map((l) => ({
                value: l.id,
                label: `${pickName(l.name, l.nameBn)} (${l.code})`,
              })),
            ]}
          />
          <Select
            value={sectionFilter}
            onChange={(e) => onSectionFilterChange(e.target.value)}
            options={[
              { value: '', label: bi('All Sections', 'সকল শাখা (All Sections)') },
              ...sections
                .filter((s) => !levelFilter || s.levelId === levelFilter)
                .map((s) => ({
                  value: s.id,
                  label: `${s.name}${s.classTeacher ? ` (${bi('Guide', 'গাইড')}: ${pickName(s.classTeacher.nameEn, s.classTeacher.nameBn)})` : ''}`,
                })),
            ]}
          />
        </div>

        {/* Students Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">{bi('Student ID', 'স্টুডেন্ট আইডি')}</th>
                <th className="py-3 px-4 font-semibold">{bi('Student Name', 'শিক্ষার্থীর নাম')}</th>
                <th className="py-3 px-4 font-semibold">{bi('Class & Section', 'শ্রেণি ও শাখা')}</th>
                <th className="py-3 px-4 font-semibold">
                  {bi('Guide Teacher', 'গাইড শিক্ষক (Guide Teacher)')}
                </th>
                <th className="py-3 px-4 font-semibold">{bi('Roll', 'রোল')}</th>
                <th className="py-3 px-4 font-semibold">{bi('Guardian', 'অভিভাবক')}</th>
                <th className="py-3 px-4 font-semibold text-center">{bi('Actions', 'কার্যক্রম')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoadingStudents ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    {bi('Loading student list...', 'শিক্ষার্থী তালিকা লোড হচ্ছে...')}
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    {bi(
                      'No students found. Use the button above to add a new student.',
                      'কোনো শিক্ষার্থী পাওয়া যায়নি। নতুন শিক্ষার্থী যোগ করতে ওপরের বোতাম ব্যবহার করুন।',
                    )}
                  </td>
                </tr>
              ) : (
                students.map((student) => {
                  const primaryName = pickName(student.nameEn, student.nameBn);
                  const secondaryName = locale === 'bn' ? student.nameEn : student.nameBn;
                  const displayLevel = pickName(student.level, student.levelBn);
                  const displaySection = pickName(student.section, student.sectionBn);
                  const displayGuardian = pickName(student.guardianName, student.guardianNameBn);
                  const displayGuide = pickName(
                    student.guideTeacherName,
                    student.guideTeacherNameBn,
                  );

                  return (
                    <tr key={student.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-slate-700">
                        {student.studentId}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{primaryName}</p>
                        {secondaryName && secondaryName !== primaryName && (
                          <p className="text-[11px] text-slate-500">{secondaryName}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <span className="font-medium text-slate-900">{displayLevel}</span>
                        <span className="text-slate-500 text-xs block">{displaySection}</span>
                      </td>
                      <td className="py-3 px-4">
                        {displayGuide ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none bg-[#EDF7EE] border border-[#C8E6C9] text-[#1B5E20] font-bold text-xs">
                            <ShieldCheckIcon className="w-3.5 h-3.5 text-[#2E7D32] shrink-0" />
                            <span>{displayGuide}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs italic">
                            {bi('Unassigned', 'অনির্ধারিত')}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {student.roll}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{displayGuardian}</td>
                      <td className="py-3 px-4 text-center">
                        {isTeacher && student.canViewProfile === false ? (
                          <span className="text-[11px] text-slate-400 italic">
                            {bi('Attendance Only', 'শুধু হাজিরা')}
                          </span>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onOpenProfile(student)}
                          >
                            {bi('View Profile', 'প্রোফাইল দেখুন')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Server Pagination Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
          <p>
            {bi(
              `Showing ${students.length} of ${totalStudents} students`,
              `মোট ${totalStudents} জন শিক্ষার্থীর মধ্যে ${students.length} জন দেখানো হচ্ছে`,
            )}
          </p>
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
            >
              {bi('Previous', 'পূর্ববর্তী')}
            </Button>
            <span className="px-2 font-semibold">
              {bi(`Page ${currentPage}`, `পৃষ্ঠা ${currentPage}`)}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage * pageSize >= totalStudents}
              onClick={() => onPageChange(currentPage + 1)}
            >
              {bi('Next', 'পরবর্তী')}
            </Button>
          </div>
        </div>
      </div>
    </Can>
  );
}

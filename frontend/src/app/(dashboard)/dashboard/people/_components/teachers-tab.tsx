'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Modal } from '@/components/ui/index';
import { CheckIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { AcademicLevel, AcademicSection, TeacherItem } from './types';

interface TeachersTabProps {
  teachers: TeacherItem[];
  isLoadingTeachers: boolean;
  levels: AcademicLevel[];
  sections: AcademicSection[];
  isAdmin?: boolean;
  onGuideUpdated: (message: string) => void;
  onError: (message: string) => void;
}

export function TeachersTab({
  teachers,
  isLoadingTeachers,
  levels,
  sections,
  isAdmin = true,
  onGuideUpdated,
  onError,
}: TeachersTabProps) {
  const { locale, bi } = useDashboardI18n();
  const pickName = (en?: string | null, bn?: string | null, fallback = '') =>
    locale === 'bn' ? bn || en || fallback : en || bn || fallback;

  const [showAssignGuideModal, setShowAssignGuideModal] = useState(false);
  const [teacherSearch, setTeacherSearch] = useState('');
  const [selectedSectionIdsForGuide, setSelectedSectionIdsForGuide] = useState<string[]>([]);
  const [guideTeacherId, setGuideTeacherId] = useState('');
  const [isAssigningGuide, setIsAssigningGuide] = useState(false);

  // Assign Subjects / Classes Modal State
  const [showAssignSubjectsModal, setShowAssignSubjectsModal] = useState(false);
  const [subjectAssignTeacherId, setSubjectAssignTeacherId] = useState('');
  const [selectedAssignLevelId, setSelectedAssignLevelId] = useState('');
  const [selectedAssignSectionId, setSelectedAssignSectionId] = useState('');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [availableSubjects, setAvailableSubjects] = useState<
    Array<{ id: string; name: string; nameBn?: string | null; code?: string }>
  >([]);
  const [isLoadingSubjects, setIsLoadingSubjects] = useState(false);
  const [isSavingSubjects, setIsSavingSubjects] = useState(false);
  const [isUpdatingSectionMode, setIsUpdatingSectionMode] = useState(false);
  const [removingAssignmentId, setRemovingAssignmentId] = useState<string | null>(null);

  const loadSubjectsForLevel = async (levelId: string) => {
    setIsLoadingSubjects(true);
    try {
      let mapped: Array<{ id: string; name: string; nameBn?: string | null; code?: string }> = [];
      if (levelId) {
        const levelSubjects = await apiClient
          .get<
            Array<{
              subject?: { id: string; name: string; nameBn?: string | null; code?: string };
            }>
          >(`/api/academic-structure/level-subjects/${levelId}`)
          .catch(() => []);
        if (Array.isArray(levelSubjects) && levelSubjects.length > 0) {
          mapped = levelSubjects
            .map((ls) => ls.subject)
            .filter((s): s is { id: string; name: string; nameBn?: string | null; code?: string } =>
              Boolean(s?.id),
            );
        }
      }
      if (mapped.length === 0) {
        const allSubjects = await apiClient
          .get<Array<{ id: string; name: string; nameBn?: string | null; code?: string }>>(
            '/api/academic-structure/subjects',
          )
          .catch(() => []);
        if (Array.isArray(allSubjects)) {
          mapped = allSubjects;
        }
      }
      setAvailableSubjects(mapped);
    } finally {
      setIsLoadingSubjects(false);
    }
  };

  const openAssignSubjectsModal = (teacherId: string) => {
    setSubjectAssignTeacherId(teacherId);
    setSelectedSubjectIds([]);
    const defaultSection = sections[0];
    const defaultLevelId = defaultSection?.levelId || levels[0]?.id || '';
    setSelectedAssignLevelId(defaultLevelId);
    setSelectedAssignSectionId(defaultSection?.id || '');
    setShowAssignSubjectsModal(true);
    void loadSubjectsForLevel(defaultLevelId);
  };

  const handleAssignSubjectsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectAssignTeacherId || !selectedAssignSectionId || selectedSubjectIds.length === 0) {
      return;
    }
    setIsSavingSubjects(true);
    try {
      await Promise.all(
        selectedSubjectIds.map((subjectId) =>
          apiClient.post('/api/academic-structure/teachers/assign', {
            sectionId: selectedAssignSectionId,
            subjectId,
            teacherId: subjectAssignTeacherId,
          }),
        ),
      );
      setSelectedSubjectIds([]);
      onGuideUpdated(
        bi(
          'Class & subject assignments saved successfully!',
          'শ্রেণি ও বিষয় অ্যাসাইনমেন্ট সফলভাবে সংরক্ষিত হয়েছে!',
        ),
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        onError(err.userMessage);
      } else {
        onError(
          bi('Failed to assign subjects to teacher.', 'শিক্ষককে বিষয় অ্যাসাইন করতে সমস্যা হয়েছে।'),
        );
      }
    } finally {
      setIsSavingSubjects(false);
    }
  };

  const handleRemoveSubjectAssignment = async (assignmentId: string) => {
    setRemovingAssignmentId(assignmentId);
    try {
      await apiClient.delete(`/api/academic-structure/teachers/assignments/${assignmentId}`);
      onGuideUpdated(bi('Subject assignment removed.', 'বিষয় অ্যাসাইনমেন্ট সরানো হয়েছে।'));
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        onError(err.userMessage);
      } else {
        onError(bi('Failed to remove assignment.', 'অ্যাসাইনমেন্ট সরাতে সমস্যা হয়েছে।'));
      }
    } finally {
      setRemovingAssignmentId(null);
    }
  };

  const handleToggleSectionAttendanceMode = async (
    sectionId: string,
    mode: 'DAILY' | 'SUBJECT_WISE',
  ) => {
    setIsUpdatingSectionMode(true);
    try {
      await apiClient.patch(`/api/academic-structure/sections/${sectionId}`, {
        attendanceMode: mode,
      });
      onGuideUpdated(
        mode === 'SUBJECT_WISE'
          ? bi(
              'Section attendance mode switched to Subject-wise.',
              'এই শাখার উপস্থিতি মোড "সাবজেক্ট ভিত্তিক" করা হয়েছে।',
            )
          : bi(
              'Section attendance mode switched to Daily (1x per day).',
              'এই শাখার উপস্থিতি মোড "দিনে ১ বার (Daily)" করা হয়েছে।',
            ),
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        onError(err.userMessage);
      } else {
        onError(
          bi(
            'Failed to update section attendance mode.',
            'শাখার উপস্থিতি মোড আপডেট করতে সমস্যা হয়েছে।',
          ),
        );
      }
    } finally {
      setIsUpdatingSectionMode(false);
    }
  };

  const handleAssignGuideTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guideTeacherId) return;
    setIsAssigningGuide(true);
    try {
      const currentlyAssigned = sections
        .filter((s) => s.classTeacherId === guideTeacherId)
        .map((s) => s.id);
      const toAdd = selectedSectionIdsForGuide.filter((id) => !currentlyAssigned.includes(id));
      const toRemove = currentlyAssigned.filter((id) => !selectedSectionIdsForGuide.includes(id));

      const requests: Promise<unknown>[] = [];
      for (const sId of toAdd) {
        requests.push(
          apiClient.patch(`/api/academic-structure/sections/${sId}`, {
            classTeacherId: guideTeacherId,
          }),
        );
      }
      for (const sId of toRemove) {
        requests.push(
          apiClient.patch(`/api/academic-structure/sections/${sId}`, {
            classTeacherId: null,
          }),
        );
      }
      await Promise.all(requests);

      setShowAssignGuideModal(false);
      onGuideUpdated(
        bi(
          'Guide teacher for selected sections updated successfully!',
          'নির্বাচিত শাখাগুলোর গাইড শিক্ষক সফলভাবে আপডেট করা হয়েছে!',
        ),
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        onError(err.userMessage);
      } else {
        onError(bi('Failed to assign guide teacher.', 'গাইড শিক্ষক নির্ধারণ করতে সমস্যা হয়েছে।'));
      }
    } finally {
      setIsAssigningGuide(false);
    }
  };

  return (
    <Can
      permission="teacher.read"
      fallback={
        <p className="text-slate-500 text-sm">
          {bi(
            'You do not have permission to view the teacher list.',
            'শিক্ষক তালিকা দেখার অনুমতি নেই।',
          )}
        </p>
      }
    >
      <div className="bg-white rounded-none border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isAdmin
                ? bi('Teacher Assignment & Guide Teacher List', 'শিক্ষক পদায়ন ও গাইড শিক্ষক তালিকা')
                : bi('My Teacher Profile', 'আমার শিক্ষক প্রোফাইল')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin
                ? bi(
                    'Guide teachers assigned to each class section and their subjects',
                    'প্রতিটি শ্রেণির শাখার দায়িত্বে থাকা গাইড শিক্ষক ও তাদের নির্ধারিত বিষয়াবলি',
                  )
                : bi(
                    'Your personal profile and assigned classes/sections',
                    'আপনার ব্যক্তিগত প্রোফাইল এবং নির্ধারিত শ্রেণি ও শাখাসমূহ',
                  )}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {isAdmin && teachers.length > 0 && (
              <input
                type="text"
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                placeholder={bi('Search teacher...', 'শিক্ষক খুঁজুন...')}
                className="px-3 py-1.5 border border-slate-300 rounded-none text-xs focus:outline-none focus:border-[#2E7D32]"
              />
            )}
            {isAdmin && (
              <a
                href="/dashboard/users"
                className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-none border border-[#C8E6C9] text-[#1B5E20] bg-[#EDF7EE] hover:bg-[#DCEDD9] transition-colors"
              >
                {bi('Add Teacher in Users & Logs', 'Users & Logs থেকে শিক্ষক যোগ করুন')}
              </a>
            )}
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {isLoadingTeachers ? (
            <p className="py-6 text-center text-xs text-slate-500">
              {bi('Loading teacher information...', 'শিক্ষক তথ্য লোড হচ্ছে...')}
            </p>
          ) : teachers.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                {bi('No teachers registered yet', 'এখনও কোনো শিক্ষক নিবন্ধিত নেই')}
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {bi(
                  'Invite teachers from Users & Audit Logs; they will automatically appear here for Guide Teacher assignment.',
                  'Users & Audit Logs থেকে শিক্ষক ইনভাইট করুন; তারা অটোমেটিক এখানে দেখাবে এবং গাইড শিক্ষক হিসেবে নির্ধারণ করা যাবে।',
                )}
              </p>
              <a
                href="/dashboard/users"
                className="inline-flex items-center px-4 py-2 text-xs font-semibold rounded-none bg-[#2E7D32] text-white hover:bg-[#256628] transition"
              >
                {bi('Go to Users & Audit Logs', 'Users & Audit Logs-এ যান')}
              </a>
            </div>
          ) : (
            teachers
              .filter((t) => {
                if (!teacherSearch.trim()) return true;
                const q = teacherSearch.trim().toLowerCase();
                return (
                  (t.nameEn || '').toLowerCase().includes(q) ||
                  (t.nameBn || '').toLowerCase().includes(q) ||
                  (t.teacherId || '').toLowerCase().includes(q) ||
                  (t.designation || '').toLowerCase().includes(q)
                );
              })
              .map((t) => (
                <div
                  key={t.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <span className="font-bold text-slate-900 text-sm">
                        {pickName(t.nameEn, t.nameBn)}
                      </span>
                      <span className="font-mono text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-none border border-slate-200">
                        {t.teacherId}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono">({t.phone})</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{t.designation}</p>

                    {t.guideSections && t.guideSections.length > 0 ? (
                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1B5E20] bg-[#EDF7EE] border border-[#C8E6C9] px-2.5 py-0.5 rounded-none">
                          <ShieldCheckIcon className="w-3.5 h-3.5 text-[#2E7D32] shrink-0" />
                          <span>
                            {bi('Guide Teacher:', 'গাইড শিক্ষক:')} {t.guideSections.join(', ')}
                          </span>
                        </span>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 mt-1 italic">
                        {bi(
                          'Not yet assigned as guide teacher for any section',
                          'কোনো নির্দিষ্ট শাখার গাইড শিক্ষক হিসেবে এখনও নির্ধারিত নন',
                        )}
                      </p>
                    )}

                    {(() => {
                      const teacherAssignments = sections.flatMap((sec) => {
                        const lvl = levels.find((l) => l.id === sec.levelId);
                        const secLabel = `${pickName(lvl?.name, lvl?.nameBn, bi('Class', 'শ্রেণি'))} - ${sec.name}`;
                        return (sec.sectionSubjectTeachers ?? [])
                          .filter((a) => a.teacherId === t.id)
                          .map((a) => ({
                            id: a.id,
                            secLabel,
                            mode: sec.attendanceMode ?? 'DAILY',
                            subjectName: pickName(a.subject?.name, a.subject?.nameBn, 'Subject'),
                          }));
                      });

                      if (teacherAssignments.length > 0) {
                        return (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {teacherAssignments.map((a) => (
                              <span
                                key={a.id}
                                className="inline-flex items-center gap-1 text-[11px] bg-[#EDF7EE] border border-[#C8E6C9] text-[#1B5E20] font-medium px-2 py-0.5 rounded-none"
                              >
                                <span>
                                  {a.secLabel}: <strong>{a.subjectName}</strong>
                                </span>
                                <span className="text-[10px] px-1 rounded-none bg-white/80 text-slate-600 border border-[#C8E6C9]">
                                  {a.mode === 'SUBJECT_WISE'
                                    ? bi('Subject', 'সাবজেক্ট')
                                    : bi('Daily', 'দৈনিক')}
                                </span>
                              </span>
                            ))}
                          </div>
                        );
                      }

                      return (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {t.subjects.map((sub, idx) => (
                            <span
                              key={idx}
                              className="text-[11px] bg-[#EDF7EE] text-[#1B5E20] border border-[#C8E6C9] font-medium px-2 py-0.5 rounded-none"
                            >
                              {sub}
                            </span>
                          ))}
                        </div>
                      );
                    })()}
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-2 flex-wrap self-end sm:self-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openAssignSubjectsModal(t.id)}
                        className="text-xs rounded-none border-[#C8E6C9] text-[#1B5E20] hover:bg-[#EDF7EE]"
                      >
                        {bi('Assign Subjects / Classes', 'সাবজেক্ট ও ক্লাস অ্যাসাইন')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const currentSecIds = sections
                            .filter((s) => s.classTeacherId === t.id)
                            .map((s) => s.id);
                          setSelectedSectionIdsForGuide(currentSecIds);
                          setGuideTeacherId(t.id);
                          setShowAssignGuideModal(true);
                        }}
                        className="text-xs rounded-none border-slate-300 text-slate-700 hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32]"
                      >
                        {bi('Assign as Guide Teacher', 'শাখার গাইড শিক্ষক বানান')}
                      </Button>
                    </div>
                  )}
                </div>
              ))
          )}
        </div>
      </div>

      {/* Modal: Assign Guide Teacher */}
      {showAssignGuideModal && (
        <Modal
          isOpen={showAssignGuideModal}
          onClose={() => setShowAssignGuideModal(false)}
          title={bi(
            'Assign Section Guide Teacher (Class Teacher) & Access',
            'শাখার গাইড শিক্ষক (Class Teacher) নির্ধারণ ও অ্যাক্সেস',
          )}
          size="lg"
        >
          <form onSubmit={handleAssignGuideTeacher} className="space-y-4">
            <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-500 text-[11px]">
                  {bi('Selected Teacher:', 'নির্বাচিত শিক্ষক:')}
                </p>
                <p className="font-bold text-sm text-indigo-950 mt-0.5">
                  {(() => {
                    const selectedGuideTeacher = teachers.find((t) => t.id === guideTeacherId);
                    return pickName(
                      selectedGuideTeacher?.nameEn,
                      selectedGuideTeacher?.nameBn,
                      bi('Teacher', 'শিক্ষক'),
                    );
                  })()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] bg-indigo-100/80 text-indigo-800 font-semibold px-2.5 py-1 rounded-full border border-indigo-200">
                  {bi(
                    `Currently Active: ${sections.filter((s) => s.classTeacherId === guideTeacherId).length} section(s)`,
                    `বর্তমানে সক্রিয়: ${sections.filter((s) => s.classTeacherId === guideTeacherId).length}টি শাখা`,
                  )}
                </span>
                <span className="text-[11px] bg-emerald-100/80 text-emerald-800 font-semibold px-2.5 py-1 rounded-full border border-emerald-200">
                  {bi(
                    `Total Selected: ${selectedSectionIdsForGuide.length} section(s)`,
                    `মোট নির্বাচিত: ${selectedSectionIdsForGuide.length}টি শাখা`,
                  )}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  {bi(
                    'Section List (Check to grant / revoke access) *',
                    'শাখা তালিকা (অ্যাক্সেস প্রদান / প্রত্যাহার করতে টিক চিহ্ন দিন) *',
                  )}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSectionIdsForGuide(sections.map((s) => s.id))}
                    className="text-[11px] text-indigo-600 hover:underline font-medium"
                  >
                    {bi('Select All', 'সবগুলো নির্বাচন')}
                  </button>
                  <span className="text-slate-300 text-xs">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSectionIdsForGuide([])}
                    className="text-[11px] text-slate-500 hover:underline font-medium"
                  >
                    {bi('Uncheck All', 'সবগুলো আনচেক')}
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                {sections.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    {bi('No sections found', 'কোনো শাখা পাওয়া যায়নি')}
                  </p>
                ) : (
                  sections.map((s) => {
                    const lvl = levels.find((l) => l.id === s.levelId);
                    const isChecked = selectedSectionIdsForGuide.includes(s.id);
                    const isCurrentlyActiveWithThisTeacher = s.classTeacherId === guideTeacherId;
                    const isAssignedToOtherTeacher =
                      s.classTeacherId && s.classTeacherId !== guideTeacherId;

                    return (
                      <label
                        key={s.id}
                        className={`flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border text-xs ${
                          isChecked
                            ? 'bg-white border-indigo-300 shadow-xs ring-1 ring-indigo-200'
                            : 'bg-white/70 border-slate-200 text-slate-700 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedSectionIdsForGuide((prev) => [...prev, s.id]);
                              } else {
                                setSelectedSectionIdsForGuide((prev) =>
                                  prev.filter((id) => id !== s.id),
                                );
                              }
                            }}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                          <div>
                            <span className="font-bold text-slate-900 text-sm">
                              {pickName(lvl?.name, lvl?.nameBn, bi('Class', 'শ্রেণি'))} - {s.name}
                            </span>
                            <span className="block text-[11px] text-slate-400 mt-0.5">
                              {bi(
                                `Capacity: ${s.capacity ?? '—'} students`,
                                `ধারণক্ষমতা: ${s.capacity ?? '—'} শিক্ষার্থী`,
                              )}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isCurrentlyActiveWithThisTeacher ? (
                            <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded-md flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                              {bi('Currently Active Guide', 'বর্তমানে সক্রিয় গাইড')}
                            </span>
                          ) : isAssignedToOtherTeacher ? (
                            <span className="text-[10px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              {bi('Current Guide:', 'বর্তমান গাইড:')}{' '}
                              {pickName(
                                s.classTeacher?.nameEn,
                                s.classTeacher?.nameBn,
                                bi('Another Teacher', 'অন্য শিক্ষক'),
                              )}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              {bi('No Guide Assigned', 'গাইড শিক্ষক শূন্য')}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAssignGuideModal(false)}
                disabled={isAssigningGuide}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isAssigningGuide}>
                {bi(
                  `Save as Guide Teacher (${selectedSectionIdsForGuide.length} section(s))`,
                  `গাইড শিক্ষক হিসেবে সংরক্ষণ করুন (${selectedSectionIdsForGuide.length}টি শাখা)`,
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Assign Subjects / Classes & Section Attendance Mode */}
      {showAssignSubjectsModal &&
        (() => {
          const targetTeacher = teachers.find((t) => t.id === subjectAssignTeacherId);
          const levelSections = sections.filter((s) => s.levelId === selectedAssignLevelId);
          const activeSection = sections.find((s) => s.id === selectedAssignSectionId);
          const activeSectionMode: 'DAILY' | 'SUBJECT_WISE' =
            activeSection?.attendanceMode === 'SUBJECT_WISE' ? 'SUBJECT_WISE' : 'DAILY';
          const teacherCurrentAssignments = sections.flatMap((sec) => {
            const lvl = levels.find((l) => l.id === sec.levelId);
            const secLabel = `${pickName(lvl?.name, lvl?.nameBn, bi('Class', 'শ্রেণি'))} - ${sec.name}`;
            return (sec.sectionSubjectTeachers ?? [])
              .filter((a) => a.teacherId === subjectAssignTeacherId)
              .map((a) => ({
                id: a.id,
                sectionId: sec.id,
                subjectId: a.subjectId,
                secLabel,
                mode: sec.attendanceMode ?? 'DAILY',
                subjectName: pickName(a.subject?.name, a.subject?.nameBn, 'Subject'),
              }));
          });
          const assignedInSelectedSection = new Set(
            teacherCurrentAssignments
              .filter((a) => a.sectionId === selectedAssignSectionId)
              .map((a) => a.subjectId),
          );

          return (
            <Modal
              isOpen={showAssignSubjectsModal}
              onClose={() => setShowAssignSubjectsModal(false)}
              title={bi(
                'Assign Subjects / Classes & Attendance Mode',
                'সাবজেক্ট / ক্লাস অ্যাসাইন ও উপস্থিতি মোড নির্ধারণ',
              )}
              size="lg"
            >
              <form onSubmit={handleAssignSubjectsSubmit} className="space-y-4">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-emerald-700 font-medium">
                      {bi('Selected Teacher:', 'নির্বাচিত শিক্ষক:')}
                    </p>
                    <p className="font-bold text-sm text-emerald-950">
                      {pickName(
                        targetTeacher?.nameEn,
                        targetTeacher?.nameBn,
                        bi('Teacher', 'শিক্ষক'),
                      )}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold bg-white text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full">
                    {bi(
                      `${teacherCurrentAssignments.length} Active Assignment(s)`,
                      `${teacherCurrentAssignments.length}টি সক্রিয় অ্যাসাইনমেন্ট`,
                    )}
                  </span>
                </div>

                {/* Class & Section Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Class (Level)', 'শ্রেণি')}
                    </label>
                    <select
                      value={selectedAssignLevelId}
                      onChange={(e) => {
                        const nextLevelId = e.target.value;
                        setSelectedAssignLevelId(nextLevelId);
                        const firstSec = sections.find((s) => s.levelId === nextLevelId);
                        setSelectedAssignSectionId(firstSec?.id || '');
                        setSelectedSubjectIds([]);
                        void loadSubjectsForLevel(nextLevelId);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-brand-primary focus:outline-none"
                    >
                      {levels.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>
                          {pickName(lvl.name, lvl.nameBn)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {bi('Section', 'শাখা')}
                    </label>
                    <select
                      value={selectedAssignSectionId}
                      onChange={(e) => {
                        setSelectedAssignSectionId(e.target.value);
                        setSelectedSubjectIds([]);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-brand-primary focus:outline-none"
                    >
                      {levelSections.length === 0 ? (
                        <option value="">
                          {bi('No sections in this class', 'এই শ্রেণিতে কোনো শাখা নেই')}
                        </option>
                      ) : (
                        levelSections.map((sec) => (
                          <option key={sec.id} value={sec.id}>
                            {sec.name} (
                            {sec.attendanceMode === 'SUBJECT_WISE'
                              ? bi('Subject-wise', 'সাবজেক্ট ভিত্তিক')
                              : bi('Daily 1x', 'দৈনিক ১ বার')}
                            )
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {/* Per-Section Attendance Mode Toggle */}
                {activeSection && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-800">
                          {bi(
                            `Attendance Mode for Section ${activeSection.name}`,
                            `শাখা ${activeSection.name}-এর উপস্থিতি মোড`,
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {activeSectionMode === 'SUBJECT_WISE'
                            ? bi(
                                'Each teacher can ONLY take attendance for their assigned subject(s) in this section.',
                                'শিক্ষকরা শুধু এই শাখায় তাদের নির্ধারিত সাবজেক্টেরই উপস্থিতি নিতে পারবেন।',
                              )
                            : bi(
                                'Single daily attendance per day — any assigned teacher can take it once.',
                                'এই শাখায় দিনে মাত্র ১ বার উপস্থিতি নেওয়া হবে — যেকোনো নির্ধারিত শিক্ষক নিতে পারবেন।',
                              )}
                        </p>
                      </div>
                      <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          disabled={isUpdatingSectionMode}
                          onClick={() =>
                            void handleToggleSectionAttendanceMode(activeSection.id, 'DAILY')
                          }
                          className={`px-2.5 py-1 rounded-md transition ${
                            activeSectionMode === 'DAILY'
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {bi('Daily (1x/day)', 'দিনে ১ বার')}
                        </button>
                        <button
                          type="button"
                          disabled={isUpdatingSectionMode}
                          onClick={() =>
                            void handleToggleSectionAttendanceMode(activeSection.id, 'SUBJECT_WISE')
                          }
                          className={`px-2.5 py-1 rounded-md transition ${
                            activeSectionMode === 'SUBJECT_WISE'
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {bi('Subject-wise', 'সাবজেক্ট ভিত্তিক')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Subject Checkboxes */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    {bi('Select Subjects to Assign', 'অ্যাসাইন করার জন্য সাবজেক্ট নির্বাচন করুন')}
                  </label>
                  {isLoadingSubjects ? (
                    <p className="text-xs text-slate-400 py-3">
                      {bi('Loading subjects...', 'সাবজেক্ট লোড হচ্ছে...')}
                    </p>
                  ) : availableSubjects.length === 0 ? (
                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
                      {bi(
                        'No subjects found. Please add subjects in Setup & Curriculum first.',
                        'কোনো সাবজেক্ট পাওয়া যায়নি। প্রথমে Setup & Curriculum থেকে সাবজেক্ট যোগ করুন।',
                      )}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-xl">
                      {availableSubjects.map((sub) => {
                        const alreadyAssigned = assignedInSelectedSection.has(sub.id);
                        const isChecked = selectedSubjectIds.includes(sub.id);
                        return (
                          <label
                            key={sub.id}
                            className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs ${
                              alreadyAssigned
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800 cursor-not-allowed'
                                : isChecked
                                  ? 'bg-white border-emerald-400 ring-1 ring-emerald-200 cursor-pointer'
                                  : 'bg-white border-slate-200 hover:border-slate-300 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                disabled={alreadyAssigned}
                                checked={alreadyAssigned || isChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedSubjectIds((prev) => [...prev, sub.id]);
                                  } else {
                                    setSelectedSubjectIds((prev) =>
                                      prev.filter((id) => id !== sub.id),
                                    );
                                  }
                                }}
                                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                              <span className="font-medium truncate">
                                {pickName(sub.name, sub.nameBn)}
                              </span>
                            </div>
                            {alreadyAssigned && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1B5E20] shrink-0">
                                <CheckIcon className="w-3 h-3 text-[#2E7D32]" />
                                <span>{bi('Assigned', 'যুক্ত')}</span>
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Current Assignments List with Remove */}
                {teacherCurrentAssignments.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-700">
                      {bi(
                        'Current Class & Subject Assignments',
                        'বর্তমান ক্লাস ও সাবজেক্ট অ্যাসাইনমেন্ট',
                      )}
                    </p>
                    <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white">
                      {teacherCurrentAssignments.map((a) => (
                        <div
                          key={a.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-slate-800">{a.secLabel}</span>
                            <span className="text-slate-400">•</span>
                            <span className="text-emerald-700 font-medium">{a.subjectName}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {a.mode === 'SUBJECT_WISE'
                                ? bi('Subject-wise', 'সাবজেক্ট ভিত্তিক')
                                : bi('Daily 1x', 'দিনে ১ বার')}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={removingAssignmentId === a.id}
                            onClick={() => void handleRemoveSubjectAssignment(a.id)}
                            className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 disabled:opacity-50"
                          >
                            {removingAssignmentId === a.id
                              ? bi('Removing...', 'সরানো হচ্ছে...')
                              : bi('Remove', 'সরান')}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAssignSubjectsModal(false)}
                    disabled={isSavingSubjects}
                  >
                    {bi('Close', 'বন্ধ করুন')}
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={isSavingSubjects}
                    disabled={!selectedAssignSectionId || selectedSubjectIds.length === 0}
                  >
                    {bi(
                      `Assign Selected (${selectedSubjectIds.length})`,
                      `নির্বাচিত সাবজেক্ট অ্যাসাইন করুন (${selectedSubjectIds.length})`,
                    )}
                  </Button>
                </div>
              </form>
            </Modal>
          );
        })()}
    </Can>
  );
}

'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Modal } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { AcademicLevel, AcademicSection, TeacherItem } from './types';

interface TeachersTabProps {
  teachers: TeacherItem[];
  isLoadingTeachers: boolean;
  levels: AcademicLevel[];
  sections: AcademicSection[];
  onGuideUpdated: (message: string) => void;
  onError: (message: string) => void;
}

export function TeachersTab({
  teachers,
  isLoadingTeachers,
  levels,
  sections,
  onGuideUpdated,
  onError,
}: TeachersTabProps) {
  const { locale, bi } = useDashboardI18n();
  const pickName = (en?: string | null, bn?: string | null, fallback = '') =>
    locale === 'bn' ? bn || en || fallback : en || bn || fallback;

  const [showAssignGuideModal, setShowAssignGuideModal] = useState(false);
  const [selectedSectionIdsForGuide, setSelectedSectionIdsForGuide] = useState<string[]>([]);
  const [guideTeacherId, setGuideTeacherId] = useState('');
  const [isAssigningGuide, setIsAssigningGuide] = useState(false);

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
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Teacher Assignment & Guide Teacher List', 'শিক্ষক পদায়ন ও গাইড শিক্ষক তালিকা')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Guide teachers assigned to each class section and their subjects',
                'প্রতিটি শ্রেণির শাখার দায়িত্বে থাকা গাইড শিক্ষক ও তাদের নির্ধারিত বিষয়াবলি',
              )}
            </p>
          </div>
          <a
            href="/dashboard/users"
            className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg border border-indigo-200 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors"
          >
            {bi('Add Teacher in Users & Logs →', 'Users & Logs থেকে শিক্ষক যোগ করুন →')}
          </a>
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
                className="inline-flex items-center px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary text-white hover:opacity-90 transition"
              >
                {bi('Go to Users & Audit Logs →', 'Users & Audit Logs-এ যান →')}
              </a>
            </div>
          ) : (
            teachers.map((t) => (
              <div
                key={t.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center space-x-2 rtl:space-x-reverse">
                    <span className="font-bold text-slate-900 text-sm">
                      {pickName(t.nameEn, t.nameBn)}
                    </span>
                    <span className="font-mono text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                      {t.teacherId}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">({t.phone})</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{t.designation}</p>

                  {t.guideSections && t.guideSections.length > 0 ? (
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      <span className="text-[11px] font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                        ★ {bi('Guide Teacher:', 'গাইড শিক্ষক:')} {t.guideSections.join(', ')}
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

                <div className="flex items-center gap-2 self-end sm:self-center">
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
                    className="text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                  >
                    {bi('Assign as Guide Teacher →', 'শাখার গাইড শিক্ষক বানান →')}
                  </Button>
                </div>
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
    </Can>
  );
}

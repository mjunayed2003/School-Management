'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '../../../../../components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '../../../../../components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface LessonPlan {
  id: string;
  unitTitle: string;
  topic: string;
  learningObjective: string;
  periodsPlanned: number;
  teachingAid: string;
  hasHomework: boolean;
  status: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED';
  completedDate?: string | undefined;
}

export default function SyllabusCoveragePage() {
  const { bi } = useDashboardI18n();
  const [selectedClass, setSelectedClass] = useState('Class 9');
  const [selectedSubject, setSelectedSubject] = useState('Physics');

  const seedLessons = useMemo<LessonPlan[]>(
    () => [
      {
        id: 'lp-01',
        unitTitle: bi('Chapter 1: Physical Quantities & Measurement', 'অধ্যায় ১: ভৌত রাশি ও পরিমাপ'),
        topic: bi('Units of Measurement & Vernier Scale', 'পরিমাপের একক ও ভার্নিয়ার স্কেলের ব্যবহার'),
        learningObjective: bi(
          'Students will be able to take precise measurements using slide calipers.',
          'শিক্ষার্থীরা স্লাইড ক্যালিপার্স ব্যবহার করে সূক্ষ্ম পরিমাপ নিতে পারবে।',
        ),
        periodsPlanned: 3,
        teachingAid: bi('Slide calipers, sphere, and ruler', 'স্লাইড ক্যালিপার্স, গোলক ও স্কেল'),
        hasHomework: true,
        status: 'COMPLETED',
        completedDate: bi('2026-11-05', '২০২৬-১১-০৫'),
      },
      {
        id: 'lp-02',
        unitTitle: bi('Chapter 2: Motion', 'অধ্যায় ২: গতি (Motion)'),
        topic: bi('Distance, Displacement, Velocity & Acceleration', 'দূরত্ব, সরণ, বেগ ও ত্বরণ'),
        learningObjective: bi(
          'Understand equations of motion and solve real-world mathematical problems.',
          'গতির বিভিন্ন সমীকরণ অনুধাবন ও বাস্তব গাণিতিক সমস্যা সমাধান।',
        ),
        periodsPlanned: 4,
        teachingAid: bi('Graph board, stopwatch', 'গ্রাফ বোর্ড, স্টপওয়াচ'),
        hasHomework: true,
        status: 'COMPLETED',
        completedDate: bi('2026-11-12', '২০২৬-১১-১২'),
      },
      {
        id: 'lp-03',
        unitTitle: bi('Chapter 3: Force', 'অধ্যায় ৩: বল (Force)'),
        topic: bi("Newton's Laws of Motion & Momentum", 'নিউটনের গতির সূত্রাবলি ও ভরবেগ'),
        learningObjective: bi(
          "Derive Newton's second law F=ma and apply it in practice.",
          'নিউটনের দ্বিতীয় সূত্র F=ma এর প্রতিপাদন এবং বাস্তব প্রয়োগ।',
        ),
        periodsPlanned: 5,
        teachingAid: bi('Dynamometer, trolley cart', 'ডায়নামোমিটার, ট্রলি কার্ট'),
        hasHomework: false,
        status: 'IN_PROGRESS',
      },
      {
        id: 'lp-04',
        unitTitle: bi('Chapter 4: Work, Power & Energy', 'অধ্যায় ৪: কাজ, ক্ষমতা ও শক্তি'),
        topic: bi('Conservation of Potential & Kinetic Energy', 'বিভব শক্তি ও গতিশক্তি সংরক্ষণশীলতা'),
        learningObjective: bi(
          'Explain energy transformation and the law of conservation of mechanical energy.',
          'শক্তির রূপান্তর এবং যান্ত্রিক শক্তি সংরক্ষণ নীতি ব্যাখ্যা।',
        ),
        periodsPlanned: 4,
        teachingAid: bi('Pendulum and model spring', 'পেনডুলাম ও মডেল স্প্রিং'),
        hasHomework: true,
        status: 'PLANNED',
      },
      {
        id: 'lp-05',
        unitTitle: bi('Chapter 5: State of Matter & Pressure', 'অধ্যায় ৫: পদার্থের অবস্থা ও চাপ'),
        topic: bi(
          "Pascal's Law & Buoyancy (Archimedes Principle)",
          'প্যাসকেলের সূত্র ও প্লবতা (Archimedes Principle)',
        ),
        learningObjective: bi(
          'Calculate apparent weight loss of objects submerged in a fluid.',
          'তরলে নিমজ্জিত বস্তুর আপাত ওজন হ্রাস নির্ণয় করতে পারা।',
        ),
        periodsPlanned: 4,
        teachingAid: bi('Eureka can and spring balance', 'ইউরেকা ক্যান ও স্প্রিং নিক্তি'),
        hasHomework: false,
        status: 'PLANNED',
      },
    ],
    [bi],
  );

  const [lessonOverrides, setLessonOverrides] = useState<Record<string, Partial<LessonPlan>>>({});
  const [customLessons, setCustomLessons] = useState<LessonPlan[]>([]);

  const lessons = useMemo(
    () => [
      ...seedLessons.map((l) => (lessonOverrides[l.id] ? { ...l, ...lessonOverrides[l.id] } : l)),
      ...customLessons,
    ],
    [seedLessons, lessonOverrides, customLessons],
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Partial<LessonPlan>>({
    unitTitle: '',
    topic: '',
    learningObjective: '',
    periodsPlanned: 3,
    teachingAid: '',
    hasHomework: false,
    status: 'PLANNED',
  });

  const totalPeriods = lessons.reduce((acc, l) => acc + l.periodsPlanned, 0);
  const completedPeriods = lessons
    .filter((l) => l.status === 'COMPLETED')
    .reduce((acc, l) => acc + l.periodsPlanned, 0);
  const inProgressPeriods = lessons
    .filter((l) => l.status === 'IN_PROGRESS')
    .reduce((acc, l) => acc + l.periodsPlanned, 0);

  const coveragePercent = Math.round((completedPeriods / (totalPeriods || 1)) * 100);

  const handleSaveLesson = () => {
    if (!editingLesson.topic || !editingLesson.unitTitle) return;

    if (editingLesson.id) {
      const id = editingLesson.id;
      const isCustom = customLessons.some((l) => l.id === id);
      if (isCustom) {
        setCustomLessons((prev) =>
          prev.map((l) => (l.id === id ? ({ ...l, ...editingLesson } as LessonPlan) : l)),
        );
      } else {
        setLessonOverrides((prev) => ({
          ...prev,
          [id]: { ...prev[id], ...editingLesson },
        }));
      }
    } else {
      const newL: LessonPlan = {
        id: `lp-${Date.now()}`,
        unitTitle: editingLesson.unitTitle || bi('New Chapter', 'নতুন অধ্যায়'),
        topic: editingLesson.topic || '',
        learningObjective: editingLesson.learningObjective || '',
        periodsPlanned: Number(editingLesson.periodsPlanned) || 1,
        teachingAid: editingLesson.teachingAid || '',
        hasHomework: Boolean(editingLesson.hasHomework),
        status: editingLesson.status || 'PLANNED',
      };
      setCustomLessons([...customLessons, newL]);
    }
    setIsModalOpen(false);
  };

  const handleToggleStatus = (lesson: LessonPlan) => {
    const nextStatus: LessonPlan['status'] =
      lesson.status === 'PLANNED'
        ? 'IN_PROGRESS'
        : lesson.status === 'IN_PROGRESS'
          ? 'COMPLETED'
          : 'PLANNED';
    const nextCompletedDate =
      nextStatus === 'COMPLETED' ? new Date().toISOString().slice(0, 10) : undefined;

    const isCustom = customLessons.some((l) => l.id === lesson.id);
    if (isCustom) {
      setCustomLessons((prev) =>
        prev.map((l) =>
          l.id === lesson.id ? { ...l, status: nextStatus, completedDate: nextCompletedDate } : l,
        ),
      );
    } else {
      setLessonOverrides((prev) => ({
        ...prev,
        [lesson.id]: {
          ...prev[lesson.id],
          status: nextStatus,
          completedDate: nextCompletedDate,
        },
      }));
    }
  };

  const subjectLabelMap: Record<string, string> = {
    Physics: bi('Physics', 'পদার্থবিজ্ঞান (Physics)'),
    Chemistry: bi('Chemistry', 'রসায়ন (Chemistry)'),
    'Higher Math': bi('Higher Math', 'উচ্চতর গণিত (Higher Math)'),
    Biology: bi('Biology', 'জীববিজ্ঞান (Biology)'),
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint="/api/v1/academic-structure/subjects"
        label="Syllabus & Subjects API"
      />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {bi(
              'Syllabus & Lesson Plan Tracker',
              'পাঠ্যক্রম ও লেসন প্ল্যান ট্র্যাকার (Syllabus & Lesson Plans)',
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {bi(
              'Track class-wise syllabus progress, create lesson plans, and view coverage charts',
              'শ্রেণিভিত্তিক পাঠ্যক্রমের অগ্রগতি নিরীক্ষণ, লেসন প্ল্যান প্রণয়ন ও কাভারেজ চার্ট',
            )}
          </p>
        </div>
        <Can permission="syllabus.write">
          <Button
            type="button"
            onClick={() => {
              setEditingLesson({
                unitTitle: '',
                topic: '',
                learningObjective: '',
                periodsPlanned: 3,
                teachingAid: '',
                hasHomework: false,
                status: 'PLANNED',
              });
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5"
          >
            <span>{bi('+ Add New Lesson Plan', '+ নতুন পাঠ পরিকল্পনা যোগ করুন')}</span>
          </Button>
        </Can>
      </div>

      {/* Selectors and Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
          <label className="text-xs font-semibold text-slate-600 block">
            {bi('Select Class & Subject', 'শ্রেণি ও বিষয় নির্বাচন')}
          </label>
          <div className="space-y-2">
            <Select
              label={bi('Class', 'শ্রেণি')}
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              options={[
                { value: 'Class 9', label: bi('Class 9', 'নবম শ্রেণি (Class 9)') },
                { value: 'Class 10', label: bi('Class 10', 'দশম শ্রেণি (Class 10)') },
                { value: 'Class 8', label: bi('Class 8', 'অষ্টম শ্রেণি (Class 8)') },
              ]}
            />
            <Select
              label={bi('Subject', 'বিষয়')}
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              options={[
                { value: 'Physics', label: bi('Physics', 'পদার্থবিজ্ঞান (Physics)') },
                { value: 'Chemistry', label: bi('Chemistry', 'রসায়ন (Chemistry)') },
                { value: 'Higher Math', label: bi('Higher Math', 'উচ্চতর গণিত (Higher Math)') },
                { value: 'Biology', label: bi('Biology', 'জীববিজ্ঞান (Biology)') },
              ]}
            />
          </div>
        </div>

        {/* Coverage Chart Card */}
        <div className="md:col-span-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                {bi('Overall Syllabus Coverage', 'সার্বিক সিলেবাস কাভারেজ (Coverage)')}
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-extrabold text-slate-900">{coveragePercent}%</span>
                <span className="text-xs text-slate-500 font-medium">
                  ({completedPeriods} / {totalPeriods} {bi('periods completed', 'পিরিয়ড সম্পন্ন')})
                </span>
              </div>
            </div>
            <div className="flex gap-4 text-xs font-medium">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
                <span className="text-slate-600">
                  {bi(`Completed (${completedPeriods}P)`, `সম্পন্ন (${completedPeriods}P)`)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
                <span className="text-slate-600">
                  {bi(`In Progress (${inProgressPeriods}P)`, `চলমান (${inProgressPeriods}P)`)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-slate-200 inline-block" />
                <span className="text-slate-600">
                  {bi(
                    `Planned (${totalPeriods - completedPeriods - inProgressPeriods}P)`,
                    `পরিকল্পিত (${totalPeriods - completedPeriods - inProgressPeriods}P)`,
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Progress Bar Visual Chart */}
          <div className="mt-4">
            <div className="w-full bg-slate-100 rounded-full h-4 overflow-hidden flex shadow-inner">
              <div
                className="bg-emerald-500 h-full transition-all duration-500"
                style={{ width: `${(completedPeriods / (totalPeriods || 1)) * 100}%` }}
                title={bi(
                  `Completed: ${completedPeriods} periods`,
                  `সম্পন্ন: ${completedPeriods} পিরিয়ড`,
                )}
              />
              <div
                className="bg-amber-400 h-full transition-all duration-500"
                style={{ width: `${(inProgressPeriods / (totalPeriods || 1)) * 100}%` }}
                title={bi(
                  `In Progress: ${inProgressPeriods} periods`,
                  `চলমান: ${inProgressPeriods} পিরিয়ড`,
                )}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 mt-2">
              <span>{bi('Term Start', 'শিক্ষাবর্ষের শুরু (Term Start)')}</span>
              <span>
                {bi(
                  'Target: 100% completion before Annual Exam 2026',
                  'টার্গেট: বার্ষিক পরীক্ষা ২০২৬ এর পূর্বে ১০০% সম্পন্ন',
                )}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Lesson Plans Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">
            {selectedClass} - {subjectLabelMap[selectedSubject] || selectedSubject}:{' '}
            {bi('Detailed Lesson Plan List', 'বিস্তারিত পাঠ পরিকল্পনা তালিকা')}
          </h2>
          <span className="text-xs text-slate-500">
            {bi(`Total Lessons: ${lessons.length}`, `মোট পাঠ: ${lessons.length} টি`)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-5 py-3">{bi('Unit & Topic', 'অধ্যায় ও বিষয়বস্তু (Topic)')}</th>
                <th className="px-4 py-3">
                  {bi('Learning Objective', 'শিখনফল (Learning Objective)')}
                </th>
                <th className="px-4 py-3 text-center">{bi('Periods', 'পিরিয়ড')}</th>
                <th className="px-4 py-3">{bi('Teaching Aids', 'শিক্ষা উপকরণ')}</th>
                <th className="px-4 py-3 text-center">{bi('Homework', 'হোমওয়ার্ক')}</th>
                <th className="px-4 py-3 text-center">{bi('Status', 'স্ট্যাটাস')}</th>
                <th className="px-5 py-3 text-right">{bi('Action', 'পদক্ষেপ')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lessons.map((lesson) => (
                <tr key={lesson.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-900">{lesson.topic}</div>
                    <div className="text-[11px] text-slate-400">{lesson.unitTitle}</div>
                  </td>
                  <td className="px-4 py-3.5 max-w-xs">
                    <p className="line-clamp-2 text-slate-600">{lesson.learningObjective}</p>
                  </td>
                  <td className="px-4 py-3.5 text-center font-bold text-slate-800">
                    {lesson.periodsPlanned}P
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">{lesson.teachingAid || '—'}</td>
                  <td className="px-4 py-3.5 text-center">
                    {lesson.hasHomework ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">
                        {bi('Attached', 'সংযুক্ত')}
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[11px]">{bi('None', 'নেই')}</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(lesson)}
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-all ${
                        lesson.status === 'COMPLETED'
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : lesson.status === 'IN_PROGRESS'
                            ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {lesson.status === 'COMPLETED'
                        ? bi('✓ Completed', '✓ সম্পন্ন')
                        : lesson.status === 'IN_PROGRESS'
                          ? bi('⏳ In Progress', '⏳ চলমান')
                          : bi('📋 Planned', '📋 পরিকল্পিত')}
                    </button>
                    {lesson.completedDate && (
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {lesson.completedDate}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Can permission="syllabus.write">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLesson(lesson);
                          setIsModalOpen(true);
                        }}
                        className="text-brand-primary hover:underline font-semibold"
                      >
                        {bi('Edit', 'সম্পাদনা')}
                      </button>
                    </Can>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Editor Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          editingLesson.id
            ? bi('Edit Lesson Plan', 'পাঠ পরিকল্পনা সম্পাদনা করুন')
            : bi('Add New Lesson Plan', 'নতুন পাঠ পরিকল্পনা যোগ করুন')
        }
      >
        <div className="space-y-4">
          <Input
            label={bi('Chapter or Unit Title', 'অধ্যায় বা ইউনিটের শিরোনাম')}
            value={editingLesson.unitTitle || ''}
            onChange={(e) => setEditingLesson({ ...editingLesson, unitTitle: e.target.value })}
            placeholder={bi('e.g., Chapter 3: Force', 'উদাঃ অধ্যায় ৩: বল (Force)')}
            required
          />
          <Input
            label={bi('Lesson Topic', 'মূল পাঠের বিষয়বস্তু (Topic)')}
            value={editingLesson.topic || ''}
            onChange={(e) => setEditingLesson({ ...editingLesson, topic: e.target.value })}
            placeholder={bi(
              "e.g., Newton's Laws of Motion & Momentum",
              'উদাঃ নিউটনের গতির সূত্রাবলি ও ভরবেগ',
            )}
            required
          />
          <Textarea
            label={bi('Learning Objective', 'শিখনফল (Learning Objective)')}
            value={editingLesson.learningObjective || ''}
            onChange={(e) =>
              setEditingLesson({ ...editingLesson, learningObjective: e.target.value })
            }
            placeholder={bi(
              'What students will learn and be able to apply after this lesson...',
              'এই পাঠ শেষে শিক্ষার্থীরা কী শিখবে ও প্রয়োগ করতে পারবে...',
            )}
            rows={3}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label={bi('Planned Periods', 'প্রত্যাশিত পিরিয়ড সংখ্যা')}
              type="number"
              min={1}
              max={20}
              value={editingLesson.periodsPlanned || 1}
              onChange={(e) =>
                setEditingLesson({ ...editingLesson, periodsPlanned: Number(e.target.value) })
              }
            />
            <Select
              label={bi('Current Status', 'বর্তমান স্থিতি (Status)')}
              value={editingLesson.status || 'PLANNED'}
              onChange={(e) =>
                setEditingLesson({
                  ...editingLesson,
                  status: e.target.value as 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED',
                })
              }
              options={[
                { value: 'PLANNED', label: bi('Planned', 'পরিকল্পিত (Planned)') },
                { value: 'IN_PROGRESS', label: bi('In Progress', 'চলমান (In Progress)') },
                { value: 'COMPLETED', label: bi('Completed', 'সম্পন্ন (Completed)') },
              ]}
            />
          </div>
          <Input
            label={bi('Teaching Aids', 'ব্যবহার্য শিক্ষা উপকরণ (Teaching Aids)')}
            value={editingLesson.teachingAid || ''}
            onChange={(e) => setEditingLesson({ ...editingLesson, teachingAid: e.target.value })}
            placeholder={bi(
              'e.g., Poster paper, graph board, lab instruments...',
              'উদাঃ পোস্টার পেপার, গ্রাফ বোর্ড, ল্যাব যন্ত্রপাতি...',
            )}
          />
          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="hasHomework"
              checked={editingLesson.hasHomework || false}
              onChange={(e) =>
                setEditingLesson({ ...editingLesson, hasHomework: e.target.checked })
              }
              className="rounded text-brand-primary"
            />
            <label htmlFor="hasHomework" className="text-xs font-semibold text-slate-700">
              {bi(
                'Homework or assignment is attached to this lesson',
                'এই পাঠের সাথে হোমওয়ার্ক বা অ্যাসাইনমেন্ট সংযুক্ত আছে',
              )}
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              {bi('Cancel', 'বাতিল')}
            </Button>
            <Button type="button" onClick={handleSaveLesson}>
              {bi('Save', 'সংরক্ষণ করুন')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

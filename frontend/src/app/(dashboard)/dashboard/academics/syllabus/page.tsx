'use client';

import React, { useState } from 'react';
import { Can } from '../../../../../components/auth/can';
import { Button, Input, Modal, Select, Textarea } from '../../../../../components/ui';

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
  const [selectedClass, setSelectedClass] = useState('Class 9');
  const [selectedSubject, setSelectedSubject] = useState('Physics');

  const [lessons, setLessons] = useState<LessonPlan[]>([
    {
      id: 'lp-01',
      unitTitle: 'অধ্যায় ১: ভৌত রাশি ও পরিমাপ',
      topic: 'পরিমাপের একক ও ভার্নিয়ার স্কেলের ব্যবহার',
      learningObjective: 'শিক্ষার্থীরা স্লাইড ক্যালিপার্স ব্যবহার করে সূক্ষ্ম পরিমাপ নিতে পারবে।',
      periodsPlanned: 3,
      teachingAid: 'স্লাইড ক্যালিপার্স, গোলক ও স্কেল',
      hasHomework: true,
      status: 'COMPLETED',
      completedDate: '২০২৬-১১-০৫',
    },
    {
      id: 'lp-02',
      unitTitle: 'অধ্যায় ২: গতি (Motion)',
      topic: 'দূরত্ব, সরণ, বেগ ও ত্বরণ',
      learningObjective: 'গতির বিভিন্ন সমীকরণ অনুধাবন ও বাস্তব গাণিতিক সমস্যা সমাধান।',
      periodsPlanned: 4,
      teachingAid: 'গ্রাফ বোর্ড, স্টপওয়াচ',
      hasHomework: true,
      status: 'COMPLETED',
      completedDate: '২০২৬-১১-১২',
    },
    {
      id: 'lp-03',
      unitTitle: 'অধ্যায় ৩: বল (Force)',
      topic: 'নিউটনের গতির সূত্রাবলি ও ভরবেগ',
      learningObjective: 'নিউটনের দ্বিতীয় সূত্র F=ma এর প্রতিপাদন এবং বাস্তব প্রয়োগ।',
      periodsPlanned: 5,
      teachingAid: 'ডায়নামোমিটার, ট্রলি কার্ট',
      hasHomework: false,
      status: 'IN_PROGRESS',
    },
    {
      id: 'lp-04',
      unitTitle: 'অধ্যায় ৪: কাজ, ক্ষমতা ও শক্তি',
      topic: 'বিভব শক্তি ও গতিশক্তি সংরক্ষণশীলতা',
      learningObjective: 'শক্তির রূপান্তর এবং যান্ত্রিক শক্তি সংরক্ষণ নীতি ব্যাখ্যা।',
      periodsPlanned: 4,
      teachingAid: 'পেনডুলাম ও মডেল স্প্রিং',
      hasHomework: true,
      status: 'PLANNED',
    },
    {
      id: 'lp-05',
      unitTitle: 'অধ্যায় ৫: পদার্থের অবস্থা ও চাপ',
      topic: 'প্যাসকেলের সূত্র ও প্লবতা (Archimedes Principle)',
      learningObjective: 'তরলে নিমজ্জিত বস্তুর আপাত ওজন হ্রাস নির্ণয় করতে পারা।',
      periodsPlanned: 4,
      teachingAid: 'ইউরেকা ক্যান ও স্প্রিং নিক্তি',
      hasHomework: false,
      status: 'PLANNED',
    },
  ]);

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
      setLessons(
        lessons.map((l) =>
          l.id === editingLesson.id ? ({ ...l, ...editingLesson } as LessonPlan) : l,
        ),
      );
    } else {
      const newL: LessonPlan = {
        id: `lp-${Date.now()}`,
        unitTitle: editingLesson.unitTitle || 'নতুন অধ্যায়',
        topic: editingLesson.topic || '',
        learningObjective: editingLesson.learningObjective || '',
        periodsPlanned: Number(editingLesson.periodsPlanned) || 1,
        teachingAid: editingLesson.teachingAid || '',
        hasHomework: Boolean(editingLesson.hasHomework),
        status: editingLesson.status || 'PLANNED',
      };
      setLessons([...lessons, newL]);
    }
    setIsModalOpen(false);
  };

  const handleToggleStatus = (id: string) => {
    setLessons(
      lessons.map((l) => {
        if (l.id !== id) return l;
        const nextStatus =
          l.status === 'PLANNED'
            ? 'IN_PROGRESS'
            : l.status === 'IN_PROGRESS'
              ? 'COMPLETED'
              : 'PLANNED';
        return {
          ...l,
          status: nextStatus,
          completedDate:
            nextStatus === 'COMPLETED' ? new Date().toISOString().slice(0, 10) : undefined,
        };
      }),
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            পাঠ্যক্রম ও লেসন প্ল্যান ট্র্যাকার (Syllabus & Lesson Plans)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            শ্রেণিভিত্তিক পাঠ্যক্রমের অগ্রগতি নিরীক্ষণ, লেসন প্ল্যান প্রণয়ন ও কাভারেজ চার্ট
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
            <span>+ নতুন পাঠ পরিকল্পনা যোগ করুন</span>
          </Button>
        </Can>
      </div>

      {/* Selectors and Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
          <label className="text-xs font-semibold text-slate-600 block">শ্রেণি ও বিষয় নির্বাচন</label>
          <div className="space-y-2">
            <Select
              label="শ্রেণি"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              options={[
                { value: 'Class 9', label: 'নবম শ্রেণি (Class 9)' },
                { value: 'Class 10', label: 'দশম শ্রেণি (Class 10)' },
                { value: 'Class 8', label: 'অষ্টম শ্রেণি (Class 8)' },
              ]}
            />
            <Select
              label="বিষয়"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              options={[
                { value: 'Physics', label: 'পদার্থবিজ্ঞান (Physics)' },
                { value: 'Chemistry', label: 'রসায়ন (Chemistry)' },
                { value: 'Higher Math', label: 'উচ্চতর গণিত (Higher Math)' },
                { value: 'Biology', label: 'জীববিজ্ঞান (Biology)' },
              ]}
            />
          </div>
        </div>

        {/* Coverage Chart Card */}
        <div className="md:col-span-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                সার্বিক সিলেবাস কাভারেজ (Coverage)
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-extrabold text-slate-900">{coveragePercent}%</span>
                <span className="text-xs text-slate-500 font-medium">
                  ({completedPeriods} / {totalPeriods} পিরিয়ড সম্পন্ন)
                </span>
              </div>
            </div>
            <div className="flex gap-4 text-xs font-medium">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
                <span className="text-slate-600">সম্পন্ন ({completedPeriods}P)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
                <span className="text-slate-600">চলমান ({inProgressPeriods}P)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-slate-200 inline-block" />
                <span className="text-slate-600">
                  পরিকল্পিত ({totalPeriods - completedPeriods - inProgressPeriods}P)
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
                title={`সম্পন্ন: ${completedPeriods} পিরিয়ড`}
              />
              <div
                className="bg-amber-400 h-full transition-all duration-500"
                style={{ width: `${(inProgressPeriods / (totalPeriods || 1)) * 100}%` }}
                title={`চলমান: ${inProgressPeriods} পিরিয়ড`}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 mt-2">
              <span>শিক্ষাবর্ষের শুরু (Term Start)</span>
              <span>টার্গেট: বার্ষিক পরীক্ষা ২০২৬ এর পূর্বে ১০০% সম্পন্ন</span>
            </div>
          </div>
        </div>
      </div>

      {/* Lesson Plans Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">
            {selectedClass} - {selectedSubject}: বিস্তারিত পাঠ পরিকল্পনা তালিকা
          </h2>
          <span className="text-xs text-slate-500">মোট পাঠ: {lessons.length} টি</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-5 py-3">অধ্যায় ও বিষয়বস্তু (Topic)</th>
                <th className="px-4 py-3">শিখনফল (Learning Objective)</th>
                <th className="px-4 py-3 text-center">পিরিয়ড</th>
                <th className="px-4 py-3">শিক্ষা উপকরণ</th>
                <th className="px-4 py-3 text-center">হোমওয়ার্ক</th>
                <th className="px-4 py-3 text-center">স্ট্যাটাস</th>
                <th className="px-5 py-3 text-right">পদক্ষেপ</th>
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
                        সংযুক্ত
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[11px]">নেই</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(lesson.id)}
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-all ${
                        lesson.status === 'COMPLETED'
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : lesson.status === 'IN_PROGRESS'
                            ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {lesson.status === 'COMPLETED'
                        ? '✓ সম্পন্ন'
                        : lesson.status === 'IN_PROGRESS'
                          ? '⏳ চলমান'
                          : '📋 পরিকল্পিত'}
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
                        সম্পাদনা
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
        title={editingLesson.id ? 'পাঠ পরিকল্পনা সম্পাদনা করুন' : 'নতুন পাঠ পরিকল্পনা যোগ করুন'}
      >
        <div className="space-y-4">
          <Input
            label="অধ্যায় বা ইউনিটের শিরোনাম"
            value={editingLesson.unitTitle || ''}
            onChange={(e) => setEditingLesson({ ...editingLesson, unitTitle: e.target.value })}
            placeholder="উদাঃ অধ্যায় ৩: বল (Force)"
            required
          />
          <Input
            label="মূল পাঠের বিষয়বস্তু (Topic)"
            value={editingLesson.topic || ''}
            onChange={(e) => setEditingLesson({ ...editingLesson, topic: e.target.value })}
            placeholder="উদাঃ নিউটনের গতির সূত্রাবলি ও ভরবেগ"
            required
          />
          <Textarea
            label="শিখনফল (Learning Objective)"
            value={editingLesson.learningObjective || ''}
            onChange={(e) =>
              setEditingLesson({ ...editingLesson, learningObjective: e.target.value })
            }
            placeholder="এই পাঠ শেষে শিক্ষার্থীরা কী শিখবে ও প্রয়োগ করতে পারবে..."
            rows={3}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="প্রত্যাশিত পিরিয়ড সংখ্যা"
              type="number"
              min={1}
              max={20}
              value={editingLesson.periodsPlanned || 1}
              onChange={(e) =>
                setEditingLesson({ ...editingLesson, periodsPlanned: Number(e.target.value) })
              }
            />
            <Select
              label="বর্তমান স্থিতি (Status)"
              value={editingLesson.status || 'PLANNED'}
              onChange={(e) =>
                setEditingLesson({
                  ...editingLesson,
                  status: e.target.value as 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED',
                })
              }
              options={[
                { value: 'PLANNED', label: 'পরিকল্পিত (Planned)' },
                { value: 'IN_PROGRESS', label: 'চলমান (In Progress)' },
                { value: 'COMPLETED', label: 'সম্পন্ন (Completed)' },
              ]}
            />
          </div>
          <Input
            label="ব্যবহার্য শিক্ষা উপকরণ (Teaching Aids)"
            value={editingLesson.teachingAid || ''}
            onChange={(e) => setEditingLesson({ ...editingLesson, teachingAid: e.target.value })}
            placeholder="উদাঃ পোস্টার পেপার, গ্রাফ বোর্ড, ল্যাব যন্ত্রপাতি..."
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
              এই পাঠের সাথে হোমওয়ার্ক বা অ্যাসাইনমেন্ট সংযুক্ত আছে
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              বাতিল
            </Button>
            <Button type="button" onClick={handleSaveLesson}>
              সংরক্ষণ করুন
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

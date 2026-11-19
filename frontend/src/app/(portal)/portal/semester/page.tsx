'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

interface OfferedCourse {
  code: string;
  titleBn: string;
  titleEn: string;
  credits: number;
  type: string;
  prerequisite?: string;
  isPrerequisiteSatisfied: boolean;
  prerequisiteErrorBn?: string;
  isSelected: boolean;
}

interface TermResult {
  semesterName: string;
  sgpa: number;
  earnedCredits: number;
  courses: {
    code: string;
    title: string;
    credits: number;
    gradePoint: number;
    letterGrade: string;
  }[];
}

export default function PortalSemesterPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'register' | 'results' | 'transcript'>('register');

  // Course registration state
  const minCredits = 12.0;
  const maxCredits = 21.0;

  const [courses, setCourses] = useState<OfferedCourse[]>([
    {
      code: 'CSE-111',
      titleBn: 'কম্পিউটার ফান্ডামেন্টালস ও প্রোগ্রামিং',
      titleEn: 'Computer Fundamentals & Programming',
      credits: 3.0,
      type: 'THEORY',
      isPrerequisiteSatisfied: true,
      isSelected: true,
    },
    {
      code: 'CSE-112',
      titleBn: 'প্রোগ্রামিং ল্যাব',
      titleEn: 'Programming Lab',
      credits: 1.5,
      type: 'PRACTICAL',
      isPrerequisiteSatisfied: true,
      isSelected: true,
    },
    {
      code: 'CSE-211',
      titleBn: 'ডাটা স্ট্রাকচারস',
      titleEn: 'Data Structures',
      credits: 3.0,
      type: 'THEORY',
      prerequisite: 'CSE-111',
      isPrerequisiteSatisfied: false,
      prerequisiteErrorBn: 'পূর্বশর্ত পূর্ণ হয়নি (CSE-111 উত্তীর্ণ হওয়া আবশ্যক)',
      isSelected: false,
    },
    {
      code: 'MAT-101',
      titleBn: 'ক্যালকুলাস ও লিনিয়ার অ্যালজেব্রা',
      titleEn: 'Calculus & Linear Algebra',
      credits: 3.0,
      type: 'THEORY',
      isPrerequisiteSatisfied: true,
      isSelected: false,
    },
  ]);

  const [registrationNotice, setRegistrationNotice] = useState<string | null>(null);

  // Results state
  const [results] = useState<TermResult[]>([
    {
      semesterName: '১ম সেমিস্টার (Spring 2026)',
      sgpa: 3.75,
      earnedCredits: 16.5,
      courses: [
        {
          code: 'ENG-101',
          title: 'English Communication',
          credits: 3.0,
          gradePoint: 4.0,
          letterGrade: 'A+',
        },
        { code: 'MAT-101', title: 'Calculus', credits: 3.0, gradePoint: 3.75, letterGrade: 'A' },
        { code: 'PHY-101', title: 'Physics I', credits: 3.0, gradePoint: 3.5, letterGrade: 'A-' },
      ],
    },
  ]);

  const totalCgpa = 3.75;
  const totalEarnedCredits = 16.5;

  // Transcript state
  const [transcriptRequested, setTranscriptRequested] = useState(false);

  const selectedCredits = courses
    .filter((c) => c.isSelected)
    .reduce((sum, c) => sum + c.credits, 0);

  const handleToggleCourse = (code: string) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.code === code) {
          if (!c.isSelected && !c.isPrerequisiteSatisfied) {
            // Cannot select course if prerequisite not satisfied!
            return c;
          }
          return { ...c, isSelected: !c.isSelected };
        }
        return c;
      }),
    );
  };

  const handleSubmitRegistration = () => {
    if (selectedCredits < minCredits) {
      alert(`ন্যূনতম ${minCredits} ক্রেডিট নির্বাচন করা আবশ্যক। বর্তমানে নির্বাচিত: ${selectedCredits}`);
      return;
    }
    if (selectedCredits > maxCredits) {
      alert(`সর্বোচ্চ ${maxCredits} ক্রেডিটের বেশি নির্বাচন করা যাবে না।`);
      return;
    }
    setRegistrationNotice(
      'কোর্স রেজিস্ট্রেশন সফলভাবে জমা দেওয়া হয়েছে। অ্যাকাডেমিক অ্যাডভাইজারের অনুমোদনের অপেক্ষায় রয়েছে।',
    );
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Title */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            কোর্স রেজিস্ট্রেশন ও অ্যাকাডেমিক ফলাফল (Course & Results Portal)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            শিক্ষার্থী: <span className="font-semibold">{user?.name}</span> | টার্ম CGPA:{' '}
            <span className="font-bold text-emerald-700">{totalCgpa}</span>
          </p>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex border-b border-slate-200 space-x-2">
        <button
          onClick={() => setActiveTab('register')}
          className={`py-2 px-4 text-xs font-semibold border-b-2 ${
            activeTab === 'register'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          কোর্স রেজিস্ট্রেশন (Term Registration)
        </button>
        <button
          onClick={() => setActiveTab('results')}
          className={`py-2 px-4 text-xs font-semibold border-b-2 ${
            activeTab === 'results'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          সেমিস্টার ফলাফল ও সিজিপিএ
        </button>
        <button
          onClick={() => setActiveTab('transcript')}
          className={`py-2 px-4 text-xs font-semibold border-b-2 ${
            activeTab === 'transcript'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          ট্রান্সক্রিপ্ট আবেদন
        </button>
      </div>

      {/* Tab: Registration */}
      {activeTab === 'register' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-800">চলতি সেমিস্টার কোর্স তালিকা</h2>
              <p className="text-xs text-slate-500">
                সীমা: ন্যূনতম {minCredits} ক্রেডিট, সর্বোচ্চ {maxCredits} ক্রেডিট
              </p>
            </div>
            <div className="text-right">
              <span
                className={`text-xs font-bold px-2 py-1 rounded ${selectedCredits >= minCredits && selectedCredits <= maxCredits ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}
              >
                নির্বাচিত ক্রেডিট: {selectedCredits}
              </span>
            </div>
          </div>

          {registrationNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded">
              {registrationNotice}
            </div>
          )}

          <div className="space-y-3">
            {courses.map((course) => (
              <div
                key={course.code}
                className={`p-3 rounded-lg border transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 ${
                  course.isSelected
                    ? 'border-emerald-500 bg-emerald-50/30'
                    : !course.isPrerequisiteSatisfied
                      ? 'border-slate-200 bg-slate-50 opacity-80'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs bg-slate-200 px-1.5 py-0.5 rounded text-slate-800">
                      {course.code}
                    </span>
                    <span className="font-bold text-sm text-slate-800">{course.titleBn}</span>
                    <span className="text-xs text-slate-400">({course.credits} Credits)</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{course.titleEn}</div>

                  {/* Prerequisite Failure Badge in Bangla */}
                  {!course.isPrerequisiteSatisfied && (
                    <div className="mt-1 text-xs text-rose-600 font-semibold flex items-center gap-1">
                      <span>⚠️</span> {course.prerequisiteErrorBn}
                    </div>
                  )}
                </div>

                <div>
                  {course.isPrerequisiteSatisfied ? (
                    <button
                      onClick={() => handleToggleCourse(course.code)}
                      className={`px-3 py-1.5 rounded text-xs font-semibold transition-all ${
                        course.isSelected
                          ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {course.isSelected ? 'বাদ দিন (Remove)' : 'যোগ করুন (Add)'}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400 font-semibold bg-slate-100 px-2 py-1 rounded">
                      লকড (পূর্বশর্ত অপূর্ণ)
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t pt-3 flex justify-end">
            <button
              onClick={handleSubmitRegistration}
              className="px-5 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 shadow-sm"
            >
              রেজিস্ট্রেশন জমা দিন (Submit Course Registration)
            </button>
          </div>
        </div>
      )}

      {/* Tab: Results */}
      {activeTab === 'results' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
              <div className="text-xs text-slate-500 font-medium">ক্রমযোজিত CGPA</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">{totalCgpa.toFixed(2)}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
              <div className="text-xs text-slate-500 font-medium">অর্জিত মোট ক্রেডিট</div>
              <div className="text-2xl font-bold text-indigo-700 mt-1">{totalEarnedCredits}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 text-center col-span-2 sm:col-span-1">
              <div className="text-xs text-slate-500 font-medium">অ্যাকাডেমিক স্ট্যান্ডিং</div>
              <div className="text-base font-bold text-slate-800 mt-2">GOOD STANDING</div>
            </div>
          </div>

          {results.map((r, i) => (
            <div
              key={i}
              className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
            >
              <div className="flex justify-between items-center border-b pb-2">
                <span className="font-bold text-sm text-slate-800">{r.semesterName}</span>
                <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                  SGPA: {r.sgpa.toFixed(2)}
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {r.courses.map((c) => (
                  <div key={c.code} className="py-2 flex justify-between items-center">
                    <div>
                      <span className="font-mono font-semibold">{c.code}</span> - {c.title}
                      <span className="text-slate-400 ml-2">({c.credits} cr)</span>
                    </div>
                    <div className="font-bold text-slate-800">
                      {c.letterGrade} ({c.gradePoint.toFixed(2)})
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Transcript Request */}
      {activeTab === 'transcript' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-800">
            অফিসিয়াল অ্যাকাডেমিক ট্রান্সক্রিপ্ট আবেদন
          </h2>
          <p className="text-xs text-slate-500">
            আপনার সকল সেমিস্টারের চূড়ান্ত ফলাফল সহ অফিশিয়াল ভেরিফাইড ট্রান্সক্রিপ্ট উত্তোলনের জন্য আবেদন করুন।
          </p>

          {transcriptRequested ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg space-y-1">
              <div className="font-bold">✓ ট্রান্সক্রিপ্ট আবেদন জমা হয়েছে</div>
              <p>পরীক্ষা নিয়ন্ত্রক শাখা কর্তৃক যাচাই সম্পন্ন হলে ডিজিটাল কপি ডাউনলোডের সুযোগ দেওয়া হবে।</p>
            </div>
          ) : (
            <button
              onClick={() => setTranscriptRequested(true)}
              className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700"
            >
              ট্রান্সক্রিপ্ট আবেদন প্রেরণ করুন
            </button>
          )}
        </div>
      )}
    </div>
  );
}

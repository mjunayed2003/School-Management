'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { ApiClientError, apiClient } from '@/lib/api-client';

interface RegistrationWindowItem {
  id: string;
  termCode: string;
  title: string;
  startDate: string;
  endDate: string;
  addDropDeadline: string;
  minCredits?: number | null;
  maxCredits?: number | null;
}

interface RawCourseOffering {
  id: string;
  termCode: string;
  sectionName: string;
  capacity: number;
  enrolledCount: number;
  status: string;
  curriculumCourse?: {
    id: string;
    curriculumId?: string | null;
    courseCode: string;
    titleEn?: string | null;
    titleBn?: string | null;
    creditHours?: number | string | null;
    courseType?: string | null;
    prerequisites?: Array<{
      prerequisiteCourse?: {
        courseCode?: string;
      } | null;
    }>;
  } | null;
}

interface RawStudentRegistration {
  id: string;
  termCode: string;
  courseOfferingId: string;
  status: string;
  gradePoint?: number | string | null;
  letterGrade?: string | null;
  earnedCredits?: number | string | null;
  courseOffering?: {
    id: string;
    termCode?: string;
    curriculumCourse?: {
      id: string;
      curriculumId?: string | null;
      courseCode: string;
      titleEn?: string | null;
      titleBn?: string | null;
      creditHours?: number | string | null;
    } | null;
  } | null;
}

interface RawAcademicProgram {
  id: string;
  nameEn?: string;
  nameBn?: string;
  curriculums?: Array<{ id: string }>;
}

interface OfferedCourse {
  offeringId: string;
  curriculumId?: string;
  code: string;
  titleBn: string;
  titleEn: string;
  credits: number;
  type: string;
  termCode: string;
  sectionName: string;
  capacity: number;
  enrolledCount: number;
  prerequisiteCodes: string[];
  isAlreadyRegistered: boolean;
  isSelected: boolean;
}

interface TermResult {
  termCode: string;
  semesterName: string;
  sgpa: number | null;
  earnedCredits: number;
  courses: {
    code: string;
    title: string;
    credits: number;
    gradePoint: number | null;
    letterGrade: string;
  }[];
}

export default function PortalSemesterPage() {
  const { user } = useAuth();
  const { activeChild, isLoading: childLoading } = usePortalChild();
  const [activeTab, setActiveTab] = useState<'register' | 'results' | 'transcript'>('register');

  const studentId = activeChild?.id || user?.id || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [droppingId, setDroppingId] = useState<string | null>(null);

  const [windows, setWindows] = useState<RegistrationWindowItem[]>([]);
  const [activeTermCode, setActiveTermCode] = useState<string>('');
  const [courses, setCourses] = useState<OfferedCourse[]>([]);
  const [registrations, setRegistrations] = useState<RawStudentRegistration[]>([]);
  const [curriculumId, setCurriculumId] = useState<string>('');

  const [registrationNotice, setRegistrationNotice] = useState<string | null>(null);
  const [registrationError, setRegistrationError] = useState<string | null>(null);

  const [transcriptSubmitting, setTranscriptSubmitting] = useState<boolean>(false);
  const [transcriptNotice, setTranscriptNotice] = useState<string | null>(null);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);
  const [issuedTranscriptId, setIssuedTranscriptId] = useState<string | null>(null);

  const loadSemesterData = useCallback(async () => {
    if (childLoading) return;
    if (!studentId) {
      setLoading(false);
      setCourses([]);
      setRegistrations([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [windowsRes, offeringsRes, registrationsRes, programsRes] = await Promise.all([
        apiClient
          .get<RegistrationWindowItem[] | { data?: RegistrationWindowItem[] }>(
            '/api/v1/course-registration/windows',
          )
          .catch(() => []),
        apiClient.get<RawCourseOffering[] | { data?: RawCourseOffering[] }>(
          '/api/v1/semester-system/offerings',
        ),
        apiClient
          .get<RawStudentRegistration[] | { data?: RawStudentRegistration[] }>(
            `/api/v1/course-registration/student/${encodeURIComponent(studentId)}`,
          )
          .catch(() => []),
        apiClient
          .get<RawAcademicProgram[] | { data?: RawAcademicProgram[] }>(
            '/api/v1/semester-system/programs',
          )
          .catch(() => []),
      ]);

      const windowList = Array.isArray(windowsRes)
        ? windowsRes
        : Array.isArray(windowsRes?.data)
          ? windowsRes.data
          : [];
      const offeringList = Array.isArray(offeringsRes)
        ? offeringsRes
        : Array.isArray(offeringsRes?.data)
          ? offeringsRes.data
          : [];
      const regList = Array.isArray(registrationsRes)
        ? registrationsRes
        : Array.isArray(registrationsRes?.data)
          ? registrationsRes.data
          : [];
      const programList = Array.isArray(programsRes)
        ? programsRes
        : Array.isArray(programsRes?.data)
          ? programsRes.data
          : [];

      setWindows(windowList);
      setRegistrations(regList);

      const resolvedTerm =
        windowList[0]?.termCode || offeringList[0]?.termCode || regList[0]?.termCode || '';
      setActiveTermCode(resolvedTerm);

      const registeredOfferingIds = new Set(
        regList.filter((r) => r.status === 'REGISTERED').map((r) => r.courseOfferingId),
      );

      const filteredOfferings = resolvedTerm
        ? offeringList.filter((o) => o.termCode === resolvedTerm)
        : offeringList;

      const mappedCourses: OfferedCourse[] = filteredOfferings.map((o) => {
        const cc = o.curriculumCourse;
        const prereqs = (cc?.prerequisites || [])
          .map((p) => p.prerequisiteCourse?.courseCode)
          .filter((code): code is string => Boolean(code));
        const alreadyRegistered = registeredOfferingIds.has(o.id);

        return {
          offeringId: o.id,
          ...(cc?.curriculumId ? { curriculumId: cc.curriculumId } : {}),
          code: cc?.courseCode || o.id.slice(0, 8),
          titleBn: cc?.titleBn || cc?.titleEn || 'কোর্স',
          titleEn: cc?.titleEn || cc?.titleBn || '',
          credits: Number(cc?.creditHours ?? 0),
          type: cc?.courseType || 'THEORY',
          termCode: o.termCode,
          sectionName: o.sectionName || 'A',
          capacity: o.capacity ?? 0,
          enrolledCount: o.enrolledCount ?? 0,
          prerequisiteCodes: prereqs,
          isAlreadyRegistered: alreadyRegistered,
          isSelected: alreadyRegistered,
        };
      });

      setCourses(mappedCourses);

      const foundCurriculumId =
        mappedCourses.find((c) => c.curriculumId)?.curriculumId ||
        regList.find((r) => r.courseOffering?.curriculumCourse?.curriculumId)?.courseOffering
          ?.curriculumCourse?.curriculumId ||
        programList.find((p) => p.curriculums?.[0]?.id)?.curriculums?.[0]?.id ||
        '';
      setCurriculumId(foundCurriculumId);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.userMessage : 'সেমিস্টার ও কোর্সের তথ্য লোড করা যায়নি।';
      setError(msg);
      setCourses([]);
      setRegistrations([]);
    } finally {
      setLoading(false);
    }
  }, [childLoading, studentId]);

  useEffect(() => {
    void loadSemesterData();
  }, [loadSemesterData]);

  const activeWindow = windows.find((w) => w.termCode === activeTermCode) || windows[0] || null;
  const minCredits = activeWindow?.minCredits ?? 0;
  const maxCredits = activeWindow?.maxCredits ?? 0;

  const selectedCredits = useMemo(
    () => courses.filter((c) => c.isSelected).reduce((sum, c) => sum + c.credits, 0),
    [courses],
  );

  const results: TermResult[] = useMemo(() => {
    const grouped = new Map<string, RawStudentRegistration[]>();
    for (const reg of registrations) {
      if (reg.status === 'DROPPED') continue;
      const key = reg.termCode || reg.courseOffering?.termCode || 'অনির্ধারিত টার্ম';
      const existing = grouped.get(key) || [];
      existing.push(reg);
      grouped.set(key, existing);
    }

    return Array.from(grouped.entries()).map(([termCode, regs]) => {
      let weightedPoints = 0;
      let gradedCredits = 0;
      let earnedCredits = 0;

      const termCourses = regs.map((r) => {
        const cc = r.courseOffering?.curriculumCourse;
        const credits = Number(r.earnedCredits ?? cc?.creditHours ?? 0);
        const gp =
          r.gradePoint !== null && r.gradePoint !== undefined ? Number(r.gradePoint) : null;
        if (gp !== null && Number.isFinite(gp) && credits > 0) {
          weightedPoints += gp * credits;
          gradedCredits += credits;
          if (gp > 0) {
            earnedCredits += credits;
          }
        }
        return {
          code: cc?.courseCode || r.courseOfferingId.slice(0, 8),
          title: cc?.titleBn || cc?.titleEn || 'কোর্স',
          credits,
          gradePoint: gp,
          letterGrade: r.letterGrade || 'অপেক্ষমাণ',
        };
      });

      return {
        termCode,
        semesterName: `টার্ম: ${termCode}`,
        sgpa: gradedCredits > 0 ? weightedPoints / gradedCredits : null,
        earnedCredits,
        courses: termCourses,
      };
    });
  }, [registrations]);

  const { totalCgpa, totalEarnedCredits } = useMemo(() => {
    let weightedSum = 0;
    let totalGradedCredits = 0;
    let earned = 0;

    for (const term of results) {
      earned += term.earnedCredits;
      for (const c of term.courses) {
        if (c.gradePoint !== null && c.credits > 0) {
          weightedSum += c.gradePoint * c.credits;
          totalGradedCredits += c.credits;
        }
      }
    }

    return {
      totalCgpa: totalGradedCredits > 0 ? weightedSum / totalGradedCredits : null,
      totalEarnedCredits: earned,
    };
  }, [results]);

  const handleToggleCourse = (offeringId: string) => {
    setRegistrationError(null);
    setRegistrationNotice(null);
    setCourses((prev) =>
      prev.map((c) => {
        if (c.offeringId === offeringId && !c.isAlreadyRegistered) {
          return { ...c, isSelected: !c.isSelected };
        }
        return c;
      }),
    );
  };

  const handleDropCourse = async (offeringId: string) => {
    if (!studentId) return;
    setDroppingId(offeringId);
    setRegistrationError(null);
    setRegistrationNotice(null);

    try {
      await apiClient.post('/api/v1/course-registration/drop', {
        studentId,
        courseOfferingId: offeringId,
        reason: 'Student portal drop request',
      });
      setRegistrationNotice('কোর্সটি সফলভাবে ড্রপ করা হয়েছে।');
      await loadSemesterData();
    } catch (err) {
      setRegistrationError(
        err instanceof ApiClientError ? err.userMessage : 'কোর্স ড্রপ করা সম্ভব হয়নি।',
      );
    } finally {
      setDroppingId(null);
    }
  };

  const handleSubmitRegistration = async () => {
    setRegistrationError(null);
    setRegistrationNotice(null);

    const newCourseOfferingIds = courses
      .filter((c) => c.isSelected && !c.isAlreadyRegistered)
      .map((c) => c.offeringId);

    if (newCourseOfferingIds.length === 0) {
      setRegistrationError('রেজিস্ট্রেশনের জন্য অন্তত একটি নতুন কোর্স নির্বাচন করুন।');
      return;
    }

    if (minCredits > 0 && selectedCredits < minCredits) {
      setRegistrationError(
        `ন্যূনতম ${minCredits} ক্রেডিট নির্বাচন করা আবশ্যক। বর্তমানে নির্বাচিত: ${selectedCredits}`,
      );
      return;
    }
    if (maxCredits > 0 && selectedCredits > maxCredits) {
      setRegistrationError(`সর্বোচ্চ ${maxCredits} ক্রেডিটের বেশি নির্বাচন করা যাবে না।`);
      return;
    }

    if (!studentId || !activeTermCode) {
      setRegistrationError('শিক্ষার্থী বা টার্মের তথ্য পাওয়া যায়নি।');
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/course-registration/register', {
        studentId,
        courseOfferingIds: newCourseOfferingIds,
        termCode: activeTermCode,
        registrationType: 'SELF',
      });
      setRegistrationNotice(
        'কোর্স রেজিস্ট্রেশন সফলভাবে জমা দেওয়া হয়েছে। আপনার তালিকা হালনাগাদ করা হয়েছে।',
      );
      await loadSemesterData();
    } catch (err) {
      setRegistrationError(
        err instanceof ApiClientError ? err.userMessage : 'কোর্স রেজিস্ট্রেশন সম্পন্ন করা যায়নি।',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestTranscript = async () => {
    setTranscriptError(null);
    setTranscriptNotice(null);

    if (!studentId || !curriculumId) {
      setTranscriptError(
        'ট্রান্সক্রিপ্ট আবেদনের জন্য শিক্ষার্থীর নির্ধারিত কারিকুলাম তথ্য পাওয়া যায়নি। অনুগ্রহ করে অ্যাকাডেমিক অফিসে যোগাযোগ করুন।',
      );
      return;
    }

    setTranscriptSubmitting(true);
    try {
      const res = await apiClient.post<{ id?: string }>(
        '/api/v1/semester-system/transcripts/issue',
        {
          studentId,
          curriculumId,
          language: 'bn',
        },
      );
      setIssuedTranscriptId(res?.id || null);
      setTranscriptNotice('ট্রান্সক্রিপ্ট আবেদন সফলভাবে প্রক্রিয়াকরণ হয়েছে।');
    } catch (err) {
      setTranscriptError(
        err instanceof ApiClientError ? err.userMessage : 'ট্রান্সক্রিপ্ট আবেদন সম্পন্ন করা যায়নি।',
      );
    } finally {
      setTranscriptSubmitting(false);
    }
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
            শিক্ষার্থী:{' '}
            <span className="font-semibold">{activeChild?.nameBn || user?.name || 'শিক্ষার্থী'}</span>{' '}
            | টার্ম CGPA:{' '}
            <span className="font-bold text-emerald-700">
              {totalCgpa !== null ? totalCgpa.toFixed(2) : '—'}
            </span>
          </p>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex border-b border-slate-200 space-x-2">
        <button
          type="button"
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
          type="button"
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
          type="button"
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

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl text-xs flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadSemesterData()}
            className="px-3 py-1.5 bg-white border border-rose-300 text-rose-700 font-semibold rounded-lg hover:bg-rose-100 whitespace-nowrap"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {loading || childLoading ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
          সেমিস্টার তথ্য লোড হচ্ছে...
        </div>
      ) : (
        <>
          {/* Tab: Registration */}
          {activeTab === 'register' && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-800">
                    চলতি সেমিস্টার কোর্স তালিকা {activeTermCode ? `(${activeTermCode})` : ''}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {minCredits > 0 || maxCredits > 0
                      ? `সীমা: ন্যূনতম ${minCredits} ক্রেডিট, সর্বোচ্চ ${maxCredits} ক্রেডিট`
                      : activeWindow?.title || 'উন্মুক্ত কোর্স অফারিংস'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold px-2 py-1 rounded bg-emerald-100 text-emerald-800">
                    নির্বাচিত ক্রেডিট: {selectedCredits}
                  </span>
                </div>
              </div>

              {registrationNotice && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded">
                  {registrationNotice}
                </div>
              )}

              {registrationError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded">
                  {registrationError}
                </div>
              )}

              {courses.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">
                  বর্তমান সেমিস্টারের জন্য কোনো উন্মুক্ত কোর্স পাওয়া যায়নি।
                </div>
              ) : (
                <div className="space-y-3">
                  {courses.map((course) => (
                    <div
                      key={course.offeringId}
                      className={`p-3 rounded-lg border transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 ${
                        course.isSelected
                          ? 'border-emerald-500 bg-emerald-50/30'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="flex items-center flex-wrap gap-2">
                          <span className="font-mono font-bold text-xs bg-slate-200 px-1.5 py-0.5 rounded text-slate-800">
                            {course.code}
                          </span>
                          <span className="font-bold text-sm text-slate-800">{course.titleBn}</span>
                          <span className="text-xs text-slate-400">
                            ({course.credits} Credits | সেকশন {course.sectionName})
                          </span>
                          {course.isAlreadyRegistered && (
                            <span className="text-[11px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                              রেজিস্টার্ড
                            </span>
                          )}
                        </div>
                        {course.titleEn && course.titleEn !== course.titleBn && (
                          <div className="text-xs text-slate-500 mt-0.5">{course.titleEn}</div>
                        )}
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          আসন: {course.enrolledCount} / {course.capacity}
                          {course.prerequisiteCodes.length > 0 && (
                            <span className="ml-2 text-amber-700">
                              • পূর্বশর্ত: {course.prerequisiteCodes.join(', ')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        {course.isAlreadyRegistered ? (
                          <button
                            type="button"
                            disabled={droppingId === course.offeringId}
                            onClick={() => void handleDropCourse(course.offeringId)}
                            className="px-3 py-1.5 rounded text-xs font-semibold bg-rose-100 text-rose-700 hover:bg-rose-200 disabled:opacity-50"
                          >
                            {droppingId === course.offeringId ? 'ড্রপ হচ্ছে...' : 'ড্রপ করুন (Drop)'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleCourse(course.offeringId)}
                            className={`px-3 py-1.5 rounded text-xs font-semibold transition-all ${
                              course.isSelected
                                ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                            }`}
                          >
                            {course.isSelected ? 'বাদ দিন (Remove)' : 'যোগ করুন (Add)'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {courses.length > 0 && (
                <div className="border-t pt-3 flex justify-end">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSubmitRegistration()}
                    className="px-5 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 shadow-sm disabled:opacity-50"
                  >
                    {submitting ? 'জমা হচ্ছে...' : 'রেজিস্ট্রেশন জমা দিন (Submit Course Registration)'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Tab: Results */}
          {activeTab === 'results' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
                  <div className="text-xs text-slate-500 font-medium">ক্রমযোজিত CGPA</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">
                    {totalCgpa !== null ? totalCgpa.toFixed(2) : '—'}
                  </div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
                  <div className="text-xs text-slate-500 font-medium">অর্জিত মোট ক্রেডিট</div>
                  <div className="text-2xl font-bold text-indigo-700 mt-1">
                    {totalEarnedCredits}
                  </div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 text-center col-span-2 sm:col-span-1">
                  <div className="text-xs text-slate-500 font-medium">অ্যাকাডেমিক স্ট্যান্ডিং</div>
                  <div className="text-base font-bold text-slate-800 mt-2">
                    {totalCgpa === null
                      ? 'প্রকাশিত হয়নি'
                      : totalCgpa >= 2.0
                        ? 'GOOD STANDING'
                        : 'PROBATION'}
                  </div>
                </div>
              </div>

              {results.length === 0 ? (
                <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-400 text-sm">
                  কোনো সেমিস্টার ফলাফল বা নিবন্ধিত কোর্স পাওয়া যায়নি।
                </div>
              ) : (
                results.map((r) => (
                  <div
                    key={r.termCode}
                    className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
                  >
                    <div className="flex justify-between items-center border-b pb-2 gap-2">
                      <span className="font-bold text-sm text-slate-800">{r.semesterName}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                          SGPA: {r.sgpa !== null ? r.sgpa.toFixed(2) : '—'}
                        </span>
                        {studentId && (
                          <a
                            href={`/api/v1/semester-system/gradesheets/pdf?studentId=${encodeURIComponent(studentId)}&termCode=${encodeURIComponent(r.termCode)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-[#2E7D32] hover:underline"
                          >
                            গ্রেডশিট PDF
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="divide-y divide-slate-100 text-xs">
                      {r.courses.map((c) => (
                        <div key={c.code} className="py-2 flex justify-between items-center">
                          <div>
                            <span className="font-mono font-semibold">{c.code}</span> - {c.title}
                            <span className="text-slate-400 ml-2">({c.credits} cr)</span>
                          </div>
                          <div className="font-bold text-slate-800">
                            {c.letterGrade}
                            {c.gradePoint !== null ? ` (${c.gradePoint.toFixed(2)})` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab: Transcript Request */}
          {activeTab === 'transcript' && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-800">
                অফিসিয়াল অ্যাকাডেমিক ট্রান্সক্রিপ্ট আবেদন
              </h2>
              <p className="text-xs text-slate-500">
                আপনার সকল সেমিস্টারের চূড়ান্ত ফলাফল সহ অফিশিয়াল ভেরিফাইড ট্রান্সক্রিপ্ট উত্তোলনের জন্য আবেদন
                করুন।
              </p>

              {transcriptError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg">
                  {transcriptError}
                </div>
              )}

              {transcriptNotice ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg space-y-2">
                  <div className="font-bold">✓ {transcriptNotice}</div>
                  {issuedTranscriptId && (
                    <a
                      href={`/api/v1/semester-system/transcripts/${encodeURIComponent(issuedTranscriptId)}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block px-3 py-1.5 bg-[#2E7D32] text-white font-bold rounded-none-none hover:bg-[#256628]"
                    >
                      ট্রান্সক্রিপ্ট PDF ডাউনলোড করুন
                    </a>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={transcriptSubmitting}
                  onClick={() => void handleRequestTranscript()}
                  className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                >
                  {transcriptSubmitting ? 'আবেদন প্রেরণ হচ্ছে...' : 'ট্রান্সক্রিপ্ট আবেদন প্রেরণ করুন'}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

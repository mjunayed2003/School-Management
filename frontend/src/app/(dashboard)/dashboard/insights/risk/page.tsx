'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Can } from '@/components/auth/can';
import { AlertTriangleIcon, LockIcon, ShieldCheckIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { RiskStudentCard } from './_components/RiskStudentCard';
import { RiskSummaryCards } from './_components/RiskSummaryCards';
import {
  CARD_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  extractArray,
  type ClassAnalyticsSummary,
  type LevelOption,
  type RiskSnapshot,
  type SectionOption,
  type StudentDirectoryItem,
} from './_components/types';

export default function StudentRiskInsightsPage() {
  const { locale, bi } = useDashboardI18n();
  const { hasPermission } = useAuth();
  const canRead = hasPermission('insights.read');

  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [students, setStudents] = useState<StudentDirectoryItem[]>([]);
  const [snapshots, setSnapshots] = useState<Record<string, RiskSnapshot>>({});
  const [classAnalytics, setClassAnalytics] = useState<ClassAnalyticsSummary | null>(null);

  const [selectedLevelId, setSelectedLevelId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const errMsg = useCallback(
    (err: unknown, fallback: string) =>
      err instanceof ApiClientError
        ? err.userMessage
        : err instanceof Error
          ? err.message
          : fallback,
    [],
  );

  const loadBase = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [stuRes, lvlRes, secRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/students?limit=100'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/sections').catch(() => []),
      ]);
      const stuList = extractArray<StudentDirectoryItem>(stuRes);
      setStudents(stuList);
      setLevels(extractArray<LevelOption>(lvlRes));
      setSections(extractArray<SectionOption>(secRes));

      // Preload existing risk snapshots for the first 5 students (non-blocking)
      const initial = stuList.slice(0, 5);
      const results = await Promise.allSettled(
        initial.map((s) =>
          apiClient.get<RiskSnapshot>(`/api/v1/ai/insights/risk/${encodeURIComponent(s.id)}`),
        ),
      );
      const loaded: Record<string, RiskSnapshot> = {};
      results.forEach((r, idx) => {
        if (r.status === 'fulfilled' && r.value && initial[idx]) {
          loaded[initial[idx]!.id] = r.value;
        }
      });
      setSnapshots((prev) => ({ ...prev, ...loaded }));
    } catch (err) {
      setError(errMsg(err, bi('Failed to load students', 'শিক্ষার্থী তালিকা লোড ব্যর্থ হয়েছে')));
    } finally {
      setLoading(false);
    }
  }, [bi, canRead, errMsg]);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (!canRead || !selectedLevelId) {
      setClassAnalytics(null);
      return;
    }
    let active = true;
    const qs = selectedSectionId ? `?sectionId=${encodeURIComponent(selectedSectionId)}` : '';
    apiClient
      .get<ClassAnalyticsSummary>(
        `/api/v1/ai/insights/class/${encodeURIComponent(selectedLevelId)}${qs}`,
      )
      .then((res) => {
        if (active) setClassAnalytics(res);
      })
      .catch(() => {
        if (active) setClassAnalytics(null);
      });
    return () => {
      active = false;
    };
  }, [canRead, selectedLevelId, selectedSectionId]);

  const availableSections = useMemo(() => {
    const matchedFromSections = sections.filter(
      (s) => !selectedLevelId || !s.levelId || s.levelId === selectedLevelId,
    );
    if (matchedFromSections.length > 0) return matchedFromSections;
    const lvl = levels.find((l) => l.id === selectedLevelId);
    return lvl?.sections ?? [];
  }, [levels, sections, selectedLevelId]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (selectedLevelId && s.currentLevelId && s.currentLevelId !== selectedLevelId) return false;
      if (selectedSectionId && s.currentSectionId && s.currentSectionId !== selectedSectionId)
        return false;
      const snap = snapshots[s.id];
      if (riskFilter !== 'ALL' && snap?.riskLevel !== riskFilter) return false;
      if (q) {
        const name = `${s.nameBn ?? ''} ${s.nameEn ?? ''}`.toLowerCase();
        const code = (s.studentCode ?? '').toLowerCase();
        if (!name.includes(q) && !code.includes(q)) return false;
      }
      return true;
    });
  }, [students, selectedLevelId, selectedSectionId, riskFilter, searchQuery, snapshots]);

  const handleRecalculate = async (studentId: string) => {
    setBusyStudentId(studentId);
    setError(null);
    try {
      const snap = await apiClient.post<RiskSnapshot>(
        `/api/v1/ai/insights/risk/compute/${encodeURIComponent(studentId)}`,
        {},
      );
      if (snap) {
        setSnapshots((prev) => ({ ...prev, [studentId]: snap }));
      }
    } catch (err) {
      setError(errMsg(err, bi('Unable to compute risk snapshot', 'ঝুঁকি স্ন্যাপশট হিসাব করা যায়নি')));
    } finally {
      setBusyStudentId(null);
    }
  };

  return (
    <Can
      permission="insights.read"
      fallback={
        <div className={`${CARD_CLASS} p-8 text-center space-y-2`}>
          <LockIcon className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">
            {bi('Risk Insights Access Restricted', 'ঝুঁকি সূচক অ্যাক্সেস সংরক্ষিত')}
          </h2>
          <p className="text-xs text-rose-700">
            {bi(
              'Access denied. Risk insights are strictly restricted to authorized teachers, counselors, and leadership.',
              'অননুমোদিত অ্যাক্সেস। শিক্ষার্থী ঝুঁকি সূচক শুধুমাত্র অনুমোদিত শিক্ষক, কাউন্সেলর ও প্রশাসনের জন্য সংরক্ষিত।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header + Mandatory Advisory Banner */}
        <div className={`${CARD_CLASS} p-5 space-y-4`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-[#EDF7EE] border border-[#2E7D32]/25 flex items-center justify-center text-[#2E7D32] shrink-0">
                <ShieldCheckIcon className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  {bi(
                    'Student Progress & Risk Insights',
                    'শিক্ষার্থী অগ্রগতি ও ঝুঁকি সূচক (Student Risk Insights)',
                  )}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    'Rule-based statistical early-warning dashboard for class teachers and counselors.',
                    'শ্রেণি শিক্ষক ও কাউন্সেলরদের জন্য নিয়মভিত্তিক আর্লি-ওয়ার্নিং ড্যাশবোর্ড।',
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1.5 rounded-none bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold whitespace-nowrap">
                {bi('⚠️ Advisory Indicator (Advisory Only)', '⚠️ উপদেষ্টা নির্দেশক (Advisory Only)')}
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  clearApiCache('/api/v1/ai');
                  clearApiCache('/api/v1/students');
                  clearApiCache('/api/v1/academic-structure');
                  void loadBase();
                }}
                className={OUTLINE_BTN_CLASS}
              >
                {bi('Refresh', 'রিফ্রেশ')}
              </button>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
            <p className="font-bold text-slate-900">
              {bi(
                'Usage Policy & Data Protection Guidelines:',
                'ব্যবহারবিধি ও ডেটা সুরক্ষা নীতিমালা:',
              )}
            </p>
            <p>
              1.{' '}
              {bi(
                'This is strictly Advisory information to assist teachers. Automated penalties or grade deductions are prohibited.',
                'এটি সম্পূর্ণরূপে উপদেষ্টা তথ্য; এর ভিত্তিতে স্বয়ংক্রিয় শাস্তি বা নম্বর কর্তন নিষিদ্ধ।',
              )}
            </p>
            <p>
              2.{' '}
              {bi(
                'No personal data is sent to any external AI (LLM); statistics are computed in-process from attendance, exam marks, dues, and homework only.',
                'কোনো ব্যক্তিগত তথ্য এক্সটার্নাল এআই-তে পাঠানো হয় না; কেবল উপস্থিতি, পরীক্ষার নম্বর, বকেয়া ও হোমওয়ার্ক থেকে অভ্যন্তরীণভাবে হিসাব করা হয়।',
              )}
            </p>
            <p>
              3.{' '}
              {bi(
                'Never visible on the student or guardian portal.',
                'শিক্ষার্থী বা অভিভাবক পোর্টালে কখনোই দৃশ্যমান নয়।',
              )}
            </p>
          </div>
        </div>

        <RiskSummaryCards
          totalStudents={filteredStudents.length}
          snapshots={snapshots}
          classAnalytics={classAnalytics}
          bi={bi}
        />

        {error && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between text-xs text-rose-800"
          >
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError(null)} className="cursor-pointer">
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Filter Bar */}
        <div className={`${CARD_CLASS} p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3`}>
          <div>
            <label htmlFor="risk-level" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Class / Level', 'শ্রেণি')}
            </label>
            <select
              id="risk-level"
              value={selectedLevelId}
              onChange={(e) => {
                setSelectedLevelId(e.target.value);
                setSelectedSectionId('');
              }}
              className={INPUT_CLASS}
            >
              <option value="">{bi('All Classes', 'সকল শ্রেণি')}</option>
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nameBn || l.nameEn || l.name || l.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="risk-section"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Section', 'সেকশন')}
            </label>
            <select
              id="risk-section"
              value={selectedSectionId}
              onChange={(e) => setSelectedSectionId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">{bi('All Sections', 'সকল সেকশন')}</option>
              {availableSections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="risk-tier" className="block text-xs font-semibold text-slate-700 mb-1">
              {bi('Risk Level', 'ঝুঁকির মাত্রা')}
            </label>
            <select
              id="risk-tier"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as 'ALL' | 'HIGH' | 'MEDIUM' | 'LOW')}
              className={INPUT_CLASS}
            >
              <option value="ALL">{bi('All Students', 'সকল শিক্ষার্থী')}</option>
              <option value="HIGH">{bi('High Risk (HIGH)', 'উচ্চ ঝুঁকি (HIGH)')}</option>
              <option value="MEDIUM">{bi('Medium Risk (MEDIUM)', 'মাঝারি ঝুঁকি (MEDIUM)')}</option>
              <option value="LOW">{bi('Low Risk (LOW)', 'কম ঝুঁকি (LOW)')}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="risk-search"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {bi('Search Student', 'শিক্ষার্থী খুঁজুন')}
            </label>
            <input
              id="risk-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={bi('Search by student name or ID...', 'নাম বা আইডি দিয়ে খুঁজুন...')}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {/* Weak Topics Advisory Strip from Class Analytics */}
        {classAnalytics && (classAnalytics.weakTopics?.length ?? 0) > 0 && (
          <div className={`${CARD_CLASS} p-4 space-y-2`}>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {bi('Class Weak Topics Insights (SQL Analytics)', 'শ্রেণির দুর্বল বিষয় পর্যবেক্ষণ')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              {classAnalytics.weakTopics!.map((wt) => (
                <div key={wt.topic} className="p-2.5 bg-slate-50 border border-slate-200">
                  <span className="font-bold text-[#2E7D32]">{wt.topic}</span> ·{' '}
                  <span className="text-slate-600">{wt.recommendation}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Student Risk Cards */}
        {loading ? (
          <div className={`${CARD_CLASS} p-10 text-center text-sm text-slate-500`}>
            {bi('Loading students and risk snapshots...', 'শিক্ষার্থী ও ঝুঁকি তথ্য লোড হচ্ছে...')}
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className={`${CARD_CLASS} p-10 text-center text-sm text-slate-500 border-dashed`}>
            {bi(
              'No students match the selected filters.',
              'নির্বাচিত ফিল্টারে কোনো শিক্ষার্থী পাওয়া যায়নি।',
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredStudents.map((stu) => (
              <RiskStudentCard
                key={stu.id}
                student={stu}
                snapshot={snapshots[stu.id]}
                locale={locale}
                busy={busyStudentId === stu.id}
                onRecalculate={handleRecalculate}
                bi={bi}
              />
            ))}
          </div>
        )}
      </div>
    </Can>
  );
}

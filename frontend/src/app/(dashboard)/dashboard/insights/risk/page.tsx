'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface RiskFactor {
  factor: string;
  explanation?: string;
  descriptionBn?: string;
  descriptionEn?: string;
  score?: number;
  impactScore?: number;
  weight?: number;
}

interface RiskSnapshot {
  studentId: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  overallScore?: number;
  score?: number;
  factors: RiskFactor[];
  calculatedAt?: string;
  lastCalculatedAt?: string;
}

interface StudentDirectoryItem {
  id: string;
  studentCode?: string;
  nameEn?: string;
  nameBn?: string;
  currentLevelId?: string | null;
  currentSectionId?: string | null;
}

interface LevelOption {
  id: string;
  name: string;
  sections?: { id: string; name: string }[];
}

function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export default function StudentRiskInsightsPage() {
  const { locale, bi } = useDashboardI18n();
  const [levels, setLevels] = useState<LevelOption[]>([]);
  const [students, setStudents] = useState<StudentDirectoryItem[]>([]);
  const [snapshots, setSnapshots] = useState<Record<string, RiskSnapshot>>({});

  const [selectedLevelId, setSelectedLevelId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stuRes, lvlRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/students?limit=100'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
      ]);
      const stuList = unwrapArray<StudentDirectoryItem>(stuRes);
      setStudents(stuList);
      setLevels(unwrapArray<LevelOption>(lvlRes));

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
      setError(err instanceof Error ? err.message : 'Failed to load students');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  const availableSections = useMemo(() => {
    const lvl = levels.find((l) => l.id === selectedLevelId);
    return lvl?.sections ?? [];
  }, [levels, selectedLevelId]);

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

  const handleLoadOrCompute = async (studentId: string, mode: 'get' | 'compute') => {
    setBusyStudentId(studentId);
    setError(null);
    try {
      const snap =
        mode === 'compute'
          ? await apiClient.post<RiskSnapshot>(
              `/api/v1/ai/insights/risk/compute/${encodeURIComponent(studentId)}`,
              {},
            )
          : await apiClient.get<RiskSnapshot>(
              `/api/v1/ai/insights/risk/${encodeURIComponent(studentId)}`,
            );
      if (snap) {
        setSnapshots((prev) => ({ ...prev, [studentId]: snap }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compute/load risk snapshot');
    } finally {
      setBusyStudentId(null);
    }
  };

  return (
    <Can
      permission="insights.read"
      fallback={
        <div className="p-6 text-rose-600">
          {bi(
            'Access denied. Risk insights are strictly restricted to authorized teachers, counselors, and leadership.',
            'অননুমোদিত অ্যাক্সেস। শিক্ষার্থী ঝুঁকি সূচক শুধুমাত্র অনুমোদিত শিক্ষক, কাউন্সেলর ও প্রশাসনের জন্য সংরক্ষিত।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <LiveApiSyncBadge
          endpoint="/api/v1/students?limit=20"
          label="Student Risk & Insights API"
        />

        {/* Header + Mandatory Advisory Banner */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {bi(
                  'Student Progress & Risk Insights',
                  'শিক্ষার্থী অগ্রগতি ও ঝুঁকি সূচক (Student Risk Insights)',
                )}
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                {bi(
                  'Rule-based statistical early-warning dashboard for class teachers and counselors.',
                  'শ্রেণি শিক্ষক ও কাউন্সেলরদের জন্য নিয়মভিত্তিক আর্লি-ওয়ার্নিং ড্যাশবোর্ড।',
                )}
              </p>
            </div>
            <span className="px-3 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold whitespace-nowrap">
              {bi('⚠️ Advisory Indicator (Advisory Only)', '⚠️ উপদেষ্টা নির্দেশক (Advisory Only)')}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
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

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
            ⚠️ {error}
          </div>
        )}

        {/* Filter Bar */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Select
            label={bi('Class / Level', 'শ্রেণি')}
            value={selectedLevelId}
            onChange={(e) => {
              setSelectedLevelId(e.target.value);
              setSelectedSectionId('');
            }}
            options={[
              { label: bi('All Classes', 'সকল শ্রেণি'), value: '' },
              ...levels.map((l) => ({ value: l.id, label: l.name })),
            ]}
          />
          <Select
            label={bi('Section', 'সেকশন')}
            value={selectedSectionId}
            onChange={(e) => setSelectedSectionId(e.target.value)}
            options={[
              { label: bi('All Sections', 'সকল সেকশন'), value: '' },
              ...availableSections.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          <Select
            label={bi('Risk Level', 'ঝুঁকির মাত্রা')}
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as 'ALL' | 'HIGH' | 'MEDIUM' | 'LOW')}
            options={[
              { label: bi('All Students', 'সকল শিক্ষার্থী'), value: 'ALL' },
              { label: bi('High Risk (HIGH)', 'উচ্চ ঝুঁকি (HIGH)'), value: 'HIGH' },
              { label: bi('Medium Risk (MEDIUM)', 'মাঝারি ঝুঁকি (MEDIUM)'), value: 'MEDIUM' },
              { label: bi('Low Risk (LOW)', 'কম ঝুঁকি (LOW)'), value: 'LOW' },
            ]}
          />
          <Input
            label={bi('Search Student', 'শিক্ষার্থী খুঁজুন')}
            placeholder={bi('Search by student name or ID...', 'নাম বা আইডি দিয়ে খুঁজুন...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Student Risk Cards */}
        {loading ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {bi('Loading students and risk snapshots...', 'শিক্ষার্থী ও ঝুঁকি তথ্য লোড হচ্ছে...')}
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
            {bi(
              'No students match the selected filters.',
              'নির্বাচিত ফিল্টারে কোনো শিক্ষার্থী পাওয়া যায়নি।',
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredStudents.map((stu) => {
              const snap = snapshots[stu.id];
              const displayName =
                locale === 'bn'
                  ? stu.nameBn || stu.nameEn || 'Student'
                  : stu.nameEn || stu.nameBn || 'Student';
              const score = snap?.overallScore ?? snap?.score ?? 0;

              return (
                <div
                  key={stu.id}
                  className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900">{displayName}</h3>
                        {stu.studentCode && (
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                            {stu.studentCode}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {snap ? (
                        <>
                          <div className="text-right">
                            <p className="text-[11px] text-slate-500">
                              {bi('Risk Score', 'ঝুঁকি স্কোর')}
                            </p>
                            <p className="text-lg font-bold text-slate-900">
                              {Math.round(score)}/100
                            </p>
                          </div>
                          <span
                            className={`text-xs font-bold px-3 py-1 rounded-full ${
                              snap.riskLevel === 'HIGH'
                                ? 'bg-rose-100 text-rose-800'
                                : snap.riskLevel === 'MEDIUM'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {snap.riskLevel}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {bi('Not calculated yet', 'এখনো হিসাব করা হয়নি')}
                        </span>
                      )}
                    </div>
                  </div>

                  {snap && (snap.factors?.length ?? 0) > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-700">
                        {bi('Detected Factors (Explainable Factors):', 'সনাক্তকৃত কারণসমূহ:')}
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {snap.factors.map((f, idx) => (
                          <div
                            key={`${stu.id}-${idx}`}
                            className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs"
                          >
                            <p className="font-semibold text-slate-900">
                              •{' '}
                              {locale === 'bn'
                                ? f.descriptionBn || f.explanation || f.factor
                                : f.descriptionEn || f.explanation || f.factor}
                            </p>
                            <p className="text-slate-500 mt-0.5">
                              {bi('Score impact:', 'প্রভাব স্কোর:')} +
                              {Math.round(f.impactScore ?? f.score ?? 0)} {bi('points', 'পয়েন্ট')}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <span className="text-xs text-slate-400">
                      {snap?.calculatedAt || snap?.lastCalculatedAt
                        ? `${bi('Last calculated:', 'সর্বশেষ হিসাব:')} ${new Date(
                            snap.calculatedAt || snap.lastCalculatedAt!,
                          ).toLocaleDateString()}`
                        : bi(
                            'Click Recalculate to run in-process risk check.',
                            'হিসাব করতে Recalculate ক্লিক করুন।',
                          )}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyStudentId === stu.id}
                        onClick={() => void handleLoadOrCompute(stu.id, 'compute')}
                      >
                        {busyStudentId === stu.id
                          ? bi('Calculating...', 'হিসাব হচ্ছে...')
                          : bi('Recalculate Risk', 'ঝুঁকি পুনঃগণনা করুন')}
                      </Button>
                      <Link
                        href="/dashboard/welfare/counseling"
                        className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
                      >
                        {bi('Counseling Notes →', 'কাউন্সেলিং নোট →')}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Can>
  );
}

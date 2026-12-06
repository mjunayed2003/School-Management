'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Button, Input, Select } from '@/components/ui/index';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface SkillItem {
  id: string;
  titleEn: string;
  titleBn: string;
}

interface DomainItem {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string;
  skills: SkillItem[];
}

interface StudentOption {
  id: string;
  studentCode?: string;
  nameEn?: string;
  nameBn?: string;
}

interface AcademicYearOption {
  id: string;
  name: string;
}

type MilestoneLevel = 'EMERGING' | 'DEVELOPING' | 'ACHIEVED';

function unwrapArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const rec = res as Record<string, unknown>;
    if (Array.isArray(rec.data)) return rec.data as T[];
    if (Array.isArray(rec.items)) return rec.items as T[];
  }
  return [];
}

export default function KgMilestonesPage() {
  const { bi } = useDashboardI18n();
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [years, setYears] = useState<AcademicYearOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedYearId, setSelectedYearId] = useState('');
  const [termName, setTermName] = useState('Term 1');
  const [ratings, setRatings] = useState<Record<string, MilestoneLevel>>({});

  // Quick Domain & Skill setup
  const [domainCode, setDomainCode] = useState('');
  const [domainNameEn, setDomainNameEn] = useState('');
  const [domainNameBn, setDomainNameBn] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [domRes, stuRes, yrRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/kg/milestones/domains'),
        apiClient.get<unknown>('/api/v1/students?limit=100').catch(() => []),
        apiClient.get<unknown>('/api/v1/academic-structure/years').catch(() => []),
      ]);
      const domList = unwrapArray<DomainItem>(domRes);
      const stuList = unwrapArray<StudentOption>(stuRes);
      const yrList = unwrapArray<AcademicYearOption>(yrRes);

      setDomains(domList);
      setStudents(stuList);
      setYears(yrList);

      if (stuList.length > 0 && !selectedStudentId) setSelectedStudentId(stuList[0]!.id);
      if (yrList.length > 0 && !selectedYearId) setSelectedYearId(yrList[0]!.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load KG milestones');
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId, selectedYearId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainCode.trim() || !domainNameEn.trim() || !domainNameBn.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post('/api/v1/kg/milestones/domains', {
        code: domainCode.trim().toUpperCase(),
        nameEn: domainNameEn.trim(),
        nameBn: domainNameBn.trim(),
      });
      setDomainCode('');
      setDomainNameEn('');
      setDomainNameBn('');
      setFeedback(bi('Assessment domain saved.', 'মূল্যায়ন ডোমেইন সংরক্ষিত হয়েছে।'));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save domain');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEvaluations = async () => {
    if (!selectedStudentId || !selectedYearId) {
      setError(bi('Please select student and academic year.', 'শিক্ষার্থী ও শিক্ষাবর্ষ নির্বাচন করুন।'));
      return;
    }
    const evaluations = Object.entries(ratings).map(([skillId, level]) => ({ skillId, level }));
    if (evaluations.length === 0) {
      setError(
        bi('Rate at least one skill before saving.', 'সংরক্ষণের আগে কমপক্ষে একটি স্কিল মূল্যায়ন করুন।'),
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/kg/milestones/evaluations', {
        studentId: selectedStudentId,
        academicYearId: selectedYearId,
        termName: termName.trim() || 'Term 1',
        evaluations,
      });
      setFeedback(
        bi('Milestone evaluations saved to database!', 'মাইলস্টোন মূল্যায়ন সফলভাবে সংরক্ষিত হয়েছে!'),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save evaluations');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!selectedStudentId) return;
    const url = `/api/v1/kg/milestones/students/${encodeURIComponent(selectedStudentId)}/report-pdf?termName=${encodeURIComponent(termName || 'Term 1')}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint="/api/v1/kg/milestones/domains"
        label="KG Milestone Assessment API"
      />

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/dashboard/kg" className="hover:text-slate-700">
              {bi('KG Dashboard', 'কেজি ড্যাশবোর্ড')}
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">
              {bi('Milestone Assessment', 'মাইলস্টোন মূল্যায়ন')}
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-1">
            {bi('Qualitative Milestone Assessments', 'গুণগত মাইলস্টোন মূল্যায়ন')}
          </h1>
        </div>
        <Button variant="outline" disabled={!selectedStudentId} onClick={handleDownloadPdf}>
          {bi('Download Progress Report PDF', 'প্রগ্রেস রিপোর্ট PDF ডাউনলোড')}
        </Button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          ⚠️ {error}
        </div>
      )}
      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {feedback}
        </div>
      )}

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select
            label={bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            options={[
              { label: bi('-- Select Student --', '-- শিক্ষার্থী নির্বাচন করুন --'), value: '' },
              ...students.map((s) => ({
                value: s.id,
                label: `${s.nameBn || s.nameEn || 'Student'}${s.studentCode ? ` (${s.studentCode})` : ''}`,
              })),
            ]}
          />
          <Select
            label={bi('Academic Year *', 'শিক্ষাবর্ষ *')}
            value={selectedYearId}
            onChange={(e) => setSelectedYearId(e.target.value)}
            options={[
              { label: bi('-- Select Year --', '-- শিক্ষাবর্ষ নির্বাচন করুন --'), value: '' },
              ...years.map((y) => ({ value: y.id, label: y.name })),
            ]}
          />
          <Input
            label={bi('Term Name *', 'টার্মের নাম *')}
            value={termName}
            onChange={(e) => setTermName(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="p-6 text-center text-sm text-slate-500">
            {bi('Loading domains and skills...', 'ডোমেইন ও স্কিল লোড হচ্ছে...')}
          </div>
        ) : domains.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            {bi(
              'No assessment domains configured yet. Create one below.',
              'এখনো কোনো মূল্যায়ন ডোমেইন তৈরি করা হয়নি। নিচ থেকে নতুন ডোমেইন যোগ করুন।',
            )}
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            {domains.map((dom) => (
              <div key={dom.id} className="border border-slate-200 rounded-xl p-4 space-y-3">
                <h3 className="font-bold text-slate-900 text-sm">
                  {dom.nameBn} ({dom.nameEn})
                </h3>
                {dom.skills.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {bi(
                      'No skills added in this domain yet.',
                      'এই ডোমেইনে এখনো কোনো স্কিল যুক্ত হয়নি।',
                    )}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {dom.skills.map((skill) => (
                      <div
                        key={skill.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 p-3 rounded-lg"
                      >
                        <span className="text-xs font-medium text-slate-800">
                          {skill.titleBn} ({skill.titleEn})
                        </span>
                        <div className="w-48">
                          <Select
                            label={bi('Rating', 'মূল্যায়ন')}
                            value={ratings[skill.id] ?? ''}
                            onChange={(e) =>
                              setRatings((prev) => ({
                                ...prev,
                                [skill.id]: e.target.value as MilestoneLevel,
                              }))
                            }
                            options={[
                              { label: bi('-- Rate --', '-- নির্বাচন --'), value: '' },
                              { label: bi('Emerging', 'প্রাথমিক (EMERGING)'), value: 'EMERGING' },
                              {
                                label: bi('Developing', 'বিকাশমান (DEVELOPING)'),
                                value: 'DEVELOPING',
                              },
                              { label: bi('Achieved', 'অর্জিত (ACHIEVED)'), value: 'ACHIEVED' },
                            ]}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div className="flex justify-end">
              <Can permission="kg.assess">
                <Button
                  variant="primary"
                  disabled={submitting}
                  onClick={() => void handleSaveEvaluations()}
                >
                  {submitting
                    ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Save Milestone Evaluations', 'মাইলস্টোন মূল্যায়ন সংরক্ষণ করুন')}
                </Button>
              </Can>
            </div>
          </div>
        )}
      </div>

      <Can permission="kg.assess">
        <form
          onSubmit={(e) => void handleSaveDomain(e)}
          className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            {bi('Add Assessment Domain', 'নতুন মূল্যায়ন ডোমেইন যোগ করুন')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={bi('Domain Code *', 'ডোমেইন কোড *')}
              placeholder="e.g., LANGUAGE"
              value={domainCode}
              onChange={(e) => setDomainCode(e.target.value)}
              required
            />
            <Input
              label={bi('Domain Name (English) *', 'ডোমেইন নাম (ইংরেজি) *')}
              placeholder="Language & Literacy"
              value={domainNameEn}
              onChange={(e) => setDomainNameEn(e.target.value)}
              required
            />
            <Input
              label={bi('Domain Name (Bangla) *', 'ডোমেইন নাম (বাংলা) *')}
              placeholder="ভাষা ও সাহিত্য"
              value={domainNameBn}
              onChange={(e) => setDomainNameBn(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="outline" disabled={submitting}>
              {bi('+ Save Domain', '+ ডোমেইন সংরক্ষণ করুন')}
            </Button>
          </div>
        </form>
      </Can>
    </div>
  );
}

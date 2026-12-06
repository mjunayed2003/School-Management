'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Select } from '@/components/ui/index';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface AcademicOption {
  id: string;
  name: string;
  nameBn?: string;
  levelId?: string;
}

interface LiveStudentCard {
  id: string;
  studentCode: string;
  nameEn: string;
  nameBn: string;
  roll: string | number;
  className: string;
  sectionName: string;
  bloodGroup: string;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export default function IdCardsPage() {
  const { bi } = useDashboardI18n();

  const [years, setYears] = useState<AcademicOption[]>([]);
  const [levels, setLevels] = useState<AcademicOption[]>([]);
  const [sections, setSections] = useState<AcademicOption[]>([]);
  const [students, setStudents] = useState<LiveStudentCard[]>([]);

  const [selectedYearId, setSelectedYearId] = useState('');
  const [selectedLevelId, setSelectedLevelId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [cardLayout, setCardLayout] = useState<'PORTRAIT' | 'LANDSCAPE'>('PORTRAIT');
  const [codeType, setCodeType] = useState<'QR' | 'BARCODE'>('QR');

  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadMetadata = useCallback(async () => {
    setLoading(true);
    try {
      const [yRes, lRes, sRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/academic-structure/years'),
        apiClient.get<unknown>('/api/v1/academic-structure/levels'),
        apiClient.get<unknown>('/api/v1/academic-structure/sections'),
      ]);

      if (yRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(yRes.value);
        setYears(list);
        if (list.length > 0 && !selectedYearId) setSelectedYearId(list[0]!.id);
      }
      if (lRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(lRes.value);
        setLevels(list);
        if (list.length > 0 && !selectedLevelId) setSelectedLevelId(list[0]!.id);
      }
      if (sRes.status === 'fulfilled') {
        const list = extractArray<AcademicOption>(sRes.value);
        setSections(list);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedYearId, selectedLevelId]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  const filteredSections = sections.filter(
    (s) => !selectedLevelId || s.levelId === selectedLevelId,
  );

  useEffect(() => {
    if (filteredSections.length > 0 && !filteredSections.some((s) => s.id === selectedSectionId)) {
      setSelectedSectionId(filteredSections[0]!.id);
    } else if (filteredSections.length === 0) {
      setSelectedSectionId('');
    }
  }, [selectedLevelId, filteredSections, selectedSectionId]);

  // Load real students for selected class/section
  useEffect(() => {
    if (!selectedLevelId) {
      setStudents([]);
      return;
    }
    let active = true;
    async function loadStudents() {
      setLoadingStudents(true);
      try {
        const qs = new URLSearchParams({ limit: '100', levelId: selectedLevelId });
        if (selectedSectionId) qs.set('sectionId', selectedSectionId);
        const res = await apiClient.get<unknown>(`/api/v1/students?${qs.toString()}`);
        if (!active) return;

        const levelObj = levels.find((l) => l.id === selectedLevelId);
        const secObj = sections.find((s) => s.id === selectedSectionId);

        const mapped: LiveStudentCard[] = extractArray<Record<string, unknown>>(res).map(
          (s, idx) => ({
            id: String(s.id ?? idx),
            studentCode: String(s.studentCode ?? s.studentIdNumber ?? ''),
            nameEn: String(s.nameEn ?? s.nameBn ?? 'Student'),
            nameBn: String(s.nameBn ?? s.nameEn ?? 'শিক্ষার্থী'),
            roll: String(s.currentRollNumber ?? idx + 1),
            className: levelObj?.name ?? 'Class',
            sectionName: secObj?.name ?? '',
            bloodGroup: String(s.bloodGroup ?? '-'),
          }),
        );
        setStudents(mapped);
      } catch {
        if (active) setStudents([]);
      } finally {
        if (active) setLoadingStudents(false);
      }
    }
    void loadStudents();
    return () => {
      active = false;
    };
  }, [selectedLevelId, selectedSectionId, levels, sections]);

  const handleGenerateBatch = async () => {
    if (!selectedSectionId || !selectedYearId) return;
    setGenerating(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post('/api/v1/id-cards/generate/section', {
        sectionId: selectedSectionId,
        academicYearId: selectedYearId,
      });
      setSuccess(
        bi(
          'Batch ID cards generated in database! You can now download the print-ready PDF.',
          'ব্যাচ আইডি কার্ড তৈরি সম্পন্ন হয়েছে! এখন প্রিন্ট-রেডি PDF ডাউনলোড করতে পারবেন।',
        ),
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.userMessage
          : bi('Failed to generate batch ID cards.', 'ব্যাচ আইডি কার্ড তৈরি ব্যর্থ হয়েছে।'),
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Can
      permission="idcard.generate"
      fallback={
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-rose-700">
          {bi('You do not have permission to generate ID Cards.', 'আইডি কার্ড তৈরির অনুমতি নেই।')}
        </div>
      }
    >
      <div className="space-y-6">
        <LiveApiSyncBadge endpoint="/api/v1/id-cards" label="Student ID Cards API" />

        {/* Header */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {bi('Student & Staff ID Card Generator', 'শিক্ষার্থী ও স্টাফ আইডি কার্ড জেনারেটর')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'Generate official ID cards for enrolled students, preview print layout, and export batch PDF.',
                'নিবন্ধিত শিক্ষার্থীদের আইডি কার্ড তৈরি, প্রিভিউ এবং ব্যাচ পিডিএফ ডাউনলোড করুন।',
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              isLoading={generating}
              disabled={!selectedSectionId || !selectedYearId}
              onClick={() => void handleGenerateBatch()}
            >
              {bi('Generate Batch Cards', 'ব্যাচ কার্ড তৈরি করুন')}
            </Button>
            {selectedSectionId && selectedYearId && (
              <a
                href={`/api/v1/id-cards/section/batch-pdf?sectionId=${encodeURIComponent(selectedSectionId)}&academicYearId=${encodeURIComponent(selectedYearId)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:opacity-90"
              >
                {bi('Download Batch Print PDF', 'ব্যাচ প্রিন্ট PDF ডাউনলোড')}
              </a>
            )}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {success}
          </div>
        )}

        {/* Filter & Layout Configuration */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">
            {bi('ID Card Filter & Layout Configuration', 'আইডি কার্ড ফিল্টার ও লেআউট সেটিংস')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Select
              label={bi('Academic Year', 'শিক্ষাবর্ষ')}
              value={selectedYearId}
              onChange={(e) => setSelectedYearId(e.target.value)}
              options={
                years.length === 0
                  ? [{ label: bi('No years', 'শিক্ষাবর্ষ নেই'), value: '' }]
                  : years.map((y) => ({ label: y.name, value: y.id }))
              }
            />
            <Select
              label={bi('Select Class', 'শ্রেণি নির্বাচন করুন')}
              value={selectedLevelId}
              onChange={(e) => setSelectedLevelId(e.target.value)}
              options={
                levels.length === 0
                  ? [{ label: bi('No classes', 'কোনো শ্রেণি নেই'), value: '' }]
                  : levels.map((l) => ({ label: l.name, value: l.id }))
              }
            />
            <Select
              label={bi('Select Section', 'শাখা নির্বাচন করুন')}
              value={selectedSectionId}
              onChange={(e) => setSelectedSectionId(e.target.value)}
              options={
                filteredSections.length === 0
                  ? [{ label: bi('All / None', 'সকল'), value: '' }]
                  : filteredSections.map((s) => ({ label: s.name, value: s.id }))
              }
            />
            <Select
              label={bi('Card Orientation', 'কার্ড অরিয়েন্টেশন')}
              value={cardLayout}
              onChange={(e) => setCardLayout(e.target.value as 'PORTRAIT' | 'LANDSCAPE')}
              options={[
                { label: bi('Portrait', 'লম্বালম্বি (Portrait)'), value: 'PORTRAIT' },
                { label: bi('Landscape', 'আড়াআড়ি (Landscape)'), value: 'LANDSCAPE' },
              ]}
            />
            <Select
              label={bi('Barcode / QR Code Type', 'বারকোড / কিউআর কোড')}
              value={codeType}
              onChange={(e) => setCodeType(e.target.value as 'QR' | 'BARCODE')}
              options={[
                { label: bi('Secure QR Code', 'নিরাপদ কিউআর কোড'), value: 'QR' },
                { label: bi('Standard Barcode', 'স্ট্যান্ডার্ড বারকোড'), value: 'BARCODE' },
              ]}
            />
          </div>
        </div>

        {/* Live Print Preview Grid */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {bi('Live Print Preview (Preview Grid)', 'লাইভ প্রিন্ট প্রিভিউ')}
              </h2>
              <p className="text-xs text-slate-500">
                {bi(
                  'Showing real enrolled students from your database for the selected class/section.',
                  'নির্বাচিত শ্রেণি ও শাখার ডাটাবেসের আসল শিক্ষার্থীদের আইডি কার্ড প্রিভিউ।',
                )}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
              {bi(`Total Cards: ${students.length}`, `মোট কার্ড: ${students.length}`)}
            </span>
          </div>

          {loading || loadingStudents ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              {bi('Loading students...', 'শিক্ষার্থী লোড হচ্ছে...')}
            </p>
          ) : students.length === 0 ? (
            <p className="text-xs text-slate-500 py-10 text-center border border-dashed border-slate-200 rounded-xl">
              {bi(
                'No enrolled students found in the selected class/section.',
                'নির্বাচিত শ্রেণি ও শাখায় কোনো নিবন্ধিত শিক্ষার্থী নেই।',
              )}
            </p>
          ) : (
            <div
              className={`grid gap-4 ${
                cardLayout === 'LANDSCAPE'
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {students.map((stu) => (
                <div
                  key={stu.id}
                  className="rounded-2xl border border-slate-200 overflow-hidden shadow-xs bg-white flex flex-col justify-between"
                >
                  <div className="bg-emerald-600 text-white text-center py-3 px-4">
                    <p className="text-xs font-bold tracking-wide">
                      {bi('STUDENT IDENTITY CARD', 'শিক্ষার্থী পরিচয়পত্র')}
                    </p>
                  </div>
                  <div className="p-4 space-y-2 text-center">
                    <div className="w-14 h-14 mx-auto rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-lg font-bold text-slate-500">
                      {(stu.nameEn || stu.nameBn || 'S').charAt(0).toUpperCase()}
                    </div>
                    <p className="text-sm font-bold text-slate-900">{stu.nameEn || stu.nameBn}</p>
                    <div className="text-[11px] text-slate-600 space-y-1 text-left pt-2 border-t border-slate-100">
                      <div className="flex justify-between">
                        <span>{bi('ID:', 'আইডি:')}</span>
                        <span className="font-mono font-bold text-slate-900">
                          {stu.studentCode}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{bi('Class:', 'শ্রেণি:')}</span>
                        <span>
                          {stu.className}
                          {stu.sectionName ? `, ${stu.sectionName}` : ''}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>{bi('Roll:', 'রোল:')}</span>
                        <span className="font-semibold text-emerald-700">#{stu.roll}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{bi('Blood Group:', 'রক্তের গ্রুপ:')}</span>
                        <span className="font-semibold text-rose-700">{stu.bloodGroup}</span>
                      </div>
                    </div>
                  </div>
                  <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                    <span>
                      {codeType}: {stu.studentCode}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Can>
  );
}

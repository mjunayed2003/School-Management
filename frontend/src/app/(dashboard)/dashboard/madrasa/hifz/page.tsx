'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/auth/can';
import { HifzDailyEntryModal, DailyHifzData } from '@/components/madrasa/hifz-daily-entry-modal';
import { HijriDateToggle } from '@/components/madrasa/hijri-date-toggle';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface HalaqaRecord {
  id: string;
  name: string;
  nameBn?: string | null;
  ustadId?: string;
}

interface HifzDailyRecord {
  id: string;
  studentId: string;
  halaqaId?: string;
  recordDate: string;
  sabaqPara?: number;
  sabaqSurah?: string;
  sabaqAyahFrom?: number;
  sabaqAyahTo?: number;
  rating?: string;
  remarks?: string | null;
  student?: {
    id: string;
    nameEn?: string | null;
    nameBn?: string | null;
    studentCode?: string | null;
  };
}

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
  }
  return [];
}

export default function MadrasaHifzPage() {
  const { locale, bi } = useDashboardI18n();
  const [halaqat, setHalaqat] = useState<HalaqaRecord[]>([]);
  const [records, setRecords] = useState<HifzDailyRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<{ id: string; name: string } | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [hRes, dRes] = await Promise.allSettled([
        apiClient.get<unknown>('/api/v1/madrasa/halaqat'),
        apiClient.get<unknown>('/api/v1/madrasa/hifz/daily'),
      ]);

      if (hRes.status === 'fulfilled') {
        setHalaqat(extractList<HalaqaRecord>(hRes.value));
      } else {
        setHalaqat([]);
      }

      if (dRes.status === 'fulfilled') {
        setRecords(extractList<HifzDailyRecord>(dRes.value));
      } else {
        setRecords([]);
        if (dRes.reason instanceof Error) {
          setErrorMessage(dRes.reason.message);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveHifzRecord = async (data: DailyHifzData) => {
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/madrasa/hifz/daily', data);
      setIsModalOpen(false);
      setSuccessMessage(
        bi('Daily Hifz record saved successfully.', 'দৈনিক হিফজ রেকর্ড সংরক্ষিত হয়েছে।'),
      );
      await loadData();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to save Hifz record.', 'হিফজ রেকর্ড সংরক্ষণ করতে ব্যর্থ হয়েছে।'),
      );
    }
  };

  return (
    <Can
      anyPermissions={['madrasa.hifz.read', 'madrasa.hifz.record', 'academic.read']}
      fallback={
        <div className="p-6 text-rose-600">
          {bi(
            'Unauthorized access. Madrasa Hifz permission is required.',
            'অননুমোদিত অ্যাক্সেস। মাদ্রাসা হিফজ পারমিশন প্রয়োজন।',
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <LiveApiSyncBadge endpoint="/api/v1/madrasa/hifz/daily" label="Madrasa Hifz Tracker API" />

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
              <Link href="/dashboard/madrasa" className="hover:underline">
                {bi('Madrasa Hub', 'মাদ্রাসা হাব')}
              </Link>
              <span>/</span>
              <span>{bi('Hifz Tracker', 'হিফজ ট্র্যাকার')}</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              {bi('Daily Hifz & Sabak Progress Tracker', 'দৈনিক হিফজ, সবক ও আমুক্তা ট্র্যাকার')}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <HijriDateToggle />
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              disabled={isLoading}
            >
              {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
            </Button>
          </div>
        </div>

        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            ⚠️ {errorMessage}
          </div>
        )}
        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            ✅ {successMessage}
          </div>
        )}

        {/* Halaqat Summary */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">
            {bi(`Active Halaqat (${halaqat.length})`, `সক্রিয় হালকাসমূহ (${halaqat.length})`)}
          </h2>
          {halaqat.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              {bi('No Halaqat created yet.', 'এখনো কোনো হালকা তৈরি করা হয়নি।')}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {halaqat.map((h) => (
                <span
                  key={h.id}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
                >
                  {locale === 'bn' && h.nameBn ? h.nameBn : h.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Daily Hifz Records Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Recent Daily Hifz Records', 'সাম্প্রতিক দৈনিক হিফজ রেকর্ডসমূহ')}
            </h2>
            <span className="text-xs font-mono text-slate-500">
              {bi(`Total ${records.length}`, `মোট ${records.length}টি`)}
            </span>
          </div>

          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {bi('Loading Hifz records...', 'হিফজ রেকর্ড লোড হচ্ছে...')}
              </div>
            ) : records.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {bi(
                  'No daily Hifz records logged yet.',
                  'এখনো কোনো দৈনিক হিফজ রেকর্ড যুক্ত করা হয়নি।',
                )}
              </div>
            ) : (
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3">{bi('Student', 'শিক্ষার্থী')}</th>
                    <th className="px-4 py-3">{bi('Date', 'তারিখ')}</th>
                    <th className="px-4 py-3">{bi('Para / Surah', 'পারা / সূরা')}</th>
                    <th className="px-4 py-3">{bi('Rating', 'মান')}</th>
                    <th className="px-4 py-3 text-right">{bi('Action', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((rec) => {
                    const name =
                      (locale === 'bn' ? rec.student?.nameBn : rec.student?.nameEn) ||
                      rec.student?.nameEn ||
                      rec.student?.nameBn ||
                      rec.studentId;
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-semibold text-slate-900">{name}</td>
                        <td className="px-4 py-3 font-mono">
                          {(rec.recordDate || '').split('T')[0]}
                        </td>
                        <td className="px-4 py-3">
                          {rec.sabaqPara ? `Para ${rec.sabaqPara}` : '—'}{' '}
                          {rec.sabaqSurah ? `(${rec.sabaqSurah})` : ''}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-emerald-700">
                          {rec.rating || '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedStudent({ id: rec.studentId, name });
                              setIsModalOpen(true);
                            }}
                          >
                            {bi('+ Log Today', '+ আজকের এন্ট্রি')}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {selectedStudent && (
          <HifzDailyEntryModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            studentId={selectedStudent.id}
            studentName={selectedStudent.name}
            onSubmit={handleSaveHifzRecord}
          />
        )}
      </div>
    </Can>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Button, Input, Select, Textarea } from '@/components/ui/index';
import { Can } from '@/components/auth/can';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface SectionOption {
  id: string;
  name: string;
  levelName?: string;
}

interface StudentOption {
  id: string;
  studentCode?: string;
  nameEn?: string;
  nameBn?: string;
}

interface MediaItemSummary {
  id: string;
  caption?: string | null;
  mediaType: string;
  signedUrl?: string;
  createdAt?: string;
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

export default function KgAlbumsPage() {
  const { bi } = useDashboardI18n();
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentMedia, setStudentMedia] = useState<MediaItemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Album Form
  const [albumSectionId, setAlbumSectionId] = useState('');
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumDesc, setAlbumDesc] = useState('');

  // Consent Form
  const [consentStudentId, setConsentStudentId] = useState('');
  const [consentNotes, setConsentNotes] = useState('');

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [levelsRes, stuRes] = await Promise.all([
        apiClient.get<unknown>('/api/v1/academic-structure/levels').catch(() => []),
        apiClient.get<unknown>('/api/v1/students?limit=100').catch(() => []),
      ]);

      const levels = unwrapArray<{
        id: string;
        name: string;
        sections?: { id: string; name: string }[];
      }>(levelsRes);
      const flatSections: SectionOption[] = [];
      for (const lvl of levels) {
        if (Array.isArray(lvl.sections)) {
          for (const sec of lvl.sections) {
            flatSections.push({ id: sec.id, name: sec.name, levelName: lvl.name });
          }
        }
      }
      setSections(flatSections);
      if (flatSections.length > 0 && !albumSectionId) setAlbumSectionId(flatSections[0]!.id);

      const stuList = unwrapArray<StudentOption>(stuRes);
      setStudents(stuList);
      if (stuList.length > 0 && !selectedStudentId) {
        setSelectedStudentId(stuList[0]!.id);
        setConsentStudentId(stuList[0]!.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load KG media directory');
    } finally {
      setLoading(false);
    }
  }, [albumSectionId, selectedStudentId]);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  const handleLoadStudentMedia = async (stuId: string) => {
    if (!stuId) return;
    setError(null);
    try {
      const res = await apiClient.get<unknown>(
        `/api/v1/kg/media/students/${encodeURIComponent(stuId)}`,
      );
      setStudentMedia(unwrapArray<MediaItemSummary>(res));
    } catch (err) {
      setStudentMedia([]);
      setError(err instanceof Error ? err.message : 'Failed to load student media');
    }
  };

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!albumSectionId || !albumTitle.trim()) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.post('/api/v1/kg/media/albums', {
        sectionId: albumSectionId,
        title: albumTitle.trim(),
        ...(albumDesc.trim() ? { description: albumDesc.trim() } : {}),
      });
      setAlbumTitle('');
      setAlbumDesc('');
      setFeedback(bi('Class photo album created!', 'ক্লাস ফটো অ্যালবাম তৈরি হয়েছে!'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create class album');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordConsent = async (consentGiven: boolean) => {
    if (!consentStudentId) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      if (consentGiven) {
        await apiClient.post('/api/v1/kg/media/consent', {
          studentId: consentStudentId,
          consentGiven: true,
          ...(consentNotes.trim() ? { notes: consentNotes.trim() } : {}),
        });
        setFeedback(bi('Guardian media consent recorded.', 'অভিভাবকের ফটো সম্মতি সংরক্ষিত হয়েছে।'));
      } else {
        await apiClient.post('/api/v1/kg/media/consent/revoke', {
          studentId: consentStudentId,
          revocationReason: consentNotes.trim() || 'Guardian revoked media sharing consent',
        });
        setFeedback(
          bi('Guardian media consent revoked.', 'অভিভাবকের ফটো সম্মতি প্রত্যাহার করা হয়েছে।'),
        );
      }
      setConsentNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update media consent');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/kg/milestones/domains" label="KG Media Albums API" />

      <div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link href="/dashboard/kg" className="hover:text-slate-700">
            {bi('KG Dashboard', 'কেজি ড্যাশবোর্ড')}
          </Link>
          <span>/</span>
          <span className="font-semibold text-slate-800">
            {bi('Class Albums & Photo Sharing', 'ক্লাস অ্যালবাম ও ফটো শেয়ারিং')}
          </span>
        </div>
        <h1 className="text-xl font-bold text-slate-900 mt-1">
          {bi('Consent-Verified Class Albums', 'সম্মতি-যাচাইকৃত ক্লাস অ্যালবাম')}
        </h1>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Can permission="kg.media.upload">
          <form
            onSubmit={(e) => void handleCreateAlbum(e)}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">
              {bi('Create Class Album', 'নতুন ক্লাস অ্যালবাম তৈরি করুন')}
            </h2>
            <Select
              label={bi('Class Section *', 'শ্রেণি ও সেকশন *')}
              value={albumSectionId}
              onChange={(e) => setAlbumSectionId(e.target.value)}
              required
              options={[
                { label: bi('-- Select Section --', '-- সেকশন নির্বাচন করুন --'), value: '' },
                ...sections.map((s) => ({
                  value: s.id,
                  label: s.levelName ? `${s.levelName} - ${s.name}` : s.name,
                })),
              ]}
            />
            <Input
              label={bi('Album Title *', 'অ্যালবামের শিরোনাম *')}
              placeholder={bi('e.g., Spring Drawing Festival', 'যেমন: বসন্ত চিত্রাঙ্কন উৎসব')}
              value={albumTitle}
              onChange={(e) => setAlbumTitle(e.target.value)}
              required
            />
            <Textarea
              label={bi('Description (Optional)', 'বিবরণ (ঐচ্ছিক)')}
              value={albumDesc}
              onChange={(e) => setAlbumDesc(e.target.value)}
              rows={2}
            />
            <Button type="submit" variant="primary" disabled={submitting}>
              {bi('Create Album', 'অ্যালবাম তৈরি করুন')}
            </Button>
          </form>
        </Can>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            {bi('Guardian Media Consent Management', 'অভিভাবকের ফটো শেয়ারিং সম্মতি ব্যবস্থাপনা')}
          </h2>
          <Select
            label={bi('Select Student *', 'শিক্ষার্থী নির্বাচন করুন *')}
            value={consentStudentId}
            onChange={(e) => setConsentStudentId(e.target.value)}
            options={[
              { label: bi('-- Select Student --', '-- শিক্ষার্থী নির্বাচন করুন --'), value: '' },
              ...students.map((s) => ({
                value: s.id,
                label: `${s.nameBn || s.nameEn || 'Student'}${s.studentCode ? ` (${s.studentCode})` : ''}`,
              })),
            ]}
          />
          <Input
            label={bi('Consent / Revocation Notes', 'সম্মতি বা প্রত্যাহারের নোট')}
            placeholder={bi(
              'Written consent ref or revocation reason',
              'লিখিত সম্মতি বা প্রত্যাহারের কারণ',
            )}
            value={consentNotes}
            onChange={(e) => setConsentNotes(e.target.value)}
          />
          <div className="flex gap-2">
            <Button
              variant="primary"
              disabled={submitting || !consentStudentId}
              onClick={() => void handleRecordConsent(true)}
            >
              {bi('Grant Consent', 'সম্মতি প্রদান')}
            </Button>
            <Button
              variant="outline"
              disabled={submitting || !consentStudentId}
              onClick={() => void handleRecordConsent(false)}
            >
              {bi('Revoke Consent', 'সম্মতি প্রত্যাহার')}
            </Button>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="w-full sm:w-80">
            <Select
              label={bi('Inspect Tagged Media by Student', 'শিক্ষার্থী অনুযায়ী ট্যাগকৃত মিডিয়া দেখুন')}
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
          </div>
          <Button
            variant="outline"
            disabled={!selectedStudentId || loading}
            onClick={() => void handleLoadStudentMedia(selectedStudentId)}
          >
            {bi('Load Signed Media', 'স্বাক্ষরকৃত মিডিয়া লোড করুন')}
          </Button>
        </div>

        {studentMedia.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            {bi(
              'No media items loaded for this student yet.',
              'এই শিক্ষার্থীর কোনো মিডিয়া আইটেম পাওয়া যায়নি।',
            )}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {studentMedia.map((m) => (
              <div key={m.id} className="p-4 rounded-xl border border-slate-200 space-y-1">
                <p className="text-xs font-bold text-slate-700">{m.mediaType}</p>
                <p className="text-sm text-slate-900">
                  {m.caption || bi('No caption', 'ক্যাপশন নেই')}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { HijriDateToggle } from '@/components/madrasa/hijri-date-toggle';

type HifzRating = 'MUMTAZ' | 'JAYYID_JIDDAN' | 'JAYYID' | 'MAQBUL' | 'DAIF';

interface HifzRecordDetail {
  id: string;
  recordDate: string;
  sabaqPara?: number | null;
  sabaqSurahNumber?: number | null;
  sabaqAyahFrom?: number | null;
  sabaqAyahTo?: number | null;
  sabaqRating?: HifzRating | null;
  sabqiPara?: number | null;
  sabqiQuarterOrHalf?: 'QUARTER' | 'HALF' | 'THREE_QUARTER' | 'FULL_PARA' | null;
  sabqiRating?: HifzRating | null;
  manzilPara?: number | null;
  manzilRating?: HifzRating | null;
  teacherRemarks?: string | null;
}

interface StudentHifzDashboard {
  studentId: string;
  studentNameBn: string;
  studentNameAr: string;
  currentPara: number;
  totalParasMemorized: number;
  lastRecordDate?: string | null;
  recentRecords: HifzRecordDetail[];
  averageRating: string;
}

interface OutpassItem {
  id: string;
  reason: string;
  destination: string;
  outTimeExpected: string;
  returnTimeExpected: string;
  status:
    | 'REQUESTED'
    | 'GUARDIAN_CONFIRMED'
    | 'APPROVED'
    | 'REJECTED'
    | 'CHECKED_OUT'
    | 'RETURNED'
    | 'OVERDUE';
}

interface NoticeItem {
  id: string;
  title: string;
  body: string;
  publishedAt?: string | null;
  createdAt?: string;
}

const RATING_LABELS: Record<HifzRating, string> = {
  MUMTAZ: 'মুমতায (ممتاز)',
  JAYYID_JIDDAN: 'জায়্যিদ জিদ্দান (جيد جداً)',
  JAYYID: 'জায়্যিদ (جيد)',
  MAQBUL: 'মাকবুল (مقبول)',
  DAIF: 'দাঈফ (ضعيف)',
};

const SABQI_RANGE_LABELS: Record<string, string> = {
  QUARTER: 'এক-চতুর্থাংশ পারা',
  HALF: 'অর্ধ পারা',
  THREE_QUARTER: 'তিন-চতুর্থাংশ পারা',
  FULL_PARA: 'পূর্ণ পারা',
};

function formatDateTimeBn(iso?: string | null): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('bn-BD', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatDateBn(iso?: string | null): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleDateString('bn-BD', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

function formatSabaq(record?: HifzRecordDetail): string {
  if (!record || !record.sabaqPara) return 'আজকের ছবক রেকর্ড করা হয়নি';
  const parts = [`পারা ${record.sabaqPara}`];
  if (record.sabaqSurahNumber) parts.push(`সূরা ${record.sabaqSurahNumber}`);
  if (record.sabaqAyahFrom && record.sabaqAyahTo) {
    parts.push(`আয়াত ${record.sabaqAyahFrom}-${record.sabaqAyahTo}`);
  }
  const rating = record.sabaqRating ? ` (${RATING_LABELS[record.sabaqRating]})` : '';
  return `${parts.join(', ')}${rating}`;
}

function formatSabqi(record?: HifzRecordDetail): string {
  if (!record || !record.sabqiPara) return 'আজকের ছবকী রেকর্ড করা হয়নি';
  const range = record.sabqiQuarterOrHalf
    ? `: ${SABQI_RANGE_LABELS[record.sabqiQuarterOrHalf] ?? record.sabqiQuarterOrHalf}`
    : '';
  const rating = record.sabqiRating ? ` (${RATING_LABELS[record.sabqiRating]})` : '';
  return `পারা ${record.sabqiPara}${range}${rating}`;
}

function formatManzil(record?: HifzRecordDetail): string {
  if (!record || !record.manzilPara) return 'আজকের মঞ্জিল রেকর্ড করা হয়নি';
  const rating = record.manzilRating ? ` (${RATING_LABELS[record.manzilRating]})` : '';
  return `পারা ${record.manzilPara} রিভিশন${rating}`;
}

export default function GuardianMadrasaPortalPage() {
  const { activeChild, isLoading: isChildLoading } = usePortalChild();

  const [isLoadingData, setIsLoadingData] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Outpass requests created/managed in session
  const [outpassRequests, setOutpassRequests] = useState<OutpassItem[]>([]);
  const [busyOutpassId, setBusyOutpassId] = useState<string | null>(null);
  const [isOutpassModalOpen, setIsOutpassModalOpen] = useState(false);
  const [isCreatingOutpass, setIsCreatingOutpass] = useState(false);
  const [outpassReason, setOutpassReason] = useState('');
  const [outpassDestination, setOutpassDestination] = useState('');
  const [outTimeExpected, setOutTimeExpected] = useState('');
  const [returnTimeExpected, setReturnTimeExpected] = useState('');

  // Daily Hifz dashboard from API
  const [hifzDashboard, setHifzDashboard] = useState<StudentHifzDashboard | null>(null);

  // Hostel notices from API
  const [hostelNotices, setHostelNotices] = useState<NoticeItem[]>([]);

  const loadMadrasaData = useCallback(async (studentId: string) => {
    setIsLoadingData(true);
    setPageError(null);

    const [hifzRes, noticesRes] = await Promise.allSettled([
      apiClient.get<StudentHifzDashboard>(`/api/v1/madrasa/hifz/dashboard/student/${studentId}`),
      apiClient.get<{ data?: NoticeItem[] } | NoticeItem[]>('/api/v1/notices?limit=10'),
    ]);

    const errors: string[] = [];

    if (hifzRes.status === 'fulfilled') {
      setHifzDashboard(hifzRes.value);
    } else {
      setHifzDashboard(null);
      const err = hifzRes.reason;
      if (err instanceof ApiClientError && err.status !== 404) {
        errors.push(err.userMessage);
      }
    }

    if (noticesRes.status === 'fulfilled') {
      const payload = noticesRes.value;
      const items = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : [];
      setHostelNotices(items);
    } else {
      setHostelNotices([]);
      const err = noticesRes.reason;
      if (err instanceof ApiClientError && err.status !== 404) {
        errors.push(err.userMessage);
      }
    }

    if (errors.length > 0) {
      setPageError(errors[0] ?? 'মাদরাসা পোর্টালের তথ্য লোড করতে সমস্যা হয়েছে।');
    }

    setIsLoadingData(false);
  }, []);

  useEffect(() => {
    if (!activeChild?.id) {
      setHifzDashboard(null);
      setHostelNotices([]);
      setOutpassRequests([]);
      return;
    }
    void loadMadrasaData(activeChild.id);
  }, [activeChild?.id, loadMadrasaData]);

  const handleCreateOutpass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !activeChild?.id ||
      !outpassReason.trim() ||
      !outpassDestination.trim() ||
      !outTimeExpected ||
      !returnTimeExpected
    ) {
      return;
    }

    setIsCreatingOutpass(true);
    setActionError(null);
    setActionFeedback(null);
    try {
      const created = await apiClient.post<OutpassItem>('/api/v1/madrasa/hostel/outpass', {
        studentId: activeChild.id,
        reason: outpassReason.trim(),
        destination: outpassDestination.trim(),
        outTimeExpected: new Date(outTimeExpected).toISOString(),
        returnTimeExpected: new Date(returnTimeExpected).toISOString(),
      });
      setOutpassRequests((prev) => [created, ...prev]);
      setOutpassReason('');
      setOutpassDestination('');
      setOutTimeExpected('');
      setReturnTimeExpected('');
      setIsOutpassModalOpen(false);
      setActionFeedback('হোস্টেল আউটপাস আবেদন সফলভাবে জমা দেওয়া হয়েছে।');
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'আউটপাস আবেদন জমা দিতে সমস্যা হয়েছে।',
      );
    } finally {
      setIsCreatingOutpass(false);
    }
  };

  const handleConfirmOutpass = async (outpassId: string) => {
    if (!confirm('আপনি কি এই আউটপাস অনুরোধটির সম্মতি দিচ্ছেন?')) return;
    setBusyOutpassId(outpassId);
    setActionError(null);
    setActionFeedback(null);
    try {
      const updated = await apiClient.post<OutpassItem>('/api/v1/madrasa/hostel/outpass/confirm', {
        outpassId,
      });
      setOutpassRequests((prev) =>
        prev.map((o) =>
          o.id === outpassId ? { ...o, status: updated.status || 'GUARDIAN_CONFIRMED' } : o,
        ),
      );
      setActionFeedback('আউটপাস অনুরোধে আপনার সম্মতি নিশ্চিত করা হয়েছে।');
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'আউটপাস নিশ্চিত করতে সমস্যা হয়েছে।',
      );
    } finally {
      setBusyOutpassId(null);
    }
  };

  const handleRejectOutpass = async (outpassId: string) => {
    if (!confirm('আপনি কি এই আউটপাস অনুরোধটি বাতিল করতে চান?')) return;
    setBusyOutpassId(outpassId);
    setActionError(null);
    setActionFeedback(null);
    try {
      const updated = await apiClient.post<OutpassItem>('/api/v1/madrasa/hostel/outpass/approve', {
        outpassId,
        approved: false,
        staffNotes: 'অভিভাবক কর্তৃক প্রত্যাখ্যাত',
      });
      setOutpassRequests((prev) =>
        prev.map((o) => (o.id === outpassId ? { ...o, status: updated.status || 'REJECTED' } : o)),
      );
      setActionFeedback('আউটপাস অনুরোধটি বাতিল করা হয়েছে।');
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'আউটপাস বাতিল করতে সমস্যা হয়েছে।',
      );
    } finally {
      setBusyOutpassId(null);
    }
  };

  if (isChildLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">শিক্ষার্থীর তথ্য লোড হচ্ছে...</div>;
  }

  if (!activeChild) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 bg-white rounded-2xl border border-slate-200">
        কোনো লিংককৃত শিক্ষার্থী পাওয়া যায়নি।
      </div>
    );
  }

  const completedParas = hifzDashboard?.totalParasMemorized ?? 0;
  const progressPercent = Math.min(100, Math.round((completedParas / 30) * 100));
  const latestRecord = hifzDashboard?.recentRecords?.[0];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-800 to-teal-900 text-white p-5 rounded-2xl shadow-md flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <span className="text-2xl block mb-1">🕌</span>
          <h1 className="text-lg sm:text-xl font-bold">
            মাদরাসা ও হিফজ অভিভাবক পোর্টাল (Tahfeez Portal)
          </h1>
          <p className="text-xs text-emerald-200 mt-0.5">
            শিক্ষার্থী: <strong>{activeChild.nameBn || 'সন্তান'}</strong> | রোল:{' '}
            {activeChild.roll || '-'}
          </p>
        </div>

        <div>
          <HijriDateToggle showToggle={false} />
        </div>
      </div>

      {pageError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm">
          ⚠️ {pageError}
        </div>
      )}

      {actionError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm">
          ⚠️ {actionError}
        </div>
      )}

      {actionFeedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-medium">
          ✅ {actionFeedback}
        </div>
      )}

      {/* 1. OUTPASS CONFIRMATION NOTICE (Strict Guardian Action Required) */}
      <div className="bg-white p-5 rounded-2xl border-2 border-emerald-300 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <span>🚪</span> হোস্টেল আউটপাস অনুমোদন অনুরোধ (Hostel Outpass Approval)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              কঠোর নিরাপত্তা প্রটোকল: আপনার সম্মতি ছাড়া হোস্টেল সুপার কোনো শিক্ষার্থীকে বাইরে যাওয়ার অনুমতি
              প্রদান করেন না।
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
              অভিভাবক যাচাই
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsOutpassModalOpen(true)}
              className="text-xs"
            >
              + আউটপাস আবেদন
            </Button>
          </div>
        </div>

        {outpassRequests.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
            বর্তমানে কোনো অপেক্ষমাণ আউটপাস অনুরোধ নেই। প্রয়োজনে উপরের বাটন থেকে নতুন আউটপাস আবেদন করুন।
          </div>
        ) : (
          <div className="space-y-3">
            {outpassRequests.map((outpass) => (
              <div
                key={outpass.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
              >
                <div className="text-xs space-y-1">
                  <p>
                    <strong>কারণ:</strong> <span className="text-slate-800">{outpass.reason}</span>
                  </p>
                  <p>
                    <strong>গন্তব্য:</strong>{' '}
                    <span className="text-slate-800">{outpass.destination}</span>
                  </p>
                  <p className="text-slate-500">
                    প্রস্থান: {formatDateTimeBn(outpass.outTimeExpected)} | ফেরা:{' '}
                    {formatDateTimeBn(outpass.returnTimeExpected)}
                  </p>
                </div>

                <div>
                  {outpass.status === 'REQUESTED' && (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        isLoading={busyOutpassId === outpass.id}
                        onClick={() => void handleConfirmOutpass(outpass.id)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-xs"
                      >
                        ✓ আউটপাস নিশ্চিত করুন
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        isLoading={busyOutpassId === outpass.id}
                        onClick={() => void handleRejectOutpass(outpass.id)}
                        className="text-xs"
                      >
                        প্রত্যাখ্যান
                      </Button>
                    </div>
                  )}

                  {outpass.status === 'GUARDIAN_CONFIRMED' && (
                    <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
                      ✓ আপনি সম্মতি প্রদান করেছেন (সুপারের অনুমোদনের অপেক্ষায়)
                    </span>
                  )}

                  {outpass.status === 'APPROVED' && (
                    <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
                      ✓ অনুমোদিত
                    </span>
                  )}

                  {outpass.status === 'REJECTED' && (
                    <span className="bg-rose-100 text-rose-800 text-xs font-bold px-3 py-1 rounded-full">
                      ✕ আউটপাসটি বাতিল করা হয়েছে
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. HIFZ DAILY PROGRESS CARD */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <span>📖</span> সন্তানের হিফজুল কুরআন অগ্রগতি ও তেলাওয়াত রেকর্ড
          </h2>
          <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded">
            পারা {completedParas} / ৩০
          </span>
        </div>

        {isLoadingData ? (
          <p className="text-xs text-slate-500 py-4 text-center">হিফজ অগ্রগতি লোড হচ্ছে...</p>
        ) : !hifzDashboard ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
            এই শিক্ষার্থীর কোনো হিফজ রেকর্ড এখনও পাওয়া যায়নি।
          </div>
        ) : (
          <>
            {/* Progress Bar */}
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-slate-600">কুরআনুল কারীম মুখস্থ অগ্রগতি</span>
                <span className="text-emerald-700 font-bold">{progressPercent}% সম্পন্ন</span>
              </div>
              <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                ></div>
              </div>
            </div>

            {/* Daily Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50">
                <span className="text-[11px] font-bold text-emerald-800 block mb-1">
                  ১. আজকের ছবক (নতুন পড়া):
                </span>
                <p className="font-semibold text-slate-800">{formatSabaq(latestRecord)}</p>
              </div>

              <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/50">
                <span className="text-[11px] font-bold text-blue-800 block mb-1">
                  ২. ছবকী (সাম্প্রতিক রিভিশন):
                </span>
                <p className="font-semibold text-slate-800">{formatSabqi(latestRecord)}</p>
              </div>

              <div className="p-3 rounded-xl border border-indigo-200 bg-indigo-50/50">
                <span className="text-[11px] font-bold text-indigo-800 block mb-1">
                  ৩. মঞ্জিল (পুরাতন দোর):
                </span>
                <p className="font-semibold text-slate-800">{formatManzil(latestRecord)}</p>
              </div>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
              <p>
                <strong>উস্তাদের সার্বিক মন্তব্য:</strong>{' '}
                <span className="text-slate-700">
                  {latestRecord?.teacherRemarks || 'কোনো মন্তব্য যুক্ত করা হয়নি।'}
                </span>
              </p>
            </div>
          </>
        )}
      </div>

      {/* 3. HOSTEL NOTICES & UPDATES */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <span>📢</span> ছাত্রাবাস ও আবাসিক নোটিশবোর্ড (Hostel Notices)
        </h2>

        {isLoadingData ? (
          <p className="text-xs text-slate-500 py-4 text-center">নোটিশ লোড হচ্ছে...</p>
        ) : hostelNotices.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
            কোনো প্রকাশিত নোটিশ পাওয়া যায়নি।
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {hostelNotices.map((notice) => (
              <div key={notice.id} className="py-3 space-y-1 text-xs">
                <div className="flex justify-between items-center gap-2">
                  <h4 className="font-bold text-slate-800">{notice.title}</h4>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {formatDateBn(notice.publishedAt || notice.createdAt)}
                  </span>
                </div>
                <p className="text-slate-600">{notice.body}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Outpass Modal */}
      {isOutpassModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsOutpassModalOpen(false)}
          title="নতুন হোস্টেল আউটপাস আবেদন"
          description="হোস্টেল থেকে সাময়িক ছুটির জন্য বিস্তারিত তথ্য প্রদান করুন।"
        >
          <form onSubmit={(e) => void handleCreateOutpass(e)} className="space-y-3">
            <Input
              label="ছুটির কারণ *"
              value={outpassReason}
              onChange={(e) => setOutpassReason(e.target.value)}
              placeholder="যেমন: পারিবারিক অনুষ্ঠান"
              required
            />
            <Input
              label="গন্তব্য *"
              value={outpassDestination}
              onChange={(e) => setOutpassDestination(e.target.value)}
              placeholder="যেমন: নিজ বাসা"
              required
            />
            <Input
              label="প্রস্থানের সময় *"
              type="datetime-local"
              value={outTimeExpected}
              onChange={(e) => setOutTimeExpected(e.target.value)}
              required
            />
            <Input
              label="ফেরার সম্ভাব্য সময় *"
              type="datetime-local"
              value={returnTimeExpected}
              onChange={(e) => setReturnTimeExpected(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={() => setIsOutpassModalOpen(false)}>
                বাতিল
              </Button>
              <Button type="submit" variant="primary" isLoading={isCreatingOutpass}>
                আবেদন জমা দিন
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';

interface PickupPerson {
  id: string;
  studentId: string;
  name: string;
  relationship: string;
  phoneDecrypted: string;
  isBlocked?: boolean;
  isActive?: boolean;
}

interface DiaryMeals {
  breakfast?: string | null;
  lunch?: string | null;
  snacks?: string | null;
  waterIntakeOz?: number | null;
}

interface DiaryNap {
  startTime?: string | null;
  endTime?: string | null;
  durationMinutes?: number | null;
  quality?: 'RESTFUL' | 'RESTLESS' | 'DID_NOT_SLEEP' | null;
}

interface DiaryToilet {
  pottyCount?: number | null;
  diaperChangeCount?: number | null;
  accidents?: number | null;
  notes?: string | null;
}

interface DailyDiaryEntry {
  id: string;
  entryDate: string;
  meals?: DiaryMeals | null;
  nap?: DiaryNap | null;
  mood?: string | null;
  toilet?: DiaryToilet | null;
  activities?: string[] | null;
  noteToParents?: string | null;
  itemsNeeded?: string | null;
}

interface MediaItem {
  id: string;
  mediaType: 'IMAGE' | 'VIDEO';
  caption?: string | null;
  signedUrl: string;
  createdAt: string;
}

interface PickupOtpResponse {
  tokenId: string;
  code: string;
  expiresAt: string;
}

function formatMeals(meals?: DiaryMeals | null): string {
  if (!meals) return 'তথ্য নেই';
  const parts: string[] = [];
  if (meals.breakfast) parts.push(`নাশতা: ${meals.breakfast}`);
  if (meals.lunch) parts.push(`দুপুর: ${meals.lunch}`);
  if (meals.snacks) parts.push(`টিফিন: ${meals.snacks}`);
  if (typeof meals.waterIntakeOz === 'number') parts.push(`পানি: ${meals.waterIntakeOz} আউন্স`);
  return parts.length > 0 ? parts.join(' | ') : 'তথ্য নেই';
}

function formatNap(nap?: DiaryNap | null): string {
  if (!nap) return 'তথ্য নেই';
  const qualityMap: Record<string, string> = {
    RESTFUL: 'শান্তিপূর্ণ ঘুম',
    RESTLESS: 'অস্থির ঘুম',
    DID_NOT_SLEEP: 'ঘুমায়নি',
  };
  const parts: string[] = [];
  if (nap.quality) parts.push(qualityMap[nap.quality] ?? nap.quality);
  if (typeof nap.durationMinutes === 'number') parts.push(`${nap.durationMinutes} মি.`);
  if (nap.startTime && nap.endTime) parts.push(`(${nap.startTime} - ${nap.endTime})`);
  return parts.length > 0 ? parts.join(' ') : 'তথ্য নেই';
}

function formatToilet(toilet?: DiaryToilet | null): string {
  if (!toilet) return 'তথ্য নেই';
  const parts: string[] = [];
  if (typeof toilet.pottyCount === 'number') parts.push(`পটি: ${toilet.pottyCount} বার`);
  if (typeof toilet.diaperChangeCount === 'number') {
    parts.push(`ডায়াপার পরিবর্তন: ${toilet.diaperChangeCount} বার`);
  }
  if (typeof toilet.accidents === 'number' && toilet.accidents > 0) {
    parts.push(`দুর্ঘটনা: ${toilet.accidents} বার`);
  }
  if (toilet.notes) parts.push(toilet.notes);
  return parts.length > 0 ? parts.join(' | ') : 'স্বাভাবিক';
}

function formatDateBn(isoDate: string): string {
  try {
    return new Date(isoDate).toLocaleDateString('bn-BD', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

export default function GuardianKgPortalPage() {
  const { activeChild, isLoading: isChildLoading } = usePortalChild();

  // Loading & error states
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // 1. Consent State
  const [hasMediaConsent, setHasMediaConsent] = useState(true);
  const [isUpdatingConsent, setIsUpdatingConsent] = useState(false);

  // 2. Pickup Code Generator & Countdown Timer (10 minutes)
  const [activeOtp, setActiveOtp] = useState<string | null>(null);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [isGeneratingOtp, setIsGeneratingOtp] = useState(false);

  // 3. Authorized Pickup List
  const [pickupList, setPickupList] = useState<PickupPerson[]>([]);
  const [isAddPersonModalOpen, setIsAddPersonModalOpen] = useState(false);
  const [isSubmittingPerson, setIsSubmittingPerson] = useState(false);
  const [removingPersonId, setRemovingPersonId] = useState<string | null>(null);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonRelation, setNewPersonRelation] = useState('');
  const [newPersonPhone, setNewPersonPhone] = useState('');

  // 4. Diary Feed
  const [diaryFeed, setDiaryFeed] = useState<DailyDiaryEntry[]>([]);

  // 5. Photos (Signed URLs, No Right-Click, No Caching)
  const [childPhotos, setChildPhotos] = useState<MediaItem[]>([]);

  const loadKgData = useCallback(async (studentId: string) => {
    setIsLoadingData(true);
    setPageError(null);

    const [pickupsRes, diaryRes, mediaRes] = await Promise.allSettled([
      apiClient.get<PickupPerson[]>(`/api/v1/kg/pickup/authorized/students/${studentId}`),
      apiClient.get<DailyDiaryEntry[]>(`/api/v1/kg/diary?studentId=${studentId}`),
      apiClient.get<MediaItem[]>(`/api/v1/kg/media/students/${studentId}`),
    ]);

    const errors: string[] = [];

    if (pickupsRes.status === 'fulfilled') {
      setPickupList(Array.isArray(pickupsRes.value) ? pickupsRes.value : []);
    } else {
      setPickupList([]);
      const err = pickupsRes.reason;
      if (err instanceof ApiClientError && err.status !== 404) {
        errors.push(err.userMessage);
      }
    }

    if (diaryRes.status === 'fulfilled') {
      setDiaryFeed(Array.isArray(diaryRes.value) ? diaryRes.value : []);
    } else {
      setDiaryFeed([]);
      const err = diaryRes.reason;
      if (err instanceof ApiClientError && err.status !== 404) {
        errors.push(err.userMessage);
      }
    }

    if (mediaRes.status === 'fulfilled') {
      const items = Array.isArray(mediaRes.value) ? mediaRes.value : [];
      setChildPhotos(items);
      if (items.length > 0) {
        setHasMediaConsent(true);
      }
    } else {
      setChildPhotos([]);
      const err = mediaRes.reason;
      if (err instanceof ApiClientError && err.status !== 404) {
        errors.push(err.userMessage);
      }
    }

    if (errors.length > 0) {
      setPageError(errors[0] ?? 'কেজি পোর্টালের তথ্য লোড করতে সমস্যা হয়েছে।');
    }

    setIsLoadingData(false);
  }, []);

  useEffect(() => {
    if (!activeChild?.id) {
      setPickupList([]);
      setDiaryFeed([]);
      setChildPhotos([]);
      setActiveOtp(null);
      setOtpSecondsLeft(0);
      return;
    }
    void loadKgData(activeChild.id);
  }, [activeChild?.id, loadKgData]);

  // OTP Countdown timer
  useEffect(() => {
    if (otpSecondsLeft <= 0) {
      if (activeOtp) setActiveOtp(null);
      return;
    }
    const timer = setInterval(() => {
      setOtpSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [otpSecondsLeft, activeOtp]);

  const handleGenerateOtp = async () => {
    if (!activeChild?.id) return;
    setIsGeneratingOtp(true);
    setActionError(null);
    setActionFeedback(null);
    try {
      const res = await apiClient.post<PickupOtpResponse>('/api/v1/kg/pickup/otp', {
        studentId: activeChild.id,
        personName: activeChild.guardianNameBn || activeChild.nameBn || 'অভিভাবক',
        tokenType: 'OTP_CODE',
      });
      setActiveOtp(res.code);
      const expiresMs = new Date(res.expiresAt).getTime() - Date.now();
      setOtpSecondsLeft(expiresMs > 0 ? Math.ceil(expiresMs / 1000) : 600);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'ওটিপি কোড জেনারেট করতে সমস্যা হয়েছে।',
      );
    } finally {
      setIsGeneratingOtp(false);
    }
  };

  const handleToggleConsent = async () => {
    if (!activeChild?.id) return;
    setIsUpdatingConsent(true);
    setActionError(null);
    setActionFeedback(null);
    try {
      if (hasMediaConsent) {
        await apiClient.post('/api/v1/kg/media/consent/revoke', {
          studentId: activeChild.id,
          revocationReason: 'অভিভাবক কর্তৃক পোর্টাল থেকে সম্মতি প্রত্যাহার',
        });
        setHasMediaConsent(false);
        setChildPhotos([]);
        setActionFeedback('ছবি শেয়ারিং সম্মতি সফলভাবে প্রত্যাহার করা হয়েছে।');
      } else {
        await apiClient.post('/api/v1/kg/media/consent', {
          studentId: activeChild.id,
          consentGiven: true,
        });
        setHasMediaConsent(true);
        setActionFeedback('ছবি শেয়ারিং সম্মতি সফলভাবে সক্রিয় করা হয়েছে।');
        const media = await apiClient
          .get<MediaItem[]>(`/api/v1/kg/media/students/${activeChild.id}`)
          .catch(() => []);
        setChildPhotos(Array.isArray(media) ? media : []);
      }
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'সম্মতি আপডেট করতে সমস্যা হয়েছে।',
      );
    } finally {
      setIsUpdatingConsent(false);
    }
  };

  const handleAddPickupPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild?.id || !newPersonName.trim() || !newPersonPhone.trim()) return;
    setIsSubmittingPerson(true);
    setActionError(null);
    setActionFeedback(null);
    try {
      const created = await apiClient.post<PickupPerson>('/api/v1/kg/pickup/authorized', {
        studentId: activeChild.id,
        name: newPersonName.trim(),
        relationship: newPersonRelation.trim() || 'অভিভাবক',
        phone: newPersonPhone.trim(),
      });
      setPickupList((prev) => [created, ...prev]);
      setNewPersonName('');
      setNewPersonRelation('');
      setNewPersonPhone('');
      setIsAddPersonModalOpen(false);
      setActionFeedback('অনুমোদিত পিকআপ ব্যক্তি সফলভাবে যুক্ত করা হয়েছে।');
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError
          ? err.userMessage
          : 'অনুমোদিত ব্যক্তি যুক্ত করতে সমস্যা হয়েছে। সঠিক মোবাইল নম্বর (01XXXXXXXXX) দিন।',
      );
    } finally {
      setIsSubmittingPerson(false);
    }
  };

  const handleRemovePickupPerson = async (id: string) => {
    if (!confirm('আপনি কি এই ব্যক্তিকে অনুমোদিত তালিকা থেকে অপসারণ করতে চান?')) return;
    setRemovingPersonId(id);
    setActionError(null);
    setActionFeedback(null);
    try {
      await apiClient.put(`/api/v1/kg/pickup/authorized/${id}`, { isActive: false });
      setPickupList((prev) => prev.filter((p) => p.id !== id));
      setActionFeedback('অনুমোদিত তালিকা থেকে ব্যক্তিকে অপসারণ করা হয়েছে।');
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError ? err.userMessage : 'ব্যক্তিকে তালিকা থেকে অপসারণ করা যায়নি।',
      );
    } finally {
      setRemovingPersonId(null);
    }
  };

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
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

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white p-5 rounded-2xl shadow-md flex justify-between items-center">
        <div>
          <span className="text-2xl block mb-1">🧸</span>
          <h1 className="text-lg sm:text-xl font-bold">
            কেজি ও শিশু বিকাশ পোর্টাল (KG Guardian Hub)
          </h1>
          <p className="text-xs text-amber-100 mt-0.5">
            শিক্ষার্থী: <strong>{activeChild.nameBn || 'সন্তান'}</strong> | রোল:{' '}
            {activeChild.roll || '-'}
          </p>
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

      {/* 1. ONE-TIME PICKUP CODE GENERATOR (Critical Safety) */}
      <div className="bg-white p-5 rounded-2xl border-2 border-amber-300 shadow-sm space-y-3">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <span>🔑</span> ওটিপি পিকআপ কোড জেনারেটর (Gate Pickup Token)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ছুটির সময় সন্তানকে নিরাপদে গ্রহণের জন্য গেইট কিপারকে এই কোডটি দেখান। কোডটি একবারের জন্য
              প্রযোজ্য এবং ১০ মিনিট পর স্বয়ংক্রিয় বাতিল হয়ে যায়।
            </p>
          </div>
          <span className="text-[11px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
            সিঙ্গেল-ইউজ
          </span>
        </div>

        {activeOtp && otpSecondsLeft > 0 ? (
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <span className="text-xs text-slate-500 font-semibold block">আপনার ওটিপি কোড:</span>
              <span className="text-3xl font-black font-mono tracking-widest text-slate-900">
                {activeOtp}
              </span>
            </div>
            <div className="text-center sm:text-right">
              <span className="text-xs text-slate-500 block">মেয়াদ বাকি:</span>
              <span className="text-lg font-bold font-mono text-rose-600 animate-pulse">
                ⏱️ {formatCountdown(otpSecondsLeft)}
              </span>
            </div>
          </div>
        ) : (
          <div className="pt-1">
            <Button
              type="button"
              variant="primary"
              onClick={() => void handleGenerateOtp()}
              isLoading={isGeneratingOtp}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
            >
              ⚡ নতুন পিকআপ ওটিপি জেনারেট করুন (১০ মিনিট মেয়াদ)
            </Button>
          </div>
        )}
      </div>

      {/* 2. MEDIA CONSENT TOGGLE (Privacy Control) */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <span>📷</span> ক্লাস ছবি শেয়ারিং সম্মতি (Media Consent Setting)
          </h2>
          <p className="text-xs text-slate-500">
            আপনি কি স্কুলের অভ্যন্তরীণ ক্লাস অ্যালবামে আপনার সন্তানের ছবি অন্তর্ভুক্ত করার সম্মতি দিচ্ছেন? অসম্মতি
            জানালে সন্তানকে ছবিতে ট্যাগ করা সম্পূর্ণ নিষিদ্ধ হবে।
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-full ${
              hasMediaConsent ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
            }`}
          >
            {hasMediaConsent ? '✓ সম্মতি সক্রিয়' : '⛔ সম্মতি প্রত্যাহারকৃত'}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleToggleConsent()}
            isLoading={isUpdatingConsent}
            className="text-xs"
          >
            {hasMediaConsent ? 'সম্মতি প্রত্যাহার করুন' : 'সম্মতি প্রদান করুন'}
          </Button>
        </div>
      </div>

      {/* 3. AUTHORIZED PICKUP PERSONS MANAGEMENT */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <span>👥</span> অনুমোদিত পিকআপ ব্যক্তি তালিকা (Authorized Pickups)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              আপনার অনুপস্থিতিতে যারা সন্তানকে স্কুল থেকে নিতে পারেন তাঁদের তালিকা।
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsAddPersonModalOpen(true)}
            className="text-xs"
          >
            + নতুন ব্যক্তি যোগ করুন
          </Button>
        </div>

        {isLoadingData ? (
          <p className="text-xs text-slate-500 py-4 text-center">অনুমোদিত তালিকা লোড হচ্ছে...</p>
        ) : pickupList.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
            এখনও কোনো অনুমোদিত পিকআপ ব্যক্তি যুক্ত করা হয়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pickupList.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex justify-between items-center text-xs"
              >
                <div>
                  <p className="font-bold text-slate-800">{p.name}</p>
                  <p className="text-slate-500">
                    সম্পর্ক: {p.relationship} | ফোন: {p.phoneDecrypted}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={removingPersonId === p.id}
                  onClick={() => void handleRemovePickupPerson(p.id)}
                  className="text-rose-600 hover:text-rose-800 font-semibold text-[11px] disabled:opacity-50"
                >
                  {removingPersonId === p.id ? 'মুছছে...' : 'মুছুন'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. DAILY DIARY FEED */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <span>📝</span> আজকের ডায়েরি ও ক্লাসরুম আপডেট (Daily Feed)
        </h2>

        {isLoadingData ? (
          <p className="text-xs text-slate-500 py-4 text-center">ডায়েরি আপডেট লোড হচ্ছে...</p>
        ) : diaryFeed.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
            কোনো দৈনিক ডায়েরি আপডেট পাওয়া যায়নি।
          </div>
        ) : (
          diaryFeed.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-3"
            >
              <div className="flex justify-between items-center border-b border-amber-200/60 pb-2">
                <span className="text-xs font-bold text-amber-900">
                  {formatDateBn(item.entryDate)}
                </span>
                {item.mood && (
                  <span className="text-xs font-semibold text-slate-700">{item.mood}</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 font-medium">খাবার:</span>
                  <p className="font-bold text-slate-800">{formatMeals(item.meals)}</p>
                </div>
                <div>
                  <span className="text-slate-500 font-medium">ঘুম:</span>
                  <p className="font-bold text-slate-800">{formatNap(item.nap)}</p>
                </div>
              </div>

              <div className="text-xs space-y-1">
                <p>
                  <strong>টয়লেট ও পরিচ্ছন্নতা:</strong> {formatToilet(item.toilet)}
                </p>
                {item.activities && item.activities.length > 0 && (
                  <p>
                    <strong>আজকের কার্যক্রম:</strong> {item.activities.join(', ')}
                  </p>
                )}
                {item.noteToParents && (
                  <p className="text-slate-800">
                    <strong>শিক্ষকের মন্তব্য:</strong> {item.noteToParents}
                  </p>
                )}
                {item.itemsNeeded && (
                  <p className="text-rose-700 font-semibold bg-rose-50 p-2 rounded border border-rose-200">
                    ⚠️ <strong>বাসা থেকে যা আনতে হবে:</strong> {item.itemsNeeded}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* 5. CHILD PHOTOS (Signed URLs, No Right Click) */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <span>🖼️</span> সন্তানের স্মৃতি ও ফটো গ্যালারি (Child Photos)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            নিরাপত্তা বৈশিষ্ট্য: স্বাক্ষরযুক্ত ইউআরএল এবং ক্যাশ-মুক্ত পরিবেশন।
          </p>
        </div>

        {isLoadingData ? (
          <p className="text-xs text-slate-500 py-4 text-center">ফটো গ্যালারি লোড হচ্ছে...</p>
        ) : hasMediaConsent ? (
          childPhotos.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
              এখনও কোনো শেয়ারকৃত ছবি পাওয়া যায়নি।
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {childPhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="rounded-xl border border-slate-200 overflow-hidden shadow-xs"
                >
                  <div
                    onContextMenu={(e) => e.preventDefault()}
                    className="h-36 bg-slate-100 flex items-center justify-center select-none overflow-hidden"
                  >
                    {photo.mediaType === 'IMAGE' && photo.signedUrl ? (
                      <img
                        src={photo.signedUrl}
                        alt={photo.caption || 'সন্তানের ছবি'}
                        draggable={false}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-3xl text-slate-400">📷</span>
                    )}
                  </div>
                  <div className="p-3 bg-white">
                    <p className="text-xs font-bold text-slate-800">
                      {photo.caption || 'ক্লাস অ্যালবাম ছবি'}
                    </p>
                    <p className="text-[11px] text-slate-500">{formatDateBn(photo.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
            ছবি শেয়ারিং সম্মতি প্রত্যাহার করা রয়েছে বিধায় গ্যালারি লুকানো হয়েছে।
          </div>
        )}
      </div>

      {/* Add Person Modal */}
      {isAddPersonModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsAddPersonModalOpen(false)}
          title="অনুমোদিত পিকআপ ব্যক্তি যুক্ত করুন"
          description="স্কুল ছুটির পর শিশু গ্রহণের জন্য বিশ্বস্ত ব্যক্তির তথ্য প্রদান করুন।"
        >
          <form onSubmit={(e) => void handleAddPickupPerson(e)} className="space-y-3">
            <div>
              <Input
                label="ব্যক্তির পুরো নাম"
                value={newPersonName}
                onChange={(e) => setNewPersonName(e.target.value)}
                required
              />
            </div>
            <div>
              <Input
                label="সম্পর্ক (যেমন: মামা, খালা, বড় ভাই)"
                value={newPersonRelation}
                onChange={(e) => setNewPersonRelation(e.target.value)}
                required
              />
            </div>
            <div>
              <Input
                label="মোবাইল নম্বর"
                placeholder="01XXXXXXXXX"
                value={newPersonPhone}
                onChange={(e) => setNewPersonPhone(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddPersonModalOpen(false)}
              >
                বাতিল
              </Button>
              <Button type="submit" variant="primary" isLoading={isSubmittingPerson}>
                সংরক্ষণ করুন
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { Button } from '@/components/ui/button';
import { HijriDateToggle } from '@/components/madrasa/hijri-date-toggle';

export default function GuardianMadrasaPortalPage() {
  const { activeChild } = usePortalChild();

  // Outpass pending guardian confirmation
  const [outpassRequests, setOutpassRequests] = useState([
    {
      id: 'out-req-1',
      reason: 'পারিবারিক জরুরি অনুষ্ঠান ও ছুটির আবেদন',
      destination: 'নারায়ণগঞ্জ নিজ বাড়ি',
      outTime: '১৬ জানুয়ারি ২০২৫, সকাল ১০:০০',
      expectedReturnTime: '১৮ জানুয়ারি ২০২৫, বিকাল ০৫:০০',
      status: 'PENDING_GUARDIAN' as 'PENDING_GUARDIAN' | 'CONFIRMED' | 'REJECTED',
    },
  ]);

  // Daily Hifz log
  const [hifzProgress] = useState({
    completedParas: 18,
    currentPara: 19,
    currentSurah: 'সূরা আল-ফুরকান (سورة الفرقان)',
    currentAyah: 32,
    todaySabaq: 'পারা ১৯: আয়াত ২০-৩২ (তাজবীদ চমৎকার - ممتاز)',
    todaySabqi: 'পারা ১৮: ৫ পৃষ্ঠা রিভিশন (উত্তম - جيد جداً)',
    todayManzil: 'পারা ৫: পূর্ণ পারা মুখস্থ তেলাওয়াত (ভালো - جيد)',
    ustadRemarks: 'মাখরাজ ও গুন্নাহ সঠিক, ক্লাসে মনোযোগ চমৎকার ছিল।',
  });

  // Hostel notices
  const [hostelNotices] = useState([
    {
      id: 'not-1',
      title: 'রমাদানুল মুবারক প্রস্তুতি ও বিশেষ তারাবীহ নিয়মাবলী',
      date: '১৪ জানুয়ারি, ২০২৫',
      content: 'আসন্ন মাহে রমাদানে ছাত্রদের তাহাজ্জুদ, সেহরি ও খতমে তারাবীহর বিশেষ সূচি কার্যকর হবে।',
    },
    {
      id: 'not-2',
      title: 'শীতকালীন স্বাস্থ্য সচেতনতা ও গরম পানির ব্যবস্থা',
      date: '১০ জানুয়ারি, ২০২৫',
      content: 'ছাত্রাবাসের সকল ওয়াশরুমে সকালের অজু ও গোসলের জন্য গিজারের ব্যবস্থা সচল রয়েছে।',
    },
  ]);

  const handleConfirmOutpass = (outpassId: string) => {
    if (confirm('আপনি কি এই আউটপাস অনুরোধটির সম্মতি দিচ্ছেন?')) {
      setOutpassRequests((prev) =>
        prev.map((o) => (o.id === outpassId ? { ...o, status: 'CONFIRMED' } : o)),
      );
    }
  };

  const handleRejectOutpass = (outpassId: string) => {
    if (confirm('আপনি কি এই আউটপাস অনুরোধটি বাতিল করতে চান?')) {
      setOutpassRequests((prev) =>
        prev.map((o) => (o.id === outpassId ? { ...o, status: 'REJECTED' } : o)),
      );
    }
  };

  const progressPercent = Math.round((hifzProgress.completedParas / 30) * 100);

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
            শিক্ষার্থী: <strong>{activeChild?.nameBn || 'সন্তান'}</strong> | রোল:{' '}
            {activeChild?.roll || 101}
          </p>
        </div>

        <div>
          <HijriDateToggle showToggle={false} />
        </div>
      </div>

      {/* 1. OUTPASS CONFIRMATION NOTICE (Strict Guardian Action Required) */}
      <div className="bg-white p-5 rounded-2xl border-2 border-emerald-300 shadow-sm space-y-4">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <span>🚪</span> হোস্টেল আউটপাস অনুমোদন অনুরোধ (Hostel Outpass Approval)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              কঠোর নিরাপত্তা প্রটোকল: আপনার সম্মতি ছাড়া হোস্টেল সুপার কোনো শিক্ষার্থীকে বাইরে যাওয়ার অনুমতি
              প্রদান করেন না।
            </p>
          </div>
          <span className="text-[11px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
            অভিভাবক যাচাই
          </span>
        </div>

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
                  প্রস্থান: {outpass.outTime} | ফেরা: {outpass.expectedReturnTime}
                </p>
              </div>

              <div>
                {outpass.status === 'PENDING_GUARDIAN' && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => handleConfirmOutpass(outpass.id)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-xs"
                    >
                      ✓ আউটপাস নিশ্চিত করুন
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => handleRejectOutpass(outpass.id)}
                      className="text-xs"
                    >
                      প্রত্যাখ্যান
                    </Button>
                  </div>
                )}

                {outpass.status === 'CONFIRMED' && (
                  <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
                    ✓ আপনি সম্মতি প্রদান করেছেন (সুপারের অনুমোদনের অপেক্ষায়)
                  </span>
                )}

                {outpass.status === 'REJECTED' && (
                  <span className="bg-rose-100 text-rose-800 text-xs font-bold px-3 py-1 rounded-full">
                    ✕ আপনি আউটপাসটি বাতিল করেছেন
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. HIFZ DAILY PROGRESS CARD */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <span>📖</span> সন্তানের হিফজুল কুরআন অগ্রগতি ও তেলাওয়াত রেকর্ড
          </h2>
          <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded">
            পারা {hifzProgress.completedParas} / ৩০
          </span>
        </div>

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
            <p className="font-semibold text-slate-800">{hifzProgress.todaySabaq}</p>
          </div>

          <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/50">
            <span className="text-[11px] font-bold text-blue-800 block mb-1">
              ২. ছবকী (সাম্প্রতিক রিভিশন):
            </span>
            <p className="font-semibold text-slate-800">{hifzProgress.todaySabqi}</p>
          </div>

          <div className="p-3 rounded-xl border border-indigo-200 bg-indigo-50/50">
            <span className="text-[11px] font-bold text-indigo-800 block mb-1">
              ৩. মঞ্জিল (পুরাতন দোর):
            </span>
            <p className="font-semibold text-slate-800">{hifzProgress.todayManzil}</p>
          </div>
        </div>

        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
          <p>
            <strong>উস্তাদের সার্বিক মন্তব্য:</strong>{' '}
            <span className="text-slate-700">{hifzProgress.ustadRemarks}</span>
          </p>
        </div>
      </div>

      {/* 3. HOSTEL NOTICES & UPDATES */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <span>📢</span> ছাত্রাবাস ও আবাসিক নোটিশবোর্ড (Hostel Notices)
        </h2>

        <div className="divide-y divide-slate-100">
          {hostelNotices.map((notice) => (
            <div key={notice.id} className="py-3 space-y-1 text-xs">
              <div className="flex justify-between items-center">
                <h4 className="font-bold text-slate-800">{notice.title}</h4>
                <span className="text-[11px] text-slate-400">{notice.date}</span>
              </div>
              <p className="text-slate-600">{notice.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

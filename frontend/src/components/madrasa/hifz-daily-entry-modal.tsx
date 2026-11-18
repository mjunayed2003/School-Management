'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

export type HifzQuality = 'MUMTAZ' | 'JAYYID_JIDDAN' | 'JAYYID' | 'MAQBOOL' | 'DAIF';

export interface DailyHifzData {
  studentId: string;
  studentName?: string;
  halaqaId?: string;
  recordDate: string;
  // Sabaq (New lesson)
  sabaqPara?: number;
  sabaqSurah?: string;
  sabaqSurahAr?: string;
  sabaqAyahStart?: number;
  sabaqAyahEnd?: number;
  sabaqRating: HifzQuality;
  // Sabqi (Recent revision)
  sabqiPara?: number;
  sabqiPages?: number;
  sabqiRating: HifzQuality;
  // Manzil (Old revision)
  manzilPara?: number;
  manzilRating: HifzQuality;
  // Remarks
  remarksBn?: string;
  remarksAr?: string;
}

export interface HifzDailyEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: DailyHifzData) => Promise<void> | void;
  studentId: string;
  studentName: string;
  halaqaName?: string;
  initialData?: Partial<DailyHifzData>;
}

const QUALITY_OPTIONS: Array<{ value: HifzQuality; label: string }> = [
  { value: 'MUMTAZ', label: 'ممتاز - ممتاز (Mumtaz / চমৎকার)' },
  { value: 'JAYYID_JIDDAN', label: 'جيد جداً - উত্তম (Jayyid Jiddan)' },
  { value: 'JAYYID', label: 'جيد - ভালো (Jayyid)' },
  { value: 'MAQBOOL', label: 'مقبول - গ্রহণযোগ্য (Maqbool)' },
  { value: 'DAIF', label: 'ضعيف - দুর্বল (Daif / পুনরাবৃত্তি প্রয়োজন)' },
];

export function HifzDailyEntryModal({
  isOpen,
  onClose,
  onSubmit,
  studentId,
  studentName,
  halaqaName = 'হিফজ হালকা ১ (উস্তাদ মাওলানা আব্দুর রহমান)',
  initialData,
}: HifzDailyEntryModalProps) {
  const [recordDate, setRecordDate] = useState(
    initialData?.recordDate || (new Date().toISOString().split('T')[0] ?? ''),
  );
  // Sabaq
  const [sabaqPara, setSabaqPara] = useState(initialData?.sabaqPara || 1);
  const [sabaqSurah, setSabaqSurah] = useState(initialData?.sabaqSurah || 'আল-বাকারা');
  const [sabaqSurahAr, setSabaqSurahAr] = useState(initialData?.sabaqSurahAr || 'سورة البقرة');
  const [sabaqAyahStart, setSabaqAyahStart] = useState(initialData?.sabaqAyahStart || 1);
  const [sabaqAyahEnd, setSabaqAyahEnd] = useState(initialData?.sabaqAyahEnd || 15);
  const [sabaqRating, setSabaqRating] = useState<HifzQuality>(initialData?.sabaqRating || 'MUMTAZ');

  // Sabqi
  const [sabqiPara, setSabqiPara] = useState(initialData?.sabqiPara || 1);
  const [sabqiPages, setSabqiPages] = useState(initialData?.sabqiPages || 2);
  const [sabqiRating, setSabqiRating] = useState<HifzQuality>(
    initialData?.sabqiRating || 'JAYYID_JIDDAN',
  );

  // Manzil
  const [manzilPara, setManzilPara] = useState(initialData?.manzilPara || 30);
  const [manzilRating, setManzilRating] = useState<HifzQuality>(
    initialData?.manzilRating || 'JAYYID',
  );

  // Remarks
  const [remarksBn, setRemarksBn] = useState(
    initialData?.remarksBn || 'মাখরাজ ও গুন্নাহ চমৎকার, তাজবীদ নিয়ম মেনে পড়েছে।',
  );
  const [remarksAr, setRemarksAr] = useState(
    initialData?.remarksAr || 'تلاوة ممتازة مع مراعاة قواعد التجويد',
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await onSubmit({
        studentId,
        studentName,
        recordDate,
        sabaqPara: Number(sabaqPara),
        sabaqSurah,
        sabaqSurahAr,
        sabaqAyahStart: Number(sabaqAyahStart),
        sabaqAyahEnd: Number(sabaqAyahEnd),
        sabaqRating,
        sabqiPara: Number(sabqiPara),
        sabqiPages: Number(sabqiPages),
        sabqiRating,
        manzilPara: Number(manzilPara),
        manzilRating,
        remarksBn,
        remarksAr,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'হিফজ দৈনিক রেকর্ড সংরক্ষণ ব্যর্থ হয়েছে।');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="দৈনিক হিফজ ও নাজেরা রেকর্ড (Daily Hifz Log)"
      description={`${studentName} | ${halaqaName}`}
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Date Row */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-emerald-50 border border-emerald-200 p-3 rounded-lg text-xs">
          <div>
            <p className="font-bold text-emerald-900">
              📖 ছবক, ছবকী ও মঞ্জিল নীতি (Daily Hifz Protocol):
            </p>
            <p className="text-emerald-800">
              দৈনিক নতুন পড়া (ছবক), সাম্প্রতিক রিভিশন (ছবকী) এবং পূর্ববর্তী রিভিশন (মঞ্জিল) যথাযথভাবে
              লিপিবদ্ধ করুন।
            </p>
          </div>
          <div className="w-full sm:w-44">
            <Input
              label="তারিখ"
              type="date"
              value={recordDate}
              onChange={(e) => setRecordDate(e.target.value)}
              required
            />
          </div>
        </div>

        {/* 1. SABAQ (New Lesson) */}
        <div className="border border-slate-200 rounded-xl p-3.5 bg-white shadow-sm space-y-3">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                ১. ছবক / নতুন পড়া (Sabaq - New Lesson)
              </h4>
            </div>
            <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
              الدرس الجديد
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <Input
                label="পারা নম্বর (Para)"
                type="number"
                min="1"
                max="30"
                value={sabaqPara}
                onChange={(e) => setSabaqPara(Number(e.target.value))}
                required
              />
            </div>
            <div>
              <Input
                label="সূরার নাম (বাংলা)"
                value={sabaqSurah}
                onChange={(e) => setSabaqSurah(e.target.value)}
                placeholder="আল-বাকারা"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                اسم السورة (العربية)
              </label>
              <input
                type="text"
                dir="rtl"
                value={sabaqSurahAr}
                onChange={(e) => setSabaqSurahAr(e.target.value)}
                placeholder="سورة البقرة"
                className="w-full text-right px-3 py-2 text-sm font-arabic border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Input
                label="আয়াত শুরু"
                type="number"
                min="1"
                value={sabaqAyahStart}
                onChange={(e) => setSabaqAyahStart(Number(e.target.value))}
                required
              />
              <Input
                label="আয়াত শেষ"
                type="number"
                min="1"
                value={sabaqAyahEnd}
                onChange={(e) => setSabaqAyahEnd(Number(e.target.value))}
                required
              />
            </div>
          </div>

          <div>
            <Select
              label="ছবকের মান ও তাজবীদ রেটিং (Sabaq Quality Rating)"
              value={sabaqRating}
              onChange={(e) => setSabaqRating(e.target.value as HifzQuality)}
              options={QUALITY_OPTIONS}
              required
            />
          </div>
        </div>

        {/* 2. SABQI (Recent Revision) */}
        <div className="border border-slate-200 rounded-xl p-3.5 bg-white shadow-sm space-y-3">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                ২. ছবকী / সাম্প্রতিক রিভিশন (Sabqi - Recent Revision)
              </h4>
            </div>
            <span className="text-[11px] font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
              المراجعة القريبة
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Input
                label="পারা নম্বর (Para)"
                type="number"
                min="1"
                max="30"
                value={sabqiPara}
                onChange={(e) => setSabqiPara(Number(e.target.value))}
                required
              />
            </div>
            <div>
              <Input
                label="পৃষ্ঠা সংখ্যা (Pages Reviewed)"
                type="number"
                min="1"
                max="20"
                value={sabqiPages}
                onChange={(e) => setSabqiPages(Number(e.target.value))}
                required
              />
            </div>
            <div>
              <Select
                label="ছবকী রেটিং (Sabqi Quality)"
                value={sabqiRating}
                onChange={(e) => setSabqiRating(e.target.value as HifzQuality)}
                options={QUALITY_OPTIONS}
                required
              />
            </div>
          </div>
        </div>

        {/* 3. MANZIL (Old Revision) */}
        <div className="border border-slate-200 rounded-xl p-3.5 bg-white shadow-sm space-y-3">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                ৩. মঞ্জিল / পুরাতন দোর (Manzil - Old Revision)
              </h4>
            </div>
            <span className="text-[11px] font-mono text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
              المراجعة البعيدة
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Input
                label="মঞ্জিল পারা নম্বর (Para)"
                type="number"
                min="1"
                max="30"
                value={manzilPara}
                onChange={(e) => setManzilPara(Number(e.target.value))}
                required
              />
            </div>
            <div>
              <Select
                label="মঞ্জিল রেটিং (Manzil Quality)"
                value={manzilRating}
                onChange={(e) => setManzilRating(e.target.value as HifzQuality)}
                options={QUALITY_OPTIONS}
                required
              />
            </div>
          </div>
        </div>

        {/* 4. Bilingual Remarks (Bangla & Arabic with RTL) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Textarea
              label="উস্তাদের মন্তব্য (বাংলা)"
              value={remarksBn}
              onChange={(e) => setRemarksBn(e.target.value)}
              rows={2}
              placeholder="তাজবীদ ও মাখরাজ সঠিক, মনোযোগ ভালো..."
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 text-right">
              ملاحظات الأستاذ (العربية)
            </label>
            <textarea
              dir="rtl"
              value={remarksAr}
              onChange={(e) => setRemarksAr(e.target.value)}
              rows={2}
              placeholder="تلاوة جيدة ومتقنة..."
              className="w-full text-right px-3 py-2 text-sm font-arabic border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Modal Buttons */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            বাতিল
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            হিফজ রেকর্ড সংরক্ষণ করুন
          </Button>
        </div>
      </form>
    </Modal>
  );
}

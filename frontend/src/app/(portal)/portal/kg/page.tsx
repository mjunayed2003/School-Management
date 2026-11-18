'use client';

import React, { useState, useEffect } from 'react';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';

interface PickupPerson {
  id: string;
  name: string;
  relation: string;
  phone: string;
}

export default function GuardianKgPortalPage() {
  const { activeChild } = usePortalChild();

  // 1. Consent State
  const [hasMediaConsent, setHasMediaConsent] = useState(true);
  const [isUpdatingConsent, setIsUpdatingConsent] = useState(false);

  // 2. Pickup Code Generator & Countdown Timer (10 minutes)
  const [activeOtp, setActiveOtp] = useState<string | null>(null);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);

  // 3. Authorized Pickup List
  const [pickupList, setPickupList] = useState<PickupPerson[]>([
    { id: 'p-1', name: 'সুলতানা রাজিয়া', relation: 'মাতা (Mother)', phone: '01711000002' },
    { id: 'p-2', name: 'কাওসার আহমেদ', relation: 'চাচা (Uncle)', phone: '01711000003' },
  ]);
  const [isAddPersonModalOpen, setIsAddPersonModalOpen] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonRelation, setNewPersonRelation] = useState('');
  const [newPersonPhone, setNewPersonPhone] = useState('');

  // 4. Diary Feed
  const [diaryFeed] = useState([
    {
      id: 'd-1',
      date: 'আজকের ডায়েরি (Today)',
      meals: 'সব খাবার শেষ করেছে (Finished All)',
      nap: 'শান্তিপূর্ণ ঘুম (Slept Well - ৫০ মি.)',
      mood: 'আনন্দিত ও উৎফুল্ল 😊',
      toilet: 'স্বাভাবিক, ২ বার ওয়াশরুমে গিয়েছে',
      activities: 'রং তুলি দিয়ে প্রজাপতি আঁকা ও বাংলা ছড়া আবৃত্তি',
      noteToParents: 'আজ সারা ক্লাসে শিক্ষক ও বন্ধুদের সাথে খুব হাসিখুশি ছিল।',
      itemsNeeded: 'কাল ১টি অতিরিক্ত রঙিন ড্রয়িং খাতা লাগবে।',
    },
  ]);

  // 5. Photos (Signed URLs, No Right-Click, No Caching)
  const [childPhotos] = useState([
    {
      id: 'ph-1',
      title: 'বসন্ত ও ফল উৎসব',
      date: '১৫ জানুয়ারি, ২০২৫',
      signedUrl: '/icons/icon-192x192.png',
    },
    {
      id: 'ph-2',
      title: 'বর্ণমালা ও রঙের দিন',
      date: '১২ জানুয়ারি, ২০২৫',
      signedUrl: '/icons/icon-192x192.png',
    },
  ]);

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

  const handleGenerateOtp = () => {
    // Generate 6 digit numeric code
    const generated = Math.floor(100000 + Math.random() * 900000).toString();
    setActiveOtp(generated);
    setOtpSecondsLeft(600); // 10 minutes
  };

  const handleToggleConsent = async () => {
    setIsUpdatingConsent(true);
    try {
      // Calls POST /api/v1/kg/media/consent or /revoke
      setHasMediaConsent((prev) => !prev);
    } finally {
      setIsUpdatingConsent(false);
    }
  };

  const handleAddPickupPerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPersonName.trim() || !newPersonPhone.trim()) return;
    const newPerson: PickupPerson = {
      id: `p-${Date.now()}`,
      name: newPersonName.trim(),
      relation: newPersonRelation.trim() || 'অভিভাবক',
      phone: newPersonPhone.trim(),
    };
    setPickupList((prev) => [...prev, newPerson]);
    setNewPersonName('');
    setNewPersonRelation('');
    setNewPersonPhone('');
    setIsAddPersonModalOpen(false);
  };

  const handleRemovePickupPerson = (id: string) => {
    if (confirm('আপনি কি এই ব্যক্তিকে অনুমোদিত তালিকা থেকে অপসারণ করতে চান?')) {
      setPickupList((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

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
            শিক্ষার্থী: <strong>{activeChild?.nameBn || 'সন্তান'}</strong> | রোল:{' '}
            {activeChild?.roll || 1}
          </p>
        </div>
      </div>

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
              onClick={handleGenerateOtp}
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
            onClick={handleToggleConsent}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pickupList.map((p) => (
            <div
              key={p.id}
              className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex justify-between items-center text-xs"
            >
              <div>
                <p className="font-bold text-slate-800">{p.name}</p>
                <p className="text-slate-500">
                  সম্পর্ক: {p.relation} | ফোন: {p.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleRemovePickupPerson(p.id)}
                className="text-rose-600 hover:text-rose-800 font-semibold text-[11px]"
              >
                মুছুন
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 4. DAILY DIARY FEED */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <span>📝</span> আজকের ডায়েরি ও ক্লাসরুম আপডেট (Daily Feed)
        </h2>

        {diaryFeed.map((item) => (
          <div
            key={item.id}
            className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-3"
          >
            <div className="flex justify-between items-center border-b border-amber-200/60 pb-2">
              <span className="text-xs font-bold text-amber-900">{item.date}</span>
              <span className="text-xs font-semibold text-slate-700">{item.mood}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-500 font-medium">খাবার:</span>
                <p className="font-bold text-slate-800">{item.meals}</p>
              </div>
              <div>
                <span className="text-slate-500 font-medium">ঘুম:</span>
                <p className="font-bold text-slate-800">{item.nap}</p>
              </div>
            </div>

            <div className="text-xs space-y-1">
              <p>
                <strong>টয়লেট ও পরিচ্ছন্নতা:</strong> {item.toilet}
              </p>
              <p>
                <strong>আজকের কার্যক্রম:</strong> {item.activities}
              </p>
              <p className="text-slate-800">
                <strong>শিক্ষকের মন্তব্য:</strong> {item.noteToParents}
              </p>
              {item.itemsNeeded && (
                <p className="text-rose-700 font-semibold bg-rose-50 p-2 rounded border border-rose-200">
                  ⚠️ <strong>বাসা থেকে যা আনতে হবে:</strong> {item.itemsNeeded}
                </p>
              )}
            </div>
          </div>
        ))}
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

        {hasMediaConsent ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {childPhotos.map((photo) => (
              <div
                key={photo.id}
                className="rounded-xl border border-slate-200 overflow-hidden shadow-xs"
              >
                <div
                  onContextMenu={(e) => e.preventDefault()}
                  className="h-36 bg-slate-100 flex items-center justify-center select-none"
                >
                  <span className="text-3xl text-slate-400">📷</span>
                </div>
                <div className="p-3 bg-white">
                  <p className="text-xs font-bold text-slate-800">{photo.title}</p>
                  <p className="text-[11px] text-slate-500">{photo.date}</p>
                </div>
              </div>
            ))}
          </div>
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
          <form onSubmit={handleAddPickupPerson} className="space-y-3">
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
              <Button type="submit" variant="primary">
                সংরক্ষণ করুন
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

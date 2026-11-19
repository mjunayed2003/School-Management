'use client';

import React, { useState } from 'react';

interface ComplaintTrackingResult {
  code: string;
  category: string;
  submittedAt: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  slaDeadline: string;
  isAnonymous: boolean;
  publicResolution?: string;
}

export default function PortalComplaintsPage() {
  const [activeTab, setActiveTab] = useState<'SUBMIT' | 'TRACK'>('SUBMIT');

  // Form State
  const [category, setCategory] = useState('ACADEMIC');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [_attachment, setAttachment] = useState<File | null>(null);
  const [generatedReceipt, setGeneratedReceipt] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Tracking State
  const [trackCodeInput, setTrackCodeInput] = useState('');
  const [trackResult, setTrackResult] = useState<ComplaintTrackingResult | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    setTimeout(() => {
      const receiptCode = `CMP-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      setGeneratedReceipt(receiptCode);
      setIsSubmitting(false);

      // Reset form
      setTitle('');
      setDescription('');
      setAttachment(null);
    }, 600);
  };

  const handleTrackQuery = (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackResult(null);

    const code = trackCodeInput.trim().toUpperCase();
    if (!code) return;

    if (code === 'CMP-2026-1001') {
      setTrackResult({
        code: 'CMP-2026-1001',
        category: 'শ্রেণিকক্ষ ও পরিকাঠামো (Facility)',
        submittedAt: '২০২৬-১১-১০',
        status: 'IN_PROGRESS',
        slaDeadline: '২০২৬-১১-১৭ (SLA: ৭ কার্যদিবস)',
        isAnonymous: true,
        publicResolution:
          'অভিযোগটি রক্ষণাবেক্ষণ বিভাগের নজরে আনা হয়েছে। ফ্যান ও লাইট মেরামতের কাজ প্রক্রিয়াধীন।',
      });
    } else if (code === 'CMP-2026-2002') {
      setTrackResult({
        code: 'CMP-2026-2002',
        category: 'একাডেমিক ও সিলেবাস',
        submittedAt: '২০২৬-১১-০৫',
        status: 'RESOLVED',
        slaDeadline: '২০২৬-১১-১২',
        isAnonymous: false,
        publicResolution:
          'বিষয়টি সংশ্লিষ্ট বিষয় শিক্ষকের সাথে আলোচনা করে সমাধান করা হয়েছে এবং অতিরিক্ত ক্লাস বরাদ্দ করা হয়েছে।',
      });
    } else if (generatedReceipt && code === generatedReceipt) {
      setTrackResult({
        code: generatedReceipt,
        category: category,
        submittedAt: new Date().toLocaleDateString('bn-BD'),
        status: 'OPEN',
        slaDeadline: '৩ কার্যদিবস',
        isAnonymous: isAnonymous,
        publicResolution: 'অভিযোগটি সংশ্লিষ্ট তদন্ত কর্মকর্তার নিকট পাঠানো হয়েছে।',
      });
    } else {
      setTrackError('প্রদত্ত ট্র্যাকিং কোড দিয়ে কোনো অভিযোগ বা পরামর্শ খুঁজে পাওয়া যায়নি।');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          অভিযোগ ও পরামর্শ প্রতিকার সেল
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          ক্যাম্পাসের সার্বিক পরিবেশ উন্নয়ন ও যে কোনো সমস্যার সমাধানে সম্পূর্ণ গোপনীয়তা বজায় রেখে মতামত
          জানান
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center space-x-2 rtl:space-x-reverse border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('SUBMIT')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'SUBMIT'
              ? 'bg-brand-primary text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          নতুন অভিযোগ / পরামর্শ দাখিল
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('TRACK')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'TRACK'
              ? 'bg-brand-primary text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          রসিদ কোড দিয়ে স্ট্যাটাস ট্র্যাকিং
        </button>
      </div>

      {/* Tab 1: Submit */}
      {activeTab === 'SUBMIT' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5 max-w-2xl">
          {generatedReceipt && (
            <div className="p-4 bg-emerald-50 border-2 border-emerald-500 rounded-xl space-y-2">
              <h2 className="text-sm font-bold text-emerald-900">
                ✓ আপনার আবেদনটি সফলভাবে দাখিল হয়েছে!
              </h2>
              <p className="text-xs text-emerald-800">
                আপনার গোপনীয় ট্র্যাকিং রসিদ কোড:{' '}
                <strong className="text-base font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-300">
                  {generatedReceipt}
                </strong>
              </p>
              <p className="text-[11px] text-emerald-700">
                এই কোডটি সংরক্ষণ করুন। পরবর্তীতে কোনো লগইন ছাড়াই &ldquo;রসিদ কোড দিয়ে স্ট্যাটাস
                ট্র্যাকিং&rdquo; ট্যাব থেকে অগ্রগতির অবস্থা জানতে পারবেন।
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                বিষয় বা ক্যাটাগরি *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="ACADEMIC">একাডেমিক ও পাঠদান সংক্রান্ত</option>
                <option value="FACILITY">শ্রেণিকক্ষ, পানি, ওয়াশরুম ও পরিকাঠামো</option>
                <option value="DISCIPLINE">শৃঙ্খলা, হয়রানি বা বুলিং অভিযোগ</option>
                <option value="FINANCE">ফি ও আর্থিক হিসাব সংক্রান্ত</option>
                <option value="FOOD_HOSTEL">খাবার, ক্যান্টিন বা ছাত্রাবাস</option>
                <option value="SUGGESTION">ক্যাম্পাস উন্নয়নের সাধারণ পরামর্শ</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                শিরোনাম বা সারসংক্ষেপ *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="সংক্ষেপে অভিযোগ বা পরামর্শের মূল কথা লিখুন..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                বিস্তারিত বিবরণ *
              </label>
              <textarea
                rows={5}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="ঘটনাক্রম, স্থান, সময় ও বিস্তারিত তথ্য বিশদভাবে লিখুন..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                সংযুক্ত প্রমাণক (ঐচ্ছিক, PDF/JPG/PNG)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setAttachment(e.target.files[0]);
                  }
                }}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700"
              />
            </div>

            {/* Anonymous Toggle */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="h-4 w-4 text-brand-primary rounded"
                />
                <span className="text-xs font-bold text-slate-800">
                  সম্পূর্ণ বেনামে (Anonymous) দাখিল করতে চাই
                </span>
              </label>
              <p className="text-[11px] text-slate-500 pl-6">
                বেনামে দাখিল করলে আপনার কোনো নাম, রোল বা অ্যাকাউন্ট বিবরণ ডাটাবেজে রেকর্ড করা হবে না।
                তদন্তকারী কেবল রসিদ কোড ও আপনার জমা দেওয়া বিবরণ দেখতে পাবেন।
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-brand-primary text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-brand-primary/90 disabled:opacity-50 transition-all shadow-xs"
              >
                {isSubmitting ? 'দাখিল হচ্ছে...' : 'আবেদন দাখিল করুন'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 2: Tracking */}
      {activeTab === 'TRACK' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5 max-w-2xl">
          <form onSubmit={handleTrackQuery} className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              আপনার অভিযোগের গোপন ট্র্যাকিং কোড দিন (যেমন: CMP-2026-1001)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={trackCodeInput}
                onChange={(e) => setTrackCodeInput(e.target.value)}
                placeholder="CMP-2026-XXXX"
                className="flex-1 px-4 py-2 border border-slate-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-brand-primary"
              />
              <button
                type="submit"
                className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-slate-800"
              >
                অনুসন্ধান
              </button>
            </div>
          </form>

          {trackError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl font-medium">
              ✕ {trackError}
            </div>
          )}

          {trackResult && (
            <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="font-mono font-bold text-sm text-slate-900">
                  {trackResult.code}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                    trackResult.status === 'RESOLVED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : trackResult.status === 'IN_PROGRESS'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {trackResult.status === 'RESOLVED'
                    ? 'নিষ্পত্তি হয়েছে'
                    : trackResult.status === 'IN_PROGRESS'
                      ? 'তদন্ত প্রক্রিয়াধীন'
                      : 'অপেক্ষমাণ'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-600">
                <p>
                  <strong>ক্যাটাগরি:</strong> {trackResult.category}
                </p>
                <p>
                  <strong>দাখিলের তারিখ:</strong> {trackResult.submittedAt}
                </p>
                <p>
                  <strong>ধরণ:</strong> {trackResult.isAnonymous ? 'বেনামী (Anonymous)' : 'চিহ্নিত'}
                </p>
                <p>
                  <strong>SLA সময়সীমা:</strong> {trackResult.slaDeadline}
                </p>
              </div>

              {trackResult.publicResolution && (
                <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1 mt-2">
                  <span className="font-bold text-slate-800">কর্তৃপক্ষের সমাধান / সিদ্ধান্ত:</span>
                  <p className="text-slate-700 leading-relaxed">{trackResult.publicResolution}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

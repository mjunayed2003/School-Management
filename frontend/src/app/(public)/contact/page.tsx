'use client';

import React, { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';

interface ContactInfo {
  phone: string | null;
  email: string | null;
  address: string | null;
  addressBn: string | null;
  officeHours: string | null;
  mapEmbedUrl: string | null;
  socialLinks: Record<string, string> | null;
}

const FALLBACK_PLATFORM_CONTACT: ContactInfo = {
  phone: '+880 1700-000000',
  email: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@softdhara.com',
  address: 'Road #11, Banani, Dhaka-1213, Bangladesh',
  addressBn: 'বাড়ি #৪৫, রোড #১১, বনানী, ঢাকা-১২১৩, বাংলাদেশ',
  officeHours: 'রবিবার - বৃহস্পতিবার (সকাল ৯:০০ - সন্ধ্যা ৬:০০)',
  mapEmbedUrl: null,
  socialLinks: null,
};

export default function PublicContactPage() {
  const [contact, setContact] = useState<ContactInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<ContactInfo>('/api/cms/public/contact')
      .then((res) => setContact(res || FALLBACK_PLATFORM_CONTACT))
      .catch(() => setContact(FALLBACK_PLATFORM_CONTACT))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-slate-500">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-brand-primary border-t-transparent mb-4" />
        <p>যোগাযোগ তথ্য লোড হচ্ছে...</p>
      </div>
    );
  }

  const effectiveContact = contact || FALLBACK_PLATFORM_CONTACT;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <header className="text-center max-w-2xl mx-auto mb-12">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-3">
          আমাদের সাথে যোগাযোগ
        </h1>
        <p className="text-slate-600 text-sm">
          যেকোনো তথ্য, পরামর্শ বা অভিযোগ জানাতে নির্দ্বিধায় আমাদের সাথে সরাসরি বা ফোনে যোগাযোগ করুন।
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Contact Cards */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-brand-primary flex items-center justify-center text-xl mb-3">
              📍
            </div>
            <h3 className="font-bold text-slate-900 text-sm mb-1">ক্যাম্পাস ঠিকানা</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {effectiveContact.addressBn ||
                effectiveContact.address ||
                'বাড়ি #৪৫, রোড #১১, বনানী, ঢাকা-১২১৩'}
            </p>
            {effectiveContact.addressBn && effectiveContact.address && (
              <p className="text-[11px] text-slate-400 mt-1 italic">{effectiveContact.address}</p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-green-50 text-green-600 flex items-center justify-center text-xl mb-3">
              📞
            </div>
            <h3 className="font-bold text-slate-900 text-sm mb-1">ফোন ও হটলাইন</h3>
            <p className="text-xs text-slate-600">
              {effectiveContact.phone ? (
                <a
                  href={`tel:${effectiveContact.phone}`}
                  className="hover:text-brand-primary font-medium"
                >
                  {effectiveContact.phone}
                </a>
              ) : (
                'উপলব্ধ নয়'
              )}
            </p>
            {effectiveContact.officeHours && (
              <p className="text-[11px] text-slate-400 mt-2">
                সময়সূচী: {effectiveContact.officeHours}
              </p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl mb-3">
              ✉️
            </div>
            <h3 className="font-bold text-slate-900 text-sm mb-1">ইমেইল ঠিকানা</h3>
            <p className="text-xs text-slate-600">
              {effectiveContact.email ? (
                <a
                  href={`mailto:${effectiveContact.email}`}
                  className="hover:text-brand-primary font-medium"
                >
                  {effectiveContact.email}
                </a>
              ) : (
                'উপলব্ধ নয়'
              )}
            </p>
          </div>
        </div>

        {/* Embedded Map */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs min-h-[400px] flex flex-col">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-800 text-sm">ক্যাম্পাস অবস্থান মানচিত্র</h3>
            <span className="text-xs text-slate-400">Google Maps / OpenStreetMap</span>
          </div>

          <div className="flex-1 w-full bg-slate-100 relative">
            {effectiveContact.mapEmbedUrl ? (
              <iframe
                src={effectiveContact.mapEmbedUrl}
                title="Campus Location Map"
                className="w-full h-full min-h-[400px] border-0"
                allowFullScreen={false}
                loading="lazy"
                sandbox="allow-scripts allow-same-origin"
              />
            ) : (
              <div className="w-full h-full min-h-[400px] flex flex-col items-center justify-center text-slate-400 text-sm p-6 text-center">
                <span className="text-4xl mb-2">🗺️</span>
                <p>মানচিত্র লিঙ্ক সংযুক্ত করা হয়নি।</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

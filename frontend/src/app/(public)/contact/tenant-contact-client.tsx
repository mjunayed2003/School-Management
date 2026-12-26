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

const FALLBACK_TENANT_CONTACT: ContactInfo = {
  phone: null,
  email: null,
  address: null,
  addressBn: null,
  officeHours: 'রবিবার - বৃহস্পতিবার (সকাল ৯:০০ - বিকাল ৪:০০)',
  mapEmbedUrl: null,
  socialLinks: null,
};

export function TenantContactClient() {
  const [contact, setContact] = useState<ContactInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get<ContactInfo>('/api/cms/public/contact')
      .then((res) => setContact(res || FALLBACK_TENANT_CONTACT))
      .catch(() => setContact(FALLBACK_TENANT_CONTACT))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-slate-500">
        <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[#1B5E20] border-t-transparent mb-3" />
        <p className="text-xs">যোগাযোগ তথ্য লোড হচ্ছে...</p>
      </div>
    );
  }

  const effectiveContact = contact || FALLBACK_TENANT_CONTACT;

  return (
    <div className="bg-white text-slate-900">
      <section className="border-b border-slate-200 py-12 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1B5E20]">
            যোগাযোগ ও সহায়তা
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
            আমাদের সাথে যোগাযোগ
          </h1>
          <p className="text-slate-600 text-sm max-w-2xl leading-relaxed">
            যেকোনো তথ্য, পরামর্শ বা প্রাতিষ্ঠানিক সহায়তার জন্য অফিস চলাকালীন সরাসরি ফোন, ইমেইল বা অফিসে
            যোগাযোগ করুন।
          </p>
        </div>
      </section>

      <section className="py-12 px-4 sm:px-6 lg:px-8 bg-[#F9FAFB]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Contact Specification Stack */}
          <div className="lg:col-span-4 bg-white border border-slate-200 divide-y divide-slate-200">
            <div className="p-6 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20]">
                প্রতিষ্ঠানের ঠিকানা
              </p>
              <p className="text-sm font-medium text-slate-900 leading-relaxed">
                {effectiveContact.addressBn || effectiveContact.address || 'ঠিকানা যুক্ত করা হয়নি'}
              </p>
              {effectiveContact.addressBn && effectiveContact.address ? (
                <p className="text-xs text-slate-500">{effectiveContact.address}</p>
              ) : null}
            </div>

            <div className="p-6 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20]">
                ফোন ও হটলাইন
              </p>
              <p className="text-sm font-mono font-semibold text-slate-900">
                {effectiveContact.phone ? (
                  <a href={`tel:${effectiveContact.phone}`} className="hover:text-[#1B5E20]">
                    {effectiveContact.phone}
                  </a>
                ) : (
                  'উপলব্ধ নয়'
                )}
              </p>
              {effectiveContact.officeHours ? (
                <p className="text-xs text-slate-500 pt-1">
                  সময়সূচি: {effectiveContact.officeHours}
                </p>
              ) : null}
            </div>

            <div className="p-6 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20]">
                ইমেইল ঠিকানা
              </p>
              <p className="text-sm font-mono text-slate-900">
                {effectiveContact.email ? (
                  <a href={`mailto:${effectiveContact.email}`} className="hover:text-[#1B5E20]">
                    {effectiveContact.email}
                  </a>
                ) : (
                  'উপলব্ধ নয়'
                )}
              </p>
            </div>

            {effectiveContact.socialLinks?.facebook ||
            effectiveContact.socialLinks?.whatsapp ||
            effectiveContact.socialLinks?.youtube ? (
              <div className="p-6 space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B5E20]">
                  সোশ্যাল মিডিয়া ও সরাসরি যোগাযোগ
                </p>
                <div className="flex flex-wrap gap-2">
                  {effectiveContact.socialLinks?.facebook ? (
                    <a
                      href={effectiveContact.socialLinks.facebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1877F2] text-white text-xs font-semibold hover:opacity-90"
                    >
                      Facebook Page
                    </a>
                  ) : null}
                  {effectiveContact.socialLinks?.whatsapp ? (
                    <a
                      href={
                        effectiveContact.socialLinks.whatsapp.startsWith('https://')
                          ? effectiveContact.socialLinks.whatsapp
                          : `https://wa.me/${effectiveContact.socialLinks.whatsapp.replace(/[^0-9]/g, '').replace(/^0/, '880')}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#25D366] text-white text-xs font-semibold hover:opacity-90"
                    >
                      WhatsApp
                    </a>
                  ) : null}
                  {effectiveContact.socialLinks?.youtube ? (
                    <a
                      href={effectiveContact.socialLinks.youtube}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FF0000] text-white text-xs font-semibold hover:opacity-90"
                    >
                      YouTube
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {/* Embedded Map */}
          <div className="lg:col-span-8 bg-white border border-slate-200 overflow-hidden min-h-[400px] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-bold text-slate-950 text-sm">অবস্থান মানচিত্র</h2>
              <span className="text-[11px] font-mono text-slate-400">Map View</span>
            </div>

            <div className="flex-1 w-full bg-[#F9FAFB] relative">
              {effectiveContact.mapEmbedUrl ? (
                <iframe
                  src={effectiveContact.mapEmbedUrl}
                  title="Institution Location Map"
                  className="w-full h-full min-h-[400px] border-0"
                  allowFullScreen={false}
                  loading="lazy"
                  sandbox="allow-scripts allow-same-origin"
                />
              ) : (
                <div className="w-full h-full min-h-[400px] flex flex-col items-center justify-center text-slate-500 text-xs p-6 text-center space-y-1">
                  <p className="font-semibold text-slate-700">মানচিত্র সংযুক্ত করা হয়নি</p>
                  <p className="text-slate-500">
                    অ্যাডমিন প্যানেল থেকে গুগল ম্যাপস এম্বেড লিংক যুক্ত করলে এখানে প্রদর্শিত হবে।
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

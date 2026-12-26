'use client';

import React, { useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  DANGER_BTN_CLASS,
  INPUT_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  type CmsContactInfo,
  type CmsDomainItem,
} from './types';

interface CmsSettingsTabProps {
  contactInfo: CmsContactInfo | null;
  domains: CmsDomainItem[];
  submitting: boolean;
  onSaveContact: (payload: {
    phone: string;
    alternatePhone?: string;
    email: string;
    address: string;
    addressBn?: string;
    officeHours?: string;
    mapEmbedUrl?: string;
    socialLinks?: {
      facebook?: string;
      whatsapp?: string;
      youtube?: string;
    };
  }) => Promise<void>;
  onRegisterDomain: (domain: string) => Promise<boolean>;
  onVerifyDomain: (id: string) => Promise<void>;
  onDeleteDomain: (id: string) => Promise<void>;
  bi: (en: string, bn: string) => string;
}

export function CmsSettingsTab({
  contactInfo,
  domains,
  submitting,
  onSaveContact,
  onRegisterDomain,
  onVerifyDomain,
  onDeleteDomain,
  bi,
}: CmsSettingsTabProps) {
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [addressBn, setAddressBn] = useState('');
  const [officeHours, setOfficeHours] = useState('');
  const [mapEmbedUrl, setMapEmbedUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');

  const [customDomain, setCustomDomain] = useState('');

  useEffect(() => {
    if (!contactInfo) return;
    setPhone(contactInfo.phone || '');
    setAlternatePhone(contactInfo.alternatePhone || '');
    setEmail(contactInfo.email || '');
    setAddress(contactInfo.address || '');
    setAddressBn(contactInfo.addressBn || '');
    setOfficeHours(contactInfo.officeHours || '');
    setMapEmbedUrl(contactInfo.mapEmbedUrl || '');
    setFacebookUrl(contactInfo.socialLinks?.facebook || '');
    setWhatsappNumber(contactInfo.socialLinks?.whatsapp || '');
    setYoutubeUrl(contactInfo.socialLinks?.youtube || '');
  }, [contactInfo]);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || !email.trim() || !address.trim()) return;
    const socialLinks: { facebook?: string; whatsapp?: string; youtube?: string } = {};
    if (facebookUrl.trim()) socialLinks.facebook = facebookUrl.trim();
    if (whatsappNumber.trim()) socialLinks.whatsapp = whatsappNumber.trim();
    if (youtubeUrl.trim()) socialLinks.youtube = youtubeUrl.trim();

    await onSaveContact({
      phone: phone.trim(),
      ...(alternatePhone.trim() ? { alternatePhone: alternatePhone.trim() } : {}),
      email: email.trim(),
      address: address.trim(),
      ...(addressBn.trim() ? { addressBn: addressBn.trim() } : {}),
      ...(officeHours.trim() ? { officeHours: officeHours.trim() } : {}),
      ...(mapEmbedUrl.trim() ? { mapEmbedUrl: mapEmbedUrl.trim() } : {}),
      socialLinks,
    });
  };

  const handleDomainSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDomain.trim()) return;
    const ok = await onRegisterDomain(customDomain.trim().toLowerCase());
    if (ok) setCustomDomain('');
  };

  return (
    <div className="space-y-6">
      <Can anyPermissions={['cms.edit', 'cms.manage']}>
        <form
          onSubmit={(e) => void handleContactSubmit(e)}
          className="bg-white p-5 rounded-none border border-slate-200 space-y-4"
        >
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Public Website Contact Information', 'ওয়েবসাইটের যোগাযোগের তথ্য')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Phone Number *', 'ফোন নম্বর *')}
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Alternate Phone', 'বিকল্প ফোন')}
              </label>
              <input
                type="text"
                value={alternatePhone}
                onChange={(e) => setAlternatePhone(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Email Address *', 'ইমেইল ঠিকানা *')}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="info@school.edu.bd"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Campus Address *', 'প্রতিষ্ঠানের ঠিকানা *')}
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Address (Bangla)', 'ঠিকানা (বাংলা)')}
              </label>
              <input
                type="text"
                value={addressBn}
                onChange={(e) => setAddressBn(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Office Hours', 'অফিস সময়')}
              </label>
              <input
                type="text"
                value={officeHours}
                onChange={(e) => setOfficeHours(e.target.value)}
                placeholder="Sun - Thu, 8:00 AM - 4:00 PM"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Facebook Page URL', 'ফেসবুক পেজ লিংক')}
              </label>
              <input
                type="url"
                value={facebookUrl}
                onChange={(e) => setFacebookUrl(e.target.value)}
                placeholder="https://facebook.com/yourschool"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('WhatsApp Number', 'হোয়াটসঅ্যাপ নম্বর')}
              </label>
              <input
                type="text"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+88017XXXXXXXX"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('YouTube Channel URL', 'ইউটিউব চ্যানেল লিংক')}
              </label>
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://youtube.com/@yourschool"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {bi('Map Embed URL (Google Maps / OpenStreetMap only)', 'ম্যাপ এম্বেড ইউআরএল')}
            </label>
            <input
              type="url"
              value={mapEmbedUrl}
              onChange={(e) => setMapEmbedUrl(e.target.value)}
              placeholder="https://www.google.com/maps/embed?..."
              className={INPUT_CLASS}
            />
          </div>

          <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
            {bi('Save Contact Info', 'তথ্য সংরক্ষণ করুন')}
          </button>
        </form>
      </Can>

      <Can anyPermissions={['cms.publish', 'cms.manage']}>
        <div className="bg-white p-5 rounded-none border border-slate-200 space-y-4">
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900">
              {bi('Custom Domain & DNS TXT Verification', 'কাস্টম ডোমেইন ও DNS যাচাই')}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {bi(
                'Add the generated TXT token to your DNS registrar, then click Verify DNS.',
                'ডোমেইন যোগ করার পর DNS TXT রেকর্ড সেট করে Verify DNS বাটনে ক্লিক করুন।',
              )}
            </p>
          </div>

          <form
            onSubmit={(e) => void handleDomainSubmit(e)}
            className="flex flex-col sm:flex-row gap-3 items-end"
          >
            <div className="flex-1 w-full">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {bi('Domain Name *', 'ডোমেইন নাম *')}
              </label>
              <input
                type="text"
                required
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                placeholder="www.myschool.edu.bd"
                className={INPUT_CLASS}
              />
            </div>
            <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLASS}>
              {bi('+ Add Domain', '+ ডোমেইন যোগ করুন')}
            </button>
          </form>

          {domains.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('No custom domains registered yet.', 'এখনও কোনো কাস্টম ডোমেইন যোগ হয়নি।')}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 pt-2">
              {domains.map((d) => {
                const status = d.verificationStatus || d.status || 'PENDING';
                return (
                  <div
                    key={d.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-mono font-bold text-slate-900">{d.domain}</p>
                      {d.verificationToken && (
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          TXT: {d.verificationToken}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 border text-[10px] font-semibold rounded-none ${
                          status === 'VERIFIED'
                            ? 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30'
                            : status === 'FAILED'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {status}
                      </span>
                      {status !== 'VERIFIED' && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void onVerifyDomain(d.id)}
                          className={OUTLINE_BTN_CLASS}
                        >
                          {bi('Verify DNS', 'DNS যাচাই')}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void onDeleteDomain(d.id)}
                        className={DANGER_BTN_CLASS}
                      >
                        {bi('Delete', 'মুছুন')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Can>
    </div>
  );
}

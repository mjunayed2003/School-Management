'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { useI18n } from '@/lib/i18n/i18n-context';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient } from '@/lib/api-client';
import { clearClientCachesAndStorage } from '@/lib/pwa/pwa-utils';
import { Button } from '@/components/ui/index';
import { ClockIcon, PhoneIcon, UserIcon } from '@/components/ui/icons';

const PORTAL_LANGUAGES: Array<{ code: 'bn' | 'en'; label: string }> = [
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'en', label: 'English' },
];

export default function PortalProfilePage() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const { locale, setLocale } = useI18n();
  const { activeChild, isGuardian } = usePortalChild();

  const handleLogout = async () => {
    try {
      await apiClient.post('/api/auth/logout', {}, { skipAuthRefresh: true });
    } finally {
      await clearClientCachesAndStorage();
      setUser(null);
      router.push('/login');
    }
  };

  return (
    <div className="space-y-5 max-w-lg mx-auto">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
          প্রোফাইল ও সেটিংস (Profile & Settings)
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">অ্যাকাউন্ট বিবরণী, ভাষা পরিবর্তন ও সক্রিয় সেশন</p>
      </div>

      {/* User Information Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="w-12 h-12 rounded-none bg-[#EDF7EE] text-[#2E7D32] font-bold flex items-center justify-center text-lg border border-emerald-200">
            {user?.name?.charAt(0) || <UserIcon className="w-5 h-5" />}
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">{user?.name || 'ব্যবহারকারী'}</h2>
            <p className="text-xs text-slate-500 font-mono">
              ভূমিকা: {isGuardian ? 'অভিভাবক (Guardian)' : 'শিক্ষার্থী (Student)'}
            </p>
          </div>
        </div>

        {activeChild && (
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-1.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              বর্তমানে নির্বাচিত শিক্ষার্থী
            </span>
            <p className="font-bold text-slate-800">
              {activeChild.nameBn} ({activeChild.nameEn})
            </p>
            <p className="text-slate-500 font-mono">
              আইডি: {activeChild.studentId} • শ্রেণি: {activeChild.level} • রোল: {activeChild.roll}
            </p>
          </div>
        )}
      </div>

      {/* Language Preference Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900">ভাষা নির্বাচন (Language Preference)</h2>
        <p className="text-xs text-slate-500">
          আপনার পছন্দের ভাষা নির্বাচন করুন। এটি আপনার ব্রাউজারে সংরক্ষিত থাকবে।
        </p>

        <div className="grid grid-cols-2 gap-2 pt-1">
          {PORTAL_LANGUAGES.map((lang) => {
            const isSelected = locale === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLocale(lang.code)}
                className={`py-2 px-3 rounded-none text-xs font-bold border transition-all min-h-[44px] ${
                  isSelected
                    ? 'border-[#2E7D32] bg-[#2E7D32] text-white shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Account Security & Active Sessions Navigation */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900">নিরাপত্তা ও সক্রিয় ডিভাইস</h2>
        <p className="text-xs text-slate-500">
          আপনার অ্যাকাউন্টে লগইন থাকা অন্যান্য ফোন বা ব্রাউজার সেশন পর্যালোচনা করুন।
        </p>
        <Link href="/portal/sessions" className="block">
          <Button
            type="button"
            variant="outline"
            className="w-full justify-between min-h-[44px] rounded-none"
          >
            <span className="inline-flex items-center gap-2">
              <PhoneIcon className="w-4 h-4 text-[#2E7D32]" />
              <span>সক্রিয় লগইন সেশন তালিকা</span>
            </span>
            <span>→</span>
          </Button>
        </Link>
      </div>

      {/* Inactivity Logout Policy Notice */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-none text-xs text-slate-600 flex items-start space-x-3 rtl:space-x-reverse">
        <ClockIcon className="w-5 h-5 text-[#2E7D32] flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          নিরাপত্তার স্বার্থে দীর্ঘক্ষণ নিষ্ক্রিয় থাকলে (১৫ মিনিট) আপনার অ্যাকাউন্ট স্বয়ংক্রিয়ভাবে লগআউট হয়ে
          যাবে।
        </p>
      </div>

      {/* Logout Button */}
      <div className="pt-2">
        <Button
          type="button"
          variant="danger"
          className="w-full min-h-[48px]"
          onClick={handleLogout}
        >
          লগআউট করুন (Logout & Clear Cache)
        </Button>
      </div>
    </div>
  );
}

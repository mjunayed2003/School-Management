'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/index';

interface PortalNoticeItem {
  id: string;
  title: string;
  category?: string;
  publishedAt?: string;
  createdAt?: string;
}

export default function PortalDashboardPage() {
  const { activeChild, childrenList, setActiveChildId, isGuardian, isLoading } = usePortalChild();
  const [recentNotices, setRecentNotices] = useState<PortalNoticeItem[]>([]);
  const [loadingNotices, setLoadingNotices] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadNotices() {
      setLoadingNotices(true);
      try {
        const res = await apiClient.get<PortalNoticeItem[] | { data?: PortalNoticeItem[] }>(
          '/api/v1/notices?limit=3',
        );
        if (!active) return;
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        setRecentNotices(list.slice(0, 3));
      } catch {
        if (active) setRecentNotices([]);
      } finally {
        if (active) setLoadingNotices(false);
      }
    }
    void loadNotices();
    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">শিক্ষার্থীর তথ্য লোড হচ্ছে...</div>;
  }

  if (!activeChild) {
    return <div className="p-8 text-center text-slate-500">কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি।</div>;
  }

  return (
    <div className="space-y-5">
      {/* Guardian Multiple Children Switcher Card */}
      {isGuardian && childrenList.length > 1 && (
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            সন্তান নির্বাচন করুন (Select Child)
          </span>
          <div className="grid grid-cols-2 gap-2">
            {childrenList.map((c) => {
              const isSelected = activeChild.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveChildId(c.id)}
                  className={`p-3 rounded-xl text-left rtl:text-right border transition-all min-h-[48px] flex items-center justify-between ${
                    isSelected
                      ? 'border-brand-primary bg-brand-primary/5 shadow-2xs'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <p
                      className={`text-xs font-bold ${isSelected ? 'text-brand-primary' : 'text-slate-900'}`}
                    >
                      {c.nameBn}
                    </p>
                    <p className="text-[10px] text-slate-500">{c.level}</p>
                  </div>
                  {isSelected && <span className="text-brand-primary text-sm font-bold">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Child Summary Hero Card */}
      <div className="bg-gradient-to-r from-brand-primary to-blue-700 text-white p-5 sm:p-6 rounded-2xl shadow-sm space-y-4">
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="w-12 h-12 rounded-full bg-white/20 text-white font-bold flex items-center justify-center text-lg flex-shrink-0">
            {activeChild.nameBn.charAt(0)}
          </div>
          <div className="overflow-hidden">
            <h1 className="text-lg sm:text-xl font-bold truncate leading-tight">
              {activeChild.nameBn}
            </h1>
            <p className="text-xs text-blue-100 font-mono mt-0.5">
              আইডি: {activeChild.studentId} • শ্রেণি: {activeChild.level} • রোল: {activeChild.roll}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-white/20 text-center">
          <div className="bg-white/10 p-2.5 rounded-xl backdrop-blur-xs">
            <p className="text-[10px] text-blue-100">উপস্থিতি</p>
            <p className="text-base sm:text-lg font-bold font-mono mt-0.5">
              {activeChild.attendancePercentage}%
            </p>
          </div>
          <div className="bg-white/10 p-2.5 rounded-xl backdrop-blur-xs">
            <p className="text-[10px] text-blue-100">বকেয়া ফি</p>
            <p className="text-base sm:text-lg font-bold font-mono mt-0.5">
              ৳ {(activeChild.unpaidFeesPoisha / 100).toLocaleString('bn-BD')}
            </p>
          </div>
          <div className="bg-white/10 p-2.5 rounded-xl backdrop-blur-xs">
            <p className="text-[10px] text-blue-100">সর্বশেষ ফলাফল</p>
            <p className="text-base sm:text-lg font-bold font-mono mt-0.5">
              {activeChild.latestGpa > 0 ? activeChild.latestGpa.toFixed(2) : '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Urgent Fee Due Alert */}
      {activeChild.unpaidFeesPoisha > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <span className="text-2xl flex-shrink-0">💳</span>
            <div>
              <p className="text-xs font-bold text-amber-950">
                চলতি মেয়াদের ফি বকেয়া রয়েছে: ৳{' '}
                {(activeChild.unpaidFeesPoisha / 100).toLocaleString('bn-BD')}
              </p>
              <p className="text-[11px] text-amber-800">দেরি ফি এড়াতে অনলাইনে পরিশোধ করুন</p>
            </div>
          </div>
          <Link href="/portal/fees">
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full sm:w-auto whitespace-nowrap min-h-[44px]"
            >
              অনলাইনে ফি দিন
            </Button>
          </Link>
        </div>
      )}

      {/* Quick Action Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link
          href="/portal/attendance"
          className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:border-brand-primary transition-all flex flex-col items-center justify-center text-center space-y-1.5 min-h-[88px]"
        >
          <span className="text-2xl">📅</span>
          <span className="text-xs font-bold text-slate-800">উপস্থিতি ক্যালেন্ডার</span>
        </Link>
        <Link
          href="/portal/fees"
          className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:border-brand-primary transition-all flex flex-col items-center justify-center text-center space-y-1.5 min-h-[88px]"
        >
          <span className="text-2xl">🧾</span>
          <span className="text-xs font-bold text-slate-800">ফি ও রসিদ ডাউনলোড</span>
        </Link>
        <Link
          href="/portal/results"
          className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:border-brand-primary transition-all flex flex-col items-center justify-center text-center space-y-1.5 min-h-[88px]"
        >
          <span className="text-2xl">📊</span>
          <span className="text-xs font-bold text-slate-800">রিপোর্ট কার্ড (PDF)</span>
        </Link>
        <Link
          href="/portal/notices"
          className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:border-brand-primary transition-all flex flex-col items-center justify-center text-center space-y-1.5 min-h-[88px]"
        >
          <span className="text-2xl">📢</span>
          <span className="text-xs font-bold text-slate-800">স্কুল নোটিশ বোর্ড</span>
        </Link>
      </div>

      {/* Live Recent School Notices */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <h2 className="font-bold text-slate-900 text-sm">সর্বশেষ স্কুল নোটিশ</h2>
          <Link
            href="/portal/notices"
            className="text-xs text-brand-primary hover:underline font-semibold"
          >
            সব নোটিশ দেখুন →
          </Link>
        </div>
        {loadingNotices ? (
          <p className="text-xs text-slate-400 py-2">নোটিশ লোড হচ্ছে...</p>
        ) : recentNotices.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">কোনো সাম্প্রতিক নোটিশ প্রকাশিত হয়নি।</p>
        ) : (
          <div className="space-y-2">
            {recentNotices.map((notice) => (
              <div
                key={notice.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-3"
              >
                <div>
                  {notice.category && (
                    <span className="inline-block text-[10px] font-bold bg-brand-primary/10 text-brand-primary px-2 py-0.5 rounded mb-1">
                      {notice.category}
                    </span>
                  )}
                  <p className="text-xs font-bold text-slate-900 leading-snug">{notice.title}</p>
                  {(notice.publishedAt || notice.createdAt) && (
                    <p className="text-[10px] text-slate-500 mt-1 font-mono">
                      প্রকাশের তারিখ:{' '}
                      {new Date(notice.publishedAt || notice.createdAt!).toLocaleDateString(
                        'bn-BD',
                        { timeZone: 'Asia/Dhaka' },
                      )}
                    </p>
                  )}
                </div>
                <Link
                  href="/portal/notices"
                  className="text-xs font-bold text-brand-primary hover:underline flex-shrink-0"
                >
                  বিস্তারিত
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

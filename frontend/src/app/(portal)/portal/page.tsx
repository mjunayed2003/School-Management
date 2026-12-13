'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePortalChild } from '@/lib/portal/portal-child-context';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/index';
import {
  BarChartIcon,
  BookOpenIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CreditCardIcon,
  MegaphoneIcon,
} from '@/components/ui/icons';

interface PortalNoticeItem {
  id: string;
  title: string;
  category?: string;
  publishedAt?: string;
  createdAt?: string;
}

const QUICK_ACTIONS = [
  {
    href: '/portal/attendance',
    icon: CalendarIcon,
    label: 'উপস্থিতি ক্যালেন্ডার',
    desc: 'দৈনিক হাজিরা ও ছুটি',
  },
  {
    href: '/portal/fees',
    icon: CreditCardIcon,
    label: 'ফি ও রসিদ',
    desc: 'বকেয়া ও পেমেন্ট রসিদ',
  },
  {
    href: '/portal/results',
    icon: BarChartIcon,
    label: 'রিপোর্ট কার্ড',
    desc: 'ফলাফল ও গ্রেড শিট',
  },
  {
    href: '/portal/homework',
    icon: BookOpenIcon,
    label: 'হোমওয়ার্ক',
    desc: 'দৈনিক বাড়ির কাজ',
  },
  {
    href: '/portal/timetable',
    icon: ClockIcon,
    label: 'ক্লাস রুটিন',
    desc: 'সাপ্তাহিক সময়সূচি',
  },
  {
    href: '/portal/notices',
    icon: MegaphoneIcon,
    label: 'নোটিশ বোর্ড',
    desc: 'স্কুলের সব ঘোষণা',
  },
];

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
    <div className="space-y-6">
      {/* Guardian Multiple Children Switcher Card */}
      {isGuardian && childrenList.length > 1 && (
        <div className="bg-white p-4 rounded-none border border-slate-200/90 shadow-2xs space-y-2.5">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            সন্তান নির্বাচন করুন (Select Child)
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {childrenList.map((c) => {
              const isSelected = activeChild.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveChildId(c.id)}
                  className={`p-3 rounded-none text-left rtl:text-right border transition-all min-h-[48px] flex items-center justify-between ${
                    isSelected
                      ? 'border-[#2E7D32] bg-[#EDF7EE] shadow-2xs'
                      : 'border-slate-200 bg-white hover:bg-[#F8F9FB]'
                  }`}
                >
                  <div>
                    <p
                      className={`text-xs font-bold ${isSelected ? 'text-[#2E7D32]' : 'text-slate-900'}`}
                    >
                      {c.nameBn}
                    </p>
                    <p className="text-[10px] text-slate-500">{c.level}</p>
                  </div>
                  {isSelected && <CheckIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Child Summary Hero Card (Crisp PeopleDesk Emerald Theme) */}
      <div className="bg-[#1E5631] border border-[#1B5E20] text-white p-5 sm:p-6 rounded-none shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center space-x-3.5 rtl:space-x-reverse">
            <div className="w-12 h-12 rounded-none bg-[#2E7D32] border border-white/25 text-white font-bold flex items-center justify-center text-lg flex-shrink-0">
              {activeChild.nameBn.charAt(0)}
            </div>
            <div className="overflow-hidden">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold truncate leading-tight text-white">
                  {activeChild.nameBn}
                </h1>
                <span className="px-2 py-0.5 rounded-none text-[10px] font-semibold bg-[#2E7D32] text-emerald-50 border border-white/20">
                  {isGuardian ? 'অভিভাবক ভিউ' : 'শিক্ষার্থী'}
                </span>
              </div>
              <p className="text-xs text-emerald-100/90 font-mono mt-1">
                আইডি: {activeChild.studentId} • শ্রেণি: {activeChild.level}
                {activeChild.section ? ` (${activeChild.section})` : ''} • রোল: {activeChild.roll}
              </p>
            </div>
          </div>
          <Link
            href="/portal/profile"
            className="inline-flex items-center justify-center px-3.5 py-2 rounded-none bg-white/10 hover:bg-white/20 border border-white/25 text-xs font-semibold text-white transition-colors self-start sm:self-auto"
          >
            প্রোফাইল দেখুন →
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/15">
          <div className="bg-white/10 border border-white/15 p-3.5 rounded-none text-center">
            <p className="text-[11px] text-emerald-100 font-medium">উপস্থিতি</p>
            <p className="text-lg sm:text-xl font-bold font-mono mt-0.5 text-white">
              {activeChild.attendancePercentage}%
            </p>
          </div>
          <div className="bg-white/10 border border-white/15 p-3.5 rounded-none text-center">
            <p className="text-[11px] text-emerald-100 font-medium">বকেয়া ফি</p>
            <p className="text-lg sm:text-xl font-bold font-mono mt-0.5 text-white">
              ৳ {(activeChild.unpaidFeesPoisha / 100).toLocaleString('bn-BD')}
            </p>
          </div>
          <div className="bg-white/10 border border-white/15 p-3.5 rounded-none text-center">
            <p className="text-[11px] text-emerald-100 font-medium">সর্বশেষ ফলাফল</p>
            <p className="text-lg sm:text-xl font-bold font-mono mt-0.5 text-white">
              {activeChild.latestGpa > 0
                ? `${activeChild.latestGpa.toFixed(2)}${activeChild.latestGrade ? ` (${activeChild.latestGrade})` : ''}`
                : '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Urgent Fee Due Alert */}
      {activeChild.unpaidFeesPoisha > 0 && (
        <div className="p-4 rounded-none bg-amber-50 border border-amber-300 border-l-4 border-l-amber-500 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <span className="w-10 h-10 rounded-none bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center flex-shrink-0">
              <CreditCardIcon className="w-5 h-5" />
            </span>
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
              className="w-full sm:w-auto whitespace-nowrap min-h-[44px] rounded-none"
            >
              অনলাইনে ফি দিন
            </Button>
          </Link>
        </div>
      )}

      {/* Quick Action Cards Grid */}
      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-0.5">
          দ্রুত সেবা (Quick Actions)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {QUICK_ACTIONS.map((action) => {
            const IconComp = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="group p-4 bg-white rounded-none border border-slate-200/90 hover:border-[#2E7D32] hover:bg-[#EDF7EE]/40 transition-all flex flex-col items-center justify-center text-center space-y-2 min-h-[112px]"
              >
                <span className="w-10 h-10 rounded-none bg-[#EDF7EE] border border-emerald-200/70 text-[#2E7D32] flex items-center justify-center transition-colors group-hover:bg-[#2E7D32] group-hover:text-white">
                  <IconComp className="w-5 h-5" />
                </span>
                <div>
                  <span className="text-xs font-bold text-slate-800 group-hover:text-[#2E7D32] block">
                    {action.label}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">{action.desc}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Live Recent School Notices */}
      <div className="bg-white rounded-none border border-slate-200/90 p-5 shadow-2xs space-y-3.5">
        <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
          <div className="flex items-center gap-2">
            <MegaphoneIcon className="w-4 h-4 text-[#2E7D32]" />
            <h2 className="font-bold text-slate-900 text-sm">সর্বশেষ স্কুল নোটিশ</h2>
          </div>
          <Link
            href="/portal/notices"
            className="text-xs text-[#2E7D32] hover:underline font-semibold"
          >
            সব নোটিশ দেখুন →
          </Link>
        </div>
        {loadingNotices ? (
          <p className="text-xs text-slate-400 py-2">নোটিশ লোড হচ্ছে...</p>
        ) : recentNotices.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">কোনো সাম্প্রতিক নোটিশ প্রকাশিত হয়নি।</p>
        ) : (
          <div className="space-y-2.5">
            {recentNotices.map((notice) => (
              <div
                key={notice.id}
                className="p-3.5 rounded-none bg-[#F8F9FB] border border-slate-200/80 border-l-4 border-l-[#2E7D32] hover:bg-[#EDF7EE]/40 transition-colors flex items-start justify-between gap-3"
              >
                <div>
                  {notice.category && (
                    <span className="inline-block text-[10px] font-bold bg-[#EDF7EE] text-[#2E7D32] border border-emerald-200/70 px-2 py-0.5 rounded-none mb-1.5">
                      {notice.category}
                    </span>
                  )}
                  <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                    {notice.title}
                  </p>
                  {(notice.publishedAt || notice.createdAt) && (
                    <p className="text-[11px] text-slate-500 mt-1 font-mono">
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
                  className="px-2.5 py-1 rounded-none border border-[#2E7D32]/30 text-xs font-semibold text-[#2E7D32] hover:bg-[#2E7D32] hover:text-white transition-colors flex-shrink-0"
                >
                  বিস্তারিত →
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

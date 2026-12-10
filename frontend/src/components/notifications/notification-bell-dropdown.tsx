'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { useRealtimeNotifications } from '@/lib/notifications/realtime-notifications-context';

export function NotificationBellDropdown() {
  const { locale, bi } = useDashboardI18n();
  const {
    items,
    unreadCount,
    isConnected,
    pushPermission,
    enableBrowserPush,
    markAsRead,
    sendTestNotification,
  } = useRealtimeNotifications();

  const [open, setOpen] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleTest = async () => {
    setIsTesting(true);
    try {
      await sendTestNotification();
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={bi('Notifications', 'নোটিফিকেশন')}
        className="relative w-9 h-9 rounded-none border border-slate-200 bg-white hover:bg-[#EDF7EE] flex items-center justify-center text-slate-600 hover:text-[#2E7D32] transition-colors cursor-pointer"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}

        {isConnected && (
          <span
            title={bi('Socket.IO Live Connected', 'Socket.IO লাইভ সংযুক্ত')}
            className="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full bg-[#2E7D32] ring-1 ring-white"
          />
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 shadow-xl z-50">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                {bi('Notifications', 'নোটিফিকেশন')}
              </h3>
              <span
                className={`px-1.5 py-0.5 text-[10px] font-semibold ${
                  isConnected ? 'bg-[#EDF7EE] text-[#2E7D32]' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {isConnected ? bi('Live', 'লাইভ') : bi('Sync', 'সিঙ্ক')}
              </span>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAsRead()}
                className="text-[11px] font-semibold text-[#2E7D32] hover:underline"
              >
                {bi('Mark all read', 'সব পঠিত')}
              </button>
            )}
          </div>

          {/* Browser Push Controls */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
            {pushPermission === 'granted' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2E7D32]">
                <CheckIcon className="w-3.5 h-3.5" />
                <span>{bi('Browser Push Enabled', 'ব্রাউজার পুশ চালু আছে')}</span>
              </span>
            ) : pushPermission === 'denied' ? (
              <span className="text-[11px] text-rose-600">
                {bi('Push blocked in browser settings', 'ব্রাউজারে পুশ ব্লক করা আছে')}
              </span>
            ) : pushPermission === 'unsupported' ? (
              <span className="text-[11px] text-slate-500">
                {bi('In-app live alerts active', 'ইন-অ্যাপ লাইভ অ্যালার্ট চালু')}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void enableBrowserPush()}
                className="px-2.5 py-1 text-[11px] font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white"
              >
                {bi('Enable Push Notifications', 'পুশ নোটিফিকেশন চালু করুন')}
              </button>
            )}

            <button
              type="button"
              disabled={isTesting}
              onClick={() => void handleTest()}
              className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-50"
            >
              {isTesting ? bi('Sending...', 'পাঠানো হচ্ছে...') : bi('Test Push', 'টেস্ট পুশ')}
            </button>
          </div>

          {/* Notification Feed */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {bi('No live notifications yet.', 'এখনও কোনো নোটিফিকেশন নেই।')}
              </div>
            ) : (
              items.map((item) => {
                const content = (
                  <div
                    className={`p-3.5 hover:bg-slate-50 transition-colors ${
                      item.read ? 'bg-white' : 'bg-[#EDF7EE]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900">
                        {locale === 'bn' ? item.titleBn || item.title : item.title}
                      </p>
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-[#2E7D32] mt-1 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      {locale === 'bn' ? item.messageBn || item.message : item.message}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {new Date(item.createdAt).toLocaleString(
                        locale === 'bn' ? 'bn-BD' : 'en-US',
                        {
                          timeZone: 'Asia/Dhaka',
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: 'short',
                        },
                      )}
                    </p>
                  </div>
                );

                return item.href ? (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      void markAsRead(item.id);
                      setOpen(false);
                    }}
                    className="block"
                  >
                    {content}
                  </Link>
                ) : (
                  <div
                    key={item.id}
                    onClick={() => void markAsRead(item.id)}
                    className="cursor-pointer"
                  >
                    {content}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

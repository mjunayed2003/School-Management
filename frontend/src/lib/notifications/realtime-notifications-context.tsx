'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { apiClient } from '@/lib/api-client';
import { XIcon } from '@/components/ui/icons';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface LiveNotificationItem {
  id: string;
  tenantId: string;
  title: string;
  titleBn?: string;
  message: string;
  messageBn?: string;
  category: 'ATTENDANCE' | 'LEAVE' | 'SWAP' | 'NOTICE' | 'FINANCE' | 'EXAM' | 'SYSTEM';
  href?: string;
  read: boolean;
  createdAt: string;
}

interface RealtimeNotificationsContextValue {
  items: LiveNotificationItem[];
  unreadCount: number;
  isConnected: boolean;
  pushPermission: NotificationPermission | 'unsupported';
  vapidConfigured: boolean;
  enableBrowserPush: () => Promise<boolean>;
  markAsRead: (notificationId?: string) => Promise<void>;
  sendTestNotification: () => Promise<void>;
  refreshFeed: () => Promise<void>;
}

const RealtimeNotificationsContext = createContext<RealtimeNotificationsContextValue | null>(null);

function resolveSocketBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    const { protocol, hostname } = window.location;
    if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname === '127.0.0.1') {
      return `${protocol}//${hostname}:4000`;
    }
    return window.location.origin;
  }
  return 'http://localhost:4000';
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function RealtimeNotificationsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { locale, bi } = useDashboardI18n();

  const [items, setItems] = useState<LiveNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(
    'default',
  );
  const [activeToast, setActiveToast] = useState<LiveNotificationItem | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localeRef = useRef(locale);
  localeRef.current = locale;

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushPermission('unsupported');
      return;
    }
    setPushPermission(Notification.permission);
  }, []);

  const showNativeBrowserAlert = useCallback((item: LiveNotificationItem) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const currentLocale = localeRef.current;
    const title = currentLocale === 'bn' ? item.titleBn || item.title : item.title;
    const body = currentLocale === 'bn' ? item.messageBn || item.message : item.message;

    try {
      if ('serviceWorker' in navigator) {
        void navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification(title, {
              body,
              icon: '/icons/icon-192x192.png',
              tag: item.id,
              data: { href: item.href || '/dashboard' },
            }),
          )
          .catch(() => {
            new Notification(title, { body });
          });
      } else {
        new Notification(title, { body });
      }
    } catch {
      // Ignore blocked browser notifications
    }
  }, []);

  const refreshFeed = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await apiClient.get<{
        unreadCount: number;
        items: LiveNotificationItem[];
        vapidPublicKey: string | null;
      }>('/api/v1/notifications/realtime/feed');
      setItems(res.items ?? []);
      setUnreadCount(res.unreadCount ?? 0);
      setVapidPublicKey(res.vapidPublicKey ?? null);
    } catch {
      // Ignore offline/test environment fetch failures
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || typeof window === 'undefined') return;
    if (process.env.NODE_ENV === 'test') return;

    void refreshFeed();

    const baseUrl = resolveSocketBaseUrl();
    const socket = io(baseUrl, {
      path: '/api/v1/socket.io',
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 8,
      reconnectionDelay: 2000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('connect_error', () => {
      setIsConnected(false);
    });

    socket.on('notification:new', (incoming: LiveNotificationItem) => {
      setItems((prev) => {
        if (prev.some((p) => p.id === incoming.id)) return prev;
        return [incoming, ...prev].slice(0, 30);
      });
      setUnreadCount((prev) => prev + 1);

      setActiveToast(incoming);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setActiveToast(null);
      }, 6000);

      showNativeBrowserAlert(incoming);
    });

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      socket.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [user?.id, refreshFeed, showNativeBrowserAlert]);

  const enableBrowserPush = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return false;
    }

    const permission = await Notification.requestPermission();
    setPushPermission(permission);
    if (permission !== 'granted') {
      return false;
    }

    // If VAPID public key is configured, also register background PushManager subscription
    if (vapidPublicKey && 'serviceWorker' in navigator && 'PushManager' in window) {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        const sub =
          existing ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          }));
        const json = sub.toJSON();
        if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
          await apiClient.post('/api/v1/notifications/push/subscribe', {
            endpoint: json.endpoint,
            keys: {
              p256dh: json.keys.p256dh,
              auth: json.keys.auth,
            },
          });
        }
      } catch {
        // Browser Notification API still works for live Socket.IO events
      }
    }

    return true;
  }, [vapidPublicKey]);

  const markAsRead = useCallback(async (notificationId?: string) => {
    setItems((prev) =>
      prev.map((item) =>
        !notificationId || item.id === notificationId ? { ...item, read: true } : item,
      ),
    );
    setUnreadCount((prev) => (notificationId ? Math.max(0, prev - 1) : 0));

    try {
      await apiClient.post('/api/v1/notifications/realtime/read', {
        ...(notificationId ? { notificationId } : {}),
      });
    } catch {
      // ignore network failure
    }
  }, []);

  const sendTestNotification = useCallback(async () => {
    const item = await apiClient.post<LiveNotificationItem>(
      '/api/v1/notifications/realtime/test',
      {},
    );
    // Also show immediately if Socket.IO is unavailable (e.g. serverless)
    setItems((prev) => (prev.some((p) => p.id === item.id) ? prev : [item, ...prev].slice(0, 30)));
    setActiveToast(item);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setActiveToast(null), 6000);
    showNativeBrowserAlert(item);
  }, [showNativeBrowserAlert]);

  return (
    <RealtimeNotificationsContext.Provider
      value={{
        items,
        unreadCount,
        isConnected,
        pushPermission,
        vapidConfigured: Boolean(vapidPublicKey),
        enableBrowserPush,
        markAsRead,
        sendTestNotification,
        refreshFeed,
      }}
    >
      {children}

      {/* Live Socket.IO Floating Toast Popup (PeopleDesk Green, 4-Corner Crisp Style) */}
      {activeToast && (
        <div className="fixed bottom-5 right-5 z-50 w-80 sm:w-96 bg-white border-l-4 border-[#2E7D32] border border-slate-200 shadow-xl p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <span className="w-2 h-2 rounded-full bg-[#2E7D32] animate-pulse" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#2E7D32]">
                  {bi('Live Notification', 'লাইভ নোটিফিকেশন')} · {activeToast.category}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-900">
                {locale === 'bn' ? activeToast.titleBn || activeToast.title : activeToast.title}
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {locale === 'bn'
                  ? activeToast.messageBn || activeToast.message
                  : activeToast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveToast(null)}
              className="text-slate-400 hover:text-slate-700 p-0.5 inline-flex items-center"
              aria-label="Dismiss notification"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </RealtimeNotificationsContext.Provider>
  );
}

export function useRealtimeNotifications(): RealtimeNotificationsContextValue {
  const ctx = useContext(RealtimeNotificationsContext);
  if (!ctx) {
    return {
      items: [],
      unreadCount: 0,
      isConnected: false,
      pushPermission: 'unsupported',
      vapidConfigured: false,
      enableBrowserPush: async () => false,
      markAsRead: async () => undefined,
      sendTestNotification: async () => undefined,
      refreshFeed: async () => undefined,
    };
  }
  return ctx;
}

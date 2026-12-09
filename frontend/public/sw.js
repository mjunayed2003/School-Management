// Smart Campus PWA Service Worker
// PRIVACY RULE: ONLY static assets (JS, CSS, fonts, icons) and an offline fallback page are cached.
// NEVER cache API responses, auth tokens, or personal student/guardian data!

const STATIC_CACHE_NAME = 'smart-campus-static-v1';
const STATIC_ASSETS = [
  '/offline',
  '/manifest.json',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
  '/fonts/NotoSansBengali-Regular.ttf',
  '/fonts/NotoNaskhArabic-Regular.ttf',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== STATIC_CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. STRICT PRIVACY RULE: Never intercept or cache API requests, authentication, mutations, media, or user data
  if (
    url.pathname.startsWith('/api') ||
    url.pathname.startsWith('/uploads') ||
    url.pathname.startsWith('/documents') ||
    url.pathname.startsWith('/storage') ||
    url.pathname.startsWith('/reports') ||
    url.pathname.startsWith('/receipts') ||
    url.pathname.startsWith('/students') ||
    url.pathname.startsWith('/guardians') ||
    url.pathname.startsWith('/media') ||
    url.pathname.startsWith('/kg/media') ||
    url.pathname.startsWith('/stream') ||
    url.pathname.startsWith('/sanad') ||
    url.pathname.startsWith('/photos') ||
    url.pathname.startsWith('/messages') ||
    url.pathname.startsWith('/notices') ||
    url.pathname.startsWith('/complaints') ||
    url.pathname.startsWith('/visitors') ||
    url.pathname.startsWith('/events') ||
    url.pathname.startsWith('/evaluations') ||
    url.pathname.startsWith('/homework') ||
    url.pathname.startsWith('/semester') ||
    url.pathname.startsWith('/course-registration') ||
    url.pathname.startsWith('/transcripts') ||
    url.pathname.startsWith('/form-fillup') ||
    url.pathname.startsWith('/admit-cards') ||
    url.pathname.startsWith('/timetable') ||
    url.pathname.startsWith('/substitutes') ||
    url.pathname.startsWith('/hr') ||
    url.pathname.startsWith('/payroll') ||
    url.pathname.startsWith('/accounting') ||
    url.pathname.startsWith('/assets') ||
    url.pathname.startsWith('/vouchers') ||
    url.pathname.startsWith('/budgets') ||
    url.pathname.startsWith('/scholarships') ||
    url.pathname.startsWith('/donations') ||
    url.pathname.startsWith('/payslips') ||
    url.pathname.startsWith('/reviews') ||
    url.pathname.startsWith('/leave') ||
    url.pathname.startsWith('/recruitment') ||
    url.pathname.startsWith('/portal/employee') ||
    url.pathname.startsWith('/portal/guardian') ||
    url.pathname.startsWith('/dashboard/hr') ||
    url.pathname.startsWith('/dashboard/accounting') ||
    url.pathname.startsWith('/dashboard/assets') ||
    url.pathname.startsWith('/courses') ||
    url.pathname.startsWith('/online-exams') ||
    url.pathname.startsWith('/portal/online-exams') ||
    url.pathname.startsWith('/portal/courses') ||
    url.pathname.startsWith('/dashboard/courses') ||
    url.pathname.startsWith('/dashboard/online-exams') ||
    url.pathname.startsWith('/dashboard/ai') ||
    url.pathname.startsWith('/dashboard/insights') ||
    url.pathname.startsWith('/reports') ||
    url.pathname.startsWith('/gov-reports') ||
    url.pathname.startsWith('/branches') ||
    url.pathname.startsWith('/dashboard/reports') ||
    url.pathname.startsWith('/dashboard/gov-reports') ||
    url.pathname.startsWith('/dashboard/branches') ||
    url.pathname.startsWith('/dashboard/billing') ||
    url.pathname.startsWith('/dashboard/support') ||
    url.pathname.startsWith('/dashboard/onboarding') ||
    url.pathname.startsWith('/dashboard/settings/api-keys') ||
    url.pathname.startsWith('/dashboard/settings/webhooks') ||
    url.pathname.startsWith('/platform') ||
    url.pathname.startsWith('/billing') ||
    url.pathname.startsWith('/subscriptions') ||
    url.pathname.startsWith('/invoices') ||
    url.pathname.startsWith('/support') ||
    url.pathname.startsWith('/onboarding') ||
    url.pathname.startsWith('/integrations') ||
    url.pathname.startsWith('/api-keys') ||
    url.pathname.startsWith('/webhooks') ||
    url.pathname.startsWith('/lms') ||
    url.pathname.startsWith('/ai') ||
    url.pathname.startsWith('/insights') ||
    url.pathname.includes('/auth') ||
    event.request.method !== 'GET'
  ) {
    return;
  }

  // 2. Identify strictly static files (Next.js static bundles, fonts, icons, manifest, offline page)
  const isStaticAsset =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.json' ||
    url.pathname === '/favicon.ico' ||
    url.pathname === '/offline';

  // 3. HTML Navigation requests: Network-first, fallback to /offline page when network fails
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cache = await caches.open(STATIC_CACHE_NAME);
        const fallback = await cache.match('/offline');
        return (
          fallback ||
          new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
        );
      }),
    );
    return;
  }

  // 4. Static assets: Cache-first with network fallback
  if (isStaticAsset) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(event.request).then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic'
          ) {
            const clone = networkResponse.clone();
            caches.open(STATIC_CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        });
      }),
    );
  }
});

// 5. Web Push Notifications (Background OS/Browser alerts)
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = { title: 'Smart Campus', body: event.data.text() };
  }

  const title = data.titleBn || data.title || 'Smart Campus Notification';
  const options = {
    body: data.bodyBn || data.body || '',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-192x192.png',
    tag: data.id || 'smart-campus-push',
    data: { href: data.href || '/dashboard' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.href) || '/dashboard';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});

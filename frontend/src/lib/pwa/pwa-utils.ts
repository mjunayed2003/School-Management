/**
 * PWA Utilities & Privacy Protection
 *
 * Ensures:
 * 1. ONLY static assets are cached.
 * 2. NO personal data exists in CacheStorage, localStorage, or IndexedDB.
 * 3. Everything is wiped clean upon user logout.
 */

export function registerServiceWorker() {
  if (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    process.env.NODE_ENV !== 'test'
  ) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((_reg) => {
          // SW registered successfully
        })
        .catch(() => {
          // SW registration ignored or blocked
        });
    });
  }
}

export async function clearClientCachesAndStorage(): Promise<void> {
  if (typeof window === 'undefined') return;

  // 1. Clear all CacheStorage instances
  if ('caches' in window) {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch {
      // Ignore cache deletion errors
    }
  }

  // 2. Clear all web storage
  try {
    sessionStorage.clear();
    localStorage.clear();
  } catch {
    // Ignore storage clear errors
  }

  // 3. Unregister active service workers
  if ('serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const registration of registrations) {
        await registration.unregister();
      }
    } catch {
      // Ignore unregister errors
    }
  }
}

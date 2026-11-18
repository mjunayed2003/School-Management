'use client';

import React, { useState, useEffect } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setIsVisible(false);
    }
    setDeferredPrompt(null);
  };

  if (!isVisible) return null;

  return (
    <div
      role="banner"
      className="bg-brand-primary text-white px-4 py-2.5 flex items-center justify-between shadow-sm text-xs sticky top-0 z-40"
    >
      <div className="flex items-center space-x-2 rtl:space-x-reverse overflow-hidden">
        <span className="text-base flex-shrink-0">📲</span>
        <span className="font-medium truncate">মোবাইল অ্যাপ হিসেবে সহজে ব্যবহারের জন্য ইনস্টল করুন</span>
      </div>
      <div className="flex items-center space-x-2 rtl:space-x-reverse flex-shrink-0">
        <button
          type="button"
          onClick={handleInstallClick}
          className="bg-white text-brand-primary font-bold px-3 py-1 rounded-lg hover:bg-slate-100 transition-colors shadow-2xs min-h-[36px]"
        >
          ইনস্টল করুন
        </button>
        <button
          type="button"
          onClick={() => setIsVisible(false)}
          className="text-white/80 hover:text-white p-1 text-sm min-h-[36px] min-w-[36px] flex items-center justify-center"
          aria-label="বন্ধ করুন"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

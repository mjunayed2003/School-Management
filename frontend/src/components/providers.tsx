'use client';

import React from 'react';
import { I18nProvider } from '../lib/i18n/i18n-context.js';
import { BrandingProvider } from '../lib/branding/branding-context.js';
import { ToastProvider } from './ui/toast.js';
import { AuthProvider } from '../lib/auth/auth-context.js';
import { InactivityTracker } from './auth/inactivity-tracker.js';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider initialLocale="bn">
      <BrandingProvider>
        <AuthProvider>
          <ToastProvider>
            {children}
            <InactivityTracker />
          </ToastProvider>
        </AuthProvider>
      </BrandingProvider>
    </I18nProvider>
  );
}

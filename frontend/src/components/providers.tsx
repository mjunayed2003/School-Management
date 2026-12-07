'use client';

import React from 'react';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { ToastProvider } from './ui/toast';
import { AuthProvider } from '../lib/auth/auth-context';
import { InactivityTracker } from './auth/inactivity-tracker';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider initialLocale="bn">
      <BrandingProvider>
        <AuthProvider>
          <ToastProvider>
            {children}
            <InactivityTracker enabled={false} />
          </ToastProvider>
        </AuthProvider>
      </BrandingProvider>
    </I18nProvider>
  );
}

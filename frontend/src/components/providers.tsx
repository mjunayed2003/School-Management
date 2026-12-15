'use client';

import React from 'react';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { ToastProvider } from './ui/toast';
import { AuthProvider } from '../lib/auth/auth-context';
import type { CurrentUser } from '../lib/auth/types';
import { InactivityTracker } from './auth/inactivity-tracker';

export function Providers({
  children,
  initialUser = null,
  authHydratedFromServer = false,
}: {
  children: React.ReactNode;
  initialUser?: CurrentUser | null;
  authHydratedFromServer?: boolean;
}) {
  return (
    <I18nProvider initialLocale="bn">
      <BrandingProvider>
        <AuthProvider initialUser={initialUser} hydratedFromServer={authHydratedFromServer}>
          <ToastProvider>
            {children}
            <InactivityTracker enabled={false} />
          </ToastProvider>
        </AuthProvider>
      </BrandingProvider>
    </I18nProvider>
  );
}

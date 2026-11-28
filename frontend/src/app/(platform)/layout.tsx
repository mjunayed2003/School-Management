'use client';

import React from 'react';
import { PlatformProvider } from '@/lib/platform/platform-context';
import { PlatformLayoutInner } from '@/components/platform/platform-layout-inner';

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <PlatformProvider>
      <PlatformLayoutInner>{children}</PlatformLayoutInner>
    </PlatformProvider>
  );
}

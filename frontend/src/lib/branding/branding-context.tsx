'use client';

import React, { createContext, useContext, useMemo } from 'react';
import type { TenantBranding } from './branding.types.js';
import { DEFAULT_BRANDING } from './branding.types.js';
import { generateCssVariables, sanitizeThemeColors } from './branding.service.js';

interface BrandingContextValue {
  branding: TenantBranding;
  themeStyle: React.CSSProperties;
}

const BrandingContext = createContext<BrandingContextValue>({
  branding: DEFAULT_BRANDING,
  themeStyle: generateCssVariables(DEFAULT_BRANDING.colors) as React.CSSProperties,
});

export function BrandingProvider({
  children,
  initialBranding = DEFAULT_BRANDING,
}: {
  children: React.ReactNode;
  initialBranding?: TenantBranding;
}) {
  const sanitized = useMemo(() => {
    return {
      ...initialBranding,
      colors: sanitizeThemeColors(initialBranding.colors),
    };
  }, [initialBranding]);

  const themeStyle = useMemo(() => {
    return generateCssVariables(sanitized.colors) as React.CSSProperties;
  }, [sanitized.colors]);

  return (
    <BrandingContext.Provider value={{ branding: sanitized, themeStyle }}>
      <div style={themeStyle} className="min-h-screen">
        {children}
      </div>
    </BrandingContext.Provider>
  );
}

export function useBranding(): BrandingContextValue {
  return useContext(BrandingContext);
}

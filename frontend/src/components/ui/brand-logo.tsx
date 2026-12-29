'use client';

import React, { useEffect, useState } from 'react';

export const DEFAULT_PLATFORM_LOGO_URL = '/images/logo.png';

/**
 * Validates that a logo URL uses an allowlisted safe path or HTTP(S) origin.
 * Rejects unsafe schemes (e.g. javascript:, data:, vbscript:) and protocol-relative URLs.
 */
export function resolveSafeLogoUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') {
    return DEFAULT_PLATFORM_LOGO_URL;
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return DEFAULT_PLATFORM_LOGO_URL;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fall back to default platform logo on malformed URL
  }
  return DEFAULT_PLATFORM_LOGO_URL;
}

export interface BrandLogoProps {
  src?: string | null | undefined;
  alt: string;
  className?: string | undefined;
  fallbackText?: string | undefined;
  testId?: string | undefined;
}

export function BrandLogo({
  src,
  alt,
  className = 'w-9 h-9',
  fallbackText = 'S',
  testId,
}: BrandLogoProps) {
  const safeSrc = resolveSafeLogoUrl(src);
  const [activeSrc, setActiveSrc] = useState<string>(safeSrc);
  const [failedCompletely, setFailedCompletely] = useState<boolean>(false);

  useEffect(() => {
    setActiveSrc(safeSrc);
    setFailedCompletely(false);
  }, [safeSrc]);

  if (failedCompletely) {
    return (
      <div
        data-testid={testId}
        aria-label={alt}
        className={`${className} bg-[#2E7D32] flex items-center justify-center font-bold text-white shadow-xs shrink-0 text-sm`}
      >
        {fallbackText.charAt(0) || 'S'}
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      data-testid={testId}
      onError={() => {
        if (activeSrc !== DEFAULT_PLATFORM_LOGO_URL) {
          setActiveSrc(DEFAULT_PLATFORM_LOGO_URL);
        } else {
          setFailedCompletely(true);
        }
      }}
      className={`${className} object-contain shrink-0`}
    />
  );
}

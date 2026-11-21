import { BadRequestException } from '@nestjs/common';
import { LmsVideoProvider } from '@prisma/client';
import { ALLOWED_VIDEO_HOSTS } from '../lms.constants.js';

export interface ValidatedVideoInfo {
  provider: LmsVideoProvider;
  url: string;
}

/**
 * Validates that a video URL strictly belongs to an allowlisted video provider.
 * Rejects raw file downloads, unauthorized hostnames, or javascript: schemes.
 */
export function validateLmsVideoUrl(rawUrl: string): ValidatedVideoInfo {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new BadRequestException('Video URL is required');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new BadRequestException('Invalid video URL format');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BadRequestException('Video URL must use HTTPS or HTTP protocol');
  }

  const hostname = parsed.hostname.toLowerCase();
  const isAllowed = ALLOWED_VIDEO_HOSTS.some(
    (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`),
  );

  if (!isAllowed) {
    throw new BadRequestException(
      `Disallowed video provider host: '${hostname}'. Only YouTube, Vimeo, and Google Drive links are allowed.`,
    );
  }

  let provider: LmsVideoProvider = LmsVideoProvider.NONE;
  if (hostname.includes('youtube.com') || hostname === 'youtu.be') {
    provider = LmsVideoProvider.YOUTUBE;
  } else if (hostname.includes('vimeo.com')) {
    provider = LmsVideoProvider.VIMEO;
  } else if (hostname.includes('drive.google.com')) {
    provider = LmsVideoProvider.GOOGLE_DRIVE;
  }

  return {
    provider,
    url: parsed.toString(),
  };
}

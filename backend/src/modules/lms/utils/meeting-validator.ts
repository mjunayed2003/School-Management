import { BadRequestException } from '@nestjs/common';
import { LmsMeetingProvider } from '@prisma/client';
import { ALLOWED_MEETING_HOSTS } from '../lms.constants.js';

export interface ValidatedMeetingInfo {
  provider: LmsMeetingProvider;
  url: string;
}

/**
 * Validates that a virtual meeting URL strictly belongs to an allowlisted virtual class provider.
 */
export function validateLmsMeetingUrl(rawUrl: string): ValidatedMeetingInfo {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new BadRequestException('Meeting URL is required');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new BadRequestException('Invalid meeting URL format');
  }

  if (parsed.protocol !== 'https:') {
    throw new BadRequestException('Meeting URL must use HTTPS');
  }

  const hostname = parsed.hostname.toLowerCase();
  const isAllowed = ALLOWED_MEETING_HOSTS.some(
    (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`),
  );

  if (!isAllowed) {
    throw new BadRequestException(
      `Disallowed meeting provider host: '${hostname}'. Only Zoom, Google Meet, Microsoft Teams, and Jitsi are allowed.`,
    );
  }

  let provider: LmsMeetingProvider;
  if (hostname.includes('zoom.us')) {
    provider = LmsMeetingProvider.ZOOM;
  } else if (hostname.includes('meet.google.com')) {
    provider = LmsMeetingProvider.GOOGLE_MEET;
  } else if (hostname.includes('teams.microsoft.com')) {
    provider = LmsMeetingProvider.MICROSOFT_TEAMS;
  } else if (hostname.includes('meet.jit.si')) {
    provider = LmsMeetingProvider.JITSI;
  } else {
    throw new BadRequestException(`Unrecognized meeting provider for host '${hostname}'`);
  }

  return {
    provider,
    url: parsed.toString(),
  };
}

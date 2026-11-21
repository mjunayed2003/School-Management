export const LMS_PERMISSIONS = {
  READ: 'lms.read',
  MANAGE: 'lms.manage',
  TEACH: 'lms.teach',
} as const;

export const ALLOWED_VIDEO_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'vimeo.com',
  'player.vimeo.com',
  'drive.google.com',
] as const;

export const ALLOWED_MEETING_HOSTS = [
  'zoom.us',
  'us04web.zoom.us',
  'us05web.zoom.us',
  'meet.google.com',
  'teams.microsoft.com',
  'meet.jit.si',
] as const;

export const MAX_ATTACHMENT_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export const LIVE_SESSION_LINK_WINDOW_MINUTES_BEFORE = 30; // 30 min before session start

export const DOWNLOAD_TOKEN_EXPIRATION_MS = 15 * 60 * 1000; // 15 minutes

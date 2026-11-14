import { DEFAULT_TIMEZONE } from '../constants/index.js';

/**
 * Formats a UTC Date to an Asia/Dhaka ISO-like date string (YYYY-MM-DD).
 */
export function formatDateToDhaka(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Formats a UTC Date to Asia/Dhaka localized timestamp string.
 */
export function formatDateTimeToDhaka(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

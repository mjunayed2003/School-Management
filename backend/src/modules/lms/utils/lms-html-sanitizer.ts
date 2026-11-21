import { BadRequestException } from '@nestjs/common';

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'blockquote',
  'a',
  'span',
  'code',
  'pre',
]);

const DANGEROUS_PATTERNS = [
  /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
  /<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi,
  /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
  /<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi,
  /<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi,
  /<form\b[^<]*(?:(?!<\/form>)<[^<]*)*<\/form>/gi,
  /<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi,
  /on\w+\s*=\s*(["'][^"']*["']|[^\s>]+)/gi,
  /javascript\s*:/gi,
  /vbscript\s*:/gi,
  /data\s*:\s*text\/html/gi,
];

/**
 * Escapes HTML characters for plain text.
 */
export function escapeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Sanitizes rich text content according to the LMS allowlist.
 * Blocks all raw scripts, iframes, and active content.
 */
export function sanitizeLmsRichText(input: string): string {
  if (!input) return '';

  let sanitized = input;

  // 1. Strip dangerous tags and active javascript vectors
  for (const pattern of DANGEROUS_PATTERNS) {
    if (pattern.test(sanitized)) {
      sanitized = sanitized.replace(pattern, '');
    }
  }

  // 2. Filter tags via regex parser
  const tagRegex = /<\/?([a-zA-Z0-9]+)([^>]*)>/gi;
  sanitized = sanitized.replace(tagRegex, (match, tagName: string, rawAttrs: string) => {
    const lowerTag = tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(lowerTag)) {
      return ''; // Strip disallowed tag entirely
    }

    const isClosing = match.startsWith('</');
    if (isClosing) {
      return `</${lowerTag}>`;
    }

    // Only allow safe attributes on allowed tags (e.g. href on <a>, class on <span>/<code>)
    if (lowerTag === 'a') {
      const hrefMatch = rawAttrs.match(/href\s*=\s*(["'])(.*?)\1/i);
      if (hrefMatch && hrefMatch[2]) {
        const href = hrefMatch[2].trim();
        // Disallow dangerous URI protocols
        if (
          href.toLowerCase().startsWith('javascript:') ||
          href.toLowerCase().startsWith('data:') ||
          href.toLowerCase().startsWith('vbscript:') ||
          href.startsWith('//')
        ) {
          return '';
        }
        return `<a href="${encodeURI(href)}" target="_blank" rel="noopener noreferrer">`;
      }
      return '';
    }

    return `<${lowerTag}>`;
  });

  return sanitized.trim();
}

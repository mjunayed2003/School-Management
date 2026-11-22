/**
 * HTML Sanitizer for Online Exams.
 * Strips script tags, styles, event handlers, javascript/vbscript/data URIs, raw iframes,
 * svg/math/forms, and malicious polyglots while allowing educational formatting (p, b, i, u, code, lists, table, img).
 */
export function sanitizeOnlineExamHtml(dirty: string | null | undefined): string {
  if (!dirty) return '';

  let sanitized = dirty;

  // 1. Strip script, style, and comments
  sanitized = sanitized.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  sanitized = sanitized.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  sanitized = sanitized.replace(/<!--[\s\S]*?-->/g, '');

  // 2. Strip raw iframes, embeds, objects, forms, svg, math, base, meta
  sanitized = sanitized.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '');
  sanitized = sanitized.replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '');
  sanitized = sanitized.replace(/<embed\b[^>]*>/gi, '');
  sanitized = sanitized.replace(/<form\b[^<]*(?:(?!<\/form>)<[^<]*)*<\/form>/gi, '');
  sanitized = sanitized.replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, '');
  sanitized = sanitized.replace(/<math\b[^<]*(?:(?!<\/math>)<[^<]*)*<\/math>/gi, '');
  sanitized = sanitized.replace(/<base\b[^>]*>/gi, '');
  sanitized = sanitized.replace(/<meta\b[^>]*>/gi, '');

  // 3. Strip all event handlers (on\w+=...)
  sanitized = sanitized.replace(/\s*on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // 4. Strip obfuscated / entity-encoded javascript:, vbscript:, data: URIs in href, src, or formaction
  // Handle entity decodes and control chars inside URLs
  sanitized = sanitized.replace(
    /(href|src|action|formaction)\s*=\s*(["'])(.*?)\2/gi,
    (fullMatch, attr, quote, val) => {
      let normalized = val
        .replace(/&#(\d+);?/g, (_: string, dec: string) => String.fromCharCode(parseInt(dec, 10)))
        .replace(/&#x([0-9a-fA-F]+);?/g, (_: string, hex: string) =>
          String.fromCharCode(parseInt(hex, 16)),
        )
        .replace(/&colon;?/gi, ':')
        .replace(/&tab;?/gi, '')
        .replace(/&newline;?/gi, '')
        .replace(/[\u0000-\u0020\s]+/g, '')
        .toLowerCase();

      if (
        normalized.startsWith('javascript:') ||
        normalized.startsWith('vbscript:') ||
        (normalized.startsWith('data:') && !normalized.startsWith('data:image/')) ||
        normalized.startsWith('//')
      ) {
        return `${attr}="#"`;
      }
      return fullMatch;
    },
  );

  return sanitized.trim();
}

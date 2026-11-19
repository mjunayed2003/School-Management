/**
 * Strict HTML Allowlist Sanitizer for Notices & Announcements
 * Ensures that limited rich text formatting can be published without raw HTML,
 * script execution, or XSS vectors.
 */

// Tags allowed in notice body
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
]);

// Tags whose inner content MUST also be completely excised
const DANGEROUS_BLOCK_TAGS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'noscript',
  'template',
  'svg',
  'canvas',
  'form',
  'select',
  'button',
  'textarea',
  'input',
];

/**
 * Escapes plain text content to neutralize any HTML tags.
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
 * Sanitizes rich text using an allowlist strategy.
 * Strips all disallowed tags, scripts, event handlers, and javascript: protocols.
 */
export function sanitizeRichText(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  let sanitized = html;

  // 1. Remove dangerous blocks and their contents completely (e.g. <script>...</script>)
  for (const tag of DANGEROUS_BLOCK_TAGS) {
    // eslint-disable-next-line security/detect-non-literal-regexp
    const blockRegex = new RegExp(`<${tag}[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
    sanitized = sanitized.replace(blockRegex, '');
    // Also remove stray self-closing or unclosed tags
    // eslint-disable-next-line security/detect-non-literal-regexp
    const strayRegex = new RegExp(`<${tag}[^>]*>`, 'gi');
    sanitized = sanitized.replace(strayRegex, '');
  }

  // 2. Remove HTML comments
  sanitized = sanitized.replace(/<!--[\s\\S]*?-->/g, '');

  // 3. Process tags through allowlist filter
  // Match any tag: opening, closing, or self-closing
  const tagRegex = /<\/?([a-zA-Z0-9]+)([^>]*)>/gi;

  sanitized = sanitized.replace(tagRegex, (_match, tagNameRaw: string, attrsRaw: string) => {
    const tagName = tagNameRaw.toLowerCase();

    if (!ALLOWED_TAGS.has(tagName)) {
      // Disallowed tag -> strip the tag markup completely
      return '';
    }

    const isClosing = _match.startsWith('</');
    if (isClosing) {
      return `</${tagName}>`;
    }

    // Special handling for self-closing <br>
    if (tagName === 'br') {
      return '<br />';
    }

    // Anchor tag: allowlist 'href' only with safe protocol
    if (tagName === 'a') {
      const hrefMatch = attrsRaw.match(/\bhref\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i);
      let safeHref = '';

      if (hrefMatch && hrefMatch[1]) {
        let rawHref = hrefMatch[1].trim();
        // Remove surrounding quotes
        if (
          (rawHref.startsWith('"') && rawHref.endsWith('"')) ||
          (rawHref.startsWith("'") && rawHref.endsWith("'"))
        ) {
          rawHref = rawHref.slice(1, -1).trim();
        }

        // Decode basic entities to prevent obfuscation e.g. java&#115;cript:
        const decoded = rawHref.replace(/&#(\d+);/g, (_, code) =>
          String.fromCharCode(Number(code)),
        );

        // Disallow javascript:, data:, vbscript:, and protocol-relative (//) URLs
        if (
          /^https?:\/\//i.test(decoded) ||
          /^mailto:/i.test(decoded) ||
          /^\/(?!\/)[a-zA-Z0-9_\-/.]*$/i.test(decoded)
        ) {
          safeHref = escapeHtml(rawHref);
        }
      }

      if (safeHref) {
        return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">`;
      }
      // If href is missing or malicious, omit anchor markup
      return '';
    }

    // Other allowed tags: strip all attributes completely to eliminate on* handlers, style, class
    return `<${tagName}>`;
  });

  return sanitized.trim();
}

/**
 * High-level notice body sanitizer honoring the `isRichText` toggle.
 */
export function sanitizeNoticeBody(body: string, isRichText = true): string {
  if (!body) return '';
  if (!isRichText) {
    return escapeHtml(body);
  }
  return sanitizeRichText(body);
}

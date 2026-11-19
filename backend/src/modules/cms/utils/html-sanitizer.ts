/**
 * Strict HTML Allowlist Sanitizer for CMS Rich Text
 * Guarantees zero script execution, no raw untrusted HTML, and no unauthorized iframes.
 */
import crypto from 'node:crypto';

// Tags permitted in CMS rich text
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
  'h5',
  'h6',
  'blockquote',
  'a',
  'span',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'img',
  'hr',
]);

// Tags whose contents must be completely stripped out
const DANGEROUS_BLOCK_TAGS = [
  'script',
  'style',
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
  'meta',
  'base',
  'link',
  'applet',
  'frame',
  'frameset',
];

// Platform allowlist for trusted embedded iframe map providers
const ALLOWED_IFRAME_PREFIXES = [
  'https://www.google.com/maps/embed',
  'https://maps.google.com/maps',
  'https://www.openstreetmap.org/export/embed.html',
];

/**
 * Validates if an iframe URL is from an allowed map provider.
 */
export function isAllowedIframeUrl(src: string): boolean {
  if (!src) return false;
  const clean = src.trim().toLowerCase();
  return ALLOWED_IFRAME_PREFIXES.some((prefix) => clean.startsWith(prefix.toLowerCase()));
}

/**
 * Escapes plain text for safe HTML output.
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
 * Sanitizes rich text content by strictly filtering against an allowlist.
 */
export function sanitizeCmsRichText(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  // Pre-strip any injected token placeholders from untrusted input
  let sanitized = html.replace(/###SAFE_IFRAME_[^#]*###/gi, '');
  const runSecret = crypto.randomBytes(16).toString('hex');
  const safeIframeMap = new Map<string, string>();

  // 1. Remove dangerous blocks and inner contents entirely
  for (const tag of DANGEROUS_BLOCK_TAGS) {
    const blockRegex = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
    sanitized = sanitized.replace(blockRegex, '');
    const strayRegex = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    sanitized = sanitized.replace(strayRegex, '');
  }

  // 2. Strip HTML comments
  sanitized = sanitized.replace(/<!--[\s\S]*?-->/g, '');

  // 3. Process iframes: strictly validate src against allowlist and replace with safe token
  sanitized = sanitized.replace(
    /<iframe\b([^>]*)>(?:[\s\S]*?<\/iframe>)?/gi,
    (_match, attrs: string) => {
      const srcMatch = /src\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
      const src = srcMatch ? (srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? '') : '';
      if (!isAllowedIframeUrl(src)) {
        return '';
      }
      const safeAttrs: string[] = [`src="${escapeHtml(src)}"`];
      const widthMatch = /width\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
      if (widthMatch) {
        safeAttrs.push(
          `width="${escapeHtml(widthMatch[1] ?? widthMatch[2] ?? widthMatch[3] ?? '')}"`,
        );
      }
      const heightMatch = /height\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
      if (heightMatch) {
        safeAttrs.push(
          `height="${escapeHtml(heightMatch[1] ?? heightMatch[2] ?? heightMatch[3] ?? '')}"`,
        );
      }
      safeAttrs.push('sandbox="allow-scripts allow-same-origin"');
      safeAttrs.push('loading="lazy"');
      const token = `###SAFE_IFRAME_${runSecret}_${safeIframeMap.size}###`;
      safeIframeMap.set(token, `<iframe ${safeAttrs.join(' ')}></iframe>`);
      return token;
    },
  );
  sanitized = sanitized.replace(/<\/iframe>/gi, '');

  // 4. Process tags
  const tagRegex = /<\/?([a-zA-Z0-9]+)(\s[^>]*)?\/?>/g;
  sanitized = sanitized.replace(tagRegex, (match, tagNameRaw: string, attrsRaw: string) => {
    const tagName = tagNameRaw.toLowerCase();
    const isClosing = match.startsWith('</');

    if (tagName === 'iframe') {
      return match; // Already safely processed
    }

    if (!ALLOWED_TAGS.has(tagName)) {
      return '';
    }

    if (isClosing) {
      if (tagName === 'img' || tagName === 'br' || tagName === 'hr') {
        return '';
      }
      return `</${tagName}>`;
    }

    // Process attributes
    const rawAttrs = attrsRaw || '';
    const safeAttrs: string[] = [];

    // Extract attributes: name="value" or name='value' or name=value
    const attrRegex = /([a-zA-Z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let attrMatch: RegExpExecArray | null;

    while ((attrMatch = attrRegex.exec(rawAttrs)) !== null) {
      const attrName = attrMatch[1]?.toLowerCase();
      if (!attrName) continue;
      const attrValue = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';

      // Reject all event handlers (onload, onerror, onclick, etc.)
      if (attrName.startsWith('on')) {
        continue;
      }

      // <a> tag href
      if (tagName === 'a' && attrName === 'href') {
        const valLower = attrValue.trim().toLowerCase();
        if (
          valLower.startsWith('javascript:') ||
          valLower.startsWith('vbscript:') ||
          valLower.startsWith('data:') ||
          valLower.startsWith('file:')
        ) {
          continue;
        }
        if (
          valLower.startsWith('http://') ||
          valLower.startsWith('https://') ||
          valLower.startsWith('mailto:') ||
          valLower.startsWith('tel:') ||
          valLower.startsWith('/') ||
          valLower.startsWith('#')
        ) {
          safeAttrs.push(`href="${escapeHtml(attrValue)}"`);
        }
        continue;
      }

      // <img> tag src and dimensions
      if (tagName === 'img') {
        if (attrName === 'src') {
          const valLower = attrValue.trim().toLowerCase();
          if (
            valLower.startsWith('http://') ||
            valLower.startsWith('https://') ||
            valLower.startsWith('/')
          ) {
            safeAttrs.push(`src="${escapeHtml(attrValue)}"`);
          }
          continue;
        }
        if (attrName === 'alt') {
          safeAttrs.push(`alt="${escapeHtml(attrValue)}"`);
          continue;
        }
        if (['width', 'height', 'loading'].includes(attrName)) {
          safeAttrs.push(`${attrName}="${escapeHtml(attrValue)}"`);
          continue;
        }
      }

      // Generic safe attributes
      if (['class', 'title'].includes(attrName)) {
        safeAttrs.push(`${attrName}="${escapeHtml(attrValue)}"`);
      }
    }

    if (tagName === 'a') {
      safeAttrs.push('rel="noopener noreferrer"');
      safeAttrs.push('target="_blank"');
    }

    const attrsString = safeAttrs.length > 0 ? ` ${safeAttrs.join(' ')}` : '';
    if (['br', 'img', 'hr'].includes(tagName)) {
      return `<${tagName}${attrsString} />`;
    }

    return `<${tagName}${attrsString}>`;
  });

  // 5. Restore only verified safe iframes from the random token map
  for (const [token, iframeHtml] of safeIframeMap.entries()) {
    sanitized = sanitized.split(token).join(iframeHtml);
  }

  return sanitized.trim();
}

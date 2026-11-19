'use client';

import React from 'react';

interface SafeHtmlProps {
  content?: string;
  html?: string;
  className?: string;
}

/**
 * Safely parses and renders limited HTML tags into pure React elements WITHOUT
 * dangerouslySetInnerHTML.
 *
 * Any script (and its contents), style, event handler, iframe, or unsafe attribute is completely ignored.
 * Plain text nodes are rendered as native React strings which the browser naturally escapes.
 */
export function SafeHtml({ content, html, className = '' }: SafeHtmlProps) {
  const rawContent = html ?? content ?? '';
  if (!rawContent) return null;

  // If there are no HTML tags, render clean plain text
  if (!rawContent.includes('<') || !rawContent.includes('>')) {
    return <div className={className}>{rawContent}</div>;
  }

  // Tokenize string by HTML tags using simple non-backtracking delimiter
  const tokens = rawContent.split(/(<[^>]+>)/g);

  const elements = parseTokens(tokens);

  return <div className={`prose prose-sm max-w-none text-slate-800 ${className}`}>{elements}</div>;
}

function parseTokens(tokens: string[]): React.ReactNode[] {
  const elements: React.ReactNode[] = [];
  let currentKey = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;

    const lower = token.toLowerCase();

    // Line breaks
    if (lower === '<br>' || lower === '<br/>' || lower === '<br />') {
      elements.push(<br key={`br-${currentKey++}`} />);
      continue;
    }

    // Completely strip script and its inner content
    if (lower.startsWith('<script')) {
      const closingIdx = findClosingTag(tokens, i, 'script');
      if (closingIdx > i) {
        i = closingIdx;
        continue;
      }
    }

    // Completely strip style and its inner content
    if (lower.startsWith('<style')) {
      const closingIdx = findClosingTag(tokens, i, 'style');
      if (closingIdx > i) {
        i = closingIdx;
        continue;
      }
    }

    // Ignore or strip iframe, object, embeds, svg, img, forms
    if (
      lower.startsWith('<iframe') ||
      lower.startsWith('</iframe') ||
      lower.startsWith('<object') ||
      lower.startsWith('</object') ||
      lower.startsWith('<embed') ||
      lower.startsWith('</embed') ||
      lower.startsWith('<svg') ||
      lower.startsWith('</svg') ||
      lower.startsWith('<img') ||
      lower.startsWith('<form') ||
      lower.startsWith('</form') ||
      lower.startsWith('<input')
    ) {
      continue;
    }

    // Paragraph
    if (lower.startsWith('<p>') || lower.startsWith('<p ')) {
      const closingIdx = findClosingTag(tokens, i, 'p');
      if (closingIdx > i) {
        const innerTokens = tokens.slice(i + 1, closingIdx);
        elements.push(
          <p key={`p-${currentKey++}`} className="mb-2 last:mb-0">
            {parseTokens(innerTokens)}
          </p>,
        );
        i = closingIdx;
        continue;
      }
    }

    // Safe inline formatting
    if (lower.startsWith('<strong>') || lower.startsWith('<b>')) {
      const closingIdx = findClosingTag(tokens, i, lower.startsWith('<strong>') ? 'strong' : 'b');
      if (closingIdx > i) {
        const innerTokens = tokens.slice(i + 1, closingIdx);
        elements.push(<strong key={`b-${currentKey++}`}>{parseTokens(innerTokens)}</strong>);
        i = closingIdx;
        continue;
      }
    }

    if (lower.startsWith('<em>') || lower.startsWith('<i>')) {
      const closingIdx = findClosingTag(tokens, i, lower.startsWith('em') ? 'em' : 'i');
      if (closingIdx > i) {
        const innerTokens = tokens.slice(i + 1, closingIdx);
        elements.push(<em key={`em-${currentKey++}`}>{parseTokens(innerTokens)}</em>);
        i = closingIdx;
        continue;
      }
    }

    if (lower.startsWith('<u>')) {
      const closingIdx = findClosingTag(tokens, i, 'u');
      if (closingIdx > i) {
        const innerTokens = tokens.slice(i + 1, closingIdx);
        elements.push(<u key={`u-${currentKey++}`}>{parseTokens(innerTokens)}</u>);
        i = closingIdx;
        continue;
      }
    }

    // Safe list item
    if (lower.startsWith('<li>')) {
      const closingIdx = findClosingTag(tokens, i, 'li');
      if (closingIdx > i) {
        const innerTokens = tokens.slice(i + 1, closingIdx);
        elements.push(
          <li key={`li-${currentKey++}`} className="ml-4 list-disc">
            {parseTokens(innerTokens)}
          </li>,
        );
        i = closingIdx;
        continue;
      }
    }

    // Skip standalone closing tags that were consumed or stray tags
    if (token.startsWith('<') && token.endsWith('>')) {
      continue;
    }

    // Text node: always rendered inert as standard React string
    elements.push(<span key={`txt-${currentKey++}`}>{token}</span>);
  }

  return elements;
}

function findClosingTag(tokens: string[], startIdx: number, tag: string): number {
  const target = `</${tag}>`.toLowerCase();
  for (let j = startIdx + 1; j < tokens.length; j++) {
    if (tokens[j]?.trim().toLowerCase() === target) {
      return j;
    }
  }
  return -1;
}

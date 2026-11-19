/**
 * Bilingual (English & Bangla) Profanity, Slur and Abuse Detection Engine
 * Protects parent-teacher communication from harassment, vulgarity, and toxic language.
 */

// Common English abusive words, threats, and harassment terms
const DEFAULT_ENGLISH_ABUSIVE_TERMS = new Set([
  'bastard',
  'bitch',
  'idiot',
  'stupid',
  'scoundrel',
  'harass',
  'threat',
  'abuse',
  'kill',
  'murder',
  'slap',
  'beat',
  'asshole',
  'fuck',
  'shit',
  'cunt',
  'dick',
  'whore',
  'slut',
  'moron',
  'loser',
  'retard',
]);

// Common Bangla abusive words in Unicode script and Latin/Banglish transliteration
const DEFAULT_BANGLA_ABUSIVE_TERMS = new Set([
  // Unicode Bangla
  'কুত্তা',
  'শুয়োর',
  'হারামি',
  'খানকি',
  'মাদারচোদ',
  'বাইনচোদ',
  'চোদা',
  'শুয়োরের',
  'বেশ্যা',
  'মাগী',
  'চোর',
  'বাটপার',
  'জালিয়াত',
  'গাধা',
  'বেইমান',
  'বদমাশ',
  // Banglish / Transliterated
  'kutta',
  'shuyor',
  'harami',
  'khanki',
  'madarchod',
  'bainchod',
  'magi',
  'besha',
  'chod',
  'batpar',
  'bodmash',
  'shala',
]);

/**
 * Normalizes input text to neutralize leetspeak, zero-width characters, and evasive formatting.
 */
function normalizeText(input: string): string {
  if (!input) return '';

  return (
    input
      // Strip zero-width and invisible format characters (ZWNJ \u200C, ZWJ \u200D, ZWSP \u200B, BOM \uFEFF)
      .replace(/[\u200B-\u200D\uFEFF\u00AD]/gu, '')
      .toLowerCase()
      // Replace common leetspeak substitutions
      .replace(/@/g, 'a')
      .replace(/\$/g, 's')
      .replace(/0/g, 'o')
      .replace(/1/g, 'i')
      .replace(/!/g, 'i')
      .replace(/3/g, 'e')
      .replace(/5/g, 's')
      // Strip punctuation except unicode letters, marks/vowels, numbers and spaces
      .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * Returns a collapsed string with zero whitespace or separators to catch letter-spaced words
 * e.g. "h a r a m i" -> "harami" or "h.a.r.a.m.i" -> "harami".
 */
function collapseText(input: string): string {
  if (!input) return '';
  return input
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/gu, '')
    .toLowerCase()
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/!/g, 'i')
    .replace(/3/g, 'e')
    .replace(/5/g, 's')
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '');
}

export interface AbuseCheckResult {
  isAbusive: boolean;
  matchedTerms: string[];
}

/**
 * Evaluates whether a text message contains abusive, obscene, or threatening language.
 *
 * @param content The raw message body
 * @param customBlockedWords Optional tenant-level custom blocked terms
 */
export function scanForAbuse(content: string, customBlockedWords: string[] = []): AbuseCheckResult {
  if (!content || typeof content !== 'string') {
    return { isAbusive: false, matchedTerms: [] };
  }

  const normalized = normalizeText(content);
  const collapsed = collapseText(content);
  const words = normalized.split(/\s+/).filter(Boolean);

  const matched = new Set<string>();

  // Check individual tokenized words
  for (const word of words) {
    if (DEFAULT_ENGLISH_ABUSIVE_TERMS.has(word)) {
      matched.add(word);
    }
    if (DEFAULT_BANGLA_ABUSIVE_TERMS.has(word)) {
      matched.add(word);
    }
    for (const custom of customBlockedWords) {
      const cleanCustom = custom.trim().toLowerCase();
      if (cleanCustom && word === cleanCustom) {
        matched.add(custom);
      }
    }
  }

  // Check substring matches on normalized text
  for (const term of DEFAULT_BANGLA_ABUSIVE_TERMS) {
    if (term.length >= 4 && normalized.includes(term)) {
      matched.add(term);
    }
  }

  for (const term of DEFAULT_ENGLISH_ABUSIVE_TERMS) {
    if (term.length >= 4 && normalized.includes(term)) {
      matched.add(term);
    }
  }

  // Check collapsed string to catch delimiter-spaced evasions (e.g. "h a r a m i" or "f.u.c.k")
  for (const term of DEFAULT_BANGLA_ABUSIVE_TERMS) {
    if (term.length >= 4 && collapsed.includes(term)) {
      matched.add(term);
    }
  }

  for (const term of DEFAULT_ENGLISH_ABUSIVE_TERMS) {
    if (term.length >= 4 && collapsed.includes(term)) {
      matched.add(term);
    }
  }

  for (const custom of customBlockedWords) {
    const cleanCustom = custom.trim().toLowerCase();
    if (
      cleanCustom.length >= 4 &&
      (normalized.includes(cleanCustom) || collapsed.includes(cleanCustom))
    ) {
      matched.add(custom);
    }
  }

  const matchedTerms = Array.from(matched);
  return {
    isAbusive: matchedTerms.length > 0,
    matchedTerms,
  };
}

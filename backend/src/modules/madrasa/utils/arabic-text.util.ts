/**
 * Arabic & Bangla Text Utilities: RTL-Safe Rendering & Diacritics Preservation
 *
 * Implements Arabic text normalization WITHOUT destroying diacritics (Harakat / Tashkeel),
 * Unicode NFC normalization, RTL directionality markers, and search normalization.
 */

// Arabic Tashkeel / Harakat Unicode Range: \u064B - \u0652, plus \u0670 (Superscript Alif)
export const ARABIC_DIACRITICS_REGEX = /[\u064B-\u0652\u0670\u0653\u0654\u0655]/g;

// Arabic Tatweel (Kashida)
export const ARABIC_TATWEEL = '\u0640';

// Unicode Directional Formatting Characters
export const UNICODE_RLM = '\u200F'; // Right-to-Left Mark
export const UNICODE_LRM = '\u200E'; // Left-to-Right Mark
export const UNICODE_RLI = '\u2067'; // Right-to-Left Isolate
export const UNICODE_PDI = '\u2069'; // Pop Directional Isolate

export class ArabicTextUtil {
  /**
   * Normalizes Arabic text for persistent storage WITHOUT destroying diacritics.
   * - Applies Unicode Canonical Composition (NFC)
   * - Cleans invisible non-standard whitespace while keeping Tashkeel / Harakat intact
   * - Preserves Shaddah, Fathah, Dammah, Kasrah, Sukun, Tanween, and Dagger Alif
   */
  static normalizePreservingDiacritics(text: string | null | undefined): string {
    if (!text) return '';

    // 1. Unicode NFC canonical composition
    let normalized = text.normalize('NFC');

    // 2. Strip dangerous Unicode Bidirectional overrides and isolate spoofing characters (\u202A - \u202E, \u2066 - \u2069)
    normalized = normalized.replace(/[\u202A-\u202E\u2066-\u2069]/g, '');

    // 3. Strip zero-width non-printing characters (\u200B zero-width space, \uFEFF BOM, \u00AD soft hyphen)
    normalized = normalized.replace(/[\u200B\uFEFF\u00AD]/g, '');

    // 4. Normalize whitespace (tabs, non-breaking spaces -> single space)
    normalized = normalized.replace(
      /[\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/g,
      ' ',
    );
    normalized = normalized.replace(/\s+/g, ' ').trim();

    return normalized;
  }

  /**
   * Generates a search-friendly folded key for indexing and fuzzy search.
   * Normalizes Alef variants (أ, إ, آ, ٱ -> ا), Taa Marbuta (ة -> ه), and strips Tashkeel ONLY for the search index.
   * Original stored and rendered strings retain full diacritics.
   */
  static normalizeForSearchIndex(text: string | null | undefined): string {
    if (!text) return '';

    return text
      .normalize('NFD')
      .replace(ARABIC_DIACRITICS_REGEX, '') // Strip Harakat for fuzzy search
      .replace(new RegExp(ARABIC_TATWEEL, 'g'), '') // Strip Tatweel
      .replace(/[أإآٱ]/g, 'ا') // Normalize Alef variants
      .replace(/[ة]/g, 'ه') // Normalize Taa Marbuta
      .replace(/[ى]/g, 'ي') // Normalize Alif Maqsura
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /**
   * Wraps an Arabic string in Unicode Right-to-Left directional markers (RLM / RLI).
   * Ensures that mixed Arabic-Bangla-English text or Arabic text with Western numerals
   * does not flip numbers or punctuation backwards when rendered.
   */
  static wrapRtlSafe(text: string | null | undefined): string {
    if (!text) return '';
    const cleaned = text.trim();
    if (!cleaned) return '';

    // Wrap with Right-to-Left Isolate and Pop Directional Isolate
    return `${UNICODE_RLI}${cleaned}${UNICODE_PDI}`;
  }

  /**
   * Checks whether a given string contains Arabic characters.
   */
  static containsArabic(text: string | null | undefined): boolean {
    if (!text) return false;
    // Arabic Unicode block: \u0600 - \u06FF, \u0750 - \u077F, \u08A0 - \u08FF
    return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
  }

  /**
   * Checks whether a given string contains Bengali characters.
   */
  static containsBengali(text: string | null | undefined): boolean {
    if (!text) return false;
    // Bengali Unicode block: \u0980 - \u09FF
    return /[\u0980-\u09FF]/.test(text);
  }
}

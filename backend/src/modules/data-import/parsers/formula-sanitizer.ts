/**
 * CSV / Excel Formula Injection (DDE / CSV Injection) Neutralizer.
 *
 * Spreadsheets (Excel, Calc, Google Sheets) treat cells beginning with:
 *   = (Formula / DDE commands)
 *   + (Arithmetic formula prefix)
 *   - (Arithmetic formula prefix)
 *   @ (Excel function prefix)
 *   \t (Tab character, used in some software to bypass formula checks)
 *   \r (Carriage return prefix)
 * as formulas or executable DDE payloads.
 *
 * To safely store and export data, any string beginning with these characters
 * is prefixed with a single quote (') which tells spreadsheet software to interpret
 * the cell strictly as plain text, eliminating formula execution and code injection.
 */

const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r', '%', '|'];

const INVISIBLE_PREFIX_REGEX =
  /^[\u200B-\u200D\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069\s\r\t]+/;

/**
 * Checks whether a raw cell string begins with a formula trigger character
 * or contains potential Dynamic Data Exchange (DDE) command sequences.
 * Strips zero-width invisible characters before checking.
 */
export function isFormulaInjectionPayload(raw: string): boolean {
  if (!raw || typeof raw !== 'string') {
    return false;
  }

  // Strip leading invisible characters, zero-width spaces, and whitespace
  const trimmed = raw.replace(INVISIBLE_PREFIX_REGEX, '');
  if (trimmed.length === 0) {
    return false;
  }

  const firstChar = trimmed[0]!;
  if (FORMULA_PREFIXES.includes(firstChar)) {
    return true;
  }

  // Check for pipe '|' commands often used in DDE payloads like: =cmd|'/c calc'!A1
  if (trimmed.includes('|') && (trimmed.startsWith('=') || trimmed.startsWith('+'))) {
    return true;
  }

  return false;
}

/**
 * Neutralizes a potential formula injection value by prefixing it with a single quote (').
 * If the value is already safely quoted or harmless, returns it cleaned.
 */
export function neutralizeFormula(raw: string): string {
  if (!raw || typeof raw !== 'string') {
    return raw;
  }

  if (raw.startsWith("'")) {
    return raw;
  }

  if (isFormulaInjectionPayload(raw)) {
    // Strip invisible characters and prepend single quote
    const cleaned = raw.replace(INVISIBLE_PREFIX_REGEX, '');
    return `'${cleaned}`;
  }

  return raw;
}

/**
 * Sanitizes any cell value for safe CSV/Excel template generation or export.
 */
export function sanitizeCellForExport(val: unknown): string {
  if (val === null || val === undefined) {
    return '';
  }

  const str = String(val);
  return neutralizeFormula(str);
}

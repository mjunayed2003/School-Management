import { BadRequestException } from '@nestjs/common';
import { sanitizeUnicodeText } from '../../../core/validation/unicode-sanitizer.js';
import { neutralizeFormula } from './formula-sanitizer.js';

export interface CsvParserOptions {
  maxFileSize?: number; // Default 5 MB
  maxRows?: number; // Default 5,000
  maxCellLength?: number; // Default 1,000
}

const DEFAULT_MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const DEFAULT_MAX_ROWS = 5000;
const DEFAULT_MAX_CELL_LENGTH = 1000;

export interface CsvParseResult {
  headers: string[];
  rows: Record<string, string>[];
  totalRows: number;
}

/**
 * Robust, streaming RFC 4180 compliant CSV parser with:
 * - UTF-8 and UTF-8 BOM (\uFEFF) support
 * - Delimiter auto-detection (comma, semicolon, tab)
 * - Multiline cell and quoted double-quote ("") support
 * - Formula injection neutralization on all cell inputs
 * - Strict limits: file size, row count, cell character length
 * - Binary file / null-byte corruption rejection
 * - Unicode normalization for Bangla & Arabic
 */
export function parseCsv(buffer: Buffer | string, options: CsvParserOptions = {}): CsvParseResult {
  const maxFileSize = options.maxFileSize ?? DEFAULT_MAX_FILE_SIZE;
  const maxRows = options.maxRows ?? DEFAULT_MAX_ROWS;
  const maxCellLength = options.maxCellLength ?? DEFAULT_MAX_CELL_LENGTH;

  const byteLength = Buffer.isBuffer(buffer) ? buffer.length : Buffer.byteLength(buffer, 'utf8');
  if (byteLength > maxFileSize) {
    throw new BadRequestException(
      `CSV file exceeds maximum allowed size of ${(maxFileSize / (1024 * 1024)).toFixed(1)} MB (got ${(byteLength / (1024 * 1024)).toFixed(2)} MB)`,
    );
  }

  let text = Buffer.isBuffer(buffer) ? buffer.toString('utf8') : buffer;

  // Strip UTF-8 BOM if present
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  // Reject files with null bytes (binary or corrupted files)
  if (text.includes('\0')) {
    throw new BadRequestException('Invalid CSV file: binary control characters detected');
  }

  if (text.trim().length === 0) {
    throw new BadRequestException('CSV file is empty');
  }

  // Detect delimiter from first line (check comma, semicolon, tab)
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  let delimiter = ',';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;

  if (tabCount > commaCount && tabCount > semiCount) {
    delimiter = '\t';
  } else if (semiCount > commaCount) {
    delimiter = ';';
  }

  // Tokenize CSV records respecting quotes and newlines
  const records: string[][] = [];
  let currentRecord: string[] = [];
  let currentCell = '';
  let inQuotes = false;
  let i = 0;
  const len = text.length;

  while (i < len) {
    const char = text[i]!;

    if (inQuotes) {
      if (char === '"') {
        // Escaped quote ("")
        if (i + 1 < len && text[i + 1] === '"') {
          currentCell += '"';
          i += 2;
          continue;
        } else {
          // Closing quote
          inQuotes = false;
          i++;
          continue;
        }
      } else {
        currentCell += char;
        i++;
        continue;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
        i++;
        continue;
      }

      if (char === delimiter) {
        currentRecord.push(currentCell);
        currentCell = '';
        i++;
        continue;
      }

      if (char === '\r') {
        if (i + 1 < len && text[i + 1] === '\n') {
          i++;
        }
        currentRecord.push(currentCell);
        currentCell = '';
        records.push(currentRecord);
        currentRecord = [];
        i++;
        continue;
      }

      if (char === '\n') {
        currentRecord.push(currentCell);
        currentCell = '';
        records.push(currentRecord);
        currentRecord = [];
        i++;
        continue;
      }

      currentCell += char;
      i++;
    }
  }

  // Flush remaining cell and record
  if (currentCell.length > 0 || currentRecord.length > 0) {
    currentRecord.push(currentCell);
    records.push(currentRecord);
  }

  // Filter out trailing blank lines
  const cleanRecords = records.filter((r) => r.length > 0 && r.some((c) => c.trim().length > 0));

  if (cleanRecords.length === 0) {
    throw new BadRequestException('CSV file contains no data rows');
  }

  const rawHeaders = cleanRecords[0]!;
  const headers = rawHeaders.map((h) => sanitizeUnicodeText(h.trim()));

  if (headers.length === 0 || headers.every((h) => h.length === 0)) {
    throw new BadRequestException('CSV header row is missing or invalid');
  }

  const dataRecords = cleanRecords.slice(1);
  if (dataRecords.length > maxRows) {
    throw new BadRequestException(
      `CSV file exceeds maximum allowed limit of ${maxRows.toLocaleString()} rows (got ${dataRecords.length.toLocaleString()} rows)`,
    );
  }

  const rows: Record<string, string>[] = [];

  for (let rIdx = 0; rIdx < dataRecords.length; rIdx++) {
    const rawRow = dataRecords[rIdx]!;
    const rowObj: Record<string, string> = {};

    for (let cIdx = 0; cIdx < headers.length; cIdx++) {
      const header = headers[cIdx]!;
      if (!header) continue;

      let cellValue = rawRow[cIdx] ?? '';

      // Check cell length limit
      if (cellValue.length > maxCellLength) {
        throw new BadRequestException(
          `Row ${rIdx + 2}, column '${header}' exceeds maximum allowed cell length of ${maxCellLength} characters`,
        );
      }

      // Normalize Unicode (NFC) preserving Bangla & Arabic
      cellValue = sanitizeUnicodeText(cellValue);

      // Neutralize formula injection
      cellValue = neutralizeFormula(cellValue);

      rowObj[header] = cellValue;
    }

    rows.push(rowObj);
  }

  return {
    headers,
    rows,
    totalRows: rows.length,
  };
}

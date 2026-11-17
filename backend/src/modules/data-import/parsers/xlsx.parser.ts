import zlib from 'node:zlib';
import { BadRequestException } from '@nestjs/common';
import { sanitizeUnicodeText } from '../../../core/validation/unicode-sanitizer.js';
import { neutralizeFormula } from './formula-sanitizer.js';

export interface XlsxParserOptions {
  maxFileSize?: number; // Default 5 MB
  maxRows?: number; // Default 5,000
  maxCellLength?: number; // Default 1,000
  maxUncompressedSize?: number; // Default 20 MB (Zip Bomb defense)
  maxSingleEntrySize?: number; // Default 10 MB
  maxCompressionRatio?: number; // Default 20:1
}

const DEFAULT_MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const DEFAULT_MAX_ROWS = 5000;
const DEFAULT_MAX_CELL_LENGTH = 1000;
const DEFAULT_MAX_UNCOMPRESSED_SIZE = 20 * 1024 * 1024; // 20 MB
const DEFAULT_MAX_SINGLE_ENTRY_SIZE = 10 * 1024 * 1024; // 10 MB
const DEFAULT_MAX_COMPRESSION_RATIO = 20;

interface ZipEntry {
  fileName: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

export interface XlsxParseResult {
  headers: string[];
  rows: Record<string, string>[];
  totalRows: number;
  sheetName: string;
}

/**
 * Hardened OpenXML (.xlsx) Parser with:
 * 1. Strict Macro & VBA file rejection (.xlsm, .xlsb, vbaProject.bin)
 * 2. Zip-Bomb & Decompression ratio inspection prior to decompression
 * 3. XXE & External Entity DTD parsing elimination
 * 4. Cell length, sheet count, and row limits
 * 5. Formula evaluation prevention (raw value extraction only)
 * 6. Formula injection neutralization
 * 7. Unicode normalization for Bangla & Arabic
 */
export function parseXlsx(buffer: Buffer, options: XlsxParserOptions = {}): XlsxParseResult {
  const maxFileSize = options.maxFileSize ?? DEFAULT_MAX_FILE_SIZE;
  const maxRows = options.maxRows ?? DEFAULT_MAX_ROWS;
  const maxCellLength = options.maxCellLength ?? DEFAULT_MAX_CELL_LENGTH;
  const maxUncompressedSize = options.maxUncompressedSize ?? DEFAULT_MAX_UNCOMPRESSED_SIZE;
  const maxSingleEntrySize = options.maxSingleEntrySize ?? DEFAULT_MAX_SINGLE_ENTRY_SIZE;
  const maxRatio = options.maxCompressionRatio ?? DEFAULT_MAX_COMPRESSION_RATIO;

  // 1. File Size Verification
  if (buffer.length > maxFileSize) {
    throw new BadRequestException(
      `Excel file exceeds maximum allowed size of ${(maxFileSize / (1024 * 1024)).toFixed(1)} MB (got ${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`,
    );
  }

  // 2. Reject Legacy OLE2 Binary Excel (.xls)
  // OLE2 Compound Document magic bytes: \xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1
  if (
    buffer.length >= 8 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0 &&
    buffer[4] === 0xa1 &&
    buffer[5] === 0xb1 &&
    buffer[6] === 0x1a &&
    buffer[7] === 0xe1
  ) {
    throw new BadRequestException(
      'Legacy binary Excel files (.xls) are not supported due to security risks. Please use modern .xlsx format.',
    );
  }

  // 3. Verify Standard ZIP Magic Bytes (PK\x03\x04)
  if (
    buffer.length < 4 ||
    buffer[0] !== 0x50 ||
    buffer[1] !== 0x4b ||
    buffer[2] !== 0x03 ||
    buffer[3] !== 0x04
  ) {
    throw new BadRequestException(
      'Invalid Excel file format: missing standard OpenXML ZIP signature',
    );
  }

  // 4. Parse ZIP Central Directory to inspect entries safely without blind decompression
  const entries = parseZipCentralDirectory(buffer);

  if (entries.length > 50) {
    throw new BadRequestException(
      `Excel file contains too many internal archive entries (${entries.length}), potential archive bomb rejected`,
    );
  }

  // 5. Macro Detection & Zip-Bomb Defense across all entries
  let totalUncompressed = 0;

  for (const entry of entries) {
    const lowerName = entry.fileName.toLowerCase();

    // Strict Macro & VBA Rejection
    if (
      lowerName.includes('vbaproject.bin') ||
      lowerName.endsWith('.vba') ||
      lowerName.includes('/vba/') ||
      lowerName.includes('macroenabled')
    ) {
      throw new BadRequestException(
        'Excel files containing macros or VBA code are strictly forbidden for security reasons',
      );
    }

    // Zip-Bomb: Single entry uncompressed size check
    if (entry.uncompressedSize > maxSingleEntrySize) {
      throw new BadRequestException(
        `Excel archive entry '${entry.fileName}' exceeds maximum uncompressed limit of ${(maxSingleEntrySize / (1024 * 1024)).toFixed(1)} MB (potential zip bomb)`,
      );
    }

    totalUncompressed += entry.uncompressedSize;

    // Zip-Bomb: Compression ratio check
    if (entry.compressedSize > 0) {
      const ratio = entry.uncompressedSize / entry.compressedSize;
      if (ratio > maxRatio && entry.uncompressedSize > 1024 * 1024) {
        throw new BadRequestException(
          `Abnormal compression ratio (${ratio.toFixed(1)}:1) detected in '${entry.fileName}' (potential zip bomb)`,
        );
      }
    }
  }

  if (totalUncompressed > maxUncompressedSize) {
    throw new BadRequestException(
      `Total uncompressed size of Excel archive (${(totalUncompressed / (1024 * 1024)).toFixed(1)} MB) exceeds limit of ${(maxUncompressedSize / (1024 * 1024)).toFixed(1)} MB (zip bomb defense)`,
    );
  }

  // 6. Locate essential OpenXML files:
  // - xl/sharedStrings.xml (optional if inline strings are used)
  // - xl/worksheets/sheet1.xml (primary data sheet)
  const sharedStringsEntry = entries.find(
    (e) => e.fileName.toLowerCase() === 'xl/sharedstrings.xml',
  );
  const sheetEntry = entries.find(
    (e) =>
      e.fileName.toLowerCase() === 'xl/worksheets/sheet1.xml' ||
      e.fileName.toLowerCase().match(/^xl\/worksheets\/sheet\d+\.xml$/),
  );

  if (!sheetEntry) {
    throw new BadRequestException('Invalid Excel file: no worksheet data found in archive');
  }

  // 7. Decompress Shared Strings
  const sharedStrings: string[] = [];
  if (sharedStringsEntry) {
    const xmlBuffer = extractZipEntry(buffer, sharedStringsEntry);
    const xml = xmlBuffer.toString('utf8');
    assertNoXxe(xml);
    extractSharedStrings(xml, sharedStrings);
  }

  // 8. Decompress Worksheet XML
  const sheetXmlBuffer = extractZipEntry(buffer, sheetEntry);
  const sheetXml = sheetXmlBuffer.toString('utf8');
  assertNoXxe(sheetXml);

  // 9. Parse Sheet Rows
  const { headers, rows } = parseSheetData(sheetXml, sharedStrings, maxRows, maxCellLength);

  return {
    headers,
    rows,
    totalRows: rows.length,
    sheetName: 'Sheet1',
  };
}

/**
 * Searches and parses the End of Central Directory (EOCD) and Central Directory records.
 */
function parseZipCentralDirectory(buffer: Buffer): ZipEntry[] {
  // Find EOCD signature 0x06054b50 scanning backwards from end (up to 65KB for comments)
  const minEocdOffset = Math.max(0, buffer.length - 65536 - 22);
  let eocdOffset = -1;

  for (let i = buffer.length - 22; i >= minEocdOffset; i--) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x05 &&
      buffer[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new BadRequestException('Malformed Excel file: could not find ZIP central directory');
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdSize = buffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (cdOffset + cdSize > buffer.length) {
    throw new BadRequestException('Malformed Excel file: corrupted central directory offset');
  }

  const entries: ZipEntry[] = [];
  let pos = cdOffset;

  for (let i = 0; i < totalEntries && pos < cdOffset + cdSize; i++) {
    const sig = buffer.readUInt32LE(pos);
    if (sig !== 0x02014b50) {
      break;
    }

    const compressionMethod = buffer.readUInt16LE(pos + 10);
    const compressedSize = buffer.readUInt32LE(pos + 20);
    const uncompressedSize = buffer.readUInt32LE(pos + 24);
    const fileNameLength = buffer.readUInt16LE(pos + 28);
    const extraFieldLength = buffer.readUInt16LE(pos + 30);
    const commentLength = buffer.readUInt16LE(pos + 32);
    const localHeaderOffset = buffer.readUInt32LE(pos + 42);

    const fileName = buffer.toString('utf8', pos + 46, pos + 46 + fileNameLength);

    entries.push({
      fileName,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });

    pos += 46 + fileNameLength + extraFieldLength + commentLength;
  }

  return entries;
}

/**
 * Extracts and inflates a single ZIP entry directly from the buffer.
 */
function extractZipEntry(buffer: Buffer, entry: ZipEntry): Buffer {
  const localPos = entry.localHeaderOffset;
  if (localPos + 30 > buffer.length) {
    throw new BadRequestException(
      `Malformed Excel file: invalid local header for ${entry.fileName}`,
    );
  }

  const sig = buffer.readUInt32LE(localPos);
  if (sig !== 0x04034b50) {
    throw new BadRequestException(
      `Malformed Excel file: missing local signature for ${entry.fileName}`,
    );
  }

  const localFileNameLength = buffer.readUInt16LE(localPos + 26);
  const localExtraLength = buffer.readUInt16LE(localPos + 28);
  const dataStart = localPos + 30 + localFileNameLength + localExtraLength;

  if (dataStart + entry.compressedSize > buffer.length) {
    throw new BadRequestException(
      `Malformed Excel file: truncated data stream for ${entry.fileName}`,
    );
  }

  const compressedData = buffer.subarray(dataStart, dataStart + entry.compressedSize);

  if (entry.compressionMethod === 0) {
    return compressedData;
  } else if (entry.compressionMethod === 8) {
    try {
      return zlib.inflateRawSync(compressedData);
    } catch (err: unknown) {
      throw new BadRequestException(
        `Failed to decompress Excel entry '${entry.fileName}': ${err instanceof Error ? err.message : 'corrupted deflate stream'}`,
      );
    }
  } else {
    throw new BadRequestException(
      `Unsupported compression method (${entry.compressionMethod}) in Excel entry '${entry.fileName}'`,
    );
  }
}

/**
 * XML External Entity (XXE) and DTD injection assertion.
 */
function assertNoXxe(xml: string): void {
  const upper = xml.toUpperCase();
  if (
    upper.includes('<!ENTITY') ||
    upper.includes('<!DOCTYPE') ||
    /\bSYSTEM\b/i.test(xml) ||
    /\bPUBLIC\b/i.test(xml)
  ) {
    throw new BadRequestException(
      'Security violation: XML entity or DTD detected in Excel file (XXE blocked)',
    );
  }
}

/**
 * Extracts shared strings from sharedStrings.xml.
 */
function extractSharedStrings(xml: string, target: string[]): void {
  // Each string item is inside <si> ... </si>
  // Text nodes can be in <t> ... </t> or multiple <r><t> ... </t></r>
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
  let siMatch: RegExpExecArray | null;

  while ((siMatch = siRegex.exec(xml)) !== null) {
    const siContent = siMatch[1] ?? '';
    let text = '';
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/gi;
    let tMatch: RegExpExecArray | null;

    while ((tMatch = tRegex.exec(siContent)) !== null) {
      text += decodeXmlEntities(tMatch[1] ?? '');
    }

    target.push(text);
  }
}

/**
 * Decodes XML standard entities.
 */
function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/**
 * Parses sheet1.xml row records, referencing shared strings or inline values.
 * Strictly ignores <f> (formula) tags to prevent formula evaluation.
 */
function parseSheetData(
  sheetXml: string,
  sharedStrings: string[],
  maxRows: number,
  maxCellLength: number,
): { headers: string[]; rows: Record<string, string>[] } {
  // Regex to match <row r="1" ...> ... </row>
  const rowRegex = /<row\b[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/gi;
  const rawRows: { rowNum: number; cells: Map<number, string> }[] = [];

  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowNum = parseInt(rowMatch[1] ?? '0', 10);
    const rowContent = rowMatch[2] ?? '';
    const cells = new Map<number, string>();

    // Match cell <c ...> ... </c> linearly without nested backtracking
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/gi;
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      const attrs = cellMatch[1] ?? '';
      const cellBody = cellMatch[2] ?? '';

      const rMatch = /\br="([A-Z]+)\d+"/i.exec(attrs);
      const tMatch = /\bt="([^"]*)"/i.exec(attrs);

      const colLetters = rMatch?.[1] ?? 'A';
      const cellType = tMatch?.[1] ?? '';
      const colIndex = columnLettersToIndex(colLetters);

      let val = '';

      if (cellType === 's') {
        // Shared string reference: <v>INDEX</v>
        const vMatch = /<v\b[^>]*>([^<]*)<\/v>/i.exec(cellBody);
        if (vMatch) {
          const sIdx = parseInt(vMatch[1] ?? '', 10);
          val = sharedStrings[sIdx] ?? '';
        }
      } else if (cellType === 'inlineStr') {
        // Inline string: <is><t>VALUE</t></is>
        const tMatch = /<t\b[^>]*>([\s\S]*?)<\/t>/i.exec(cellBody);
        if (tMatch) {
          val = decodeXmlEntities(tMatch[1] ?? '');
        }
      } else {
        // Number, boolean or raw value: <v>VALUE</v>
        const vMatch = /<v\b[^>]*>([^<]*)<\/v>/i.exec(cellBody);
        if (vMatch) {
          val = decodeXmlEntities(vMatch[1] ?? '');
        }
      }

      cells.set(colIndex, val);
    }

    rawRows.push({ rowNum, cells });
  }

  if (rawRows.length === 0) {
    throw new BadRequestException('Excel sheet is empty');
  }

  // Row 1 is expected to be headers
  const headerRow = rawRows.find((r) => r.rowNum === 1) ?? rawRows[0]!;
  const maxCol = Math.max(0, ...Array.from(headerRow.cells.keys()));

  const headers: string[] = [];
  for (let c = 1; c <= maxCol; c++) {
    const rawHeader = headerRow.cells.get(c) ?? '';
    headers.push(sanitizeUnicodeText(rawHeader.trim()));
  }

  if (headers.length === 0 || headers.every((h) => h.length === 0)) {
    throw new BadRequestException('Excel header row is missing or empty');
  }

  const dataRows = rawRows.filter((r) => r.rowNum > headerRow.rowNum);
  if (dataRows.length > maxRows) {
    throw new BadRequestException(
      `Excel sheet exceeds maximum limit of ${maxRows.toLocaleString()} rows (got ${dataRows.length.toLocaleString()} rows)`,
    );
  }

  const rows: Record<string, string>[] = [];

  for (const r of dataRows) {
    const rowObj: Record<string, string> = {};
    let hasData = false;

    for (let c = 1; c <= headers.length; c++) {
      const header = headers[c - 1]!;
      if (!header) continue;

      let cellValue = r.cells.get(c) ?? '';
      if (cellValue.trim().length > 0) hasData = true;

      if (cellValue.length > maxCellLength) {
        throw new BadRequestException(
          `Row ${r.rowNum}, column '${header}' exceeds maximum allowed cell length of ${maxCellLength} characters`,
        );
      }

      // Normalize Unicode (NFC) preserving Bangla & Arabic
      cellValue = sanitizeUnicodeText(cellValue);

      // Neutralize formula injection
      cellValue = neutralizeFormula(cellValue);

      rowObj[header] = cellValue;
    }

    if (hasData) {
      rows.push(rowObj);
    }
  }

  return { headers, rows };
}

/**
 * Converts Excel column letters to 1-based index (e.g. A -> 1, B -> 2, Z -> 26, AA -> 27).
 */
function columnLettersToIndex(letters: string): number {
  let index = 0;
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return index;
}

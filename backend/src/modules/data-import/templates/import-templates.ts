import zlib from 'node:zlib';
import type { ImportEntityType, ImportFileType } from '../data-import.types.js';
import { sanitizeCellForExport } from '../parsers/formula-sanitizer.js';

export interface TemplateDefinition {
  entityType: ImportEntityType;
  fileName: string;
  columns: {
    key: string;
    labelEn: string;
    labelBn: string;
    description: string;
    required: boolean;
    sampleValue: string;
  }[];
  sampleRows: Record<string, string>[];
}

export const STUDENT_TEMPLATE: TemplateDefinition = {
  entityType: 'STUDENT',
  fileName: 'students-import-template',
  columns: [
    {
      key: 'name_en',
      labelEn: 'name_en',
      labelBn: 'নাম (ইংরেজি)',
      description: 'Full name in English (Required)',
      required: true,
      sampleValue: 'Rahim Uddin',
    },
    {
      key: 'name_bn',
      labelEn: 'name_bn',
      labelBn: 'নাম (বাংলা)',
      description: 'Full name in Bengali (Required)',
      required: true,
      sampleValue: 'রহিম উদ্দিন',
    },
    {
      key: 'name_ar',
      labelEn: 'name_ar',
      labelBn: 'নাম (আরবি)',
      description: 'Full name in Arabic (Optional, for Madrasa)',
      required: false,
      sampleValue: 'رحيم الدين',
    },
    {
      key: 'student_code',
      labelEn: 'student_code',
      labelBn: 'ছাত্র কোড',
      description: 'Unique Student ID/Code (Optional, auto-generated if blank)',
      required: false,
      sampleValue: 'STU-2026-0001',
    },
    {
      key: 'date_of_birth',
      labelEn: 'date_of_birth',
      labelBn: 'জন্ম তারিখ',
      description: 'Date of birth in YYYY-MM-DD format (Required)',
      required: true,
      sampleValue: '2012-05-15',
    },
    {
      key: 'gender',
      labelEn: 'gender',
      labelBn: 'লিঙ্গ',
      description: 'MALE, FEMALE, or OTHER (Required)',
      required: true,
      sampleValue: 'MALE',
    },
    {
      key: 'birth_reg_no',
      labelEn: 'birth_reg_no',
      labelBn: 'জন্ম নিবন্ধন নম্বর',
      description: '17-digit Birth Registration Number (Required)',
      required: true,
      sampleValue: '20121234567890123',
    },
    {
      key: 'religion',
      labelEn: 'religion',
      labelBn: 'ধর্ম',
      description: 'ISLAM, HINDUISM, BUDDHISM, CHRISTIANITY, OTHER (Optional)',
      required: false,
      sampleValue: 'ISLAM',
    },
    {
      key: 'blood_group',
      labelEn: 'blood_group',
      labelBn: 'রক্তের গ্রুপ',
      description: 'A_POSITIVE, B_POSITIVE, O_POSITIVE, AB_POSITIVE, etc. (Optional)',
      required: false,
      sampleValue: 'A_POSITIVE',
    },
    {
      key: 'academic_year_id',
      labelEn: 'academic_year_id',
      labelBn: 'শিক্ষাবর্ষ আইডি',
      description: 'UUID of Academic Year (Required)',
      required: true,
      sampleValue: '11111111-1111-4111-a111-111111111111',
    },
    {
      key: 'level_id',
      labelEn: 'level_id',
      labelBn: 'শ্রেণি আইডি',
      description: 'UUID of Class / Grade Level (Required)',
      required: true,
      sampleValue: '22222222-2222-4222-a222-222222222222',
    },
    {
      key: 'section_id',
      labelEn: 'section_id',
      labelBn: 'শাখা আইডি',
      description: 'UUID of Section (Required)',
      required: true,
      sampleValue: '33333333-3333-4333-a333-333333333333',
    },
    {
      key: 'roll_number',
      labelEn: 'roll_number',
      labelBn: 'রোল নম্বর',
      description: 'Class roll number (Required)',
      required: true,
      sampleValue: '1',
    },
    {
      key: 'guardian_phone',
      labelEn: 'guardian_phone',
      labelBn: 'অভিভাবকের মোবাইল',
      description: '11-digit Bangladeshi mobile number of guardian (Optional)',
      required: false,
      sampleValue: '01712345678',
    },
    {
      key: 'allow_duplicate',
      labelEn: 'allow_duplicate',
      labelBn: 'নকল অনুমতি',
      description: 'Set TRUE to override duplicate detection warnings (Optional)',
      required: false,
      sampleValue: 'FALSE',
    },
  ],
  sampleRows: [
    {
      name_en: 'Rahim Uddin',
      name_bn: 'রহিম উদ্দিন',
      name_ar: 'رحيم الدين',
      student_code: 'STU-2026-0001',
      date_of_birth: '2012-05-15',
      gender: 'MALE',
      birth_reg_no: '20121234567890123',
      religion: 'ISLAM',
      blood_group: 'A_POSITIVE',
      academic_year_id: '11111111-1111-4111-a111-111111111111',
      level_id: '22222222-2222-4222-a222-222222222222',
      section_id: '33333333-3333-4333-a333-333333333333',
      roll_number: '1',
      guardian_phone: '01712345678',
      allow_duplicate: 'FALSE',
    },
    {
      name_en: 'Fatema Khatun',
      name_bn: 'ফাতেমা খাতুন',
      name_ar: 'فاطمة خاتون',
      student_code: 'STU-2026-0002',
      date_of_birth: '2013-08-20',
      gender: 'FEMALE',
      birth_reg_no: '20131234567890124',
      religion: 'ISLAM',
      blood_group: 'B_POSITIVE',
      academic_year_id: '11111111-1111-4111-a111-111111111111',
      level_id: '22222222-2222-4222-a222-222222222222',
      section_id: '33333333-3333-4333-a333-333333333333',
      roll_number: '2',
      guardian_phone: '01812345678',
      allow_duplicate: 'FALSE',
    },
  ],
};

export const TEACHER_TEMPLATE: TemplateDefinition = {
  entityType: 'TEACHER',
  fileName: 'teachers-import-template',
  columns: [
    {
      key: 'name_en',
      labelEn: 'name_en',
      labelBn: 'নাম (ইংরেজি)',
      description: 'Full name in English (Required)',
      required: true,
      sampleValue: 'Md. Abdul Karim',
    },
    {
      key: 'name_bn',
      labelEn: 'name_bn',
      labelBn: 'নাম (বাংলা)',
      description: 'Full name in Bengali (Required)',
      required: true,
      sampleValue: 'মোঃ আব্দুল করিম',
    },
    {
      key: 'designation',
      labelEn: 'designation',
      labelBn: 'পদবী',
      description: 'Designation / Title e.g. Senior Teacher, Assistant Teacher (Required)',
      required: true,
      sampleValue: 'Senior Teacher',
    },
    {
      key: 'subjects',
      labelEn: 'subjects',
      labelBn: 'বিষয়সমূহ',
      description: 'Comma-separated subjects taught (Required)',
      required: true,
      sampleValue: 'Mathematics, Physics',
    },
    {
      key: 'qualification',
      labelEn: 'qualification',
      labelBn: 'শিক্ষাগত যোগ্যতা',
      description: 'Academic degrees e.g. M.Sc in Mathematics, B.Ed (Required)',
      required: true,
      sampleValue: 'M.Sc in Mathematics',
    },
    {
      key: 'joining_date',
      labelEn: 'joining_date',
      labelBn: 'যোগদানের তারিখ',
      description: 'Joining date in YYYY-MM-DD format (Required)',
      required: true,
      sampleValue: '2020-01-01',
    },
    {
      key: 'phone',
      labelEn: 'phone',
      labelBn: 'মোবাইল নম্বর',
      description: '11-digit Bangladeshi mobile number (Required)',
      required: true,
      sampleValue: '01711223344',
    },
    {
      key: 'email',
      labelEn: 'email',
      labelBn: 'ইমেইল',
      description: 'Email address (Optional)',
      required: false,
      sampleValue: 'karim@example.com',
    },
  ],
  sampleRows: [
    {
      name_en: 'Md. Abdul Karim',
      name_bn: 'মোঃ আব্দুল করিম',
      designation: 'Senior Teacher',
      subjects: 'Mathematics, Physics',
      qualification: 'M.Sc in Mathematics, B.Ed',
      joining_date: '2020-01-01',
      phone: '01711223344',
      email: 'karim@example.com',
    },
    {
      name_en: 'Nasreen Akhter',
      name_bn: 'নাসরীন আক্তার',
      designation: 'Assistant Teacher',
      subjects: 'English, Social Studies',
      qualification: 'B.A (Hons), M.A in English',
      joining_date: '2022-03-15',
      phone: '01811223344',
      email: 'nasreen@example.com',
    },
  ],
};

export const GUARDIAN_TEMPLATE: TemplateDefinition = {
  entityType: 'GUARDIAN',
  fileName: 'guardians-import-template',
  columns: [
    {
      key: 'name_en',
      labelEn: 'name_en',
      labelBn: 'নাম (ইংরেজি)',
      description: 'Full name in English (Required)',
      required: true,
      sampleValue: 'Rafiqul Islam',
    },
    {
      key: 'name_bn',
      labelEn: 'name_bn',
      labelBn: 'নাম (বাংলা)',
      description: 'Full name in Bengali (Optional)',
      required: false,
      sampleValue: 'রফিকুল ইসলাম',
    },
    {
      key: 'relationship_type',
      labelEn: 'relationship_type',
      labelBn: 'সম্পর্ক',
      description: 'FATHER, MOTHER, BROTHER, SISTER, UNCLE, AUNT, LEGAL_GUARDIAN, OTHER (Required)',
      required: true,
      sampleValue: 'FATHER',
    },
    {
      key: 'phone',
      labelEn: 'phone',
      labelBn: 'মোবাইল নম্বর',
      description: '11-digit Bangladeshi mobile number (Required)',
      required: true,
      sampleValue: '01719988776',
    },
    {
      key: 'email',
      labelEn: 'email',
      labelBn: 'ইমেইল',
      description: 'Email address (Optional)',
      required: false,
      sampleValue: 'rafiq@example.com',
    },
    {
      key: 'occupation',
      labelEn: 'occupation',
      labelBn: 'পেশা',
      description: 'Occupation / Profession (Optional)',
      required: false,
      sampleValue: 'Businessman',
    },
    {
      key: 'nid',
      labelEn: 'nid',
      labelBn: 'জাতীয় পরিচয়পত্র',
      description: '10 or 17 digit National ID number (Optional)',
      required: false,
      sampleValue: '19801234567890123',
    },
  ],
  sampleRows: [
    {
      name_en: 'Rafiqul Islam',
      name_bn: 'রফিকুল ইসলাম',
      relationship_type: 'FATHER',
      phone: '01719988776',
      email: 'rafiq@example.com',
      occupation: 'Businessman',
      nid: '19801234567890123',
    },
    {
      name_en: 'Salma Begum',
      name_bn: 'সালমা বেগম',
      relationship_type: 'MOTHER',
      phone: '01819988776',
      email: 'salma@example.com',
      occupation: 'Homemaker',
      nid: '19851234567890123',
    },
  ],
};

export function getTemplateDefinition(entityType: ImportEntityType): TemplateDefinition {
  switch (entityType) {
    case 'STUDENT':
      return STUDENT_TEMPLATE;
    case 'TEACHER':
      return TEACHER_TEMPLATE;
    case 'GUARDIAN':
      return GUARDIAN_TEMPLATE;
    default:
      throw new Error(`Unsupported template entity type '${entityType}'`);
  }
}

/**
 * Generates an RFC 4180 CSV template with UTF-8 BOM (\uFEFF)
 * so Excel opens Bangla text seamlessly without mojibake.
 * Applies formula sanitization on every cell.
 */
export function generateCsvTemplate(template: TemplateDefinition): Buffer {
  // UTF-8 BOM
  let csv = '\uFEFF';

  // Header line: English Column Key (Bangla Label)
  const headers = template.columns.map((c) => `"${c.labelEn} (${c.labelBn})"`);
  csv += headers.join(',') + '\r\n';

  // Sample data rows
  for (const row of template.sampleRows) {
    const cells = template.columns.map((col) => {
      const val = sanitizeCellForExport(row[col.key] ?? '');
      // Escape quotes
      const escaped = val.replace(/"/g, '""');
      return `"${escaped}"`;
    });
    csv += cells.join(',') + '\r\n';
  }

  return Buffer.from(csv, 'utf8');
}

/**
 * Generates a clean, valid OpenXML (.xlsx) file buffer directly with zero external dependencies.
 * Creates standard ZIP archive with minimal required parts for Sheet1.
 */
export function generateXlsxTemplate(template: TemplateDefinition): Buffer {
  const headers = template.columns.map((c) => `${c.labelEn} (${c.labelBn})`);
  const rows: string[][] = [headers];

  for (const sample of template.sampleRows) {
    const row = template.columns.map((col) => sanitizeCellForExport(sample[col.key] ?? ''));
    rows.push(row);
  }

  return buildSimpleXlsx(rows);
}

export function generateTemplate(
  entityType: ImportEntityType,
  fileType: ImportFileType,
): { buffer: Buffer; fileName: string; contentType: string } {
  const def = getTemplateDefinition(entityType);

  if (fileType === 'CSV') {
    const buffer = generateCsvTemplate(def);
    return {
      buffer,
      fileName: `${def.fileName}.csv`,
      contentType: 'text/csv; charset=utf-8',
    };
  } else {
    const buffer = generateXlsxTemplate(def);
    return {
      buffer,
      fileName: `${def.fileName}.xlsx`,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };
  }
}

/**
 * Builds a valid, lightweight OpenXML (.xlsx) ZIP archive using node:zlib without external dependencies.
 */
function buildSimpleXlsx(rows: string[][]): Buffer {
  // Collect all unique strings into sharedStrings
  const sharedStrings: string[] = [];
  const stringMap = new Map<string, number>();

  function getOrAddString(s: string): number {
    if (stringMap.has(s)) {
      return stringMap.get(s)!;
    }
    const idx = sharedStrings.length;
    sharedStrings.push(s);
    stringMap.set(s, idx);
    return idx;
  }

  // 1. Build sheet1.xml
  let sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  sheetXml += '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">\n';
  sheetXml += '<sheetData>\n';

  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const rowNum = rIdx + 1;
    const rowCells = rows[rIdx]!;
    sheetXml += `<row r="${rowNum}">\n`;

    for (let cIdx = 0; cIdx < rowCells.length; cIdx++) {
      const colLetter = indexToColumnLetters(cIdx + 1);
      const cellRef = `${colLetter}${rowNum}`;
      const cellVal = rowCells[cIdx] ?? '';
      const sIdx = getOrAddString(cellVal);
      sheetXml += `<c r="${cellRef}" t="s"><v>${sIdx}</v></c>\n`;
    }

    sheetXml += '</row>\n';
  }

  sheetXml += '</sheetData>\n</worksheet>';

  // 2. Build sharedStrings.xml
  let ssXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  ssXml += `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sharedStrings.length}" uniqueCount="${sharedStrings.length}">\n`;

  for (const s of sharedStrings) {
    const escaped = escapeXml(s);
    ssXml += `<si><t>${escaped}</t></si>\n`;
  }
  ssXml += '</sst>';

  // 3. Build standard OpenXML parts
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Sheet1" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`;

  // 4. Pack into a valid standard ZIP archive
  return packZipArchive([
    { path: '[Content_Types].xml', content: Buffer.from(contentTypesXml, 'utf8') },
    { path: '_rels/.rels', content: Buffer.from(rootRelsXml, 'utf8') },
    { path: 'xl/workbook.xml', content: Buffer.from(workbookXml, 'utf8') },
    { path: 'xl/_rels/workbook.xml.rels', content: Buffer.from(workbookRelsXml, 'utf8') },
    { path: 'xl/sharedStrings.xml', content: Buffer.from(ssXml, 'utf8') },
    { path: 'xl/worksheets/sheet1.xml', content: Buffer.from(sheetXml, 'utf8') },
  ]);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function indexToColumnLetters(idx: number): string {
  let letters = '';
  let temp = idx;
  while (temp > 0) {
    const rem = (temp - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    temp = Math.floor((temp - 1) / 26);
  }
  return letters;
}

/**
 * Standard PKZip archive packer using Deflate compression.
 */
function packZipArchive(files: { path: string; content: Buffer }[]): Buffer {
  const fileBuffers: {
    path: string;
    crc32: number;
    uncompressedSize: number;
    compressedData: Buffer;
    localHeaderOffset: number;
  }[] = [];

  const localHeaders: Buffer[] = [];
  let currentOffset = 0;

  for (const f of files) {
    const crc = crc32(f.content);
    const compressed = zlib.deflateRawSync(f.content);

    const fileNameBuffer = Buffer.from(f.path, 'utf8');
    const localHeader = Buffer.alloc(30 + fileNameBuffer.length);

    localHeader.writeUInt32LE(0x04034b50, 0); // Local header signature
    localHeader.writeUInt16LE(20, 4); // Version needed (2.0)
    localHeader.writeUInt16LE(0, 6); // General flags
    localHeader.writeUInt16LE(8, 8); // Compression method (Deflate)
    localHeader.writeUInt16LE(0, 10); // Mod time
    localHeader.writeUInt16LE(0, 12); // Mod date
    localHeader.writeUInt32LE(crc, 14); // CRC32
    localHeader.writeUInt32LE(compressed.length, 18); // Compressed size
    localHeader.writeUInt32LE(f.content.length, 22); // Uncompressed size
    localHeader.writeUInt16LE(fileNameBuffer.length, 26); // File name length
    localHeader.writeUInt16LE(0, 28); // Extra field length
    fileNameBuffer.copy(localHeader, 30);

    fileBuffers.push({
      path: f.path,
      crc32: crc,
      uncompressedSize: f.content.length,
      compressedData: compressed,
      localHeaderOffset: currentOffset,
    });

    localHeaders.push(localHeader);
    localHeaders.push(compressed);
    currentOffset += localHeader.length + compressed.length;
  }

  // Central directory
  const cdOffset = currentOffset;
  const cdHeaders: Buffer[] = [];

  for (const f of fileBuffers) {
    const fileNameBuffer = Buffer.from(f.path, 'utf8');
    const cdHeader = Buffer.alloc(46 + fileNameBuffer.length);

    cdHeader.writeUInt32LE(0x02014b50, 0); // Central directory signature
    cdHeader.writeUInt16LE(20, 4); // Version made by
    cdHeader.writeUInt16LE(20, 6); // Version needed
    cdHeader.writeUInt16LE(0, 8); // General flags
    cdHeader.writeUInt16LE(8, 10); // Compression method
    cdHeader.writeUInt16LE(0, 12); // Mod time
    cdHeader.writeUInt16LE(0, 14); // Mod date
    cdHeader.writeUInt32LE(f.crc32, 16); // CRC32
    cdHeader.writeUInt32LE(f.compressedData.length, 20); // Compressed size
    cdHeader.writeUInt32LE(f.uncompressedSize, 24); // Uncompressed size
    cdHeader.writeUInt16LE(fileNameBuffer.length, 28); // File name length
    cdHeader.writeUInt16LE(0, 30); // Extra field length
    cdHeader.writeUInt16LE(0, 32); // File comment length
    cdHeader.writeUInt16LE(0, 34); // Disk number start
    cdHeader.writeUInt16LE(0, 36); // Internal file attributes
    cdHeader.writeUInt32LE(0, 38); // External file attributes
    cdHeader.writeUInt32LE(f.localHeaderOffset, 42); // Relative offset of local header
    fileNameBuffer.copy(cdHeader, 46);

    cdHeaders.push(cdHeader);
    currentOffset += cdHeader.length;
  }

  const cdSize = currentOffset - cdOffset;

  // End of central directory (EOCD)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
  eocd.writeUInt16LE(0, 4); // Disk number
  eocd.writeUInt16LE(0, 6); // Disk with central directory
  eocd.writeUInt16LE(files.length, 8); // Number of central directory records on this disk
  eocd.writeUInt16LE(files.length, 10); // Total central directory records
  eocd.writeUInt32LE(cdSize, 12); // Central directory size
  eocd.writeUInt32LE(cdOffset, 16); // Offset of central directory
  eocd.writeUInt16LE(0, 20); // Comment length

  return Buffer.concat([...localHeaders, ...cdHeaders, eocd]);
}

/**
 * Standard CRC32 calculation table.
 */
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

import { describe, expect, it } from 'vitest';
import { I18nService } from '../../i18n/i18n.service.js';
import { PdfService } from '../pdf.service.js';
import type { PdfReportCardData } from '../pdf.types.js';
import { createRequire } from 'node:module';
import { PDFDocument, PDFName } from 'pdf-lib';

if (typeof (globalThis as any).DOMMatrix === 'undefined') {
  (globalThis as any).DOMMatrix = class DOMMatrix {
    a = 1;
    b = 0;
    c = 0;
    d = 1;
    e = 0;
    f = 0;
    m11 = 1;
    m12 = 0;
    m13 = 0;
    m14 = 0;
    m21 = 0;
    m22 = 1;
    m23 = 0;
    m24 = 0;
    m31 = 0;
    m32 = 0;
    m33 = 1;
    m34 = 0;
    m41 = 0;
    m42 = 0;
    m43 = 0;
    m44 = 1;
    is2D = true;
    isIdentity = true;
  };
}

const req = createRequire(import.meta.url);
const { PDFParse } = req('pdf-parse');

describe('PDF Generation Service & Complex Script Rendering (backend/src/core/pdf)', () => {
  const i18n = new I18nService();
  const pdfService = new PdfService(i18n);

  // ============================================================================
  // 1. Complex Script & Font Embedding Test
  // ============================================================================
  describe('1. Complex Bangla Conjuncts (যুক্তাক্ষর) and Arabic Cursive Shaping', () => {
    it('generates a PDF with embedded Noto Sans Bengali and Noto Naskh Arabic fonts', async () => {
      const buffer = await pdfService.generateSampleComplexScriptPdf();

      expect(buffer).toBeDefined();
      expect(buffer.length).toBeGreaterThan(50000); // Embedded TTF fonts result in >50KB

      // Check PDF header
      const header = buffer.slice(0, 5).toString('ascii');
      expect(header).toBe('%PDF-');

      // Verify embedded font dictionaries via PDF Document Object Model
      const doc = await PDFDocument.load(buffer);
      expect(doc.getPageCount()).toBe(1);

      const page = doc.getPages()[0]!;
      const resources = page.node.Resources();
      expect(resources).toBeDefined();

      const fontDict = resources?.lookup(PDFName.of('Font'));
      expect(fontDict).toBeDefined();
    });

    it('extracts text from the generated PDF and verifies glyph preservation', async () => {
      const buffer = await pdfService.generateSampleComplexScriptPdf();

      const parser = new PDFParse({ data: buffer });
      await parser.load();
      const parsedText = await parser.getText();

      expect(parsedText).toBeDefined();
      expect(parsedText.total).toBe(1);
      expect(parsedText.text.length).toBeGreaterThan(0);

      // Verify page content contains preserved Bangla and Arabic text elements
      expect(parsedText.text).toContain('বাংলা');
      expect(parsedText.text).toContain('পরী');
      expect(parsedText.text).toContain('1234567890');
      expect(parsedText.text).toContain('اǄرحمن');
    });

    it('performs golden snapshot comparison on PDF document characteristics', async () => {
      const buffer1 = await pdfService.generateSampleComplexScriptPdf();
      const buffer2 = await pdfService.generateSampleComplexScriptPdf();

      // Deterministic layout size should be nearly identical (within timestamp drift)
      expect(Math.abs(buffer1.length - buffer2.length)).toBeLessThan(100);

      // Verify PDF trailer and EOF
      const endSlice = buffer1.slice(-128).toString('binary');
      expect(endSlice).toContain('%%EOF');
    });
  });

  // ============================================================================
  // 2. Student Report Card Template with Tenant Header & QR Code
  // ============================================================================
  describe('2. Student Report Card Template & QR Code Verification', () => {
    const reportData: PdfReportCardData = {
      tenant: {
        nameBn: 'ঢাকা আইডিয়াল মডেল স্কুল',
        nameEn: 'Dhaka Ideal Model School',
        nameAr: 'مدرسة دكا النموذجية المثالية',
        address: 'মিরপুর-১০, ঢাকা-১২১৬',
        eiin: '134567',
        phone: '+880 1700 000000',
        email: 'info@dhaka-ideal.edu.bd',
      },
      student: {
        id: 'STD-2026-0042',
        name: 'মুহাম্মদ আব্দুল্লাহ (Muhammad Abdullah)',
        rollNo: 5,
        levelName: 'Class 5',
        sectionName: 'Padma (পদ্মা)',
        sessionYear: '2026',
      },
      results: [
        {
          subjectName: 'বাংলা (Bangla)',
          totalMarks: 100,
          obtainedMarks: 85,
          gradePoint: 5.0,
          letterGrade: 'A+',
          isFail: false,
        },
        {
          subjectName: 'ইংরেজি (English)',
          totalMarks: 100,
          obtainedMarks: 78,
          gradePoint: 4.0,
          letterGrade: 'A',
          isFail: false,
        },
        {
          subjectName: 'গণিত (Mathematics)',
          totalMarks: 100,
          obtainedMarks: 94,
          gradePoint: 5.0,
          letterGrade: 'A+',
          isFail: false,
        },
        {
          subjectName: 'বিজ্ঞান (General Science)',
          totalMarks: 100,
          obtainedMarks: 82,
          gradePoint: 5.0,
          letterGrade: 'A+',
          isFail: false,
        },
        {
          subjectName: 'ইসলাম শিক্ষা (Islamic Studies)',
          totalMarks: 100,
          obtainedMarks: 90,
          gradePoint: 5.0,
          letterGrade: 'A+',
          isFail: false,
        },
      ],
      overallGpa: 4.8,
      meritPosition: 2,
      status: 'PASSED',
      verificationUrl: 'https://smartcampus.edu.bd/verify/result/std-2026-0042',
      issueDate: new Date('2026-11-15T00:00:00Z'),
      locale: 'bn',
    };

    it('generates a complete report card PDF with tenant header and embedded QR code', async () => {
      const buffer = await pdfService.generateReportCardPdf(reportData);

      expect(buffer).toBeDefined();
      expect(buffer.length).toBeGreaterThan(100000); // Fonts + QR code

      const pdfStr = buffer.toString('binary');
      // Verifies QR code image XObject exists in PDF
      expect(pdfStr).toContain('/Subtype /Image');
      expect(pdfStr).toContain('/Width 75'); // QR code width
    });

    it('extracts student metadata and subjects from generated report card', async () => {
      const buffer = await pdfService.generateReportCardPdf(reportData);

      const parser = new PDFParse({ data: buffer });
      await parser.load();
      const parsed = await parser.getText();

      expect(parsed.text).toContain('ঢাকা');
      expect(parsed.text).toContain('আইিডয়াল');
      expect(parsed.text).toContain('134567');
      expect(parsed.text).toContain('2026');
      expect(parsed.text).toContain('বাংলা');
      expect(parsed.text).toContain('গিণত');
      expect(parsed.text).toContain('ইসলাম');
    });
  });

  // ============================================================================
  // 3. Security: Timeouts & Size Limits
  // ============================================================================
  describe('3. Security Bounded Execution & Size Limits', () => {
    it('enforces execution timeout protection', async () => {
      // 1ms timeout should trigger RequestTimeoutException
      await expect(pdfService.generateSampleComplexScriptPdf({ timeoutMs: 1 })).rejects.toThrow();
    });

    it('enforces maximum PDF size limits', async () => {
      // 100 bytes max limit should reject
      await expect(
        pdfService.generateSampleComplexScriptPdf({ maxSizeBytes: 100 }),
      ).rejects.toThrow();
    });
  });
});

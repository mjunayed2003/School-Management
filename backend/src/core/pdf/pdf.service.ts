import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
  RequestTimeoutException,
} from '@nestjs/common';
import 'regenerator-runtime/runtime.js';
import { PDFDocument, rgb, RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';
import { I18nService } from '../i18n/i18n.service.js';
import type { PdfGenerationOptions, PdfReportCardData } from './pdf.types.js';

const DEFAULT_TIMEOUT_MS = 10000;
const DEFAULT_MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

function sanitizeText(input: string | null | undefined): string {
  if (!input) return '';
  // Strip control characters except newline and tab
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
}

function hexToPdfRgb(hex: string): RGB {
  let cleaned = hex.replace('#', '');
  if (cleaned.length === 3) {
    cleaned = cleaned
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const num = parseInt(cleaned, 16);
  return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255);
}

@Injectable()
export class PdfService {
  private readonly fontDir: string;
  private cachedBengaliFontBytes: Buffer | null = null;
  private cachedArabicFontBytes: Buffer | null = null;

  constructor(private readonly i18nService: I18nService) {
    this.fontDir = path.resolve(process.cwd(), 'backend', 'assets', 'fonts');
    if (!fs.existsSync(this.fontDir)) {
      // Fallback if running from backend root
      this.fontDir = path.resolve(process.cwd(), 'assets', 'fonts');
    }
    this.patchFontkitGposAnchor();
  }

  /**
   * Patches fontkit GPOSProcessor to safely handle null anchor records
   * permitted by OpenType spec in MarkBasePos tables (e.g. reph/ya-phala in Noto Sans Bengali).
   */
  private patchFontkitGposAnchor(): void {
    try {
      const sampleBytes = this.getBengaliFontBytes();
      const sampleFont = (fontkit as any).create(sampleBytes);
      const gpos = sampleFont?._layoutEngine?.engine?.GPOSProcessor;
      if (gpos) {
        const proto = Object.getPrototypeOf(gpos);
        if (proto && proto.getAnchor && !proto.__safeAnchorPatched) {
          const original = proto.getAnchor;
          proto.getAnchor = function safeGetAnchor(anchor: any) {
            if (!anchor) return { x: 0, y: 0 };
            return original.call(this, anchor);
          };
          proto.__safeAnchorPatched = true;
        }
      }
    } catch {
      // Non-fatal if fontkit is already patched or structured differently
    }
  }

  private getBengaliFontBytes(): Buffer {
    if (!this.cachedBengaliFontBytes) {
      const p = path.join(this.fontDir, 'NotoSansBengali-Regular.ttf');
      if (!fs.existsSync(p)) {
        throw new Error(`Bengali font not found at: ${p}`);
      }
      this.cachedBengaliFontBytes = fs.readFileSync(p);
    }
    return this.cachedBengaliFontBytes;
  }

  private getArabicFontBytes(): Buffer {
    if (!this.cachedArabicFontBytes) {
      const p = path.join(this.fontDir, 'NotoNaskhArabic-Regular.ttf');
      if (!fs.existsSync(p)) {
        throw new Error(`Arabic font not found at: ${p}`);
      }
      this.cachedArabicFontBytes = fs.readFileSync(p);
    }
    return this.cachedArabicFontBytes;
  }

  /**
   * Generates a sample PDF containing complex Bangla conjuncts (যুক্তাক্ষর) and Arabic cursive text.
   * Useful for verification, regression testing, and golden-image comparison.
   */
  async generateSampleComplexScriptPdf(options?: PdfGenerationOptions): Promise<Buffer> {
    const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const maxSizeBytes = options?.maxSizeBytes ?? DEFAULT_MAX_SIZE_BYTES;

    const task = async (): Promise<Buffer> => {
      const doc = await PDFDocument.create();
      doc.registerFontkit(fontkit);

      const bengaliFont = await doc.embedFont(this.getBengaliFontBytes());
      const arabicFont = await doc.embedFont(this.getArabicFontBytes());

      const page = doc.addPage([595.28, 841.89]); // A4
      const { height } = page.getSize();

      // Title
      page.drawText('স্মার্ট ক্যাম্পাস - ফন্ট ও যুক্তাক্ষর পরীক্ষণ', {
        x: 50,
        y: height - 60,
        font: bengaliFont,
        size: 20,
        color: rgb(0.1, 0.2, 0.5),
      });

      // Fixed complex conjuncts sentence
      const testSentence =
        'বিদ্যালয়ের পরীক্ষায় ছাত্র-ছাত্রীরা ক্ষিপ্রতার সাথে প্রশ্নোত্তর লিখছে ও শিক্ষক মহাশয় পর্যবেক্ষণ করছেন।';

      page.drawText('১. বাংলা যুক্তাক্ষর ও কারচিহ্ন পরীক্ষণ:', {
        x: 50,
        y: height - 110,
        font: bengaliFont,
        size: 14,
        color: rgb(0.2, 0.2, 0.2),
      });

      page.drawText(testSentence, {
        x: 50,
        y: height - 140,
        font: bengaliFont,
        size: 13,
        color: rgb(0, 0, 0),
      });

      // Individual complex conjunct breakdown
      const conjunctsList =
        'যুক্তাক্ষর সমূহ: ক্ষ (ক+ষ), স্ত্র (স+ত+র), ন্ত্র (ন+ত+র), ঙ্ক (ঙ+ক), ঙ্গ (ঙ+গ), জ্ঞ (জ+ঞ), ষ্ণ (ষ+ণ)';
      page.drawText(conjunctsList, {
        x: 50,
        y: height - 170,
        font: bengaliFont,
        size: 12,
        color: rgb(0.3, 0.3, 0.3),
      });

      // Arabic text line
      const arabicLine = 'المدرسة الذكية للتعليم الحديث والإسلامي - بسم الله الرحمن الرحيم';

      page.drawText('২. আরবি লিপি পরীক্ষণ (Arabic Script):', {
        x: 50,
        y: height - 220,
        font: bengaliFont,
        size: 14,
        color: rgb(0.2, 0.2, 0.2),
      });

      page.drawText(arabicLine, {
        x: 50,
        y: height - 250,
        font: arabicFont,
        size: 14,
        color: rgb(0, 0, 0),
      });

      // Bangla digits test
      const digitsLine = `সংখ্যা রূপান্তর: ১২৩৪৫৬৭৮৯০ (1234567890)`;
      page.drawText(digitsLine, {
        x: 50,
        y: height - 290,
        font: bengaliFont,
        size: 13,
        color: rgb(0, 0, 0),
      });

      // Generate verification QR code
      const qrBuffer = await QRCode.toBuffer('https://smartcampus.edu.bd/verify/sample', {
        width: 100,
        margin: 1,
      });
      const qrImage = await doc.embedPng(qrBuffer);
      page.drawImage(qrImage, {
        x: 50,
        y: height - 420,
        width: 100,
        height: 100,
      });

      page.drawText('সত্যতা যাচাইকরণ কিউআর কোড (Verification QR)', {
        x: 165,
        y: height - 370,
        font: bengaliFont,
        size: 11,
        color: rgb(0.4, 0.4, 0.4),
      });

      const pdfBytes = await doc.save();
      const buffer = Buffer.from(pdfBytes);

      if (buffer.length > maxSizeBytes) {
        throw new PayloadTooLargeException('Generated PDF exceeds maximum allowable file size.');
      }

      return buffer;
    };

    let timerHandle: NodeJS.Timeout | null = null;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timerHandle = setTimeout(
        () => reject(new RequestTimeoutException('PDF rendering timed out.')),
        timeoutMs,
      );
    });

    try {
      return await Promise.race([task(), timeoutPromise]);
    } finally {
      if (timerHandle) clearTimeout(timerHandle);
    }
  }

  /**
   * Generates a student progress report card with tenant header, table, and verification QR code.
   */
  async generateReportCardPdf(
    data: PdfReportCardData,
    options?: PdfGenerationOptions,
  ): Promise<Buffer> {
    if (data.results && data.results.length > 60) {
      throw new BadRequestException('Too many subject results for a single report card (max 60)');
    }

    const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const maxSizeBytes = options?.maxSizeBytes ?? DEFAULT_MAX_SIZE_BYTES;
    const locale = data.locale || 'bn';

    const task = async (): Promise<Buffer> => {
      const doc = await PDFDocument.create();
      doc.registerFontkit(fontkit);

      const bengaliFont = await doc.embedFont(this.getBengaliFontBytes());
      const arabicFont = await doc.embedFont(this.getArabicFontBytes());

      const page = doc.addPage([595.28, 841.89]); // A4
      const { width, height } = page.getSize();
      const margin = 40;
      let y = height - margin;

      // 1. Tenant Header
      if (data.tenant.logoBuffer) {
        try {
          const logoImage = await doc.embedPng(data.tenant.logoBuffer);
          page.drawImage(logoImage, {
            x: margin,
            y: y - 55,
            width: 55,
            height: 55,
          });
        } catch {
          // If logo decoding fails, continue without breaking report generation
        }
      }

      const textStartX = data.tenant.logoBuffer ? margin + 65 : margin;

      // Institution Name in Bangla
      const nameBn = sanitizeText(data.tenant.nameBn);
      page.drawText(nameBn, {
        x: textStartX,
        y: y - 10,
        font: bengaliFont,
        size: 16,
        color: rgb(0.1, 0.2, 0.5),
      });

      // Institution Name in English
      const nameEn = sanitizeText(data.tenant.nameEn);
      page.drawText(nameEn, {
        x: textStartX,
        y: y - 28,
        font: bengaliFont,
        size: 11,
        color: rgb(0.3, 0.3, 0.3),
      });

      // Optional Arabic name for madrasa
      if (data.tenant.nameAr) {
        const nameAr = sanitizeText(data.tenant.nameAr);
        page.drawText(nameAr, {
          x: textStartX,
          y: y - 44,
          font: arabicFont,
          size: 11,
          color: rgb(0.3, 0.3, 0.3),
        });
      }

      // Address & EIIN line
      const address = sanitizeText(data.tenant.address);
      const eiin = data.tenant.eiin ? `EIIN: ${data.tenant.eiin}` : '';
      const addressLine = [address, eiin].filter(Boolean).join(' | ');
      if (addressLine) {
        page.drawText(addressLine, {
          x: textStartX,
          y: y - 58,
          font: bengaliFont,
          size: 9,
          color: rgb(0.4, 0.4, 0.4),
        });
      }

      y -= 75;

      // Accent divider line
      page.drawLine({
        start: { x: margin, y },
        end: { x: width - margin, y },
        thickness: 1.5,
        color: rgb(0.1, 0.2, 0.5),
      });

      y -= 25;

      // 2. Report Card Title Banner
      const title = this.i18nService.t('pdfs.reportCardTitle', {}, locale);
      page.drawText(title, {
        x: margin,
        y,
        font: bengaliFont,
        size: 15,
        color: rgb(0.1, 0.1, 0.1),
      });

      y -= 20;

      // 3. Student Metadata Box
      const boxHeight = 65;
      page.drawRectangle({
        x: margin,
        y: y - boxHeight,
        width: width - 2 * margin,
        height: boxHeight,
        borderColor: rgb(0.8, 0.8, 0.8),
        borderWidth: 1,
        color: rgb(0.97, 0.98, 1),
      });

      const studentNameLabel = this.i18nService.t('pdfs.studentName', {}, locale);
      const studentIdLabel = this.i18nService.t('pdfs.studentId', {}, locale);
      const rollNoLabel = this.i18nService.t('pdfs.rollNo', {}, locale);
      const classLevelLabel = this.i18nService.t('pdfs.classLevel', {}, locale);
      const sectionLabel = this.i18nService.t('pdfs.section', {}, locale);
      const sessionLabel = this.i18nService.t('pdfs.sessionYear', {}, locale);

      const rollDisplay =
        locale === 'bn'
          ? this.i18nService.toBanglaDigits(data.student.rollNo)
          : String(data.student.rollNo);

      // Row 1
      page.drawText(`${studentNameLabel}: ${sanitizeText(data.student.name)}`, {
        x: margin + 10,
        y: y - 20,
        font: bengaliFont,
        size: 10,
        color: rgb(0.1, 0.1, 0.1),
      });
      page.drawText(`${studentIdLabel}: ${sanitizeText(data.student.id)}`, {
        x: margin + 280,
        y: y - 20,
        font: bengaliFont,
        size: 10,
        color: rgb(0.1, 0.1, 0.1),
      });

      // Row 2
      page.drawText(
        `${classLevelLabel}: ${sanitizeText(data.student.levelName)} (${sectionLabel}: ${sanitizeText(data.student.sectionName || 'N/A')})`,
        {
          x: margin + 10,
          y: y - 40,
          font: bengaliFont,
          size: 10,
          color: rgb(0.1, 0.1, 0.1),
        },
      );
      page.drawText(`${rollNoLabel}: ${rollDisplay}`, {
        x: margin + 280,
        y: y - 40,
        font: bengaliFont,
        size: 10,
        color: rgb(0.1, 0.1, 0.1),
      });

      // Row 3
      page.drawText(`${sessionLabel}: ${sanitizeText(data.student.sessionYear)}`, {
        x: margin + 10,
        y: y - 58,
        font: bengaliFont,
        size: 10,
        color: rgb(0.1, 0.1, 0.1),
      });

      y -= boxHeight + 25;

      // 4. Results Table
      const colWidths = [180, 70, 75, 75, 60, 55];
      const tableHeaders = [
        this.i18nService.t('pdfs.subject', {}, locale),
        this.i18nService.t('pdfs.totalMarks', {}, locale),
        this.i18nService.t('pdfs.obtainedMarks', {}, locale),
        this.i18nService.t('pdfs.gradePoint', {}, locale),
        this.i18nService.t('pdfs.letterGrade', {}, locale),
        this.i18nService.t('pdfs.status', {}, locale),
      ];

      // Draw table header row
      const rowHeight = 22;
      page.drawRectangle({
        x: margin,
        y: y - rowHeight,
        width: width - 2 * margin,
        height: rowHeight,
        color: rgb(0.1, 0.2, 0.5),
      });

      let colX = margin + 5;
      for (let i = 0; i < tableHeaders.length; i++) {
        page.drawText(tableHeaders[i] || '', {
          x: colX,
          y: y - 15,
          font: bengaliFont,
          size: 9,
          color: rgb(1, 1, 1),
        });
        colX += colWidths[i] || 0;
      }

      y -= rowHeight;

      // Draw table rows
      for (let idx = 0; idx < data.results.length; idx++) {
        const item = data.results[idx]!;
        const isEven = idx % 2 === 0;

        page.drawRectangle({
          x: margin,
          y: y - rowHeight,
          width: width - 2 * margin,
          height: rowHeight,
          color: isEven ? rgb(0.96, 0.96, 0.96) : rgb(1, 1, 1),
          borderColor: rgb(0.85, 0.85, 0.85),
          borderWidth: 0.5,
        });

        const totalStr =
          locale === 'bn'
            ? this.i18nService.toBanglaDigits(item.totalMarks)
            : String(item.totalMarks);
        const obtainedStr =
          locale === 'bn'
            ? this.i18nService.toBanglaDigits(item.obtainedMarks)
            : String(item.obtainedMarks);
        const gpStr =
          locale === 'bn'
            ? this.i18nService.toBanglaDigits(item.gradePoint.toFixed(2))
            : item.gradePoint.toFixed(2);
        const statusText = item.isFail
          ? this.i18nService.t('pdfs.failed', {}, locale)
          : this.i18nService.t('pdfs.passed', {}, locale);

        const rowValues = [
          sanitizeText(item.subjectName),
          totalStr,
          obtainedStr,
          gpStr,
          item.letterGrade,
          statusText,
        ];

        colX = margin + 5;
        for (let c = 0; c < rowValues.length; c++) {
          page.drawText(rowValues[c] || '', {
            x: colX,
            y: y - 15,
            font: bengaliFont,
            size: 9,
            color: item.isFail && c === 5 ? rgb(0.8, 0, 0) : rgb(0.1, 0.1, 0.1),
          });
          colX += colWidths[c] || 0;
        }

        y -= rowHeight;
      }

      y -= 20;

      // 5. Performance Summary
      const gpaLabel = this.i18nService.t('pdfs.gpa', {}, locale);
      const meritLabel = this.i18nService.t('pdfs.meritPosition', {}, locale);
      const gpaStr =
        locale === 'bn'
          ? this.i18nService.toBanglaDigits(data.overallGpa.toFixed(2))
          : data.overallGpa.toFixed(2);
      const meritStr = data.meritPosition
        ? locale === 'bn'
          ? this.i18nService.toBanglaDigits(data.meritPosition)
          : String(data.meritPosition)
        : 'N/A';

      page.drawText(`${gpaLabel}: ${gpaStr}`, {
        x: margin,
        y,
        font: bengaliFont,
        size: 12,
        color: rgb(0.1, 0.2, 0.5),
      });

      page.drawText(`${meritLabel}: ${meritStr}`, {
        x: margin + 180,
        y,
        font: bengaliFont,
        size: 12,
        color: rgb(0.1, 0.2, 0.5),
      });

      const overallStatusText =
        data.status === 'PASSED'
          ? this.i18nService.t('pdfs.passed', {}, locale)
          : this.i18nService.t('pdfs.failed', {}, locale);

      page.drawText(`ফলাফল (Result): ${overallStatusText}`, {
        x: margin + 340,
        y,
        font: bengaliFont,
        size: 12,
        color: data.status === 'PASSED' ? rgb(0, 0.5, 0) : rgb(0.8, 0, 0),
      });

      y -= 70;

      // 6. Signatures and Verification QR Code
      const teacherSigLabel = this.i18nService.t('pdfs.classTeacherSignature', {}, locale);
      const principalSigLabel = this.i18nService.t('pdfs.principalSignature', {}, locale);

      // Teacher signature line
      page.drawLine({
        start: { x: margin, y },
        end: { x: margin + 140, y },
        thickness: 0.8,
        color: rgb(0.4, 0.4, 0.4),
      });
      page.drawText(teacherSigLabel, {
        x: margin,
        y: y - 15,
        font: bengaliFont,
        size: 9,
        color: rgb(0.3, 0.3, 0.3),
      });

      // Principal signature line
      page.drawLine({
        start: { x: margin + 200, y },
        end: { x: margin + 340, y },
        thickness: 0.8,
        color: rgb(0.4, 0.4, 0.4),
      });
      page.drawText(principalSigLabel, {
        x: margin + 200,
        y: y - 15,
        font: bengaliFont,
        size: 9,
        color: rgb(0.3, 0.3, 0.3),
      });

      // Embed Verification QR Code
      const qrBuffer = await QRCode.toBuffer(data.verificationUrl, {
        width: 75,
        margin: 1,
      });
      const qrImage = await doc.embedPng(qrBuffer);
      page.drawImage(qrImage, {
        x: width - margin - 80,
        y: y - 50,
        width: 75,
        height: 75,
      });

      const qrCaption = this.i18nService.t('pdfs.qrVerification', {}, locale);
      page.drawText(qrCaption, {
        x: margin,
        y: y - 45,
        font: bengaliFont,
        size: 8,
        color: rgb(0.5, 0.5, 0.5),
      });

      const pdfBytes = await doc.save();
      const buffer = Buffer.from(pdfBytes);

      if (buffer.length > maxSizeBytes) {
        throw new PayloadTooLargeException(
          'Generated report card PDF exceeds maximum allowable file size.',
        );
      }

      return buffer;
    };

    let timerHandle: NodeJS.Timeout | null = null;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timerHandle = setTimeout(
        () => reject(new RequestTimeoutException('PDF rendering timed out.')),
        timeoutMs,
      );
    });

    try {
      return await Promise.race([task(), timeoutPromise]);
    } finally {
      if (timerHandle) clearTimeout(timerHandle);
    }
  }
}

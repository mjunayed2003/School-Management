import 'regenerator-runtime/runtime.js';
import { Injectable } from '@nestjs/common';
import { PDFDocument, rgb, StandardFonts, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';

export interface AdmitCardPdfData {
  admitCardNumber: string;
  verificationToken: string;
  verificationUrl: string;
  studentCode: string;
  studentNameEn: string;
  studentNameBn: string;
  rollNumber?: string | null;
  registrationNumber?: string | null;
  examType: string;
  session: string;
  stream?: string | null;
  centerName?: string | null;
  centerCode?: string | null;
  subjects: { code: string; nameEn: string; nameBn?: string; type: string }[];
  institutionNameEn: string;
  institutionNameBn: string;
  reissueCount: number;
}

@Injectable()
export class AdmitCardPdfService {
  private readonly fontDir: string;
  private cachedBengaliFontBytes: Buffer | null = null;

  constructor() {
    this.fontDir = path.resolve(process.cwd(), 'backend', 'assets', 'fonts');
    if (!fs.existsSync(this.fontDir)) {
      this.fontDir = path.resolve(process.cwd(), 'assets', 'fonts');
    }
    this.patchFontkitGposAnchor();
  }

  /**
   * Patches fontkit GPOSProcessor to safely handle null anchor records
   * permitted by OpenType spec in MarkBasePos tables.
   */
  private patchFontkitGposAnchor(): void {
    try {
      const sampleBytes = this.getBengaliFontBytes();
      if (!sampleBytes) return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sampleFont = (fontkit as any).create(sampleBytes);
      const gpos = sampleFont?._layoutEngine?.engine?.GPOSProcessor;
      if (gpos) {
        const proto = Object.getPrototypeOf(gpos);
        if (proto && proto.getAnchor && !proto.__safeAnchorPatched) {
          const original = proto.getAnchor;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

  private pickFont(text: string, latinFont: PDFFont, unicodeFont: PDFFont): PDFFont {
    return /[^\u0020-\u00FF]/.test(text) ? unicodeFont : latinFont;
  }

  private safeText(text: string, hasUnicodeFont: boolean): string {
    if (hasUnicodeFont) return text;
    return text.replace(/[^\u0020-\u00FF]/g, '').trim() || '—';
  }

  private getBengaliFontBytes(): Buffer | null {
    if (!this.cachedBengaliFontBytes) {
      const candidates = [
        path.join(this.fontDir, 'NotoSansBengali-Regular.ttf'),
        path.join(this.fontDir, 'NotoSansBengali-VariableFont_wdth,wght.ttf'),
        path.resolve(process.cwd(), 'frontend', 'public', 'fonts', 'NotoSansBengali-Regular.ttf'),
      ];
      for (const p of candidates) {
        if (fs.existsSync(p)) {
          this.cachedBengaliFontBytes = fs.readFileSync(p);
          break;
        }
      }
    }
    return this.cachedBengaliFontBytes;
  }

  async generateAdmitCardPdf(data: AdmitCardPdfData): Promise<Buffer> {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);

    const enFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const enBoldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let bnFont: PDFFont = enFont;
    let hasUnicodeFont = false;
    try {
      const bnFontBytes = this.getBengaliFontBytes();
      if (bnFontBytes) {
        bnFont = await pdfDoc.embedFont(bnFontBytes);
        hasUnicodeFont = true;
      }
    } catch {
      bnFont = enFont;
      hasUnicodeFont = false;
    }

    // Standard A4 portrait (595.28 x 841.89 pt)
    const page = pdfDoc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();
    const margin = 36; // 0.5 inch

    // Border
    page.drawRectangle({
      x: margin,
      y: margin,
      width: width - margin * 2,
      height: height - margin * 2,
      borderWidth: 2,
      borderColor: rgb(0.1, 0.35, 0.55),
      color: rgb(1, 1, 1),
    });

    page.drawRectangle({
      x: margin + 4,
      y: margin + 4,
      width: width - (margin + 4) * 2,
      height: height - (margin + 4) * 2,
      borderWidth: 0.8,
      borderColor: rgb(0.8, 0.7, 0.3),
    });

    let y = height - 70;

    // Header: Institution Name
    const instPrimary = this.safeText(
      data.institutionNameBn || data.institutionNameEn,
      hasUnicodeFont,
    );
    page.drawText(instPrimary, {
      x: margin + 20,
      y,
      size: 18,
      font: this.pickFont(instPrimary, enBoldFont, bnFont),
      color: rgb(0.08, 0.25, 0.4),
    });
    y -= 20;

    const instSecondary = this.safeText(data.institutionNameEn, hasUnicodeFont);
    page.drawText(instSecondary, {
      x: margin + 20,
      y,
      size: 12,
      font: this.pickFont(instSecondary, enBoldFont, bnFont),
      color: rgb(0.2, 0.2, 0.2),
    });
    y -= 25;

    // Title Badge: "প্রবেশপত্র / ADMIT CARD"
    page.drawRectangle({
      x: width / 2 - 120,
      y: y - 5,
      width: 240,
      height: 26,
      color: rgb(0.9, 0.95, 1.0),
      borderColor: rgb(0.1, 0.35, 0.55),
      borderWidth: 1,
    });
    const titleLabel = this.safeText(`প্রবেশপত্র / ADMIT CARD (${data.examType})`, hasUnicodeFont);
    page.drawText(titleLabel, {
      x: width / 2 - 100,
      y: y + 2,
      size: 12,
      font: this.pickFont(titleLabel, enBoldFont, bnFont),
      color: rgb(0.1, 0.35, 0.55),
    });
    y -= 35;

    // Duplicate Stamp if reissued
    if (data.reissueCount > 0) {
      page.drawRectangle({
        x: width - margin - 150,
        y: height - 60,
        width: 130,
        height: 22,
        color: rgb(1.0, 0.9, 0.9),
        borderColor: rgb(0.8, 0.2, 0.2),
        borderWidth: 1,
      });
      const reissueLabel = this.safeText(
        `পুনঃপ্রদত্ত / REISSUED (#${data.reissueCount})`,
        hasUnicodeFont,
      );
      page.drawText(reissueLabel, {
        x: width - margin - 145,
        y: height - 46,
        size: 9,
        font: this.pickFont(reissueLabel, enBoldFont, bnFont),
        color: rgb(0.8, 0.1, 0.1),
      });
    }

    // Student Info Grid
    const labelX = margin + 25;
    const valX = labelX + 130;
    const col2LabelX = width / 2 + 10;
    const col2ValX = col2LabelX + 110;

    const drawRow = (label: string, val: string, col2L?: string, col2V?: string) => {
      const safeVal = this.safeText(val, hasUnicodeFont);
      page.drawText(label, { x: labelX, y, size: 9, font: enBoldFont, color: rgb(0.3, 0.3, 0.3) });
      page.drawText(safeVal, {
        x: valX,
        y,
        size: 9,
        font: this.pickFont(safeVal, enFont, bnFont),
        color: rgb(0, 0, 0),
      });
      if (col2L && col2V) {
        const safeCol2V = this.safeText(col2V, hasUnicodeFont);
        page.drawText(col2L, {
          x: col2LabelX,
          y,
          size: 9,
          font: enBoldFont,
          color: rgb(0.3, 0.3, 0.3),
        });
        page.drawText(safeCol2V, {
          x: col2ValX,
          y,
          size: 9,
          font: this.pickFont(safeCol2V, enFont, bnFont),
          color: rgb(0, 0, 0),
        });
      }
      y -= 18;
    };

    drawRow('Admit Card No:', data.admitCardNumber, 'Session:', data.session);
    drawRow('Student ID:', data.studentCode, 'Exam Roll:', data.rollNumber || 'N/A');
    drawRow('Student Name (EN):', data.studentNameEn, 'Stream/Group:', data.stream || 'GENERAL');
    drawRow(
      'Student Name (BN):',
      data.studentNameBn || data.studentNameEn,
      'Reg Number:',
      data.registrationNumber || 'N/A',
    );
    drawRow(
      'Exam Center:',
      data.centerName || 'Institutional Campus',
      'Center Code:',
      data.centerCode || 'MAIN',
    );

    y -= 10;

    // Subjects Table Header
    page.drawRectangle({
      x: labelX,
      y: y - 5,
      width: width - margin * 2 - 50,
      height: 20,
      color: rgb(0.92, 0.94, 0.96),
    });
    page.drawText('Code', {
      x: labelX + 10,
      y,
      size: 9,
      font: enBoldFont,
      color: rgb(0.1, 0.2, 0.3),
    });
    page.drawText('Subject Title', {
      x: labelX + 70,
      y,
      size: 9,
      font: enBoldFont,
      color: rgb(0.1, 0.2, 0.3),
    });
    page.drawText('Category', {
      x: width - margin - 120,
      y,
      size: 9,
      font: enBoldFont,
      color: rgb(0.1, 0.2, 0.3),
    });
    y -= 22;

    // List Subjects
    for (const sub of data.subjects.slice(0, 10)) {
      const subName = this.safeText(sub.nameEn, hasUnicodeFont);
      page.drawText(sub.code, {
        x: labelX + 10,
        y,
        size: 8.5,
        font: enFont,
        color: rgb(0.1, 0.1, 0.1),
      });
      page.drawText(subName, {
        x: labelX + 70,
        y,
        size: 8.5,
        font: this.pickFont(subName, enFont, bnFont),
        color: rgb(0.1, 0.1, 0.1),
      });
      page.drawText(sub.type, {
        x: width - margin - 120,
        y,
        size: 8.5,
        font: enBoldFont,
        color: rgb(0.2, 0.4, 0.5),
      });
      y -= 16;
    }

    y -= 15;

    // Instructions Box
    page.drawRectangle({
      x: labelX,
      y: y - 65,
      width: width - margin * 2 - 50,
      height: 75,
      borderWidth: 0.8,
      borderColor: rgb(0.85, 0.85, 0.85),
      color: rgb(0.98, 0.99, 1.0),
    });
    const instHeader = this.safeText(
      'Instructions to Candidates / পরীক্ষার্থীদের নির্দেশাবলী:',
      hasUnicodeFont,
    );
    page.drawText(instHeader, {
      x: labelX + 8,
      y: y - 2,
      size: 8.5,
      font: this.pickFont(instHeader, enBoldFont, bnFont),
      color: rgb(0.1, 0.2, 0.4),
    });
    const instructions = [
      '1. Candidates must bring this original admit card to the examination hall on each exam day.',
      '2. Mobile phones, programmable calculators, and unauthorized materials are strictly prohibited.',
      '3. Candidates must take their seats at least 30 minutes before the commencement of examination.',
      '4. Any alteration or tampering of this admit card invalidates it immediately.',
    ];
    let instY = y - 16;
    for (const inst of instructions) {
      page.drawText(inst, {
        x: labelX + 8,
        y: instY,
        size: 7.5,
        font: enFont,
        color: rgb(0.3, 0.3, 0.3),
      });
      instY -= 12;
    }

    // QR Code generation
    const qrPngBuffer = await QRCode.toBuffer(data.verificationUrl, {
      width: 100,
      margin: 1,
      errorCorrectionLevel: 'M',
    });
    const qrImage = await pdfDoc.embedPng(qrPngBuffer);
    const qrSize = 85;

    // Place QR code at bottom left
    page.drawImage(qrImage, {
      x: labelX + 10,
      y: margin + 30,
      width: qrSize,
      height: qrSize,
    });

    const verifyLabel = this.safeText('Scan to verify / যাচাই করুন', hasUnicodeFont);
    page.drawText(verifyLabel, {
      x: labelX + 5,
      y: margin + 18,
      size: 7.5,
      font: this.pickFont(verifyLabel, enFont, bnFont),
      color: rgb(0.4, 0.4, 0.4),
    });

    // Signature Area at bottom right
    const sigX = width - margin - 160;
    page.drawLine({
      start: { x: sigX, y: margin + 50 },
      end: { x: sigX + 130, y: margin + 50 },
      thickness: 1,
      color: rgb(0.4, 0.4, 0.4),
    });
    page.drawText('Controller of Examinations', {
      x: sigX + 10,
      y: margin + 35,
      size: 8.5,
      font: enBoldFont,
      color: rgb(0.2, 0.2, 0.2),
    });
    const controllerBn = this.safeText('পরীক্ষা নিয়ন্ত্রক', hasUnicodeFont);
    page.drawText(controllerBn, {
      x: sigX + 40,
      y: margin + 20,
      size: 8.5,
      font: this.pickFont(controllerBn, enFont, bnFont),
      color: rgb(0.2, 0.2, 0.2),
    });

    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }
}

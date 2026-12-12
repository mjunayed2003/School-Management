import 'regenerator-runtime/runtime.js';
import { Injectable } from '@nestjs/common';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';
import type { CertificateRenderData } from '../certificate.types.js';

@Injectable()
export class CertificatePdfService {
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
   * permitted by OpenType spec in MarkBasePos tables (e.g. reph/ya-phala in Noto Sans Bengali).
   */
  private patchFontkitGposAnchor(): void {
    try {
      const sampleBytes = this.getBengaliFontBytes();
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

  private getBengaliFontBytes(): Buffer {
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
      if (!this.cachedBengaliFontBytes) {
        throw new Error('NotoSansBengali font file not found');
      }
    }
    return this.cachedBengaliFontBytes;
  }

  /**
   * Generates a print-ready certificate PDF document with QR verification code and optional duplicate badge.
   */
  async generateCertificatePdf(data: CertificateRenderData): Promise<Buffer> {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);

    let bnFont;
    try {
      const bnFontBytes = this.getBengaliFontBytes();
      bnFont = await pdfDoc.embedFont(bnFontBytes);
    } catch {
      // Fallback standard font if custom font load fails
      bnFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    }
    const enFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

    // Landscape A4 page (841.89 x 595.28 pt)
    const page = pdfDoc.addPage([841.89, 595.28]);
    const { width, height } = page.getSize();

    // 1. Draw elegant certificate borders
    const margin = 30;
    // Outer border
    page.drawRectangle({
      x: margin,
      y: margin,
      width: width - margin * 2,
      height: height - margin * 2,
      borderWidth: 3,
      borderColor: rgb(0.04, 0.47, 0.35), // Brand Emerald
      color: rgb(0.99, 1.0, 0.99),
    });

    // Inner thin border
    page.drawRectangle({
      x: margin + 6,
      y: margin + 6,
      width: width - (margin + 6) * 2,
      height: height - (margin + 6) * 2,
      borderWidth: 1,
      borderColor: rgb(0.85, 0.65, 0.13), // Gold accent
    });

    // 2. Duplicate Stamp if duplicate copy
    if (data.isDuplicate) {
      page.drawRectangle({
        x: width - 190,
        y: height - 70,
        width: 140,
        height: 28,
        color: rgb(0.99, 0.92, 0.92),
        borderWidth: 1.5,
        borderColor: rgb(0.8, 0.1, 0.1),
      });

      page.drawText('অনুলিপি / DUPLICATE', {
        x: width - 180,
        y: height - 53,
        size: 11,
        font: bnFont,
        color: rgb(0.8, 0.1, 0.1),
      });
    }

    // 3. Institution Header
    page.drawText(data.institutionNameBn || data.institutionNameEn, {
      x: width / 2 - 180,
      y: height - 80,
      size: 24,
      font: bnFont,
      color: rgb(0.05, 0.3, 0.2),
    });

    page.drawText(data.institutionNameEn, {
      x: width / 2 - 140,
      y: height - 105,
      size: 14,
      font: enFont,
      color: rgb(0.3, 0.35, 0.4),
    });

    // 4. Certificate Title
    const titleText = data.titleBn || data.titleEn;
    page.drawText(titleText, {
      x: width / 2 - 100,
      y: height - 150,
      size: 20,
      font: bnFont,
      color: rgb(0.7, 0.4, 0.0), // Amber gold
    });

    // Certificate Number & Issue Date
    page.drawText(`ক্রমিক নং / Certificate No: ${data.certificateNumber}`, {
      x: margin + 30,
      y: height - 190,
      size: 11,
      font: bnFont,
      color: rgb(0.3, 0.3, 0.3),
    });

    page.drawText(`তারিখ / Date: ${data.issueDate}`, {
      x: width - margin - 180,
      y: height - 190,
      size: 11,
      font: bnFont,
      color: rgb(0.3, 0.3, 0.3),
    });

    // 5. Certificate Body Text
    const bodyLines = [
      `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, শিক্ষার্থী: ${data.studentNameBn || data.studentNameEn} (${data.studentNameEn})`,
      `শিক্ষার্থী কোড: ${data.studentCode}`,
      data.bodyBn || data.bodyEn,
      `আমাদের জানামতে তিনি অত্র প্রতিষ্ঠানে অধ্যয়নকালে সন্তোষজনক আচরণ প্রদর্শন করেছেন।`,
    ];

    let currentY = height - 250;
    for (const line of bodyLines) {
      page.drawText(line, {
        x: margin + 40,
        y: currentY,
        size: 13,
        font: bnFont,
        color: rgb(0.1, 0.1, 0.1),
        lineHeight: 22,
      });
      currentY -= 32;
    }

    // 6. QR Code for Public Verification
    try {
      const qrDataUrl = await QRCode.toDataURL(data.verificationUrl, {
        margin: 1,
        width: 100,
        errorCorrectionLevel: 'M',
      });
      const qrBase64 = qrDataUrl.split(',')[1]!;
      const qrImageBytes = Buffer.from(qrBase64, 'base64');
      const qrImage = await pdfDoc.embedPng(qrImageBytes);

      page.drawImage(qrImage, {
        x: margin + 40,
        y: margin + 30,
        width: 80,
        height: 80,
      });

      page.drawText('স্ক্যান করে যাচাই করুন', {
        x: margin + 32,
        y: margin + 18,
        size: 9,
        font: bnFont,
        color: rgb(0.4, 0.4, 0.4),
      });
    } catch {
      // If QR generation fails, skip gracefully
    }

    // 7. Signature area
    page.drawLine({
      start: { x: width - margin - 220, y: margin + 70 },
      end: { x: width - margin - 40, y: margin + 70 },
      thickness: 1,
      color: rgb(0.4, 0.4, 0.4),
    });

    page.drawText(
      data.principalName ? `অধ্যক্ষ / Principal (${data.principalName})` : 'অধ্যক্ষ / Principal',
      {
        x: width - margin - 190,
        y: margin + 50,
        size: 12,
        font: bnFont,
        color: rgb(0.1, 0.1, 0.1),
      },
    );

    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }
}

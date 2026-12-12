import 'regenerator-runtime/runtime.js';
import { Injectable } from '@nestjs/common';
import { PDFDocument, rgb, StandardFonts, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';
import type { IdCardRenderData } from '../id-card.types.js';

@Injectable()
export class IdCardPdfService {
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

  /**
   * Generates a print-ready PDF for a single ID Card (Page 1 = Front, Page 2 = Back).
   * Dimensions: Standard CR80 PVC card (242.65 x 153.07 pt).
   */
  async generateSingleIdCardPdf(data: IdCardRenderData): Promise<Buffer> {
    return this.generateBatchIdCardsPdf([data]);
  }

  /**
   * Generates a multi-card print-ready PDF document for batch printing.
   * Alternates Front (odd page) and Back (even page) for each card, matching PVC duplex printers.
   */
  async generateBatchIdCardsPdf(cards: IdCardRenderData[]): Promise<Buffer> {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);

    let bnFont;
    try {
      const bnFontBytes = this.getBengaliFontBytes();
      if (bnFontBytes) {
        bnFont = await pdfDoc.embedFont(bnFontBytes);
      } else {
        bnFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
      }
    } catch {
      bnFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    }
    const enFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const enBoldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    // CR80 dimensions: 85.6mm x 53.98mm = 242.65 x 153.07 pt
    const cardWidth = 242.65;
    const cardHeight = 153.07;

    for (const card of cards) {
      // ----------------------------------------------------
      // FRONT PAGE
      // ----------------------------------------------------
      const frontPage = pdfDoc.addPage([cardWidth, cardHeight]);

      // Outer background / border
      frontPage.drawRectangle({
        x: 0,
        y: 0,
        width: cardWidth,
        height: cardHeight,
        color: rgb(0.98, 0.98, 0.99),
      });

      // Header Banner (Navy blue)
      frontPage.drawRectangle({
        x: 0,
        y: cardHeight - 34,
        width: cardWidth,
        height: 34,
        color: rgb(0.08, 0.22, 0.45),
      });

      // Institution Name
      const headerTitle = (card.institutionNameEn || 'SMART CAMPUS').toUpperCase();
      frontPage.drawText(headerTitle, {
        x: 10,
        y: cardHeight - 20,
        size: 8,
        font: this.pickFont(headerTitle, enBoldFont, bnFont),
        color: rgb(1, 1, 1),
      });

      // Subtitle / Card Holder Type
      const subHeader =
        card.cardHolderType === 'STUDENT' ? 'STUDENT IDENTITY CARD' : 'STAFF IDENTITY CARD';
      frontPage.drawText(subHeader, {
        x: 10,
        y: cardHeight - 30,
        size: 6,
        font: enFont,
        color: rgb(0.85, 0.9, 1),
      });

      // Photo Box (Left side: 45 x 55 pt)
      const photoX = 12;
      const photoY = cardHeight - 98;
      const photoW = 45;
      const photoH = 55;

      frontPage.drawRectangle({
        x: photoX,
        y: photoY,
        width: photoW,
        height: photoH,
        borderColor: rgb(0.7, 0.7, 0.7),
        borderWidth: 1,
        color: rgb(0.92, 0.94, 0.96),
      });

      frontPage.drawText('PHOTO', {
        x: photoX + 11,
        y: photoY + 24,
        size: 6,
        font: enFont,
        color: rgb(0.5, 0.5, 0.5),
      });

      // Details (Right side)
      const textX = 66;
      let curY = cardHeight - 46;

      // English Name (uses unicode font fallback cleanly if non-Latin chars appear)
      frontPage.drawText(card.holderNameEn, {
        x: textX,
        y: curY,
        size: 9,
        font: this.pickFont(card.holderNameEn, enBoldFont, bnFont),
        color: rgb(0.1, 0.1, 0.1),
      });
      curY -= 12;

      // Student Code / ID Number
      frontPage.drawText(`ID: ${card.codeOrDesignation}`, {
        x: textX,
        y: curY,
        size: 7,
        font: enBoldFont,
        color: rgb(0.08, 0.22, 0.45),
      });
      curY -= 11;

      if (card.cardHolderType === 'STUDENT') {
        if (card.classLevelEn) {
          const clsLabel = `Class: ${card.classLevelEn}${card.sectionName ? ' - ' + card.sectionName : ''}`;
          frontPage.drawText(clsLabel, {
            x: textX,
            y: curY,
            size: 6.5,
            font: this.pickFont(clsLabel, enFont, bnFont),
            color: rgb(0.2, 0.2, 0.2),
          });
          curY -= 10;
        }

        if (card.rollNumber != null) {
          frontPage.drawText(`Roll: ${card.rollNumber}`, {
            x: textX,
            y: curY,
            size: 6.5,
            font: enFont,
            color: rgb(0.2, 0.2, 0.2),
          });
          curY -= 10;
        }
      }

      if (card.bloodGroup) {
        frontPage.drawText(`Blood Group: ${card.bloodGroup}`, {
          x: textX,
          y: curY,
          size: 6.5,
          font: enFont,
          color: rgb(0.8, 0.1, 0.1),
        });
        curY -= 10;
      }

      // Card Number & Validity at the bottom
      frontPage.drawRectangle({
        x: 0,
        y: 0,
        width: cardWidth,
        height: 16,
        color: rgb(0.9, 0.93, 0.96),
      });

      frontPage.drawText(`Card No: ${card.cardNumber}`, {
        x: 10,
        y: 5,
        size: 6,
        font: enFont,
        color: rgb(0.3, 0.3, 0.3),
      });

      frontPage.drawText(`Valid Thru: ${card.expiryDate}`, {
        x: cardWidth - 85,
        y: 5,
        size: 6,
        font: enBoldFont,
        color: rgb(0.08, 0.22, 0.45),
      });

      // ----------------------------------------------------
      // BACK PAGE
      // ----------------------------------------------------
      const backPage = pdfDoc.addPage([cardWidth, cardHeight]);

      backPage.drawRectangle({
        x: 0,
        y: 0,
        width: cardWidth,
        height: cardHeight,
        color: rgb(0.99, 0.99, 1),
      });

      // Header on Back
      backPage.drawText('TERMS & CONDITIONS', {
        x: 12,
        y: cardHeight - 16,
        size: 6.5,
        font: enBoldFont,
        color: rgb(0.08, 0.22, 0.45),
      });

      const instructions = [
        '1. This card is non-transferable and remains the property of the institution.',
        '2. The card holder must carry this card on campus and during official events.',
        '3. If found, please return to the school administration office immediately.',
        '4. QR code contains an opaque signed security token for verification.',
      ];

      let backY = cardHeight - 28;
      for (const line of instructions) {
        backPage.drawText(line, {
          x: 12,
          y: backY,
          size: 5,
          font: enFont,
          color: rgb(0.35, 0.35, 0.35),
        });
        backY -= 8;
      }

      if (card.emergencyContact) {
        backPage.drawText(`Emergency Contact: ${card.emergencyContact}`, {
          x: 12,
          y: backY - 2,
          size: 6,
          font: enBoldFont,
          color: rgb(0.2, 0.2, 0.2),
        });
        backY -= 12;
      }

      // QR Code containing ONLY the opaque signed token (or verification URL)
      // Generates QR PNG buffer
      try {
        const qrPngBuffer = await QRCode.toBuffer(card.verificationUrl, {
          width: 150,
          margin: 1,
          errorCorrectionLevel: 'M',
        });
        const qrImage = await pdfDoc.embedPng(qrPngBuffer);
        const qrSize = 48;
        const qrX = 14;
        const qrY = 14;

        backPage.drawImage(qrImage, {
          x: qrX,
          y: qrY,
          width: qrSize,
          height: qrSize,
        });

        backPage.drawText('Scan to verify', {
          x: qrX + 3,
          y: qrY - 8,
          size: 5,
          font: enFont,
          color: rgb(0.4, 0.4, 0.4),
        });
      } catch {
        // Fallback placeholder if QR generation fails
      }

      // Principal Signature box on Back (Right side)
      const sigX = cardWidth - 85;
      const sigY = 24;
      backPage.drawLine({
        start: { x: sigX, y: sigY },
        end: { x: sigX + 70, y: sigY },
        thickness: 0.75,
        color: rgb(0.4, 0.4, 0.4),
      });

      backPage.drawText('Authorized Signature', {
        x: sigX + 5,
        y: sigY - 8,
        size: 5.5,
        font: enFont,
        color: rgb(0.4, 0.4, 0.4),
      });
    }

    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }
}

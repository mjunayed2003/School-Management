import { Injectable, PayloadTooLargeException, RequestTimeoutException } from '@nestjs/common';
import 'regenerator-runtime/runtime.js';
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';
import type { DecryptedPayrollItemView } from '../payroll.types.js';

function sanitizeText(input: string | null | undefined): string {
  if (!input) return '';
  // Strip control characters except newline and tab
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
}

function formatPoisha(val: number | bigint | string): string {
  const n = typeof val === 'bigint' ? Number(val) : typeof val === 'string' ? parseFloat(val) : val;
  return (n / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export interface PayslipPdfOptions {
  tenantNameBn: string;
  tenantNameEn: string;
  address?: string | null;
  monthTitle: string; // e.g. "নভেম্বর ২০২৬"
  verificationUrl?: string;
  timeoutMs?: number;
}

@Injectable()
export class PayslipPdfService {
  private readonly fontDir: string;
  private cachedBengaliFont: Buffer | null = null;

  constructor() {
    this.fontDir = path.resolve(process.cwd(), 'backend', 'assets', 'fonts');
    if (!fs.existsSync(this.fontDir)) {
      this.fontDir = path.resolve(process.cwd(), 'assets', 'fonts');
    }
  }

  private getBengaliFontBytes(): Buffer {
    if (!this.cachedBengaliFont) {
      const p = path.join(this.fontDir, 'NotoSansBengali-Regular.ttf');
      if (fs.existsSync(p)) {
        this.cachedBengaliFont = fs.readFileSync(p);
      } else {
        // Fallback: standard empty buffer handled gracefully
        this.cachedBengaliFont = Buffer.alloc(0);
      }
    }
    return this.cachedBengaliFont;
  }

  /**
   * Generates a Payslip PDF in Bengali for an employee.
   */
  async generatePayslip(
    item: DecryptedPayrollItemView,
    options: PayslipPdfOptions,
  ): Promise<Buffer> {
    const timeoutMs = options.timeoutMs ?? 10000;

    const task = async (): Promise<Buffer> => {
      const doc = await PDFDocument.create();
      const fontBytes = this.getBengaliFontBytes();

      let customFont: PDFFont | null = null;
      if (fontBytes.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        doc.registerFontkit(fontkit as any);
        customFont = await doc.embedFont(fontBytes, { subset: true });
      }

      const page = doc.addPage([595.28, 841.89]);
      const { width, height } = page.getSize();
      const margin = 40;
      let y = height - margin;

      // Outer border
      page.drawRectangle({
        x: margin - 10,
        y: margin - 10,
        width: width - (margin - 10) * 2,
        height: height - (margin - 10) * 2,
        borderWidth: 1,
        borderColor: rgb(0.2, 0.4, 0.7),
      });

      // Header: Institution Title
      const instName = sanitizeText(options.tenantNameBn || options.tenantNameEn);
      if (customFont) {
        page.drawText(instName, {
          x: width / 2 - (instName.length * 6) / 2,
          y,
          font: customFont,
          size: 15,
          color: rgb(0.1, 0.2, 0.5),
        });
      }
      y -= 20;

      if (options.address && customFont) {
        const addr = sanitizeText(options.address);
        page.drawText(addr, {
          x: width / 2 - (addr.length * 4) / 2,
          y,
          font: customFont,
          size: 9,
          color: rgb(0.4, 0.4, 0.4),
        });
        y -= 15;
      }

      // Title Banner
      y -= 10;
      page.drawRectangle({
        x: margin,
        y: y - 8,
        width: width - margin * 2,
        height: 26,
        color: rgb(0.92, 0.95, 0.99),
      });

      const titleText = `বেতন বিবরণী (Payslip) - ${sanitizeText(options.monthTitle)}`;
      if (customFont) {
        page.drawText(titleText, {
          x: width / 2 - (titleText.length * 5) / 2,
          y,
          font: customFont,
          size: 11,
          color: rgb(0.1, 0.2, 0.5),
        });
      }
      y -= 35;

      // Employee Details Card
      page.drawRectangle({
        x: margin,
        y: y - 50,
        width: width - margin * 2,
        height: 52,
        borderWidth: 0.5,
        borderColor: rgb(0.8, 0.8, 0.8),
        color: rgb(0.98, 0.98, 0.99),
      });

      const leftX = margin + 12;
      const midX = width / 2 + 10;

      if (customFont) {
        page.drawText(`কর্মকর্তা/শিক্ষক: ${sanitizeText(item.teacherNameBn || item.teacherNameEn)}`, {
          x: leftX,
          y: y - 16,
          font: customFont,
          size: 9,
          color: rgb(0.1, 0.1, 0.1),
        });
        page.drawText(`পদবী: ${sanitizeText(item.designation)}`, {
          x: leftX,
          y: y - 34,
          font: customFont,
          size: 9,
          color: rgb(0.1, 0.1, 0.1),
        });

        page.drawText(`আইডি: ${sanitizeText(item.teacherId.slice(0, 8))}`, {
          x: midX,
          y: y - 16,
          font: customFont,
          size: 9,
          color: rgb(0.1, 0.1, 0.1),
        });
        page.drawText(`পরিশোধের মাধ্যম: ${sanitizeText(item.paymentMethod)}`, {
          x: midX,
          y: y - 34,
          font: customFont,
          size: 9,
          color: rgb(0.1, 0.1, 0.1),
        });
      }

      y -= 70;

      // Earnings & Deductions Tables
      const colWidth = (width - margin * 2 - 20) / 2;
      const earningsX = margin;
      const deductionsX = margin + colWidth + 20;

      // Headers
      page.drawRectangle({
        x: earningsX,
        y: y - 4,
        width: colWidth,
        height: 22,
        color: rgb(0.2, 0.5, 0.3),
      });
      if (customFont) {
        page.drawText('উপার্জনসমূহ (Earnings)', {
          x: earningsX + 10,
          y: y + 2,
          font: customFont,
          size: 9,
          color: rgb(1, 1, 1),
        });
      }

      page.drawRectangle({
        x: deductionsX,
        y: y - 4,
        width: colWidth,
        height: 22,
        color: rgb(0.7, 0.2, 0.2),
      });
      if (customFont) {
        page.drawText('কর্তনসমূহ (Deductions)', {
          x: deductionsX + 10,
          y: y + 2,
          font: customFont,
          size: 9,
          color: rgb(1, 1, 1),
        });
      }

      y -= 25;

      // Basic row
      if (customFont) {
        page.drawText('মূল বেতন (Basic)', {
          x: earningsX + 8,
          y,
          font: customFont,
          size: 9,
          color: rgb(0.2, 0.2, 0.2),
        });
        page.drawText(`${formatPoisha(item.components.basic)} ৳`, {
          x: earningsX + colWidth - 75,
          y,
          font: customFont,
          size: 9,
          color: rgb(0.2, 0.2, 0.2),
        });

        // Attendance deduction row
        page.drawText('অনুপস্থিতি কর্তন', {
          x: deductionsX + 8,
          y,
          font: customFont,
          size: 9,
          color: rgb(0.2, 0.2, 0.2),
        });
        page.drawText(`${formatPoisha(item.components.attendanceDeduction)} ৳`, {
          x: deductionsX + colWidth - 75,
          y,
          font: customFont,
          size: 9,
          color: rgb(0.2, 0.2, 0.2),
        });
      }
      y -= 18;

      // Allowances
      if (customFont) {
        for (const al of item.components.allowances) {
          page.drawText(sanitizeText(al.name), {
            x: earningsX + 8,
            y,
            font: customFont,
            size: 9,
            color: rgb(0.2, 0.2, 0.2),
          });
          page.drawText(`${formatPoisha(al.amount)} ৳`, {
            x: earningsX + colWidth - 75,
            y,
            font: customFont,
            size: 9,
            color: rgb(0.2, 0.2, 0.2),
          });
          y -= 18;
        }

        let dedY = y + 18;
        for (const ded of item.components.deductions) {
          page.drawText(sanitizeText(ded.name), {
            x: deductionsX + 8,
            y: dedY,
            font: customFont,
            size: 9,
            color: rgb(0.2, 0.2, 0.2),
          });
          page.drawText(`${formatPoisha(ded.amount)} ৳`, {
            x: deductionsX + colWidth - 75,
            y: dedY,
            font: customFont,
            size: 9,
            color: rgb(0.2, 0.2, 0.2),
          });
          dedY -= 18;
        }

        if (item.components.loanDeduction > 0) {
          page.drawText('ঋণ / অগ্রিম কিস্তি', {
            x: deductionsX + 8,
            y: dedY,
            font: customFont,
            size: 9,
            color: rgb(0.2, 0.2, 0.2),
          });
          page.drawText(`${formatPoisha(item.components.loanDeduction)} ৳`, {
            x: deductionsX + colWidth - 75,
            y: dedY,
            font: customFont,
            size: 9,
            color: rgb(0.2, 0.2, 0.2),
          });
          dedY -= 18;
        }

        y = Math.min(y, dedY) - 20;
      }

      // Totals Box
      page.drawRectangle({
        x: margin,
        y: y - 45,
        width: width - margin * 2,
        height: 52,
        color: rgb(0.94, 0.96, 0.99),
        borderWidth: 1,
        borderColor: rgb(0.2, 0.4, 0.7),
      });

      if (customFont) {
        page.drawText(`সর্বমোট আয় (Gross): ${formatPoisha(item.grossSalary)} ৳`, {
          x: margin + 12,
          y: y - 18,
          font: customFont,
          size: 9.5,
          color: rgb(0.1, 0.3, 0.2),
        });

        page.drawText(`সর্বমোট কর্তন (Deductions): ${formatPoisha(item.totalDeductions)} ৳`, {
          x: margin + 12,
          y: y - 36,
          font: customFont,
          size: 9.5,
          color: rgb(0.6, 0.1, 0.1),
        });

        page.drawText(`প্রদেয় নীট বেতন (Net Payable): ${formatPoisha(item.netSalary)} ৳`, {
          x: width / 2 + 10,
          y: y - 26,
          font: customFont,
          size: 11,
          color: rgb(0.1, 0.2, 0.6),
        });
      }

      y -= 70;

      // Verification QR code
      if (options.verificationUrl) {
        const qrPng = await QRCode.toBuffer(options.verificationUrl, { width: 70, margin: 1 });
        const qrImage = await doc.embedPng(qrPng);
        page.drawImage(qrImage, {
          x: margin + 10,
          y: y - 55,
          width: 55,
          height: 55,
        });

        if (customFont) {
          page.drawText('অনলাইন যাচাইকরণ স্ক্যান করুন', {
            x: margin + 72,
            y: y - 25,
            font: customFont,
            size: 8,
            color: rgb(0.5, 0.5, 0.5),
          });
        }
      }

      // Signatures
      page.drawLine({
        start: { x: width - margin - 200, y: y - 35 },
        end: { x: width - margin - 120, y: y - 35 },
        thickness: 0.8,
        color: rgb(0.4, 0.4, 0.4),
      });
      if (customFont) {
        page.drawText('হিসাবরক্ষক', {
          x: width - margin - 180,
          y: y - 50,
          font: customFont,
          size: 8.5,
          color: rgb(0.3, 0.3, 0.3),
        });
      }

      page.drawLine({
        start: { x: width - margin - 90, y: y - 35 },
        end: { x: width - margin, y: y - 35 },
        thickness: 0.8,
        color: rgb(0.4, 0.4, 0.4),
      });
      if (customFont) {
        page.drawText('অধ্যক্ষ', {
          x: width - margin - 65,
          y: y - 50,
          font: customFont,
          size: 8.5,
          color: rgb(0.3, 0.3, 0.3),
        });
      }

      const pdfBytes = await doc.save();
      const buffer = Buffer.from(pdfBytes);

      if (buffer.length > 5 * 1024 * 1024) {
        throw new PayloadTooLargeException(
          'Generated payslip PDF exceeds maximum allowable file size.',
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

import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import 'regenerator-runtime/runtime.js';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { getPlatformPublicOrigin } from '../../../core/tenancy/tenant-resolver.service.js';
import { I18nService } from '../../../core/i18n/i18n.service.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';

@Injectable()
export class MadrasaReportService {
  private readonly fontDir: string;
  private cachedBengaliFontBytes: Buffer | null = null;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(I18nService)
    private readonly i18nService: I18nService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
  ) {
    this.fontDir = path.resolve(process.cwd(), 'backend', 'assets', 'fonts');
    if (!fs.existsSync(this.fontDir)) {
      this.fontDir = path.resolve(process.cwd(), 'assets', 'fonts');
    }
    this.patchFontkitGposAnchor();
  }

  /**
   * Patches fontkit GPOSProcessor to safely handle null anchor records
   * in Arabic & Bengali OpenType MarkBasePos tables.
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
      // Non-fatal if fontkit is already patched
    }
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
   * Converts a Gregorian date to Hijri calendar representation using the core i18n helper.
   */
  getHijriDate(date: Date | string) {
    return this.i18nService.gregorianToHijri(date);
  }

  /**
   * Generates a bilingual (Bangla & English) Sanad-e-Hifz (Quran Memorization Completion Certificate)
   * with embedded Bengali font, Hijri & Gregorian dates, and verification QR code.
   */
  async generateHifzSanadPdf(
    tenantId: string,
    studentId: string,
    milestoneId: string,
  ): Promise<Buffer> {
    const student = await this.studentsService.getStudentById(tenantId, studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const milestone = await this.tenantDb.run(tenantId, async (tx) => {
      return tx.madrasaHifzMilestone.findUnique({
        where: { tenantId_id: { tenantId, id: milestoneId } },
      });
    });

    if (!milestone) {
      throw new NotFoundException('Hifz completion milestone not found');
    }

    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);

    const bengaliBytes = this.getBengaliFontBytes();

    if (!bengaliBytes) {
      throw new BadRequestException('Bengali typography font file is missing on server');
    }

    const bengaliFont = await pdfDoc.embedFont(bengaliBytes);

    // Landscape A4 certificate
    const page = pdfDoc.addPage([841.89, 595.28]);
    const { width, height } = page.getSize();

    // 1. Ornate Border
    page.drawRectangle({
      x: 25,
      y: 25,
      width: width - 50,
      height: height - 50,
      borderColor: rgb(0.12, 0.45, 0.28), // Emerald green
      borderWidth: 3,
      color: rgb(0.98, 0.99, 0.97),
    });

    page.drawRectangle({
      x: 33,
      y: 33,
      width: width - 66,
      height: height - 66,
      borderColor: rgb(0.78, 0.65, 0.32), // Gold
      borderWidth: 1.5,
    });

    // 2. Header (Bangla & English)
    page.drawText('বিসমিল্লাহির রাহমানির রাহিম', {
      x: width / 2 - 110,
      y: height - 85,
      size: 16,
      font: bengaliFont,
      color: rgb(0.12, 0.45, 0.28),
    });

    // 3. Title: Sanad-e-Hifzul Quran (Bangla & English)
    const banglaTitle = 'হিফজুল কুরআন সমাপন সনদপত্র';
    page.drawText(banglaTitle, {
      x: width / 2 - 140,
      y: height - 135,
      size: 22,
      font: bengaliFont,
      color: rgb(0.1, 0.2, 0.1),
    });

    page.drawText('SANAD-E-HIFZUL QURAN CERTIFICATE', {
      x: width / 2 - 145,
      y: height - 165,
      size: 13,
      font: bengaliFont,
      color: rgb(0.4, 0.35, 0.2),
    });

    // 4. Student Name & Congratulations
    const studentNameBn = student.nameBn || student.nameEn;

    page.drawText(`শিক্ষার্থীর নাম: ${studentNameBn}`, {
      x: width / 2 - 130,
      y: height - 225,
      size: 16,
      font: bengaliFont,
      color: rgb(0.12, 0.35, 0.2),
    });

    page.drawText(`Student Name: ${student.nameEn}`, {
      x: width / 2 - 110,
      y: height - 255,
      size: 12,
      font: bengaliFont,
      color: rgb(0.25, 0.25, 0.25),
    });

    // 5. Certification Body
    const certTextBn =
      'সফলভাবে পবিত্র কুরআনে কারিমের ৩০ পারা তাজবিদ ও নির্ভরযোগ্য উচ্চারণের সাথে মুখস্থ সম্পন্ন করেছেন।';
    page.drawText(certTextBn, {
      x: width / 2 - 260,
      y: height - 305,
      size: 12,
      font: bengaliFont,
      color: rgb(0.25, 0.25, 0.25),
    });

    // 6. Hijri & Gregorian Dates
    const hijri = this.getHijriDate(milestone.completionDate);
    const dateLine = `তারিখ: ${milestone.completionDate.toISOString().split('T')[0]} খ্রি.  |  ${hijri.formattedBn}  |  ${hijri.formattedEn}`;

    page.drawText(dateLine, {
      x: width / 2 - 200,
      y: height - 370,
      size: 10,
      font: bengaliFont,
      color: rgb(0.25, 0.25, 0.25),
    });

    // 7. Verification QR Code
    const verificationUrl = `${getPlatformPublicOrigin()}/verify/sanad/${tenantId}/${milestone.id}`;
    const qrBuffer = await QRCode.toBuffer(verificationUrl, { width: 75, margin: 1 });
    const qrImage = await pdfDoc.embedPng(qrBuffer);
    page.drawImage(qrImage, {
      x: 60,
      y: 55,
      width: 70,
      height: 70,
    });

    page.drawText('যাচাইকরণ কিউআর কোড', {
      x: 55,
      y: 42,
      size: 7.5,
      font: bengaliFont,
      color: rgb(0.4, 0.4, 0.4),
    });

    // 8. Signatures: Ustad & Muhtamim
    page.drawLine({
      start: { x: width - 360, y: 75 },
      end: { x: width - 220, y: 75 },
      thickness: 1,
      color: rgb(0.5, 0.5, 0.5),
    });
    page.drawText('মুয়াল্লিম / ওস্তাদের স্বাক্ষর', {
      x: width - 340,
      y: 60,
      size: 9,
      font: bengaliFont,
      color: rgb(0.3, 0.3, 0.3),
    });

    page.drawLine({
      start: { x: width - 180, y: 75 },
      end: { x: width - 60, y: 75 },
      thickness: 1,
      color: rgb(0.5, 0.5, 0.5),
    });
    page.drawText('মুহতামিম / অধ্যক্ষের স্বাক্ষর', {
      x: width - 165,
      y: 60,
      size: 9,
      font: bengaliFont,
      color: rgb(0.3, 0.3, 0.3),
    });

    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }
}

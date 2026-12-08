import { BadRequestException, Injectable } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';

export type AllowedFileKind = 'image' | 'pdf';

export interface OptimizeFileOptions {
  allowedKinds?: AllowedFileKind[];
  maxBytes?: number;
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  outputFormat?: 'webp' | 'png' | 'jpeg';
}

export interface OptimizedFileResult {
  buffer: Buffer;
  mimeType: string;
  ext: string;
  originalBytes: number;
  optimizedBytes: number;
}

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const DANGEROUS_SIGNATURES = ['<script', '<!doctype', '<html', '<svg', '<?php', 'javascript:'];

@Injectable()
export class FileOptimizerService {
  /**
   * Detects true MIME type strictly from file magic bytes (never trusting client extension/MIME).
   */
  detectMagicMime(buffer: Buffer): { mimeType: string; kind: AllowedFileKind; ext: string } | null {
    if (buffer.length < 4) return null;

    // PDF: %PDF-
    if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
      return { mimeType: 'application/pdf', kind: 'pdf', ext: 'pdf' };
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return { mimeType: 'image/png', kind: 'image', ext: 'png' };
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { mimeType: 'image/jpeg', kind: 'image', ext: 'jpg' };
    }

    // WebP: RIFF....WEBP
    if (
      buffer.length >= 12 &&
      buffer[0] === 0x52 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x46 &&
      buffer[8] === 0x57 &&
      buffer[9] === 0x45 &&
      buffer[10] === 0x42 &&
      buffer[11] === 0x50
    ) {
      return { mimeType: 'image/webp', kind: 'image', ext: 'webp' };
    }

    return null;
  }

  /**
   * Validates magic bytes, blocks embedded HTML/script payloads, and automatically
   * compresses images (WebP + EXIF/GPS strip + resize via sharp) and optimizes PDFs (pdf-lib).
   */
  async optimizeAndValidate(
    inputBuffer: Buffer,
    options: OptimizeFileOptions = {},
  ): Promise<OptimizedFileResult> {
    const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
    const allowedKinds = options.allowedKinds ?? ['image', 'pdf'];

    if (!inputBuffer || inputBuffer.length === 0) {
      throw new BadRequestException('Uploaded file cannot be empty');
    }
    if (inputBuffer.length > maxBytes) {
      throw new BadRequestException(
        `File exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB`,
      );
    }

    // Reject active script / HTML / SVG payloads in header bytes
    const headLower = inputBuffer.subarray(0, 512).toString('utf8').toLowerCase();
    for (const sig of DANGEROUS_SIGNATURES) {
      if (headLower.includes(sig)) {
        throw new BadRequestException('Rejected potentially unsafe script or markup content');
      }
    }

    const detected = this.detectMagicMime(inputBuffer);
    if (!detected || !allowedKinds.includes(detected.kind)) {
      throw new BadRequestException(
        `Unsupported or invalid file content. Allowed types: ${allowedKinds.join(', ')}`,
      );
    }

    const originalBytes = inputBuffer.length;

    if (detected.kind === 'image') {
      const maxWidth = options.maxWidth ?? 1600;
      const maxHeight = options.maxHeight ?? 1600;
      const quality = options.quality ?? 78;
      const outputFormat = options.outputFormat ?? 'webp';

      try {
        // .rotate() normalizes EXIF orientation and sharp strips all EXIF/GPS metadata by default
        let pipeline = sharp(inputBuffer, { failOn: 'error' }).rotate().resize({
          width: maxWidth,
          height: maxHeight,
          fit: 'inside',
          withoutEnlargement: true,
        });

        let outMime = 'image/webp';
        let outExt = 'webp';

        if (outputFormat === 'png') {
          pipeline = pipeline.png({ compressionLevel: 9, palette: true });
          outMime = 'image/png';
          outExt = 'png';
        } else if (outputFormat === 'jpeg') {
          pipeline = pipeline.jpeg({ quality, mozjpeg: true });
          outMime = 'image/jpeg';
          outExt = 'jpg';
        } else {
          pipeline = pipeline.webp({ quality, effort: 4 });
          outMime = 'image/webp';
          outExt = 'webp';
        }

        const optimizedBuffer = await pipeline.toBuffer();
        return {
          buffer: optimizedBuffer,
          mimeType: outMime,
          ext: outExt,
          originalBytes,
          optimizedBytes: optimizedBuffer.length,
        };
      } catch {
        throw new BadRequestException('Corrupted or invalid image file');
      }
    }

    // PDF: lossless stream optimization via pdf-lib (keeps original if encrypted or not smaller)
    let finalPdfBuffer = inputBuffer;
    try {
      const pdfDoc = await PDFDocument.load(inputBuffer, { ignoreEncryption: true });
      pdfDoc.setProducer('');
      pdfDoc.setCreator('');
      const savedBytes = await pdfDoc.save({ useObjectStreams: true });
      if (savedBytes.length > 0 && savedBytes.length < inputBuffer.length) {
        finalPdfBuffer = Buffer.from(savedBytes);
      }
    } catch {
      // Fall back to validated original PDF if encrypted/non-standard
      finalPdfBuffer = inputBuffer;
    }

    return {
      buffer: finalPdfBuffer,
      mimeType: 'application/pdf',
      ext: 'pdf',
      originalBytes,
      optimizedBytes: finalPdfBuffer.length,
    };
  }
}
